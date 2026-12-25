//! Films: a few come with the app, and the drawings of every other are fetched from Sinai's own
//! site, once, when the reader first asks to watch it. From then on they are in the app's data
//! folder and the film plays without the network.
//!
//! Nothing here touches the network by itself: only `fetch` does, and only a press of the reader's
//! asks for it. What each film is made of is listed in `src/data/films.json`, written from the
//! drawings themselves (`film.test.ts`): every drawing has a size and a SHA-256, and one that does
//! not match is not kept. A drawing's address carries the start of its checksum, so a film that is
//! drawn anew has new addresses. An app from before then finds nothing at the old ones, and says
//! that the film needs a newer Sinai.

use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};

use crate::download::{self, Failure, Fetch, Progress, RemoteFile};
use crate::voices::lock;

/// The folder that holds them, beside the voices'.
pub const FOLDER: &str = "films";

/// Where Sinai on the web is served, with the drawings under `films/` (`scripts/web.mjs`).
const SITE: &str = "https://www.sinaibible.com/read/";

/// The films to fetch, each with its drawings.
const LIST: &str = include_str!("../../src/data/films.json");

/// A drawing as the list names it.
#[derive(Deserialize)]
struct Listed {
    /// As the film names it, with its folder: `jonah-1/19-belly`.
    art: String,
    size: u64,
    sha256: String,
}

/// A film that is fetched: its drawings as they are named, and as they are fetched and saved.
struct Pack {
    id: &'static str,
    arts: Vec<String>,
    files: Vec<RemoteFile>,
}

/// Kept for as long as the app runs: the list is read once, at the start.
fn kept(text: String) -> &'static str {
    Box::leak(text.into_boxed_str())
}

fn packs(list: &str, site: &str) -> Vec<Pack> {
    let listed: BTreeMap<String, Vec<Listed>> = serde_json::from_str(list).unwrap_or_default();
    listed
        .into_iter()
        .map(|(id, drawings)| Pack {
            id: kept(id),
            files: drawings
                .iter()
                .map(|Listed { art, size, sha256 }| RemoteFile {
                    name: kept(format!("{}.webp", art.replace('/', "_"))),
                    url: kept(format!(
                        "{site}films/{art}.{}.webp",
                        sha256.get(..12).unwrap_or_default()
                    )),
                    size: *size,
                    sha256: Some(kept(sha256.clone())),
                })
                .collect(),
            arts: drawings.into_iter().map(|drawing| drawing.art).collect(),
        })
        .collect()
}

/// A film that is fetched, as the interface sees it.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct FilmStatus {
    /// The film's folder: `jonah-1`.
    id: &'static str,
    /// What there is to fetch, in bytes.
    size: u64,
    /// Fetched, checked and on this device.
    kept: bool,
}

/// Why a film was not fetched, and whether trying again can help.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Problem {
    message: String,
    again: bool,
}

impl From<String> for Problem {
    fn from(message: String) -> Self {
        Self {
            message,
            again: true,
        }
    }
}

impl From<Failure> for Problem {
    fn from(failure: Failure) -> Self {
        let (message, again) = match failure {
            Failure::Cancelled => ("The film was not fetched.".to_owned(), true),
            // What the site has now is not what this version was made with.
            Failure::NotReady | Failure::Mismatch(_) | Failure::Status(404 | 410) => (
                "This film needs a newer Sinai: it has been drawn anew since this version. Update Sinai to watch it."
                    .to_owned(),
                false,
            ),
            Failure::Status(status) => (
                format!(
                    "Sinai’s site could not hand over the film just now (it answered {status}). Try again in a while."
                ),
                true,
            ),
            Failure::Network(_) => (
                "No connection: the film could not be fetched. Try again when this device is online."
                    .to_owned(),
                true,
            ),
            Failure::Disk(why) => (
                format!("The film could not be kept on this device: {why}."),
                true,
            ),
        };
        Self { message, again }
    }
}

/// The films kept on this device.
pub struct Films {
    /// The `films` folder, if the app's data folder could be found.
    folder: Option<PathBuf>,
    packs: Vec<Pack>,
    /// The films being fetched, each with its cancel flag.
    fetching: Mutex<HashMap<&'static str, Arc<AtomicBool>>>,
}

impl Films {
    /// The films in `home/films`, where `home` is where what Sinai fetches is kept.
    pub fn new(home: Option<&Path>) -> Self {
        Self::listed(home.map(|folder| folder.join(FOLDER)), LIST, SITE)
    }

