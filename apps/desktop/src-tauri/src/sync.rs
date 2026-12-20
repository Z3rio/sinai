//! The network side of sync: talks to the reader's sync server over HTTPS.
//!
//! The app makes no network requests until the reader turns sync on. The records are sealed by
//! `bible_core::sync` before they get here; this module only carries them.

use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use bible_core::notes::Notebook;
use bible_core::sync::{Keys, Page, Sealed, Transport};
use bible_core::{Error, Result};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

/// The protocol version this build speaks.
const VERSION: u32 = 1;

/// A sync server, reached over HTTP.
pub struct Http {
    agent: ureq::Agent,
    base: String,
    space: String,
    authorization: String,
}

impl Http {
    /// The server at `base` (an address from [`address`]), for the space the keys open.
    pub fn new(base: &str, keys: &Keys) -> Self {
        Self {
            agent: agent(),
            base: base.to_owned(),
            space: keys.space().to_owned(),
            authorization: format!("Bearer {}", keys.password()),
        }
    }
}

impl Transport for Http {
    fn pull(&mut self, after: Option<&str>) -> Result<Page> {
        let mut request = self
            .agent
            .get(format!("{}/api/v1/records", self.base))
            .header("Sinai-Space", &self.space)
            .header("Authorization", &self.authorization);
        if let Some(after) = after {
            request = request.query("after", after);
        }
        answer(request.call())
    }

    fn push(&mut self, records: &[Sealed]) -> Result<()> {
        #[derive(Serialize)]
        struct Push<'a> {
            records: &'a [Sealed],
        }
        let response = self
            .agent
            .post(format!("{}/api/v1/records", self.base))
            .header("Sinai-Space", &self.space)
            .header("Authorization", &self.authorization)
            .send_json(Push { records });
        answer::<serde::de::IgnoredAny>(response).map(|_| ())
    }
}

fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .http_status_as_error(false)
        .timeout_global(Some(Duration::from_secs(30)))
        .user_agent("Sinai")
        .build()
        .into()
}

/// The body of a successful answer, or the server's own words about what went wrong.
fn answer<T: DeserializeOwned>(
    sent: std::result::Result<ureq::http::Response<ureq::Body>, ureq::Error>,
) -> Result<T> {
    #[derive(Deserialize)]
    struct Problem {
        error: String,
    }
    let mut response = sent.map_err(|error| match error {
        ureq::Error::Timeout(_) => Error::Sync("the sync server took too long to answer".into()),
        other => Error::Sync(format!("the sync server could not be reached ({other})")),
    })?;
    let status = response.status();
    let body = response.body_mut();
    if status.is_success() {
        return body
            .read_json()
            .map_err(|_| Error::Sync("the sync server sent something unexpected".into()));
    }
    let message = body.read_json::<Problem>().map_or_else(
        |_| format!("the sync server answered {status}"),
        |p| p.error,
    );
    Err(Error::Sync(message))
}

/// Tidies the address a reader typed: `https://` is added when missing and a trailing slash
/// dropped. Plain `http` is only for a server on this machine.
pub fn address(typed: &str) -> std::result::Result<String, String> {
    let trimmed = typed.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("Enter the address of your sync server.".into());
    }
    let address = if trimmed.contains("://") {
        trimmed.to_owned()
    } else {
        format!("https://{trimmed}")
    };
    if let Some(rest) = address.strip_prefix("http://") {
        let local = ["localhost", "127.0.0.1", "[::1]"]
            .iter()
            .any(|host| rest == *host || rest.starts_with(&format!("{host}:")));
        if !local {
            return Err("Use an https:// address, so nothing travels unprotected.".into());
        }
    } else if !address.starts_with("https://") {
        return Err("That is not a web address.".into());
    }
    Ok(address)
}

/// Checks that a Sinai sync server answers at `address`, speaking this version.
pub fn check(address: &str) -> std::result::Result<(), String> {
    #[derive(Deserialize)]
    struct Health {
        ok: bool,
        version: u32,
    }
    let health = answer::<Health>(agent().get(format!("{address}/api/v1/health")).call())
        .map_err(|_| format!("No Sinai sync server answered at {address}."))?;
    if !health.ok {
        return Err(format!(
            "The sync server at {address} is not working right now."
        ));
    }
    if health.version != VERSION {
        return Err(format!(
            "The sync server at {address} speaks version {} and this app version {VERSION}.",
            health.version
        ));
    }
    Ok(())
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
    pub fn notebook(&self) -> std::result::Result<MutexGuard<'_, Option<Notebook>>, String> {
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

    use bible_core::notes::{Colour, NoteDraft};
    use bible_core::sync::{Setup, SyncKey, sync};

    use super::*;

    /// Two notebooks sync through a running server: `pnpm --filter sync dev`, then
    /// `SINAI_SYNC_TEST_SERVER=http://localhost:8787 cargo test -p bible-desktop -- --ignored`.
    #[test]
    #[ignore = "needs a running sync server, named in SINAI_SYNC_TEST_SERVER"]
    fn two_notebooks_sync_through_a_real_server() {
        let server = address(&std::env::var("SINAI_SYNC_TEST_SERVER").unwrap()).unwrap();
        check(&server).unwrap();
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
        let sent = sync(&mut desk, &keys, &mut Http::new(&server, &keys), 100).unwrap();
        assert_eq!(sent.sent, 7);

        let got = sync(&mut phone, &keys, &mut Http::new(&server, &keys), 101).unwrap();
        assert_eq!((got.received, got.changed), (7, 7));
        assert_eq!(phone.note(&written.id).unwrap(), Some(written.clone()));
        assert_eq!(phone.highlights("PSA", 23).unwrap().len(), 6);

        phone.delete_note(&written.id, 20).unwrap();
        sync(&mut phone, &keys, &mut Http::new(&server, &keys), 102).unwrap();
        let back = sync(&mut desk, &keys, &mut Http::new(&server, &keys), 103).unwrap();
        assert_eq!(back.changed, 1);
        assert_eq!(desk.note(&written.id).unwrap(), None);

        // Another key is another space: the server lets nobody else in, and it is empty.
        let stranger = SyncKey::generate().unwrap().keys();
        let page = Http::new(&server, &stranger).pull(None).unwrap();
        assert!(page.records.is_empty());
    }

    #[test]
    fn a_typed_address_is_tidied_and_must_be_safe() {
        assert_eq!(
            address(" sinai-sync.vercel.app/ ").as_deref(),
            Ok("https://sinai-sync.vercel.app")
        );
        assert_eq!(
            address("http://localhost:8787").as_deref(),
            Ok("http://localhost:8787")
        );
        assert!(address("http://example.com").is_err());
        assert!(address("http://localhost.example.com").is_err());
        assert!(address("ftp://example.com").is_err());
        assert!(address("  ").is_err());
    }
}
