//! Syncing with the reader's own server ([docs/sync.md](../../../docs/sync.md)): the protocol,
//! the same on a computer, a phone and the web. The shell sends the requests ([`Requests`]):
//! over HTTPS of its own on a computer or phone, with the browser's in a worker.
//!
//! The records are sealed by `bible_core::sync` before they get here; this only carries them.

use bible_core::notes::Notebook;
use bible_core::sync::{Keys, Page, Report, Sealed, Setup, SyncKey, Transport};
use bible_core::{Error, Result};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

use crate::Notes;
use crate::answers::{SyncStatus, status, stop_sync};

/// The protocol version this build speaks.
pub const VERSION: u32 = 1;

/// One request to the server, with `body` as JSON.
pub struct Request {
    /// `GET`, `POST` or `DELETE`.
    pub method: &'static str,
    pub url: String,
    pub headers: Vec<(&'static str, String)>,
    pub body: Option<String>,
}

/// What the shell sends requests with.
pub trait Requests {
    /// The status and body of the answer, or, when none came, why, as the end of a sentence
    /// (`the sync server took too long to answer`).
    fn send(&mut self, request: Request) -> std::result::Result<(u16, String), String>;
}

/// A sync server, reached through `requests`.
pub struct Server<R> {
    requests: R,
    base: String,
    space: String,
    authorization: String,
}

impl<R: Requests> Server<R> {
    /// The server at `base` (an address from [`address`]), for the space the keys open.
    pub fn new(requests: R, base: &str, keys: &Keys) -> Self {
        Self {
            requests,
            base: base.to_owned(),
            space: keys.space().to_owned(),
            authorization: format!("Bearer {}", keys.password()),
        }
    }

    fn headers(&self) -> Vec<(&'static str, String)> {
        vec![
            ("Sinai-Space", self.space.clone()),
            ("Authorization", self.authorization.clone()),
        ]
    }

    /// Deletes everything the server keeps for the space, for good. A device that still syncs
    /// with it is told so by the server.
    ///
    /// # Errors
    ///
    /// When the server cannot be reached or refuses, or is from before it could delete.
    pub fn delete(&mut self) -> Result<()> {
        #[derive(Deserialize)]
        struct Done {
            ok: bool,
        }
        let headers = self.headers();
        let sent = self.requests.send(Request {
            method: "DELETE",
            url: format!("{}/api/v1/records", self.base),
            headers,
            body: None,
        });
        if matches!(sent, Ok((405, _))) {
            return Err(Error::Sync(
                "this sync server is too old to delete what it keeps: put its newest version online first".into(),
            ));
        }
        if answer::<Done>(sent)?.ok {
            Ok(())
        } else {
            Err(Error::Sync("the sync server did not delete it".into()))
        }
    }
}

impl<R: Requests> Transport for Server<R> {
    fn pull(&mut self, after: Option<&str>) -> Result<Page> {
        let mut url = format!("{}/api/v1/records", self.base);
        if let Some(after) = after {
            url.push_str("?after=");
            url.push_str(&query_value(after));
        }
        let headers = self.headers();
        answer(self.requests.send(Request {
            method: "GET",
            url,
            headers,
            body: None,
        }))
    }

    fn push(&mut self, records: &[Sealed]) -> Result<()> {
        #[derive(Serialize)]
        struct Push<'a> {
            records: &'a [Sealed],
        }
        let body = serde_json::to_string(&Push { records })
            .map_err(|error| Error::Sync(error.to_string()))?;
        let headers = self.headers();
        let sent = self.requests.send(Request {
            method: "POST",
            url: format!("{}/api/v1/records", self.base),
            headers,
            body: Some(body),
        });
        answer::<serde::de::IgnoredAny>(sent).map(|_| ())
    }
}

/// A value for a query string, its unsafe characters escaped. A cursor is the server's own.
fn query_value(value: &str) -> String {
    value
        .bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                char::from(byte).to_string()
            }
            other => format!("%{other:02X}"),
        })
        .collect()
}

/// The body of a successful answer, or the server's own words about what went wrong.
fn answer<T: DeserializeOwned>(sent: std::result::Result<(u16, String), String>) -> Result<T> {
    #[derive(Deserialize)]
    struct Problem {
        error: String,
    }
    let (status, body) = sent.map_err(Error::Sync)?;
    if (200..300).contains(&status) {
        return serde_json::from_str(&body)
            .map_err(|_| Error::Sync("the sync server sent something unexpected".into()));
    }
    let message = serde_json::from_str::<Problem>(&body).map_or_else(
        |_| format!("the sync server answered {status}"),
        |problem| problem.error,
    );
    Err(Error::Sync(message))
}

