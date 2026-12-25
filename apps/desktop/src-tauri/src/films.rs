//! Films: a few come with the app, and the drawings of every other are fetched from Sinai's own
//! site, once, when the reader first asks to watch it. From then on they are in the app's data
//! folder and the film plays without the network.
//!
//! Nothing here touches the network by itself: only `fetch` does, and only a press of the reader's
//! asks for it. This knows drawings, and no films: `build.rs` lists every drawing with its size and
//! SHA-256, from the drawings themselves, and the interface says which of them a film is made of
//! beyond what came with the app (`src/film/kept.ts`). So a film that is added needs no step
//! here. A drawing that does not match its checksum is not kept. A drawing's address carries the
//! start of its checksum, so a film that is drawn anew has new addresses. An app from before then
//! finds nothing at the old ones, and says that the film needs a newer Sinai.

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

/// Every drawing of every film, as `build.rs` lists them.
const DRAWINGS: &str = include_str!(concat!(env!("OUT_DIR"), "/film_drawings.json"));

/// A drawing as the list names it.
#[derive(Deserialize)]
struct Listed {
    /// As a film names it, with its folder: `jonah-1/19-belly`.
    art: String,
    size: u64,
    sha256: String,
}

/// What each film is made of beyond what came with the app, as the interface says it: its
/// drawings, by the film's folder.
pub type Made = BTreeMap<String, Vec<String>>;

/// Kept for as long as the app runs: the list is read once, at the start.
fn kept(text: String) -> &'static str {
    Box::leak(text.into_boxed_str())
}

/// Every drawing by its name, as it is fetched and saved.
fn drawings(list: &str, site: &str) -> HashMap<String, RemoteFile> {
    let listed: Vec<Listed> = serde_json::from_str(list).unwrap_or_default();
    listed
        .into_iter()
        .map(|Listed { art, size, sha256 }| {
            let file = RemoteFile {
                name: kept(format!("{}.webp", art.replace('/', "_"))),
                url: kept(format!(
                    "{site}films/{art}.{}.webp",
                    sha256.get(..12).unwrap_or_default()
                )),
                size,
                sha256: Some(kept(sha256)),
            };
            (art, file)
        })
        .collect()
}