    fn listed(folder: Option<PathBuf>, list: &str, site: &str) -> Self {
        Self {
            folder,
            packs: packs(list, site),
            fetching: Mutex::new(HashMap::new()),
        }
    }

    fn folder(&self) -> Result<&Path, String> {
        self.folder
            .as_deref()
            .ok_or_else(|| "The folder for films could not be found.".to_owned())
    }

    fn pack(&self, id: &str) -> Result<&Pack, String> {
        self.packs
            .iter()
            .find(|pack| pack.id == id)
            .ok_or_else(|| format!("There is no film {id} to fetch."))
    }

    /// Every film that is fetched, and whether it is on this device.
    pub fn statuses(&self) -> Vec<FilmStatus> {
        self.packs
            .iter()
            .map(|pack| FilmStatus {
                id: pack.id,
                size: pack.files.iter().map(|file| file.size).sum(),
                kept: self
                    .folder
                    .as_deref()
                    .is_some_and(|folder| download::installed(folder, pack.id, &pack.files)),
            })
            .collect()
    }

    /// Fetches film `id`, reporting progress as it goes. One fetch of a film at a time.
    pub fn fetch(
        &self,
        id: &str,
        fetch: &dyn Fetch,
        progress: &mut dyn FnMut(Progress),
    ) -> Result<(), Problem> {
        let pack = self.pack(id)?;
        let folder = self.folder()?;
        let cancel = {
            let mut fetching = lock(&self.fetching);
            if fetching.contains_key(pack.id) {
                return Err("That film is already being fetched.".to_owned().into());
            }
            let cancel = Arc::new(AtomicBool::new(false));
            fetching.insert(pack.id, Arc::clone(&cancel));
            cancel
        };
        let done = std::fs::create_dir_all(folder)
            .map_err(|error| Failure::Disk(error.to_string()))
            .and_then(|()| {
                download::install(
                    folder,
                    pack.id,
                    &pack.files,
                    fetch,
                    &cancel,
                    &mut |received, total| progress(Progress { received, total }),
                )
            });
        lock(&self.fetching).remove(pack.id);
        Ok(done?)
    }

    /// Stops the fetching of film `id`, if it is under way.
    pub fn cancel(&self, id: &str) {
        if let Some(cancel) = lock(&self.fetching).get(id) {
            cancel.store(true, Ordering::Relaxed);
        }
    }

    /// Takes every fetched film off this device. The ones that came with the app are not here.
    pub fn remove(&self) -> Result<(), String> {
        for cancel in lock(&self.fetching).values() {
            cancel.store(true, Ordering::Relaxed);
        }
        let folder = self.folder()?;
        if folder.exists() {
            std::fs::remove_dir_all(folder)
                .map_err(|error| format!("The films could not be removed: {error}."))?;
        }
        Ok(())
    }

    /// Drawing `art` of film `id`, as the file it was fetched as.
    pub fn drawing(&self, id: &str, art: &str) -> Result<Vec<u8>, String> {
        let pack = self.pack(id)?;
        let file = pack
            .arts
            .iter()
            .position(|one| one == art)
            .and_then(|at| pack.files.get(at))
            .ok_or_else(|| format!("The film {id} has no drawing {art}."))?;
        std::fs::read(download::pack_folder(self.folder()?, pack.id).join(file.name))
            .map_err(|error| format!("The drawing {art} is not on this device ({error})."))
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state and arguments to commands by value"
)]
pub mod commands {
    use tauri::ipc::{Channel, Response};
    use tauri::{AppHandle, State};

    use super::{FilmStatus, Films, Problem};
    use crate::apart;
    use crate::download::{Https, Progress};

    /// The films that are fetched, and which are on this device.
    #[tauri::command]
    pub async fn kept_films(app: AppHandle) -> Result<Vec<FilmStatus>, String> {
        apart(app, |films: &Films| Ok(films.statuses())).await
    }

    /// Fetches a film, sending progress on `progress`.
    #[tauri::command]
    pub async fn fetch_film(
        app: AppHandle,
        id: String,
        progress: Channel<Progress>,
    ) -> Result<Vec<FilmStatus>, Problem> {
        apart(app, move |films: &Films| {
            films.fetch(&id, &Https::new(), &mut |step| {
                // The window may have gone; the fetching goes on regardless.
                let _ = progress.send(step);
            })?;
            Ok(films.statuses())
        })
        .await
    }