/// Tidies the address a reader typed: `https://` is added when missing and a trailing slash
/// dropped. Plain `http` is only for a server on this machine.
///
/// # Errors
///
/// When it is empty, or not an `https` address (or `http` on this machine).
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
///
/// # Errors
///
/// When none answers there, or one that is not working or speaks another version.
pub fn check(requests: &mut impl Requests, address: &str) -> std::result::Result<(), String> {
    #[derive(Deserialize)]
    struct Health {
        ok: bool,
        version: u32,
    }
    let health = answer::<Health>(requests.send(Request {
        method: "GET",
        url: format!("{address}/api/v1/health"),
        headers: Vec::new(),
        body: None,
    }))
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

/// Starts syncing with the server the reader typed: with a new key, or with the key of another
/// device. Nothing is sent but a look at whether the server is there.
///
/// # Errors
///
/// When the address or key is wrong, no server answers, or the notebook cannot be written.
pub fn start_sync(
    notes: &Notes,
    mut requests: impl Requests,
    server: &str,
    key: Option<&str>,
) -> std::result::Result<SyncStatus, String> {
    let server = address(server)?;
    let key = match key {
        Some(key) => SyncKey::parse(key).map_err(|_| {
            "That is not a sync key. It has 32 letters and digits, in groups of four.".to_owned()
        })?,
        None => SyncKey::generate().map_err(|error| error.to_string())?,
    };
    check(&mut requests, &server)?;
    notes
        .notebook()?
        .set_sync_setup(Some(&Setup { server, key }))
        .map_err(|error| error.to_string())?;
    status(notes)
}

/// Deletes what the server keeps, and stops syncing. The notes stay here, and on every other
/// device.
///
/// # Errors
///
/// When sync is off, or the server cannot be reached or refuses, in a sentence to show. Sync
/// then goes on as before.
pub fn delete_synced(
    notes: &Notes,
    requests: impl Requests,
) -> std::result::Result<SyncStatus, String> {
    // The notebook is let go while the server is asked, so the reader can write.
    let setup = notes
        .notebook()?
        .sync_setup()
        .map_err(|error| error.to_string())?
        .ok_or("Sync is off.")?;
    Server::new(requests, &setup.server, &setup.key.keys())
        .delete()
        .map_err(|error| sentence(&error))?;
    stop_sync(notes)
}

/// What a sync did, and how things stand after it.
#[derive(Serialize)]
pub struct Synced {
    pub report: Report,
    pub status: SyncStatus,
}

/// Syncs `notebook` with its server, at `now`.
///
/// # Errors
///
/// When sync is off, or the server cannot be reached or refuses, in a sentence to show.
pub fn sync(
    notebook: &mut Notebook,
    requests: impl Requests,
    now: i64,
) -> std::result::Result<Report, String> {
    let setup = notebook
        .sync_setup()
        .map_err(|error| error.to_string())?
        .ok_or("Sync is off.")?;
    let keys = setup.key.keys();
    let mut server = Server::new(requests, &setup.server, &keys);
    bible_core::sync::sync(notebook, &keys, &mut server, now).map_err(|error| sentence(&error))
}

/// What went wrong, as a sentence to show the reader.
fn sentence(error: &Error) -> String {
    let text = error.to_string();
    let text = text.strip_prefix("sync failed: ").unwrap_or(&text);
    let mut chars = text.chars();
    chars.next().map_or_else(String::new, |first| {
        format!(
            "{}{}.",
            first.to_uppercase(),
            chars.as_str().trim_end_matches('.')
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;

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

    /// Answers every request with the same status and body, and keeps what was asked.
    struct Answering(u16, &'static str, Vec<Request>);

    impl Requests for &mut Answering {
        fn send(&mut self, request: Request) -> std::result::Result<(u16, String), String> {
            self.2.push(request);
            Ok((self.0, self.1.to_owned()))
        }
    }

    #[test]
    fn requests_carry_the_space_and_the_servers_own_words_come_back() {
        let keys = SyncKey::generate().unwrap().keys();
        let mut asked = Answering(401, r#"{"error":"Wrong password for this space."}"#, vec![]);
        let refused = Server::new(&mut asked, "https://sync.example", &keys).pull(Some("1.a&b"));
        assert_eq!(
            refused.unwrap_err().to_string(),
            "sync failed: Wrong password for this space."
        );
        let request = &asked.2[0];
        assert_eq!(
            request.url,
            "https://sync.example/api/v1/records?after=1.a%26b"
        );
        assert!(
            request
                .headers
                .iter()
                .any(|(name, value)| *name == "Sinai-Space" && value == keys.space())
        );

        let mut asked = Answering(200, r#"{"ok":true}"#, vec![]);
        Server::new(&mut asked, "https://sync.example", &keys)
            .delete()
            .unwrap();
        let request = &asked.2[0];
        assert_eq!(
            (request.method, request.url.as_str()),
            ("DELETE", "https://sync.example/api/v1/records")
        );
        // Only a server that says it did has done it: not one that is too old, nor one that took
        // it for another request.
        for (status, body) in [
            (405, ""),
            (200, r#"{"records":[],"cursor":"","more":false}"#),
        ] {
            let mut asked = Answering(status, body, vec![]);
            let failed = Server::new(&mut asked, "https://sync.example", &keys).delete();
            assert!(failed.is_err());
        }

        let mut asked = Answering(200, r#"{"ok":true,"version":2}"#, vec![]);
        let other = check(&mut &mut asked, "https://sync.example").unwrap_err();
        assert!(other.contains("speaks version 2"));
    }
}
