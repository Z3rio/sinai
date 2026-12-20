//! Natural voices: voice packs the reader chooses to download once, after which the chapter is
//! read aloud on the device, offline. See `docs/research/natural-voices.md` for why these voices
//! and these files.
//!
//! Nothing here touches the network until the reader presses Download. Every file has a fixed
//! address and a fixed SHA-256, written below; a file that does not match is not kept.

mod download;
mod engine;
mod wav;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};

use serde::Serialize;

pub use download::{Fetch, Https};
pub use engine::Engine;

/// The folder in the app's data folder that holds the packs, beside `notes.sqlite`.
pub const FOLDER: &str = "voices";

/// The software that speaks with a pack.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EngineKind {
    /// Gradium's Phonon, through its Rust runtime `ptts`.
    Phonon,
    /// A Piper (VITS) voice, through sherpa-onnx.
    SherpaVits,
    /// The test tone.
    #[cfg_attr(
        not(test),
        expect(dead_code, reason = "only tests have a pack for the tone")
    )]
    Tone,
}

/// One file of a pack, at a fixed address.
#[derive(Debug)]
pub struct RemoteFile {
    /// The name it is saved under in the pack's folder.
    pub name: &'static str,
    pub url: &'static str,
    /// Its size in bytes.
    pub size: u64,
    /// Its SHA-256 in hex. `None` where none is published yet: such a pack is not downloaded
    /// until it is written in (see the research notes).
    pub sha256: Option<&'static str>,
}

/// A voice the reader can download, for one language.
#[derive(Debug)]
pub struct Pack {
    pub id: &'static str,
    /// The language it reads, as modules name theirs (`en`, `sv`).
    pub language: &'static str,
    /// The voice's own name.
    pub name: &'static str,
    pub engine: EngineKind,
    pub files: &'static [RemoteFile],
}

impl Pack {
    /// What the download weighs, in bytes.
    pub fn size(&self) -> u64 {
        self.files.iter().map(|file| file.size).sum()
    }
}

/// A file of Phonon 31M (English, Apache-2.0), from one fixed commit of its repository.
macro_rules! phonon_en {
    ($file:literal) => {
        concat!(
            "https://huggingface.co/gradium/phonon-31m-en/resolve/0a1604157a6c659480e779361a61f809451d0d49/",
            $file
        )
    };
}

/// The voices on offer.
pub const PACKS: &[Pack] = &[
    Pack {
        id: "phonon-en",
        language: "en",
        name: "Phonon",
        engine: EngineKind::Phonon,
        files: &[
            RemoteFile {
                name: "model.q8.gguf",
                url: phonon_en!("model.q8.gguf"),
                size: 64_512_352,
                sha256: Some("a7d9aad2cd6dc66473f24a08bc6d2939030ef4d751ef82349361fbef3272dbae"),
            },
            RemoteFile {
                name: "default-voice.safetensors",
                url: phonon_en!("default-voice.safetensors"),
                size: 256_136,
                sha256: Some("dc537478eaadc1a5257fcda2e3501ab81e14c111a5d95a5838f350db2afd0f1a"),
            },
            // Small files kept in git rather than Git LFS have no published SHA-256: it is
            // written in once the owner has agreed to download them and checked them.
            RemoteFile {
                name: "config.json",
                url: phonon_en!("config.json"),
                size: 4_634,
                sha256: None,
            },
            RemoteFile {
                name: "tokenizer.json",
                url: phonon_en!("tokenizer.json"),
                size: 277_967,
                sha256: None,
            },
        ],
    },
    Pack {
        id: "piper-sv-nst",
        language: "sv",
        name: "NST",
        engine: EngineKind::SherpaVits,
        // Piper's sv_SE-nst-medium as sherpa-onnx packs it (model with its metadata, tokens);
        // unpacked by the engine on first use.
        files: &[RemoteFile {
            name: "vits-piper-sv_SE-nst-medium.tar.bz2",
            url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-sv_SE-nst-medium.tar.bz2",
            size: 67_144_884,
            sha256: Some("5aed0f5ab75135fc3ba6a4f3567e171d72df753305b08a01ca42f79411587f67"),
        }],
    },
];

/// A pack as the interface sees it.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct PackStatus {
    id: &'static str,
    language: &'static str,
    name: &'static str,
    /// The download's size in bytes.
    size: u64,
    /// Downloaded and checked.
    installed: bool,
    /// This build can speak with it. A pack that is not usable is not offered.
    usable: bool,
    downloading: bool,
}

/// How far a download has come.
#[derive(Debug, Clone, Copy, Serialize)]
pub struct Progress {
    received: u64,
    total: u64,
}

