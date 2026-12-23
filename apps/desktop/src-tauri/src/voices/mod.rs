//! Natural voices: voice packs the app downloads once, after which the chapter is read aloud on the
//! device, offline. See `docs/research/natural-voices.md` for why these voices
//! and these files.
//!
//! Nothing here touches the network by itself: the interface asks, at the first start or when the
//! reader presses Download. Every file has a fixed address and a fixed SHA-256, written below; a
//! file that does not match is not kept.

mod download;
mod engine;
mod sound;
mod wav;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};

use serde::Serialize;

pub use download::{Fetch, Https};
pub use engine::Engine;

/// The folder that holds the packs: in the app's data folder, beside `notes.sqlite`, or on a phone
/// where its backup leaves them out (`voices_home` in `lib.rs`).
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

/// A voice for Phonon (Apache-2.0), from one fixed commit of the repository that holds them.
macro_rules! phonon_voice {
    ($name:literal, $file:literal, $sha256:literal) => {
        RemoteFile {
            name: concat!($name, ".safetensors"),
            url: concat!(
                "https://huggingface.co/gradium/phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/",
                $file,
                ".safetensors"
            ),
            size: 256_136,
            sha256: Some($sha256),
        }
    };
}

/// A file of Phonon 31M (English, Apache-2.0), from one fixed commit of its repository.
macro_rules! phonon_en {
    ($file:literal) => {
        concat!(
            "https://huggingface.co/gradium/phonon-31m-en/resolve/a924866d9e6e2ad91fc3c797d3ef28587f021026/",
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
                name: "config.json",
                url: phonon_en!("config.json"),
                size: 4_634,
                sha256: Some("b5d0f88353638370d94035b7d73d7d6577c0554d78f8d7ecfd40490aae39ae85"),
            },
            RemoteFile {
                name: "tokenizer.json",
                url: phonon_en!("tokenizer.json"),
                size: 277_967,
                sha256: Some("691a00068fa7b989f2f3e5ae5daa2d1a5bb319f2d5360deafcfb19a8bb6e7936"),
            },
            // The cast: engine::CAST, and who speaks with which in scripts/casting.mjs.
            phonon_voice!(
                "spencer",
                "JOW0vchyswkQUMDS",
                "cc9ac1107b0ffce282374a19beb7bfa95847724e6b7afbac991b4ae4277d5e6d"
            ),
            phonon_voice!(
                "hugh",
                "YyKcxPG7iIgS3jsK",
                "3169d74b47a54d1eb15e4c243f56393abe9fe90c7e1c308ecf96ee67618b152a"
            ),
            phonon_voice!(
                "vyrmathrax",
                "xO8xQo3BrB8FuI6J",
                "63ab4b15427844a804480a1603774262e8903dee33cb279e2749860dbfaedd10"
            ),
            phonon_voice!(
                "edwin",
                "zUCxzrOrugTSis03",
                "ff1d0735b8b45710462b1d1f846da040f970c6eb62c7c2f36dbfb8e5bde74f1e"
            ),
            phonon_voice!(
                "sterling",
                "6MFfc37kq0sBjBjy",
                "0447c106505097813fd0101518973934e288341b187adbfb2d0bf9b4c9a0c02e"
            ),
            phonon_voice!(
                "miles",
                "d9XCyhjo4JhkHF1d",
                "eab20e4f159b48cfbc01b1885804e24f681f80e7a64f909182763a4e3361bee8"
            ),
            phonon_voice!(
                "alfie",
                "X6NceqF285Gr04gb",
                "4de75497fff3030168e8aa6dca23ffeb332b1bc8c25d0bf3507ceadac953ae9c"
            ),
            phonon_voice!(
                "teddy",
                "Zn7g6NxLqXlJb7Qi",
                "baea0ea9506f3237a5ebfc61afb7c72dbd189c5603b199ef42fbb00dbda379e0"
            ),
            phonon_voice!(
                "grub",
                "cYtsRSxV5q9IMehn",
                "b30fa847686ec1eb6be8c5bea4b6a5c5076ea66c3ff053cf98210a155d8aad1e"
            ),
            phonon_voice!(
                "mortlake",
                "lX3LavMNdlIbgEHH",
                "d3f9429205e5906dcd3c78edaf7c9d5148c7e389e34c82c86f72f154adb5d923"
            ),
            phonon_voice!(
                "fennick",
                "cXoIXJ2llS8S0WOW",
                "a05944e4c69d61d10d66f689175ba0b081930df2d77b22f04d00ac40d3d69ecb"
            ),
            phonon_voice!(
                "bryony",
                "gfP44RlHwr2kEwk7",
                "bcc207a73b7885e45b49ab633d3377a10158292e3a7cef9cd6764ad107f1cb9b"
            ),
            phonon_voice!(
                "everly",
                "vjFyp2BcCyTlUmYb",
                "958ea94da14f46dd48c7f64adac11ed2ad2aa45f7ccd165dfebab5272664402e"
            ),
            phonon_voice!(
                "morwenna",
                "nOykTmcH9ydsGGIc",
                "2ff2db91e70648623df8d42c0dcd7c336b2f14cb4362d602a20f292a4d862154"
            ),
            phonon_voice!(
                "stairs",
                "GXaSqMEmOg12OIYb",
                "bfa37bac98aefbb9de80f792c47d01a0f9e3b94e73776169040c249c8b722759"
            ),
            phonon_voice!(
                "azgorath",
                "dGyGDKo2osj7h3s7",
                "83900e020c14946426614c6553c5a138ba6277e1aaa69832223bd0f0f8b73893"
            ),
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

    /// `text` read by `voice` of pack `id` at `speed`, as a WAV file.
    pub fn speak(&self, id: &str, text: &str, voice: &str, speed: f32) -> Result<Vec<u8>, String> {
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
        let audio = engine.synthesize(text, voice, speed)?;
        Ok(wav::encode(&audio))
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state and arguments to commands by value"
)]
pub mod commands {
    use tauri::async_runtime::spawn_blocking;
    use tauri::ipc::{Channel, Response};
    use tauri::{AppHandle, Manager, State};

    use super::{Https, PackStatus, Progress, Voices};

    /// Does `work` with the voices on a thread of its own, once the setup is done: the page can ask
    /// before that on a phone. The threads of `command(async)` are shared with whatever waits for
    /// the network, such as the look for an update, and a download would hold that up.
    async fn apart<T: Send + 'static>(
        app: AppHandle,
        work: impl FnOnce(&Voices) -> Result<T, String> + Send + 'static,
    ) -> Result<T, String> {
        spawn_blocking(move || {
            crate::READY.wait();
            work(&app.state::<Voices>())
        })
        .await
        .map_err(|error| error.to_string())?
    }

    /// The natural voices on offer, and which are on this device.
    #[tauri::command]
    pub async fn natural_voices(app: AppHandle) -> Result<Vec<PackStatus>, String> {
        apart(app, |voices| Ok(voices.statuses())).await
    }

    /// Downloads a voice, sending progress on `progress`.
    #[tauri::command]
    pub async fn download_voice(
        app: AppHandle,
        id: String,
        progress: Channel<Progress>,
    ) -> Result<Vec<PackStatus>, String> {
        apart(app, move |voices| {
            voices.download(&id, &Https::new(), &mut |step| {
                // The window may have gone; the download goes on regardless.
                let _ = progress.send(step);
            })?;
            Ok(voices.statuses())
        })
        .await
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

    /// One line read aloud, as a WAV file.
    #[tauri::command]
    pub async fn synthesize(
        app: AppHandle,
        id: String,
        text: String,
        voice: String,
        speed: f32,
    ) -> Result<Response, String> {
        apart(app, move |voices| {
            voices.speak(&id, &text, &voice, speed).map(Response::new)
        })
        .await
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
                assert!(file.size > 0);
                assert!(file.sha256.is_none_or(
                    |sum| sum.len() == 64 && sum.bytes().all(|b| b.is_ascii_hexdigit())
                ));
            }
        }
        let phonon = PACKS.iter().find(|pack| pack.id == "phonon-en").unwrap();
        assert_eq!(phonon.size(), 68_893_129);
        // Each from a fixed commit, never from a branch that moves.
        assert!(phonon.files.iter().all(|file| {
            file.url
                .split("/resolve/")
                .nth(1)
                .is_some_and(|rest| rest.find('/') == Some(40))
        }));
        for (voice, _) in engine::CAST {
            let name = format!("{voice}.safetensors");
            assert!(phonon.files.iter().any(|file| file.name == name), "{voice}");
        }
    }

    /// The speakers' voices are chosen in the interface's data: each has to be one of the pack's.
    #[test]
    fn everyone_who_speaks_has_a_voice_in_the_pack() {
        let cast: Vec<(String, String)> =
            serde_json::from_str(include_str!("../../../src/data/lines/cast.json")).unwrap();
        assert!(cast.len() > 800);
        for (name, voice) in cast {
            assert!(
                engine::CAST.iter().any(|(one, _)| *one == voice),
                "{name}: {voice}"
            );
        }
    }

    #[test]
    fn packs_this_build_cannot_speak_with_are_not_offered() {
        let voices = Voices::new(None);
        let statuses = voices.statuses();
        assert_eq!(statuses.len(), PACKS.len());
        assert!(statuses.iter().all(|status| !status.installed));
        let usable: Vec<_> = statuses
            .iter()
            .filter(|status| status.usable)
            .map(|status| status.id)
            .collect();
        assert_eq!(usable, ["phonon-en"]);
    }

    #[test]
    fn a_downloaded_pack_reads_aloud_and_can_be_removed() {
        let data = tempfile::tempdir().unwrap();
        let voices = Voices::with_packs(Some(data.path().join(FOLDER)), tone_packs());
        assert!(voices.speak("tone-en", "Jesus wept.", "hugh", 1.0).is_err());

        let mut steps = Vec::new();
        voices
            .download("tone-en", &Fixed, &mut |step| steps.push(step.received))
            .unwrap();
        assert_eq!(steps.last(), Some(&(TONE_FILE.len() as u64)));
        let status = voices.statuses().remove(0);
        assert!(status.installed && status.usable && !status.downloading);
        assert!(data.path().join("voices/tone-en/model.bin").is_file());

        let wave = voices.speak("tone-en", "Jesus wept.", "hugh", 1.0).unwrap();
        assert_eq!(&wave[..4], b"RIFF");
        assert!(wave.len() > 44);

        voices.remove("tone-en").unwrap();
        assert!(!voices.statuses()[0].installed);
        assert!(voices.speak("tone-en", "Jesus wept.", "hugh", 1.0).is_err());
        assert!(voices.speak("nobody", "Jesus wept.", "hugh", 1.0).is_err());
    }

    #[test]
    fn without_a_data_folder_nothing_is_downloaded() {
        let voices = Voices::with_packs(None, tone_packs());
        assert!(voices.download("tone-en", &Fixed, &mut |_| {}).is_err());
    }
}