    #[tauri::command]
    pub fn cancel_film_fetch(films: State<'_, Films>, id: &str) {
        films.cancel(id);
    }

    /// Takes the fetched films off this device.
    #[tauri::command]
    pub async fn remove_films(app: AppHandle) -> Result<Vec<FilmStatus>, String> {
        apart(app, |films: &Films| {
            films.remove()?;
            Ok(films.statuses())
        })
        .await
    }

    /// One drawing of a fetched film, as the bytes of its file.
    #[tauri::command]
    pub async fn film_drawing(app: AppHandle, id: String, art: String) -> Result<Response, String> {
        apart(app, move |films: &Films| {
            films.drawing(&id, &art).map(Response::new)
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

    use sha2::{Digest, Sha256};

    use super::*;
    use crate::download::hex;

    const SITE: &str = "https://example.org/read/";
    const FIRST: &[u8] = b"the first drawing";
    const SECOND: &[u8] = b"the second, of another film's folder";

    /// A film of two drawings, the second one out of another film's folder.
    fn list() -> String {
        let listed = |art: &str, bytes: &[u8]| serde_json::json!({ "art": art, "size": bytes.len(), "sha256": hex(&Sha256::digest(bytes)) });
        serde_json::json!({ "jonah-2": [listed("jonah-2/01-prayer", FIRST), listed("jonah-1/19-belly", SECOND)] })
            .to_string()
    }

    fn films(home: &Path) -> Films {
        Films::listed(Some(home.join(FOLDER)), &list(), SITE)
    }

    /// The site: what it has at each address, and nothing anywhere else.
    struct Site(Vec<(String, &'static [u8])>);

    impl Site {
        /// As the web build lays the drawings out.
        fn with(first: &'static [u8], second: &'static [u8]) -> Self {
            let at = |art: &str, bytes: &[u8]| {
                let sum = hex(&Sha256::digest(bytes));
                format!("{SITE}films/{art}.{}.webp", &sum[..12])
            };
            // Each where the app's list says, whatever is there now.
            Self(vec![
                (at("jonah-2/01-prayer", FIRST), first),
                (at("jonah-1/19-belly", SECOND), second),
            ])
        }
    }

    impl Fetch for Site {
        fn open(&self, url: &str) -> Result<Box<dyn Read + Send>, Failure> {
            self.0
                .iter()
                .find(|(at, _)| at == url)
                .map(|(_, bytes)| Box::new(Cursor::new(*bytes)) as Box<dyn Read + Send>)
                .ok_or(Failure::Status(404))
        }
    }

    /// No network at all.
    struct Offline;

    impl Fetch for Offline {
        fn open(&self, _url: &str) -> Result<Box<dyn Read + Send>, Failure> {
            Err(Failure::Network("no route to host".to_owned()))
        }
    }

    #[test]
    fn a_fetched_film_is_kept_and_its_drawings_are_handed_over() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        let total = (FIRST.len() + SECOND.len()) as u64;
        assert_eq!(
            films.statuses(),
            [FilmStatus {
                id: "jonah-2",
                size: total,
                kept: false
            }]
        );
        assert!(films.drawing("jonah-2", "jonah-2/01-prayer").is_err());

        let mut steps = Vec::new();
        films
            .fetch("jonah-2", &Site::with(FIRST, SECOND), &mut |step| {
                steps.push((step.received, step.total));
            })
            .unwrap();
        assert_eq!(steps.last(), Some(&(total, total)));
        assert!(films.statuses()[0].kept);
        assert_eq!(
            films.drawing("jonah-2", "jonah-2/01-prayer").unwrap(),
            FIRST
        );
        assert_eq!(
            films.drawing("jonah-2", "jonah-1/19-belly").unwrap(),
            SECOND
        );
        // Only what the list names is ever read.
        assert!(films.drawing("jonah-2", "../../notes.sqlite").is_err());
        assert!(films.drawing("genesis-1", "genesis-1/01-void").is_err());

        // Kept: another start finds it, with no network.
        let again = self::films(home.path());
        assert!(again.statuses()[0].kept);
        assert!(again.fetch("nothing", &Offline, &mut |_| {}).is_err());
    }

    #[test]
    fn a_drawing_that_does_not_match_its_checksum_is_not_kept_and_asks_for_a_newer_sinai() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        // The site has another drawing where the second was.
        let failed = films
            .fetch("jonah-2", &Site::with(FIRST, b"drawn anew"), &mut |_| {})
            .unwrap_err();
        assert!(failed.message.contains("needs a newer Sinai"), "{failed:?}");
        assert!(!failed.again);
        assert!(!films.statuses()[0].kept);
        // Nothing half-made is left, not even the drawing that did match.
        assert_eq!(
            std::fs::read_dir(home.path().join(FOLDER)).unwrap().count(),
            0
        );

        // Nor where the site no longer has the drawing at all.
        let gone = films
            .fetch("jonah-2", &Site(Vec::new()), &mut |_| {})
            .unwrap_err();
        assert_eq!(gone, failed);
    }

    #[test]
    fn without_a_connection_it_says_so_and_can_be_tried_again() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        let failed = films.fetch("jonah-2", &Offline, &mut |_| {}).unwrap_err();
        assert!(failed.message.starts_with("No connection"), "{failed:?}");
        assert!(failed.again);
        assert!(!films.statuses()[0].kept);

        // The same film, once there is a connection.
        films
            .fetch("jonah-2", &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();
        assert!(films.statuses()[0].kept);
    }

    #[test]
    fn removed_films_are_gone_and_can_be_fetched_again() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        // Nothing to remove is no failure.
        films.remove().unwrap();
        films
            .fetch("jonah-2", &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();

        films.remove().unwrap();
        assert!(!films.statuses()[0].kept);
        assert!(films.drawing("jonah-2", "jonah-2/01-prayer").is_err());
        assert!(!home.path().join(FOLDER).exists());

        films
            .fetch("jonah-2", &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();
        assert!(films.statuses()[0].kept);
    }

    #[test]
    fn without_a_data_folder_nothing_is_fetched() {
        let films = Films::listed(None, &list(), SITE);
        assert!(!films.statuses()[0].kept);
        assert!(
            films
                .fetch("jonah-2", &Site::with(FIRST, SECOND), &mut |_| {})
                .is_err()
        );
    }

    /// The list the app carries: every drawing under Sinai's own site, by a plain name, with a
    /// size and a whole checksum.
    #[test]
    fn every_listed_drawing_has_an_address_on_sinais_site_and_a_checksum() {
        let films = Films::new(None);
        assert!(films.packs.len() >= 11, "{}", films.packs.len());
        let plain = |name: &str| {
            !name.is_empty()
                && name
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        };
        for pack in &films.packs {
            assert!(plain(pack.id), "{}", pack.id);
            assert!(!pack.files.is_empty(), "{}", pack.id);
            for (art, file) in pack.arts.iter().zip(&pack.files) {
                let (folder, name) = art.split_once('/').unwrap();
                assert!(plain(folder) && plain(name), "{art}");
                let sum = file.sha256.unwrap();
                assert!(sum.len() == 64 && sum.bytes().all(|b| b.is_ascii_hexdigit()));
                assert_eq!(
                    file.url,
                    format!(
                        "https://www.sinaibible.com/read/films/{art}.{}.webp",
                        &sum[..12]
                    )
                );
                assert_eq!(file.name, format!("{folder}_{name}.webp"));
                assert!(file.size > 0);
            }
            // Saved side by side: no two under one name.
            let mut names: Vec<_> = pack.files.iter().map(|file| file.name).collect();
            names.sort_unstable();
            names.dedup();
            assert_eq!(names.len(), pack.files.len(), "{}", pack.id);
        }
    }

    /// The list the app carries against the site itself, fetched as the app fetches: every film
    /// comes, matches and is kept. Run by hand before a release with a new film, once the web
    /// build is online: `cargo test -p bible-desktop the_site -- --ignored`. `SINAI_FILMS_SITE`
    /// names another place, as a web build served on this computer
    /// (`http://localhost:8765/read/`).
    #[test]
    #[ignore = "fetches every film from Sinai's site"]
    fn the_site_has_every_film_as_the_app_expects_it() {
        let site = std::env::var("SINAI_FILMS_SITE").unwrap_or_else(|_| super::SITE.to_owned());
        let home = tempfile::tempdir().unwrap();
        let films = Films::listed(Some(home.path().join(FOLDER)), LIST, &site);
        let fetch = crate::download::Https::new();
        for film in films.statuses() {
            films.fetch(film.id, &fetch, &mut |_| {}).unwrap();
        }
        assert!(films.statuses().iter().all(|film| film.kept));
    }
}