/// The voice packs on this device, and the engines loaded for them.
pub struct Voices {
    /// The `voices` folder, if the app's data folder could be found.
    folder: Option<PathBuf>,
    packs: &'static [Pack],
    engines: Mutex<HashMap<&'static str, Arc<dyn Engine>>>,
    /// The downloads under way, each with its cancel flag.
    downloads: Mutex<HashMap<&'static str, Arc<AtomicBool>>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

impl Voices {
    /// The packs in `data/voices`, where `data` is the app's data folder.
    pub fn new(data: Option<&Path>) -> Self {
        Self::with_packs(data.map(|folder| folder.join(FOLDER)), PACKS)
    }

    fn with_packs(folder: Option<PathBuf>, packs: &'static [Pack]) -> Self {
        Self {
            folder,
            packs,
            engines: Mutex::new(HashMap::new()),
            downloads: Mutex::new(HashMap::new()),
        }
    }

    fn folder(&self) -> Result<&Path, String> {
        self.folder
            .as_deref()
            .ok_or_else(|| "The folder for voices could not be found.".to_owned())
    }

    fn pack(&self, id: &str) -> Result<&'static Pack, String> {
        self.packs
            .iter()
            .find(|pack| pack.id == id)
            .ok_or_else(|| format!("There is no voice {id}."))
    }

    /// Every pack, and how it stands on this device.
    pub fn statuses(&self) -> Vec<PackStatus> {
        let downloads = lock(&self.downloads);
        self.packs
            .iter()
            .map(|pack| PackStatus {
                id: pack.id,
                language: pack.language,
                name: pack.name,
                size: pack.size(),
                installed: self
                    .folder
                    .as_deref()
                    .is_some_and(|folder| download::installed(folder, pack)),
                usable: engine::built_in(pack.engine)
                    && pack.files.iter().all(|file| file.sha256.is_some()),
                downloading: downloads.contains_key(pack.id),
            })
            .collect()
    }

    /// Downloads pack `id`, reporting progress as it goes. One download of a pack at a time.
    pub fn download(
        &self,
        id: &str,
        fetch: &dyn Fetch,
        progress: &mut dyn FnMut(Progress),
    ) -> Result<(), String> {
        let pack = self.pack(id)?;
        let folder = self.folder()?;
        let cancel = {
            let mut downloads = lock(&self.downloads);
            if downloads.contains_key(pack.id) {
                return Err("That voice is already being downloaded.".to_owned());
            }
            let cancel = Arc::new(AtomicBool::new(false));
            downloads.insert(pack.id, Arc::clone(&cancel));
            cancel
        };
        let done = std::fs::create_dir_all(folder)
            .map_err(|error| format!("The folder for voices could not be made: {error}."))
            .and_then(|()| {
                download::install(folder, pack, fetch, &cancel, &mut |received, total| {
                    progress(Progress { received, total });
                })
                .map_err(|failure| failure.message())
            });
        lock(&self.downloads).remove(pack.id);
        // A pack downloaded again is loaded afresh.
        lock(&self.engines).remove(pack.id);
        done
    }

    /// Stops the download of pack `id`, if one is under way.
    pub fn cancel(&self, id: &str) {
        if let Some(cancel) = lock(&self.downloads).get(id) {
            cancel.store(true, Ordering::Relaxed);
        }
    }

    /// Deletes pack `id` from this device.
    pub fn remove(&self, id: &str) -> Result<(), String> {
        let pack = self.pack(id)?;
        self.cancel(id);
        lock(&self.engines).remove(pack.id);
        let folder = download::pack_folder(self.folder()?, pack);
        if folder.exists() {
            std::fs::remove_dir_all(&folder)
                .map_err(|error| format!("The voice could not be removed: {error}."))?;
        }
        Ok(())
    }

    /// `text` read by pack `id` at `speed`, as a WAV file.
    pub fn speak(&self, id: &str, text: &str, speed: f32) -> Result<Vec<u8>, String> {
        let pack = self.pack(id)?;
        let folder = self.folder()?;
        if !download::installed(folder, pack) {
            return Err(format!("The {} voice is not on this device.", pack.name));
        }
        let engine = {
            let mut engines = lock(&self.engines);
            if let Some(engine) = engines.get(pack.id) {
                Arc::clone(engine)
            } else {
                let loaded = engine::load(pack, &download::pack_folder(folder, pack))?;
                engines.insert(pack.id, Arc::clone(&loaded));
                loaded
            }
        };
        let audio = engine.synthesize(text, speed)?;
        Ok(wav::encode(&audio))
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state and arguments to commands by value"
)]
pub mod commands {
    use tauri::State;
    use tauri::ipc::{Channel, Response};

    use super::{Https, PackStatus, Progress, Voices};

    /// The natural voices on offer, and which are on this device.
    #[tauri::command]
    pub fn natural_voices(voices: State<'_, Voices>) -> Vec<PackStatus> {
        voices.statuses()
    }