/// A name that is a folder's or a file's and nothing more, so it leads nowhere else.
fn plain(name: &str) -> bool {
    !name.is_empty()
        && name
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// A film that is fetched, as the interface sees it.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct FilmStatus {
    /// The film's folder: `jonah-1`.
    id: String,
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
    /// Every drawing there is, by its name: `jonah-1/19-belly`.
    drawings: HashMap<String, RemoteFile>,
    /// The films being fetched, each with its cancel flag.
    fetching: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl Films {
    /// The films in `home/films`, where `home` is where what Sinai fetches is kept.
    pub fn new(home: Option<&Path>) -> Self {
        Self::listed(home.map(|folder| folder.join(FOLDER)), DRAWINGS, SITE)
    }

    fn listed(folder: Option<PathBuf>, list: &str, site: &str) -> Self {
        Self {
            folder,
            drawings: drawings(list, site),
            fetching: Mutex::new(HashMap::new()),
        }
    }

    fn folder(&self) -> Result<&Path, String> {
        self.folder
            .as_deref()
            .ok_or_else(|| "The folder for films could not be found.".to_owned())
    }

    /// The files of film `id`, made of the drawings `arts`. The interface names both, so only a
    /// film by a plain name is taken, and only drawings the build listed.
    fn files(&self, id: &str, arts: &[String]) -> Result<Vec<RemoteFile>, String> {
        if !plain(id) || arts.is_empty() {
            return Err(format!("There is no film {id} to fetch."));
        }
        // Saved side by side: none twice.
        let mut arts: Vec<&String> = arts.iter().collect();
        arts.sort_unstable();
        arts.dedup();
        arts.into_iter()
            .map(|art| {
                self.drawings
                    .get(art)
                    .copied()
                    .ok_or_else(|| format!("The film {id} has no drawing {art}."))
            })
            .collect()
    }

    /// Every film of `made` that can be fetched, and whether it is on this device.
    pub fn statuses(&self, made: &Made) -> Vec<FilmStatus> {
        made.iter()
            .filter_map(|(id, arts)| {
                let files = self.files(id, arts).ok()?;
                Some(FilmStatus {
                    id: id.clone(),
                    size: files.iter().map(|file| file.size).sum(),
                    kept: self
                        .folder
                        .as_deref()
                        .is_some_and(|folder| download::installed(folder, id, &files)),
                })
            })
            .collect()
    }

    /// Fetches film `id`, the drawings `arts`, reporting progress as it goes. One fetch of a film
    /// at a time.
    pub fn fetch(
        &self,
        id: &str,
        arts: &[String],
        fetch: &dyn Fetch,
        progress: &mut dyn FnMut(Progress),
    ) -> Result<(), Problem> {
        let files = self.files(id, arts)?;
        let folder = self.folder()?;
        let cancel = {
            let mut fetching = lock(&self.fetching);
            if fetching.contains_key(id) {
                return Err("That film is already being fetched.".to_owned().into());
            }
            let cancel = Arc::new(AtomicBool::new(false));
            fetching.insert(id.to_owned(), Arc::clone(&cancel));
            cancel
        };
        let done = std::fs::create_dir_all(folder)
            .map_err(|error| Failure::Disk(error.to_string()))
            .and_then(|()| {
                download::install(
                    folder,
                    id,
                    &files,
                    fetch,
                    &cancel,
                    &mut |received, total| progress(Progress { received, total }),
                )
            });
        lock(&self.fetching).remove(id);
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
        let file = self
            .drawings
            .get(art)
            .filter(|_| plain(id))
            .ok_or_else(|| format!("The film {id} has no drawing {art}."))?;
        std::fs::read(download::pack_folder(self.folder()?, id).join(file.name))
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

    use super::{FilmStatus, Films, Made, Problem};
    use crate::apart;
    use crate::download::{Https, Progress};

    /// The films that are fetched, each made of what `films` says, and which are on this device.
    #[tauri::command]
    pub async fn kept_films(app: AppHandle, films: Made) -> Result<Vec<FilmStatus>, String> {
        apart(app, move |kept: &Films| Ok(kept.statuses(&films))).await
    }

    /// Fetches film `id` of `films`, sending progress on `progress`.
    #[tauri::command]
    pub async fn fetch_film(
        app: AppHandle,
        id: String,
        films: Made,
        progress: Channel<Progress>,
    ) -> Result<Vec<FilmStatus>, Problem> {
        apart(app, move |kept: &Films| {
            let arts = films.get(&id).map_or(&[][..], Vec::as_slice);
            kept.fetch(&id, arts, &Https::new(), &mut |step| {
                // The window may have gone; the fetching goes on regardless.
                let _ = progress.send(step);
            })?;
            Ok(kept.statuses(&films))
        })
        .await
    }

    #[tauri::command]
    pub fn cancel_film_fetch(films: State<'_, Films>, id: &str) {
        films.cancel(id);
    }

    /// Takes the fetched films off this device.
    #[tauri::command]
    pub async fn remove_films(app: AppHandle, films: Made) -> Result<Vec<FilmStatus>, String> {
        apart(app, move |kept: &Films| {
            kept.remove()?;
            Ok(kept.statuses(&films))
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
    const FILM: &str = "made-up";
    const FIRST: &[u8] = b"the first drawing";
    const SECOND: &[u8] = b"the second, of another film's folder";

    /// The drawings as the build lists them: two, in two films' folders.
    fn list() -> String {
        let listed = |art: &str, bytes: &[u8]| serde_json::json!({ "art": art, "size": bytes.len(), "sha256": hex(&Sha256::digest(bytes)) });
        serde_json::json!([
            listed("made-up/01-first", FIRST),
            listed("jonah-1/19-belly", SECOND)
        ])
        .to_string()
    }

    /// A film this was never told of, as the interface says it is made: of a drawing of its own
    /// and one out of another film's folder.
    fn arts() -> Vec<String> {
        vec!["made-up/01-first".to_owned(), "jonah-1/19-belly".to_owned()]
    }

    fn made() -> Made {
        Made::from([(FILM.to_owned(), arts())])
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
                (at("made-up/01-first", FIRST), first),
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
            films.statuses(&made()),
            [FilmStatus {
                id: FILM.to_owned(),
                size: total,
                kept: false
            }]
        );
        assert!(films.drawing(FILM, "made-up/01-first").is_err());

        let mut steps = Vec::new();
        films
            .fetch(FILM, &arts(), &Site::with(FIRST, SECOND), &mut |step| {
                steps.push((step.received, step.total));
            })
            .unwrap();
        assert_eq!(steps.last(), Some(&(total, total)));
        assert!(films.statuses(&made())[0].kept);
        assert_eq!(films.drawing(FILM, "made-up/01-first").unwrap(), FIRST);
        assert_eq!(films.drawing(FILM, "jonah-1/19-belly").unwrap(), SECOND);
        // Only what the build listed is ever read, and only out of a film's own folder.
        assert!(films.drawing(FILM, "../../notes.sqlite").is_err());
        assert!(films.drawing("..", "made-up/01-first").is_err());
        assert!(films.drawing("genesis-1", "made-up/01-first").is_err());

        // Kept: another start finds it, with no network.
        let again = self::films(home.path());
        assert!(again.statuses(&made())[0].kept);
        assert!(again.fetch("nothing", &[], &Offline, &mut |_| {}).is_err());
    }

    /// The interface says what a film is called and made of: nothing of that leads out of the
    /// films' folder, or to a drawing the build did not list.
    #[test]
    fn only_a_plainly_named_film_of_listed_drawings_is_fetched() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        let site = Site::with(FIRST, SECOND);
        for id in ["../elsewhere", "", "a/b", "Made-Up", "made up"] {
            assert!(
                films.fetch(id, &arts(), &site, &mut |_| {}).is_err(),
                "{id}"
            );
            assert!(films.drawing(id, "made-up/01-first").is_err(), "{id}");
        }
        let unknown = vec!["made-up/02-unlisted".to_owned()];
        assert!(films.fetch(FILM, &unknown, &site, &mut |_| {}).is_err());
        assert!(films.fetch(FILM, &[], &site, &mut |_| {}).is_err());
        assert!(!home.path().join("elsewhere").exists());
        assert!(!home.path().join(FOLDER).exists());
        // Such a film is not offered as one to fetch either.
        let asked = Made::from([
            ("../elsewhere".to_owned(), arts()),
            ("unlisted".to_owned(), unknown),
            ("empty".to_owned(), Vec::new()),
        ]);
        assert_eq!(films.statuses(&asked), []);

        // A drawing named twice is fetched once.
        let twice = [arts(), arts()].concat();
        let mut last = (0, 0);
        films
            .fetch(FILM, &twice, &site, &mut |step| {
                last = (step.received, step.total);
            })
            .unwrap();
        assert_eq!(last.1, (FIRST.len() + SECOND.len()) as u64);
    }

    #[test]
    fn a_drawing_that_does_not_match_its_checksum_is_not_kept_and_asks_for_a_newer_sinai() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        // The site has another drawing where the second was.
        let failed = films
            .fetch(
                FILM,
                &arts(),
                &Site::with(FIRST, b"drawn anew"),
                &mut |_| {},
            )
            .unwrap_err();
        assert!(failed.message.contains("needs a newer Sinai"), "{failed:?}");
        assert!(!failed.again);
        assert!(!films.statuses(&made())[0].kept);
        // Nothing half-made is left, not even the drawing that did match.
        assert_eq!(
            std::fs::read_dir(home.path().join(FOLDER)).unwrap().count(),
            0
        );

        // Nor where the site no longer has the drawing at all.
        let gone = films
            .fetch(FILM, &arts(), &Site(Vec::new()), &mut |_| {})
            .unwrap_err();
        assert_eq!(gone, failed);
    }

    #[test]
    fn without_a_connection_it_says_so_and_can_be_tried_again() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        let failed = films
            .fetch(FILM, &arts(), &Offline, &mut |_| {})
            .unwrap_err();
        assert!(failed.message.starts_with("No connection"), "{failed:?}");
        assert!(failed.again);
        assert!(!films.statuses(&made())[0].kept);

        // The same film, once there is a connection.
        films
            .fetch(FILM, &arts(), &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();
        assert!(films.statuses(&made())[0].kept);
    }

    #[test]
    fn removed_films_are_gone_and_can_be_fetched_again() {
        let home = tempfile::tempdir().unwrap();
        let films = films(home.path());
        // Nothing to remove is no failure.
        films.remove().unwrap();
        films
            .fetch(FILM, &arts(), &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();

        films.remove().unwrap();
        assert!(!films.statuses(&made())[0].kept);
        assert!(films.drawing(FILM, "made-up/01-first").is_err());
        assert!(!home.path().join(FOLDER).exists());

        films
            .fetch(FILM, &arts(), &Site::with(FIRST, SECOND), &mut |_| {})
            .unwrap();
        assert!(films.statuses(&made())[0].kept);
    }

    #[test]
    fn without_a_data_folder_nothing_is_fetched() {
        let films = Films::listed(None, &list(), SITE);
        assert!(!films.statuses(&made())[0].kept);
        assert!(
            films
                .fetch(FILM, &arts(), &Site::with(FIRST, SECOND), &mut |_| {})
                .is_err()
        );
    }

    /// Every drawing in a film's folder, by its name.
    fn drawn() -> Vec<(String, PathBuf)> {
        let folders = |path: &Path| -> Vec<PathBuf> {
            std::fs::read_dir(path)
                .unwrap()
                .map(|entry| entry.unwrap().path())
                .collect()
        };
        let name = |path: &Path| path.file_stem().unwrap().to_str().unwrap().to_owned();
        folders(Path::new("../src/film/art"))
            .into_iter()
            .filter(|folder| folder.is_dir())
            .flat_map(|folder| {
                folders(&folder)
                    .into_iter()
                    .filter(|file| file.extension().is_some_and(|ending| ending == "webp"))
                    .map(move |file| (format!("{}/{}", name(&folder), name(&file)), file))
            })
            .collect()
    }

    /// The list the app carries is the drawings themselves: whatever film is in the folder is in
    /// it, with no step of anyone's, each drawing under Sinai's own site by a plain name, with its
    /// size and its whole checksum as they are now.
    #[test]
    fn every_drawing_of_every_film_is_listed_as_it_is_with_an_address_on_sinais_site() {
        let films = Films::new(None);
        let drawn = drawn();
        assert!(drawn.len() >= 300, "{}", drawn.len());
        assert_eq!(films.drawings.len(), drawn.len());
        for (art, path) in drawn {
            let file = films.drawings.get(&art).expect(&art);
            let (folder, name) = art.split_once('/').unwrap();
            assert!(plain(folder) && plain(name), "{art}");
            let bytes = std::fs::read(path).unwrap();
            let sum = hex(&Sha256::digest(&bytes));
            assert_eq!(file.sha256, Some(sum.as_str()), "{art}");
            assert_eq!(file.size, bytes.len() as u64, "{art}");
            assert_eq!(
                file.url,
                format!(
                    "https://www.sinaibible.com/read/films/{art}.{}.webp",
                    &sum[..12]
                )
            );
            assert_eq!(file.name, format!("{folder}_{name}.webp"));
        }
    }

    /// The list the app carries against the site itself, fetched as the app fetches: every
    /// drawing comes, matches and is kept. Run by hand before a release with a new film, once the
    /// web build is online: `cargo test -p bible-desktop the_site -- --ignored`. `SINAI_FILMS_SITE`
    /// names another place, as a web build served on this computer
    /// (`http://localhost:8765/read/`).
    #[test]
    #[ignore = "fetches every film's drawings from Sinai's site"]
    fn the_site_has_every_drawing_as_the_app_expects_it() {
        let site = std::env::var("SINAI_FILMS_SITE").unwrap_or_else(|_| super::SITE.to_owned());
        let home = tempfile::tempdir().unwrap();
        let films = Films::listed(Some(home.path().join(FOLDER)), DRAWINGS, &site);
        // A folder at a time, as a film of all that is in it.
        let mut made = Made::new();
        for art in films.drawings.keys() {
            let (folder, _) = art.split_once('/').unwrap();
            made.entry(folder.to_owned()).or_default().push(art.clone());
        }
        let fetch = crate::download::Https::new();
        for (id, arts) in &made {
            films.fetch(id, arts, &fetch, &mut |_| {}).unwrap();
        }
        assert!(films.statuses(&made).iter().all(|film| film.kept));
    }
}
