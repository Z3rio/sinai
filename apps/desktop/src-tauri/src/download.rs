//! Fetching a pack of files, as the natural voices and the films are: every file is streamed to
//! disk through a SHA-256 check, into a folder of its own that only takes the pack's name once
//! every file has passed. A pack is therefore either all there and checked, or not there at all.

use std::fs::{self, File};
use std::io::{BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use sha2::{Digest, Sha256};

/// One file of a pack, at a fixed address.
#[derive(Debug, Clone, Copy)]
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

/// How far a download has come.
#[derive(Debug, Clone, Copy, serde::Serialize)]
pub struct Progress {
    pub received: u64,
    pub total: u64,
}

/// How a pack's files are fetched. The real one speaks HTTPS; tests hand over bytes directly.
pub trait Fetch {
    /// A reader of the whole file at `url`.
    fn open(&self, url: &str) -> Result<Box<dyn Read + Send>, Failure>;
}

/// Fetches over HTTPS with the same client as sync.
pub struct Https(ureq::Agent);

impl Https {
    pub fn new() -> Self {
        Self(
            ureq::Agent::config_builder()
                .http_status_as_error(false)
                .timeout_connect(Some(Duration::from_secs(30)))
                .timeout_recv_response(Some(Duration::from_secs(30)))
                // A stalled download is given up; a slow one is not.
                .timeout_per_read(Some(Duration::from_secs(30)))
                .user_agent("Sinai")
                .build()
                .into(),
        )
    }
}

impl Fetch for Https {
    fn open(&self, url: &str) -> Result<Box<dyn Read + Send>, Failure> {
        let response = self.0.get(url).call().map_err(|error| {
            Failure::Network(match error {
                ureq::Error::Timeout(_) => "it took too long to start".to_owned(),
                other => other.to_string(),
            })
        })?;
        let status = response.status();
        if !status.is_success() {
            return Err(Failure::Status(status.as_u16()));
        }
        Ok(Box::new(response.into_body().into_reader()))
    }
}

/// Why a download did not finish.
#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    /// The reader cancelled it.
    Cancelled,
    /// The pack has a file whose checksum has not been written into the app yet.
    NotReady,
    /// A file arrived, but not the one expected.
    Mismatch(&'static str),
    /// The server answered, but not with the file: its status.
    Status(u16),
    /// The server was not reached, or the download broke off: why.
    Network(String),
    /// The file could not be written: why.
    Disk(String),
}

impl Failure {
    /// As it is said of a voice.
    pub fn message(&self) -> String {
        match self {
            Self::Cancelled => "The download was cancelled.".to_owned(),
            Self::NotReady => {
                "This voice cannot be downloaded in this version of Sinai.".to_owned()
            }
            Self::Mismatch(name) => format!(
                "The voice was not what Sinai expected ({name} did not match its checksum), so it was not kept."
            ),
            Self::Status(status) => {
                format!("The voice could not be downloaded: the server answered {status}.")
            }
            Self::Network(why) => format!("The voice could not be downloaded ({why})."),
            Self::Disk(why) => format!("The voice could not be saved: {why}."),
        }
    }
}

fn io(error: &std::io::Error) -> Failure {
    Failure::Disk(error.to_string())
}

/// The SHA-256 of `bytes`, in lower-case hex.
pub fn hex(digest: &[u8]) -> String {
    use std::fmt::Write as _;
    digest.iter().fold(String::new(), |mut text, byte| {
        let _ = write!(text, "{byte:02x}");
        text
    })
}

/// Whether `actual` (lower-case hex) is the checksum `expected` names.
pub fn checksum_matches(expected: &str, actual: &str) -> bool {
    expected.len() == 64 && expected.eq_ignore_ascii_case(actual)
}

/// The folder pack `id` lives in once installed, in `home`.
pub fn pack_folder(home: &Path, id: &str) -> PathBuf {
    home.join(id)
}

/// Whether every one of pack `id`'s `files` is in `home`, at its full size. Checksums were checked
/// on the way in; they are not read again at every start.
pub fn installed(home: &Path, id: &str, files: &[RemoteFile]) -> bool {
    let folder = pack_folder(home, id);
    files.iter().all(|file| {
        fs::metadata(folder.join(file.name))
            .is_ok_and(|meta| meta.is_file() && meta.len() == file.size)
    })
}

/// Downloads pack `id`, its `files`, into `home`, calling `progress` with the bytes received so
/// far and the total. `cancel` is looked at between reads. Nothing is left behind if it fails.
pub fn install(
    home: &Path,
    id: &str,
    files: &[RemoteFile],
    fetch: &dyn Fetch,
    cancel: &AtomicBool,
    progress: &mut dyn FnMut(u64, u64),
) -> Result<(), Failure> {
    if files.iter().any(|file| file.sha256.is_none()) {
        return Err(Failure::NotReady);
    }
    let part = home.join(format!(".{id}.part"));
    if part.exists() {
        fs::remove_dir_all(&part).map_err(|error| io(&error))?;
    }
    fs::create_dir_all(&part).map_err(|error| io(&error))?;
    let fetched = fetch_all(&part, files, fetch, cancel, progress).and_then(|()| {
        let folder = pack_folder(home, id);
        if folder.exists() {
            fs::remove_dir_all(&folder).map_err(|error| io(&error))?;
        }
        fs::rename(&part, &folder).map_err(|error| io(&error))
    });
    if fetched.is_err() {
        fs::remove_dir_all(&part).ok();
    }
    fetched
}

fn fetch_all(
    part: &Path,
    files: &[RemoteFile],
    fetch: &dyn Fetch,
    cancel: &AtomicBool,
    progress: &mut dyn FnMut(u64, u64),
) -> Result<(), Failure> {
    let total: u64 = files.iter().map(|file| file.size).sum();
    let mut before = 0;
    for file in files {
        if cancel.load(Ordering::Relaxed) {
            return Err(Failure::Cancelled);
        }
        let reader = fetch.open(file.url)?;
        fetch_one(part, file, reader, cancel, &mut |got| {
            progress(before + got, total);
        })?;
        before += file.size;
    }
    progress(total, total);
    Ok(())
}

/// The most progress reports a file sends: enough for a smooth bar, few enough to be cheap.
const REPORT_EVERY: u64 = 256 * 1024;

fn fetch_one(
    part: &Path,
    file: &RemoteFile,
    mut reader: Box<dyn Read + Send>,
    cancel: &AtomicBool,
    progress: &mut dyn FnMut(u64),
) -> Result<(), Failure> {
    let mut out = BufWriter::new(File::create(part.join(file.name)).map_err(|error| io(&error))?);
    let mut hasher = Sha256::new();
    let mut buffer = vec![0; 64 * 1024];
    let mut got: u64 = 0;
    let mut reported = 0;
    loop {
        if cancel.load(Ordering::Relaxed) {
            return Err(Failure::Cancelled);
        }
        let read = match reader.read(&mut buffer) {
            Ok(0) => break,
            Ok(read) => read,
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(error) => {
                return Err(Failure::Network(format!("it stopped half-way: {error}")));
            }
        };
        let chunk = buffer.get(..read).unwrap_or_default();
        got += chunk.len() as u64;
        // More than the file should hold: not the file expected, so stop before filling the disk.
        if got > file.size {
            return Err(Failure::Mismatch(file.name));
        }
        hasher.update(chunk);
        out.write_all(chunk).map_err(|error| io(&error))?;
        if got - reported >= REPORT_EVERY {
            reported = got;
            progress(got);
        }
    }
    out.flush().map_err(|error| io(&error))?;
    let expected = file.sha256.ok_or(Failure::NotReady)?;
    if got != file.size || !checksum_matches(expected, &hex(&hasher.finalize())) {
        return Err(Failure::Mismatch(file.name));
    }
    progress(got);
    Ok(())
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use std::io::{BufRead, BufReader, Cursor};
    use std::net::TcpListener;

    use super::*;

    const ID: &str = "test-voice";

    fn sha(bytes: &[u8]) -> String {
        hex(&Sha256::digest(bytes))
    }

    fn leak(text: String) -> &'static str {
        Box::leak(text.into_boxed_str())
    }

    fn file(name: &'static str, url: &'static str, bytes: &[u8]) -> RemoteFile {
        RemoteFile {
            name,
            url,
            size: bytes.len() as u64,
            sha256: Some(leak(sha(bytes))),
        }
    }

    /// Hands out fixed bytes for each address.
    struct Bytes(Vec<(&'static str, Vec<u8>)>);

    impl Fetch for Bytes {
        fn open(&self, url: &str) -> Result<Box<dyn Read + Send>, Failure> {
            self.0
                .iter()
                .find(|(at, _)| *at == url)
                .map(|(_, bytes)| Box::new(Cursor::new(bytes.clone())) as Box<dyn Read + Send>)
                .ok_or(Failure::Status(404))
        }
    }

    #[test]
    fn checksums_are_compared_in_full_and_without_regard_to_case() {
        let digest = sha(b"abc");
        assert_eq!(
            digest,
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert!(checksum_matches(&digest.to_uppercase(), &digest));
        assert!(!checksum_matches(&sha(b"abd"), &digest));
        assert!(!checksum_matches("", ""));
        assert!(!checksum_matches(&digest[..63], &digest[..63]));
    }

    #[test]
    fn a_pack_is_installed_once_every_file_has_passed() {
        let voices = tempfile::tempdir().unwrap();
        let model = vec![7u8; 700_000];
        let files = vec![
            file("model.bin", "https://example.org/model", &model),
            file("config.json", "https://example.org/config", b"{}"),
        ];
        let fetch = Bytes(vec![
            ("https://example.org/model", model.clone()),
            ("https://example.org/config", b"{}".to_vec()),
        ]);
        let mut seen = Vec::new();
        install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |got, total| {
                seen.push((got, total));
            },
        )
        .unwrap();

        assert!(installed(voices.path(), ID, &files));
        assert_eq!(
            fs::read(voices.path().join("test-voice/model.bin")).unwrap(),
            model
        );
        let total = 700_002;
        assert!(seen.len() > 2, "progress is reported along the way");
        assert!(seen.windows(2).all(|pair| pair[0].0 <= pair[1].0));
        assert_eq!(seen.last(), Some(&(total, total)));
        // Nothing half-made is left beside it.
        assert_eq!(fs::read_dir(voices.path()).unwrap().count(), 1);
    }

    #[test]
    fn a_file_that_does_not_match_its_checksum_is_not_kept() {
        let voices = tempfile::tempdir().unwrap();
        let files = vec![file("model.bin", "https://example.org/model", b"right")];
        let fetch = Bytes(vec![("https://example.org/model", b"wrong".to_vec())]);
        let failed = install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |_, _| {},
        );
        assert_eq!(failed, Err(Failure::Mismatch("model.bin")));
        assert!(!installed(voices.path(), ID, &files));
        assert_eq!(fs::read_dir(voices.path()).unwrap().count(), 0);

        // Nor is one longer than it should be.
        let fetch = Bytes(vec![(
            "https://example.org/model",
            b"right and more".to_vec(),
        )]);
        let failed = install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |_, _| {},
        );
        assert_eq!(failed, Err(Failure::Mismatch("model.bin")));
    }

    #[test]
    fn a_pack_without_its_checksums_is_never_fetched() {
        let voices = tempfile::tempdir().unwrap();
        let files = vec![RemoteFile {
            name: "model.bin",
            url: "https://example.org/model",
            size: 5,
            sha256: None,
        }];
        let fetch = Bytes(vec![]);
        let failed = install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |_, _| {},
        );
        assert_eq!(failed, Err(Failure::NotReady));
    }

    #[test]
    fn a_cancelled_download_leaves_nothing_and_an_earlier_install_is_replaced_whole() {
        let voices = tempfile::tempdir().unwrap();
        let bytes = vec![1u8; 600_000];
        let files = vec![file("model.bin", "https://example.org/model", &bytes)];
        let fetch = Bytes(vec![("https://example.org/model", bytes.clone())]);
        let cancel = AtomicBool::new(false);
        let failed = install(voices.path(), ID, &files, &fetch, &cancel, &mut |got, _| {
            if got > 0 {
                cancel.store(true, Ordering::Relaxed);
            }
        });
        assert_eq!(failed, Err(Failure::Cancelled));
        assert_eq!(fs::read_dir(voices.path()).unwrap().count(), 0);

        install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |_, _| {},
        )
        .unwrap();
        install(
            voices.path(),
            ID,
            &files,
            &fetch,
            &AtomicBool::new(false),
            &mut |_, _| {},
        )
        .unwrap();
        assert!(installed(voices.path(), ID, &files));
        fs::write(voices.path().join("test-voice/model.bin"), b"cut short").unwrap();
        assert!(!installed(voices.path(), ID, &files));
    }

    /// A one-request-at-a-time HTTP server on this machine, answering every request with `body`.
    fn serve(body: Vec<u8>, requests: usize) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            for stream in listener.incoming().take(requests) {
                let mut stream = stream.unwrap();
                let mut reader = BufReader::new(stream.try_clone().unwrap());
                let mut first = String::new();
                reader.read_line(&mut first).unwrap();
                loop {
                    let mut line = String::new();
                    reader.read_line(&mut line).unwrap();
                    if line.trim().is_empty() {
                        break;
                    }
                }
                let (status, body) = if first.contains("/missing") {
                    ("404 Not Found", &b"no"[..])
                } else {
                    ("200 OK", &body[..])
                };
                write!(
                    stream,
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    body.len()
                )
                .unwrap();
                stream.write_all(body).unwrap();
            }
        });
        address
    }

    #[test]
    fn downloads_over_http_from_a_server_on_this_machine() {
        let bytes: Vec<u8> = (0..300_000u32).map(|n| (n % 251) as u8).collect();
        let server = serve(bytes.clone(), 2);
        let voices = tempfile::tempdir().unwrap();
        let files = vec![file(
            "model.bin",
            leak(format!("{server}/model.bin")),
            &bytes,
        )];
        install(
            voices.path(),
            ID,
            &files,
            &Https::new(),
            &AtomicBool::new(false),
            &mut |_, _| {},
        )
        .unwrap();
        assert!(installed(voices.path(), ID, &files));

        let missing = Https::new().open(&format!("{server}/missing")).err();
        assert_eq!(missing, Some(Failure::Status(404)));
        assert!(Failure::Status(404).message().contains("404"));
    }

    #[test]
    fn a_server_that_cannot_be_reached_is_the_network_letting_it_down() {
        // A port nothing listens at: taken, then given back.
        let free = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap();
        let failed = Https::new().open(&format!("http://{free}/model.bin")).err();
        assert!(matches!(failed, Some(Failure::Network(_))), "{failed:?}");
    }
}
