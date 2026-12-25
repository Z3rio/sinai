//! The network side of sync: talks to the reader's sync server over HTTPS.
//!
//! The app makes no network requests until the reader turns sync on. The records are sealed by
//! `bible_core::sync` before they get here; this module only carries them.

use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use bible_core::notes::Notebook;
use bible_service::sync::{Request, Requests};

/// Sends sync's requests over HTTPS.
pub struct Https(ureq::Agent);

impl Https {
    pub fn new() -> Self {
        Self(
            ureq::Agent::config_builder()
                .http_status_as_error(false)
                .timeout_global(Some(Duration::from_secs(30)))
                .user_agent("Sinai")
                .build()
                .into(),
        )
    }
}

impl Requests for Https {
    fn send(&mut self, request: Request) -> Result<(u16, String), String> {
        let sent = match request.body {
            None => {
                let mut bare = if request.method == "DELETE" {
                    self.0.delete(&request.url)
                } else {
                    self.0.get(&request.url)
                };
                for (name, value) in &request.headers {
                    bare = bare.header(*name, value);
                }
                bare.call()
            }
            Some(body) => {
                let mut post = self.0.post(&request.url);
                for (name, value) in &request.headers {
                    post = post.header(*name, value);
                }
                post.header("Content-Type", "application/json").send(body)
            }
        };
        let mut response = sent.map_err(|error| match error {
            ureq::Error::Timeout(_) => "the sync server took too long to answer".to_owned(),
            other => format!("the sync server could not be reached ({other})"),
        })?;
        let status = response.status().as_u16();
        let body = response
            .body_mut()
            .read_to_string()
            .map_err(|error| format!("the sync server's answer could not be read ({error})"))?;
        Ok((status, body))
    }
}

/// The notebook as sync sees it: a connection of its own to the same file, so the network
/// never holds up the reader's writing.
pub struct Syncing {
    path: Option<PathBuf>,
    notebook: Mutex<Option<Notebook>>,
}

impl Syncing {
    pub fn new(path: Option<PathBuf>) -> Self {
        Self {
            path,
            notebook: Mutex::new(None),
        }
    }

    /// The notebook for syncing, opened on first use. Only one sync runs at a time: a second
    /// one waits here for the first.
    pub fn notebook(&self) -> Result<MutexGuard<'_, Option<Notebook>>, String> {
        let mut guard = self
            .notebook
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if guard.is_none() {
            let path = self
                .path
                .as_ref()
                .ok_or("Your notes could not be opened, so there is nothing to sync.")?;
            *guard = Some(Notebook::open(path).map_err(|error| error.to_string())?);
        }
        Ok(guard)
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use bible_core::notes::{Colour, NoteDraft, Passage};
    use bible_core::sync::{Setup, SyncKey, Transport, sync};
    use bible_service::sync::{Server, address, check};

    use super::*;

    /// Two notebooks sync through a running server: `pnpm --filter sync dev`, then
    /// `SINAI_SYNC_TEST_SERVER=http://localhost:8787 cargo test -p bible-desktop -- --ignored`.
    #[test]
    #[ignore = "needs a running sync server, named in SINAI_SYNC_TEST_SERVER"]
    fn two_notebooks_sync_through_a_real_server() {
        let server = address(&std::env::var("SINAI_SYNC_TEST_SERVER").unwrap()).unwrap();
        check(&mut Https::new(), &server).unwrap();
        let key = SyncKey::generate().unwrap();
        let keys = key.keys();
        let setup = Setup {
            server: server.clone(),
            key,
        };
        let device = || {
            let mut notebook = Notebook::in_memory().unwrap();
            notebook.set_sync_setup(Some(&setup)).unwrap();
            notebook
        };
        let (mut desk, mut phone) = (device(), device());

        let written = desk
            .save_note(
                NoteDraft {
                    id: None,
                    title: Some("Shepherd".into()),
                    body: "The LORD is my shepherd".into(),
                    passage: None,
                },
                10,
            )
            .unwrap();
        desk.set_highlight("PSA", 23, 1..=6, Some(Colour::Green), 11)
            .unwrap();
        let psalm = Passage {
            book: "PSA".into(),
            chapter: 23,
            verse: 1,
            end_chapter: 23,
            end_verse: 2,
        };
        desk.add_by_heart(&psalm, "2026-12-25", 12).unwrap();
        let prayer = desk.add_prayer("For the family", Some(&psalm), 13).unwrap();
        let sent = sync(
            &mut desk,
            &keys,
            &mut Server::new(Https::new(), &server, &keys),
            100,
        )
        .unwrap();
        assert_eq!(sent.sent, 9);

        let got = sync(
            &mut phone,
            &keys,
            &mut Server::new(Https::new(), &server, &keys),
            101,
        )
        .unwrap();
        assert_eq!((got.received, got.changed), (9, 9));
        assert_eq!(phone.note(&written.id).unwrap(), Some(written.clone()));
        assert_eq!(phone.highlights("PSA", 23).unwrap().len(), 6);
        assert_eq!(phone.by_heart().unwrap()[0].passage, psalm);
        assert_eq!(phone.prayers().unwrap(), [prayer]);

        phone.delete_note(&written.id, 20).unwrap();
        sync(
            &mut phone,
            &keys,
            &mut Server::new(Https::new(), &server, &keys),
            102,
        )
        .unwrap();
        let back = sync(
            &mut desk,
            &keys,
            &mut Server::new(Https::new(), &server, &keys),
            103,
        )
        .unwrap();
        assert_eq!(back.changed, 1);
        assert_eq!(desk.note(&written.id).unwrap(), None);

        // Another key is another space: the server lets nobody else in, and it is empty.
        let stranger = SyncKey::generate().unwrap().keys();
        let page = Server::new(Https::new(), &server, &stranger)
            .pull(None)
            .unwrap();
        assert!(page.records.is_empty());

        // Deleted from one device, it is gone for the other too, which is told and sends nothing.
        Server::new(Https::new(), &server, &keys).delete().unwrap();
        desk.set_highlight("PSA", 23, 1..=1, None, 30).unwrap();
        let told = sync(
            &mut desk,
            &keys,
            &mut Server::new(Https::new(), &server, &keys),
            104,
        )
        .unwrap_err();
        assert!(told.to_string().contains("was deleted"), "{told}");
        assert_eq!(desk.highlights("PSA", 23).unwrap().len(), 5);
    }
}