    /// Downloads a voice, sending progress on `progress`. Runs away from the main thread.
    #[tauri::command(async)]
    pub fn download_voice(
        voices: State<'_, Voices>,
        id: &str,
        progress: Channel<Progress>,
    ) -> Result<Vec<PackStatus>, String> {
        voices.download(id, &Https::new(), &mut |step| {
            // The window may have gone; the download goes on regardless.
            let _ = progress.send(step);
        })?;
        Ok(voices.statuses())
    }

    #[tauri::command]
    pub fn cancel_voice_download(voices: State<'_, Voices>, id: &str) {
        voices.cancel(id);
    }

    #[tauri::command]
    pub fn remove_voice(voices: State<'_, Voices>, id: &str) -> Result<Vec<PackStatus>, String> {
        voices.remove(id)?;
        Ok(voices.statuses())
    }

    /// One verse read aloud, as a WAV file. Runs away from the main thread.
    #[tauri::command(async)]
    pub fn synthesize(
        voices: State<'_, Voices>,
        id: &str,
        text: &str,
        speed: f32,
    ) -> Result<Response, String> {
        voices.speak(id, text, speed).map(Response::new)
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use std::io::{Cursor, Read};

    use super::download::hex;
    use super::*;

    const TONE_FILE: &[u8] = b"a tone needs no model";

    fn tone_packs() -> &'static [Pack] {
        let digest = hex(&<sha2::Sha256 as sha2::Digest>::digest(TONE_FILE));
        let files = Box::leak(Box::new([RemoteFile {
            name: "model.bin",
            url: "https://example.org/tone",
            size: TONE_FILE.len() as u64,
            sha256: Some(Box::leak(digest.into_boxed_str())),
        }]));
        Box::leak(Box::new([Pack {
            id: "tone-en",
            language: "en",
            name: "Tone",
            engine: EngineKind::Tone,
            files,
        }]))
    }

    struct Fixed;

    impl Fetch for Fixed {
        fn open(&self, _url: &str) -> Result<Box<dyn Read + Send>, String> {
            Ok(Box::new(Cursor::new(TONE_FILE)))
        }
    }

    #[test]
    fn every_offered_file_has_a_fixed_https_address_and_a_size() {
        for pack in PACKS {
            assert!(!pack.files.is_empty());
            for file in pack.files {
                assert!(file.url.starts_with("https://"), "{}", file.url);
                assert!(file.url.ends_with(file.name), "{}", file.url);
                assert!(file.size > 0);
                assert!(file.sha256.is_none_or(
                    |sum| sum.len() == 64 && sum.bytes().all(|b| b.is_ascii_hexdigit())
                ));
            }
        }
        let phonon = PACKS.iter().find(|pack| pack.id == "phonon-en").unwrap();
        assert_eq!(phonon.size(), 65_051_089);
        assert!(
            phonon
                .files
                .iter()
                .all(|file| file.url.contains("/resolve/0a16041"))
        );
    }

    #[test]
    fn packs_this_build_cannot_speak_with_are_not_offered() {
        let voices = Voices::new(None);
        let statuses = voices.statuses();
        assert_eq!(statuses.len(), PACKS.len());
        assert!(
            statuses
                .iter()
                .all(|status| !status.usable && !status.installed)
        );
    }

    #[test]
    fn a_downloaded_pack_reads_aloud_and_can_be_removed() {
        let data = tempfile::tempdir().unwrap();
        let voices = Voices::with_packs(Some(data.path().join(FOLDER)), tone_packs());
        assert!(voices.speak("tone-en", "Jesus wept.", 1.0).is_err());

        let mut steps = Vec::new();
        voices
            .download("tone-en", &Fixed, &mut |step| steps.push(step.received))
            .unwrap();
        assert_eq!(steps.last(), Some(&(TONE_FILE.len() as u64)));
        let status = voices.statuses().remove(0);
        assert!(status.installed && status.usable && !status.downloading);
        assert!(data.path().join("voices/tone-en/model.bin").is_file());

        let wave = voices.speak("tone-en", "Jesus wept.", 1.0).unwrap();
        assert_eq!(&wave[..4], b"RIFF");
        assert!(wave.len() > 44);

        voices.remove("tone-en").unwrap();
        assert!(!voices.statuses()[0].installed);
        assert!(voices.speak("tone-en", "Jesus wept.", 1.0).is_err());
        assert!(voices.speak("nobody", "Jesus wept.", 1.0).is_err());
    }

    #[test]
    fn without_a_data_folder_nothing_is_downloaded() {
        let voices = Voices::with_packs(None, tone_packs());
        assert!(voices.download("tone-en", &Fixed, &mut |_| {}).is_err());
    }
}
