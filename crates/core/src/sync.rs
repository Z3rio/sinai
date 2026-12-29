//! Syncing a [`Notebook`] between devices through a server that cannot read it.
//!
//! Every note, highlighted verse, mark, verse learnt by heart, prayer and the reading plan
//! travels as a sealed record, encrypted on the device with a key derived from the reader's
//! [`SyncKey`]. The server only stores records and hands them out
//! in order; devices decide what wins. The protocol is written down in `docs/sync.md`.
//!
//! This module does no networking itself. A [`Transport`] does, so each platform can talk to
//! the server its own way.

use std::cmp::Ordering;

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use rusqlite::{Connection, OptionalExtension, Transaction, params};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

use crate::by_heart::{ByHeart, SELECT_BY_HEART, by_heart_from_row};
use crate::notes::{Notebook, Passage};
use crate::prayers::{SELECT_PRAYER, prayer_from_row};
use crate::{Error, Result};

/// The version of the sealed format and of the records inside.
const SEALED: u8 = 1;
const RECORD: u8 = 1;
/// Records in one push, as the server takes them.
const BATCH: usize = 500;
/// Bytes of sealed data in one push, well under what a hosted function accepts.
const BATCH_BYTES: usize = 2_000_000;

/// The digits of Crockford's base32.
const DIGITS: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// The one secret behind sync: 160 random bits that every device of the reader shares.
#[derive(Clone, PartialEq, Eq)]
pub struct SyncKey([u8; 20]);

impl std::fmt::Debug for SyncKey {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("SyncKey(…)")
    }
}

impl SyncKey {
    /// A new random key.
    pub fn generate() -> Result<Self> {
        let mut bytes = [0u8; 20];
        getrandom::fill(&mut bytes).map_err(|error| Error::Random(error.to_string()))?;
        Ok(Self(bytes))
    }

    /// Reads a key as a person typed it: case, spaces and dashes do not matter, and the
    /// letters people mistake for digits (O, I, L) count as those digits.
    pub fn parse(text: &str) -> Result<Self> {
        let mut bits: u64 = 0;
        let mut held = 0;
        let mut bytes = Vec::with_capacity(20);
        let mut digits = 0;
        for character in text.chars() {
            let value = match character.to_ascii_uppercase() {
                ' ' | '-' => continue,
                'O' => 0,
                'I' | 'L' => 1,
                c => DIGITS
                    .iter()
                    .position(|&digit| char::from(digit) == c)
                    .ok_or(Error::NotASyncKey)?,
            };
            digits += 1;
            bits = (bits << 5) | value as u64;
            held += 5;
            if held >= 8 {
                held -= 8;
                bytes.push(u8::try_from((bits >> held) & 0xFF).unwrap_or_default());
            }
        }
        <[u8; 20]>::try_from(bytes)
            .ok()
            .filter(|_| digits == 32)
            .map(Self)
            .ok_or(Error::NotASyncKey)
    }

    /// The key as it is shown and typed: 32 digits in groups of four.
    pub fn text(&self) -> String {
        let mut text = String::with_capacity(39);
        let mut bits: u64 = 0;
        let mut held = 0;
        let mut digits = 0;
        for &byte in &self.0 {
            bits = (bits << 8) | u64::from(byte);
            held += 8;
            while held >= 5 {
                held -= 5;
                if digits > 0 && digits % 4 == 0 {
                    text.push('-');
                }
                text.push(char::from(
                    DIGITS[usize::try_from((bits >> held) & 31).unwrap_or(0)],
                ));
                digits += 1;
            }
        }
        text
    }

    /// The keys derived from this one.
    pub fn keys(&self) -> Keys {
        let derive = |info: &str, out: &mut [u8]| {
            // An output of 16 or 32 bytes is always within what HKDF can give.
            let _ = Hkdf::<Sha256>::new(None, &self.0).expand(info.as_bytes(), out);
        };
        let mut space = [0u8; 16];
        let mut password = [0u8; 32];
        let mut seal = [0u8; 32];
        let mut names = [0u8; 32];
        derive("sinai sync space", &mut space);
        derive("sinai sync auth", &mut password);
        derive("sinai sync seal", &mut seal);
        derive("sinai sync names", &mut names);
        Keys {
            space: hex(&space),
            password: URL_SAFE_NO_PAD.encode(password),
            seal,
            names,
        }
    }
}

/// What a device needs to sync: where its records go on the server, the password for them,
/// and the keys that seal them, which never leave the device.
#[derive(Clone)]
pub struct Keys {
    space: String,
    password: String,
    seal: [u8; 32],
    names: [u8; 32],
}

impl std::fmt::Debug for Keys {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Keys")
            .field("space", &self.space)
            .finish_non_exhaustive()
    }
}

impl Keys {
    /// The space id, for the `Sinai-Space` header.
    pub fn space(&self) -> &str {
        &self.space
    }

    /// The password of the space, for the `Authorization` header.
    pub fn password(&self) -> &str {
        &self.password
    }

    /// The id a record goes by on the server: a keyed hash of its name.
    fn id(&self, name: &str) -> String {
        let mut mac = <Hmac<Sha256> as KeyInit>::new_from_slice(&self.names)
            .unwrap_or_else(|_| unreachable!("HMAC takes a key of any length"));
        mac.update(name.as_bytes());
        hex(&mac.finalize().into_bytes()[..16])
    }

    fn cipher(&self) -> XChaCha20Poly1305 {
        XChaCha20Poly1305::new(&self.seal.into())
    }

    fn seal(&self, id: &str, plain: &[u8]) -> Result<String> {
        let mut nonce = [0u8; 24];
        getrandom::fill(&mut nonce).map_err(|error| Error::Random(error.to_string()))?;
        let sealed = self
            .cipher()
            .encrypt(
                &XNonce::from(nonce),
                Payload {
                    msg: plain,
                    aad: id.as_bytes(),
                },
            )
            .map_err(|_| Error::Sync("a record could not be sealed".into()))?;
        let mut data = Vec::with_capacity(1 + 24 + sealed.len());
        data.push(SEALED);
        data.extend_from_slice(&nonce);
        data.extend_from_slice(&sealed);
        Ok(URL_SAFE_NO_PAD.encode(data))
    }

    fn open(&self, id: &str, data: &str) -> Result<Vec<u8>> {
        let unreadable = || Error::Sync(format!("record {id} could not be opened with this key"));
        let data = URL_SAFE_NO_PAD.decode(data).map_err(|_| unreadable())?;
        let (&version, rest) = data.split_first().ok_or_else(unreadable)?;
        if version != SEALED || rest.len() < 24 {
            return Err(unreadable());
        }
        let (nonce, sealed) = rest.split_at(24);
        let nonce = <[u8; 24]>::try_from(nonce).map_err(|_| unreadable())?;
        self.cipher()
            .decrypt(
                &XNonce::from(nonce),
                Payload {
                    msg: sealed,
                    aad: id.as_bytes(),
                },
            )
            .map_err(|_| unreadable())
    }
}

/// A record as the server keeps it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Sealed {
    /// The record's id on the server.
    pub id: String,
    /// Its contents, sealed.
    pub data: String,
}

/// One page of the records written since a cursor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Page {
    /// The records, in the order they were written.
    pub records: Vec<Sealed>,
    /// Where the next pull starts.
    pub cursor: String,
    /// Whether there are more records after these.
    pub more: bool,
}

/// How a device reaches its sync server.
pub trait Transport {
    /// The records written after `after`, or from the beginning.
    fn pull(&mut self, after: Option<&str>) -> Result<Page>;
    /// Stores records on the server.
    fn push(&mut self, records: &[Sealed]) -> Result<()>;
}

/// What a sync did.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
pub struct Report {
    /// Records that came from the server.
    pub received: usize,
    /// Of those, the ones that changed this notebook.
    pub changed: usize,
    /// Records sent to the server.
    pub sent: usize,
}

/// A note, a highlighted verse, a mark, the reading plan, a passage learnt by heart or a prayer,
/// as it travels between devices.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
enum Entry {
    Note {
        id: String,
        title: Option<String>,
        body: String,
        passage: Option<Passage>,
        created: i64,
        updated: i64,
        deleted: bool,
    },
    Highlight {
        book: String,
        chapter: u16,
        verse: u16,
        // A name, not a `Colour`, so a colour from a newer version passes through unharmed.
        colour: Option<String>,
        updated: i64,
    },
    /// A favourite or a chapter read. The kind is a name, so a kind of mark from a newer
    /// version passes through unharmed too.
    Mark {
        mark: String,
        book: String,
        chapter: u16,
        verse: u16,
        marked: bool,
        updated: i64,
    },
    /// The reading plan the reader follows, and the time they have said a day may take. There
    /// is one, so it has no other name; a stopped plan has neither `plan` nor `start`. The plan
    /// is an id, so one from a newer version passes through unharmed.
    Plan {
        plan: Option<String>,
        start: Option<String>,
        updated: i64,
        /// Once the plan is read again, when that began. Left out otherwise, as it was before
        /// plans could be read again, so such a record is the same to every version.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        since: Option<i64>,
        /// The minutes a day may take, which the plan is then made for. Left out when the
        /// reader has not said, as it was before they could: a version from before reads the
        /// record without it and shows the plan at its own length.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        minutes: Option<u16>,
    },
    /// A passage learnt by heart, known by its place. Taken out, it has no `due` and keeps
    /// `gone_over`, the times it was gone over, which keep their days.
    ByHeart {
        passage: Passage,
        added: i64,
        step: u8,
        due: Option<String>,
        gone_over: Vec<i64>,
        updated: i64,
    },
    /// A thing to pray for. A removed one has `deleted` and its words and passage cleared.
    Prayer {
        id: String,
        body: String,
        passage: Option<Passage>,
        created: i64,
        answered: Option<i64>,
        updated: i64,
        deleted: bool,
    },
}

#[derive(Serialize, Deserialize)]
struct Versioned {
    v: u8,
    #[serde(flatten)]
    entry: Entry,
}

impl Entry {
    fn name(&self) -> String {
        match self {
            Self::Note { id, .. } => format!("note:{id}"),
            Self::Highlight {
                book,
                chapter,
                verse,
                ..
            } => format!("highlight:{book}.{chapter}.{verse}"),
            Self::Mark {
                mark,
                book,
                chapter,
                verse,
                ..
            } => format!("mark:{mark}:{book}.{chapter}.{verse}"),
            Self::Plan { .. } => "plan".to_owned(),
            Self::ByHeart { passage, .. } => format!(
                "by_heart:{}.{}.{}-{}.{}",
                passage.book,
                passage.chapter,
                passage.verse,
                passage.end_chapter,
                passage.end_verse
            ),
            Self::Prayer { id, .. } => format!("prayer:{id}"),
        }
    }

    fn updated(&self) -> i64 {
        match self {
            Self::Note { updated, .. }
            | Self::Highlight { updated, .. }
            | Self::Mark { updated, .. }
            | Self::Plan { updated, .. }
            | Self::ByHeart { updated, .. }
            | Self::Prayer { updated, .. } => *updated,
        }
    }

    fn to_json(&self) -> Result<String> {
        Ok(serde_json::to_string(&Versioned {
            v: RECORD,
            entry: self.clone(),
        })?)
    }
}

/// What became of a record from the server.
#[derive(Debug, PartialEq, Eq)]
enum Merged {
    /// It replaced this device's copy, or was new here.
    Taken,
    /// This device's copy is newer; it goes to the server again.
    Kept,
    /// Both were the same.
    Same,
}

/// Syncs a notebook: pulls what other devices wrote, merges it, and pushes what changed here.
/// `now` is the time of the sync, kept as the last time it worked.
pub fn sync(
    notebook: &mut Notebook,
    keys: &Keys,
    transport: &mut impl Transport,
    now: i64,
) -> Result<Report> {
    let mut report = Report::default();
    let conn = notebook.conn_mut();

    let mut cursor = meta(conn, "sync.cursor")?;
    loop {
        let page = transport.pull(cursor.as_deref())?;
        let transaction = conn.transaction()?;
        for record in &page.records {
            report.received += 1;
            let plain = keys.open(&record.id, &record.data)?;
            let Ok(versioned) = serde_json::from_slice::<Versioned>(&plain) else {
                // Perhaps a kind of record from a newer version: leave it to that version.
                continue;
            };
            if versioned.v != RECORD || keys.id(&versioned.entry.name()) != record.id {
                continue;
            }
            if merge(&transaction, &versioned.entry)? == Merged::Taken {
                report.changed += 1;
            }
        }
        set_meta(&transaction, "sync.cursor", Some(&page.cursor))?;
        transaction.commit()?;
        cursor = Some(page.cursor);
        if !page.more {
            break;
        }
    }

    let outgoing = outgoing(conn)?;
    let mut batch: Vec<(Entry, Sealed)> = Vec::new();
    let mut bytes = 0;
    for entry in outgoing {
        let id = keys.id(&entry.name());
        let data = keys.seal(&id, entry.to_json()?.as_bytes())?;
        if batch.len() == BATCH || bytes + data.len() > BATCH_BYTES {
            report.sent += send(conn, transport, &mut batch)?;
            bytes = 0;
        }
        bytes += data.len();
        batch.push((entry, Sealed { id, data }));
    }
    report.sent += send(conn, transport, &mut batch)?;

    set_meta(conn, "sync.last", Some(&now.to_string()))?;
    Ok(report)
}

/// Pushes a batch and marks its records sent, unless they changed again in the meantime.
fn send(
    conn: &mut Connection,
    transport: &mut impl Transport,
    batch: &mut Vec<(Entry, Sealed)>,
) -> Result<usize> {
    if batch.is_empty() {
        return Ok(0);
    }
    let sealed: Vec<Sealed> = batch.iter().map(|(_, sealed)| sealed.clone()).collect();
    transport.push(&sealed)?;
    let transaction = conn.transaction()?;
    for (entry, _) in batch.iter() {
        match entry {
            Entry::Note { id, updated, .. } => transaction.execute(
                "UPDATE notes SET dirty = 0 WHERE id = ?1 AND updated = ?2",
                params![id, updated],
            )?,
            Entry::Highlight {
                book,
                chapter,
                verse,
                updated,
                ..
            } => transaction.execute(
                "UPDATE highlights SET dirty = 0
                 WHERE book = ?1 AND chapter = ?2 AND verse = ?3 AND updated = ?4",
                params![book, chapter, verse, updated],
            )?,
            Entry::Mark {
                mark,
                book,
                chapter,
                verse,
                updated,
                ..
            } => transaction.execute(
                "UPDATE marks SET dirty = 0
                 WHERE kind = ?1 AND book = ?2 AND chapter = ?3 AND verse = ?4 AND updated = ?5",
                params![mark, book, chapter, verse, updated],
            )?,
            Entry::Plan { updated, .. } => transaction.execute(
                "UPDATE plan SET dirty = 0 WHERE slot = 1 AND updated = ?1",
                [updated],
            )?,
            Entry::ByHeart {
                passage, updated, ..
            } => transaction.execute(
                "UPDATE by_heart SET dirty = 0
                 WHERE book = ?1 AND chapter = ?2 AND verse = ?3 AND end_chapter = ?4
                     AND end_verse = ?5 AND updated = ?6",
                params![
                    passage.book,
                    passage.chapter,
                    passage.verse,
                    passage.end_chapter,
                    passage.end_verse,
                    updated
                ],
            )?,
            Entry::Prayer { id, updated, .. } => transaction.execute(
                "UPDATE prayers SET dirty = 0 WHERE id = ?1 AND updated = ?2",
                params![id, updated],
            )?,
        };
    }
    transaction.commit()?;
    let sent = batch.len();
    batch.clear();
    Ok(sent)
}

/// Every note, highlight, mark, plan, passage learnt by heart and prayer changed here since it
/// was last sent.
fn outgoing(conn: &Connection) -> Result<Vec<Entry>> {
    let mut entries = Vec::new();
    let mut notes = conn.prepare(&format!("{SELECT_NOTE} WHERE dirty = 1"))?;
    for note in notes.query_map([], note_entry)? {
        entries.push(note?);
    }
    let mut highlights = conn.prepare(&format!("{SELECT_HIGHLIGHT} WHERE dirty = 1"))?;
    for highlight in highlights.query_map([], highlight_entry)? {
        entries.push(highlight?);
    }
    let mut marks = conn.prepare(&format!("{SELECT_MARK} WHERE dirty = 1"))?;
    for mark in marks.query_map([], mark_entry)? {
        entries.push(mark?);
    }
    let mut plan = conn.prepare(&format!("{SELECT_PLAN} WHERE dirty = 1"))?;
    for plan in plan.query_map([], plan_entry)? {
        entries.push(plan?);
    }
    let mut learnt = conn.prepare(&format!("{SELECT_BY_HEART} WHERE dirty = 1"))?;
    for learnt in learnt.query_map([], by_heart_entry)? {
        entries.push(learnt?);
    }
    let mut prayers = conn.prepare(&format!("{SELECT_PRAYER} WHERE dirty = 1"))?;
    for prayer in prayers.query_map([], prayer_entry)? {
        entries.push(prayer?);
    }
    Ok(entries)
}

const SELECT_NOTE: &str = "SELECT id, title, body, book, chapter, verse, end_chapter, end_verse,
    created, updated, deleted, dirty FROM notes";
const SELECT_HIGHLIGHT: &str =
    "SELECT book, chapter, verse, colour, updated, dirty FROM highlights";
const SELECT_MARK: &str = "SELECT kind, book, chapter, verse, marked, updated, dirty FROM marks";
const SELECT_PLAN: &str = "SELECT plan, start, updated, dirty, since, minutes FROM plan";

fn plan_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    Ok(Entry::Plan {
        plan: row.get(0)?,
        start: row.get(1)?,
        updated: row.get(2)?,
        since: row.get(4)?,
        minutes: row.get(5)?,
    })
}

fn mark_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    Ok(Entry::Mark {
        mark: row.get(0)?,
        book: row.get(1)?,
        chapter: row.get(2)?,
        verse: row.get(3)?,
        marked: row.get(4)?,
        updated: row.get(5)?,
    })
}

fn note_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    let book: Option<String> = row.get(3)?;
    let passage = match book {
        Some(book) => Some(Passage {
            book,
            chapter: row.get(4)?,
            verse: row.get(5)?,
            end_chapter: row.get(6)?,
            end_verse: row.get(7)?,
        }),
        None => None,
    };
    Ok(Entry::Note {
        id: row.get(0)?,
        title: row.get(1)?,
        body: row.get(2)?,
        passage,
        created: row.get(8)?,
        updated: row.get(9)?,
        deleted: row.get(10)?,
    })
}

fn by_heart_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    let learnt = by_heart_from_row(row)?;
    Ok(Entry::ByHeart {
        passage: learnt.passage,
        added: learnt.added,
        step: learnt.step,
        due: learnt.due,
        gone_over: learnt.gone_over,
        updated: learnt.updated,
    })
}

fn prayer_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    let prayer = prayer_from_row(row)?;
    Ok(Entry::Prayer {
        id: prayer.id,
        body: prayer.body,
        passage: prayer.passage,
        created: prayer.created,
        answered: prayer.answered,
        updated: prayer.updated,
        deleted: row.get(10)?,
    })
}

fn highlight_entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Entry> {
    Ok(Entry::Highlight {
        book: row.get(0)?,
        chapter: row.get(1)?,
        verse: row.get(2)?,
        colour: row.get(3)?,
        updated: row.get(4)?,
    })
}

/// The passage learnt by heart a record is, if it is one.
fn learnt(entry: &Entry) -> Option<ByHeart> {
    let Entry::ByHeart {
        passage,
        added,
        step,
        due,
        gone_over,
        updated,
    } = entry.clone()
    else {
        return None;
    };
    Some(ByHeart {
        passage,
        added,
        step,
        due,
        gone_over,
        updated,
    })
}

/// Merges another device's copy of a passage learnt by heart into this one's: no time it was
/// gone over is lost, on either ([`ByHeart::with`]). What comes of the two goes to the server
/// unless that is what the server sent.
fn merge_by_heart(
    transaction: &Transaction<'_>,
    ours: &Entry,
    dirty: bool,
    theirs: &Entry,
) -> Result<Merged> {
    let (Some(mine), Some(other)) = (learnt(ours), learnt(theirs)) else {
        return Ok(Merged::Same);
    };
    let both = mine.with(&other);
    if both == other {
        if both == mine {
            // The server already has exactly this; nothing is left to send.
            if dirty {
                mark(transaction, ours, false)?;
            }
            return Ok(Merged::Same);
        }
        write(transaction, theirs)?;
        return Ok(Merged::Taken);
    }
    if both == mine {
        mark(transaction, ours, true)?;
        return Ok(Merged::Kept);
    }
    let ByHeart {
        passage,
        added,
        step,
        due,
        gone_over,
        updated,
    } = both;
    let entry = Entry::ByHeart {
        passage,
        added,
        step,
        due,
        gone_over,
        updated,
    };
    write(transaction, &entry)?;
    mark(transaction, &entry, true)?;
    Ok(Merged::Taken)
}

/// Merges one record from the server into the notebook: the later change wins, except that a
/// passage learnt by heart keeps the times it was gone over on both devices.
fn merge(transaction: &Transaction<'_>, incoming: &Entry) -> Result<Merged> {
    let local = match incoming {
        Entry::Note { id, .. } => transaction
            .query_row(&format!("{SELECT_NOTE} WHERE id = ?1"), [id], |row| {
                Ok((note_entry(row)?, row.get::<_, bool>(11)?))
            })
            .optional()?,
        Entry::Highlight {
            book,
            chapter,
            verse,
            ..
        } => transaction
            .query_row(
                &format!("{SELECT_HIGHLIGHT} WHERE book = ?1 AND chapter = ?2 AND verse = ?3"),
                params![book, chapter, verse],
                |row| Ok((highlight_entry(row)?, row.get::<_, bool>(5)?)),
            )
            .optional()?,
        Entry::Mark {
            mark,
            book,
            chapter,
            verse,
            ..
        } => transaction
            .query_row(
                &format!(
                    "{SELECT_MARK} WHERE kind = ?1 AND book = ?2 AND chapter = ?3 AND verse = ?4"
                ),
                params![mark, book, chapter, verse],
                |row| Ok((mark_entry(row)?, row.get::<_, bool>(6)?)),
            )
            .optional()?,
        Entry::Plan { .. } => transaction
            .query_row(&format!("{SELECT_PLAN} WHERE slot = 1"), [], |row| {
                Ok((plan_entry(row)?, row.get::<_, bool>(3)?))
            })
            .optional()?,
        Entry::ByHeart { passage, .. } => transaction
            .query_row(
                &format!(
                    "{SELECT_BY_HEART} WHERE book = ?1 AND chapter = ?2 AND verse = ?3
                         AND end_chapter = ?4 AND end_verse = ?5"
                ),
                params![
                    passage.book,
                    passage.chapter,
                    passage.verse,
                    passage.end_chapter,
                    passage.end_verse
                ],
                |row| Ok((by_heart_entry(row)?, row.get::<_, bool>(10)?)),
            )
            .optional()?,
        Entry::Prayer { id, .. } => transaction
            .query_row(&format!("{SELECT_PRAYER} WHERE id = ?1"), [id], |row| {
                Ok((prayer_entry(row)?, row.get::<_, bool>(11)?))
            })
            .optional()?,
    };

    if let (Entry::ByHeart { .. }, Some((ours, dirty))) = (incoming, &local) {
        return merge_by_heart(transaction, ours, *dirty, incoming);
    }
    let winner = match &local {
        None => Ordering::Greater,
        Some((local, _)) => incoming
            .updated()
            .cmp(&local.updated())
            .then_with(|| incoming.to_json().ok().cmp(&local.to_json().ok())),
    };
    match (winner, local) {
        (Ordering::Greater, _) => {
            write(transaction, incoming)?;
            Ok(Merged::Taken)
        }
        (Ordering::Less, Some((local, _))) => {
            mark(transaction, &local, true)?;
            Ok(Merged::Kept)
        }
        (_, Some((local, dirty))) => {
            // The server already has exactly this; nothing is left to send.
            if dirty {
                mark(transaction, &local, false)?;
            }
            Ok(Merged::Same)
        }
        (_, None) => Ok(Merged::Same),
    }
}

#[allow(
    clippy::too_many_lines,
    reason = "one arm a kind of record, each one statement"
)]
fn write(transaction: &Transaction<'_>, entry: &Entry) -> Result<()> {
    match entry {
        Entry::Note {
            id,
            title,
            body,
            passage,
            created,
            updated,
            deleted,
        } => {
            let passage = passage.as_ref();
            transaction.execute(
                "INSERT INTO notes (id, title, body, book, chapter, verse, end_chapter, end_verse,
                     created, updated, deleted, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0)
                 ON CONFLICT (id) DO UPDATE SET title = excluded.title, body = excluded.body,
                     book = excluded.book, chapter = excluded.chapter, verse = excluded.verse,
                     end_chapter = excluded.end_chapter, end_verse = excluded.end_verse,
                     created = excluded.created, updated = excluded.updated,
                     deleted = excluded.deleted, dirty = 0",
                params![
                    id,
                    title,
                    body,
                    passage.map(|p| p.book.as_str()),
                    passage.map(|p| p.chapter),
                    passage.map(|p| p.verse),
                    passage.map(|p| p.end_chapter),
                    passage.map(|p| p.end_verse),
                    created,
                    updated,
                    deleted
                ],
            )?;
        }
        Entry::Highlight {
            book,
            chapter,
            verse,
            colour,
            updated,
        } => {
            transaction.execute(
                "INSERT INTO highlights (book, chapter, verse, colour, updated, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, 0)
                 ON CONFLICT (book, chapter, verse) DO UPDATE SET colour = excluded.colour,
                     updated = excluded.updated, dirty = 0",
                params![book, chapter, verse, colour, updated],
            )?;
        }
        Entry::Mark {
            mark,
            book,
            chapter,
            verse,
            marked,
            updated,
        } => {
            transaction.execute(
                "INSERT INTO marks (kind, book, chapter, verse, marked, updated, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0)
                 ON CONFLICT (kind, book, chapter, verse) DO UPDATE SET
                     marked = excluded.marked, updated = excluded.updated, dirty = 0",
                params![mark, book, chapter, verse, marked, updated],
            )?;
        }
        Entry::Plan {
            plan,
            start,
            updated,
            since,
            minutes,
        } => {
            transaction.execute(
                "INSERT INTO plan (slot, plan, start, since, minutes, updated, dirty)
                 VALUES (1, ?1, ?2, ?3, ?4, ?5, 0)
                 ON CONFLICT (slot) DO UPDATE SET plan = excluded.plan, start = excluded.start,
                     since = excluded.since, minutes = excluded.minutes,
                     updated = excluded.updated, dirty = 0",
                params![plan, start, since, minutes, updated],
            )?;
        }
        Entry::ByHeart {
            passage,
            added,
            step,
            due,
            gone_over,
            updated,
        } => {
            transaction.execute(
                "INSERT INTO by_heart (book, chapter, verse, end_chapter, end_verse, added, step,
                     due, gone_over, updated, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0)
                 ON CONFLICT (book, chapter, verse, end_chapter, end_verse) DO UPDATE SET
                     added = excluded.added, step = excluded.step, due = excluded.due,
                     gone_over = excluded.gone_over, updated = excluded.updated, dirty = 0",
                params![
                    passage.book,
                    passage.chapter,
                    passage.verse,
                    passage.end_chapter,
                    passage.end_verse,
                    added,
                    step,
                    due,
                    serde_json::to_string(gone_over)?,
                    updated
                ],
            )?;
        }
        Entry::Prayer {
            id,
            body,
            passage,
            created,
            answered,
            updated,
            deleted,
        } => {
            let passage = passage.as_ref();
            transaction.execute(
                "INSERT INTO prayers (id, body, book, chapter, verse, end_chapter, end_verse,
                     created, answered, updated, deleted, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0)
                 ON CONFLICT (id) DO UPDATE SET body = excluded.body, book = excluded.book,
                     chapter = excluded.chapter, verse = excluded.verse,
                     end_chapter = excluded.end_chapter, end_verse = excluded.end_verse,
                     created = excluded.created, answered = excluded.answered,
                     updated = excluded.updated, deleted = excluded.deleted, dirty = 0",
                params![
                    id,
                    body,
                    passage.map(|p| p.book.as_str()),
                    passage.map(|p| p.chapter),
                    passage.map(|p| p.verse),
                    passage.map(|p| p.end_chapter),
                    passage.map(|p| p.end_verse),
                    created,
                    answered,
                    updated,
                    deleted
                ],
            )?;
        }
    }
    Ok(())
}

fn mark(transaction: &Transaction<'_>, entry: &Entry, dirty: bool) -> Result<()> {
    match entry {
        Entry::Note { id, .. } => transaction.execute(
            "UPDATE notes SET dirty = ?2 WHERE id = ?1",
            params![id, dirty],
        )?,
        Entry::Highlight {
            book,
            chapter,
            verse,
            ..
        } => transaction.execute(
            "UPDATE highlights SET dirty = ?4 WHERE book = ?1 AND chapter = ?2 AND verse = ?3",
            params![book, chapter, verse, dirty],
        )?,
        Entry::Mark {
            mark,
            book,
            chapter,
            verse,
            ..
        } => transaction.execute(
            "UPDATE marks SET dirty = ?5
             WHERE kind = ?1 AND book = ?2 AND chapter = ?3 AND verse = ?4",
            params![mark, book, chapter, verse, dirty],
        )?,
        Entry::Plan { .. } => {
            transaction.execute("UPDATE plan SET dirty = ?1 WHERE slot = 1", [dirty])?
        }
        Entry::ByHeart { passage, .. } => transaction.execute(
            "UPDATE by_heart SET dirty = ?6
             WHERE book = ?1 AND chapter = ?2 AND verse = ?3 AND end_chapter = ?4
                 AND end_verse = ?5",
            params![
                passage.book,
                passage.chapter,
                passage.verse,
                passage.end_chapter,
                passage.end_verse,
                dirty
            ],
        )?,
        Entry::Prayer { id, .. } => transaction.execute(
            "UPDATE prayers SET dirty = ?2 WHERE id = ?1",
            params![id, dirty],
        )?,
    };
    Ok(())
}

/// Where a notebook syncs to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Setup {
    /// The server's address, such as `https://sinai-sync.vercel.app`.
    pub server: String,
    /// The reader's sync key.
    pub key: SyncKey,
}

impl Notebook {
    /// Where this notebook syncs to, if it does.
    pub fn sync_setup(&self) -> Result<Option<Setup>> {
        let conn = self.conn();
        let (Some(server), Some(key)) = (meta(conn, "sync.server")?, meta(conn, "sync.key")?)
        else {
            return Ok(None);
        };
        Ok(Some(Setup {
            server,
            key: SyncKey::parse(&key)?,
        }))
    }

    /// Starts syncing to a server, or with none, stops. Starting over sends everything again,
    /// since the server may never have seen it.
    pub fn set_sync_setup(&mut self, setup: Option<&Setup>) -> Result<()> {
        let transaction = self.conn_mut().transaction()?;
        set_meta(
            &transaction,
            "sync.server",
            setup.map(|s| s.server.as_str()),
        )?;
        set_meta(
            &transaction,
            "sync.key",
            setup.map(|s| s.key.text()).as_deref(),
        )?;
        set_meta(&transaction, "sync.cursor", None)?;
        set_meta(&transaction, "sync.last", None)?;
        if setup.is_some() {
            transaction.execute_batch(
                "UPDATE notes SET dirty = 1; UPDATE highlights SET dirty = 1;
                     UPDATE marks SET dirty = 1; UPDATE plan SET dirty = 1;",
            )?;
        }
        transaction.commit()?;
        Ok(())
    }

    /// When the last sync finished, in milliseconds since the Unix epoch.
    pub fn last_synced(&self) -> Result<Option<i64>> {
        Ok(meta(self.conn(), "sync.last")?.and_then(|text| text.parse().ok()))
    }

    /// How many notes, highlights, marks and plans have changed since they were last sent.
    pub fn unsent(&self) -> Result<usize> {
        let count: i64 = self.conn().query_row(
            "SELECT (SELECT count(*) FROM notes WHERE dirty = 1)
                  + (SELECT count(*) FROM highlights WHERE dirty = 1)
                  + (SELECT count(*) FROM marks WHERE dirty = 1)
                  + (SELECT count(*) FROM plan WHERE dirty = 1)",
            [],
            |row| row.get(0),
        )?;
        Ok(usize::try_from(count).unwrap_or(0))
    }
}

fn meta(conn: &Connection, key: &str) -> Result<Option<String>> {
    Ok(conn
        .query_row("SELECT value FROM meta WHERE key = ?1", [key], |row| {
            row.get(0)
        })
        .optional()?)
}

fn set_meta(conn: &Connection, key: &str, value: Option<&str>) -> Result<()> {
    match value {
        Some(value) => conn.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?,
        None => conn.execute("DELETE FROM meta WHERE key = ?1", [key])?,
    };
    Ok(())
}

fn hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .fold(String::with_capacity(bytes.len() * 2), |mut hex, byte| {
            use std::fmt::Write as _;
            let _ = write!(hex, "{byte:02x}");
            hex
        })
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use std::cell::RefCell;
    use std::rc::Rc;

    use super::*;
    use crate::by_heart::HowItWent;
    use crate::notes::{Colour, NoteDraft};

    /// A sync server in memory that hands out pages of two, to exercise paging. Like the real
    /// one, a record written again moves to the end of the order.
    #[derive(Default)]
    struct Server {
        written: u64,
        records: Vec<(u64, Sealed)>,
    }

    #[derive(Clone, Default)]
    struct Link(Rc<RefCell<Server>>);

    impl Transport for Link {
        fn pull(&mut self, after: Option<&str>) -> Result<Page> {
            let server = self.0.borrow();
            let after = after.map_or(0, |after| after.parse::<u64>().unwrap());
            let mut newer = server.records.iter().filter(|(seq, _)| *seq > after);
            let page: Vec<&(u64, Sealed)> = newer.by_ref().take(2).collect();
            Ok(Page {
                records: page.iter().map(|(_, record)| record.clone()).collect(),
                cursor: page.last().map_or(after, |(seq, _)| *seq).to_string(),
                more: newer.next().is_some(),
            })
        }

        fn push(&mut self, records: &[Sealed]) -> Result<()> {
            let mut server = self.0.borrow_mut();
            for record in records {
                server.written += 1;
                let seq = server.written;
                server.records.retain(|(_, kept)| kept.id != record.id);
                server.records.push((seq, record.clone()));
            }
            Ok(())
        }
    }

    fn note(body: &str) -> NoteDraft {
        NoteDraft {
            id: None,
            title: None,
            body: body.into(),
            passage: Some(Passage {
                book: "JHN".into(),
                chapter: 3,
                verse: 16,
                end_chapter: 3,
                end_verse: 16,
            }),
        }
    }

    fn device(key: &SyncKey) -> Notebook {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook
            .set_sync_setup(Some(&Setup {
                server: "https://sync.example".into(),
                key: key.clone(),
            }))
            .unwrap();
        notebook
    }

    fn run(notebook: &mut Notebook, link: &Link, now: i64) -> Report {
        let keys = notebook.sync_setup().unwrap().unwrap().key.keys();
        sync(notebook, &keys, &mut link.clone(), now).unwrap()
    }

    #[test]
    fn a_key_is_written_in_groups_and_read_back_forgivingly() {
        let key = SyncKey::generate().unwrap();
        let text = key.text();
        assert_eq!(text.len(), 39);
        assert_eq!(text.split('-').count(), 8);
        assert_eq!(SyncKey::parse(&text).unwrap(), key);

        let typed = text
            .to_lowercase()
            .replace('-', " ")
            .replace('0', "o")
            .replace('1', "l");
        assert_eq!(SyncKey::parse(&typed).unwrap(), key);
        assert!(matches!(
            SyncKey::parse(&text[..30]),
            Err(Error::NotASyncKey)
        ));
        assert!(matches!(
            SyncKey::parse(&format!("{text}A")),
            Err(Error::NotASyncKey)
        ));
        assert!(matches!(SyncKey::parse("hello"), Err(Error::NotASyncKey)));
    }

    #[test]
    fn the_derived_keys_are_fixed_by_the_sync_key() {
        let key = SyncKey([7; 20]);
        let keys = key.keys();
        assert_eq!(key.text(), "0W3G-E1R7-0W3G-E1R7-0W3G-E1R7-0W3G-E1R7");
        assert_eq!(keys.space().len(), 32);
        assert_eq!(keys.space(), key.keys().space());
        assert_ne!(keys.space(), SyncKey([8; 20]).keys().space());
        assert_eq!(keys.id("note:x"), keys.id("note:x"));
        assert_ne!(keys.id("note:x"), keys.id("note:y"));
    }

    #[test]
    fn a_sealed_record_opens_only_with_its_key_and_its_id() {
        let keys = SyncKey::generate().unwrap().keys();
        let id = keys.id("note:x");
        let data = keys.seal(&id, b"In the beginning").unwrap();
        assert_eq!(keys.open(&id, &data).unwrap(), b"In the beginning");
        assert!(keys.open(&keys.id("note:y"), &data).is_err());
        assert!(
            SyncKey::generate()
                .unwrap()
                .keys()
                .open(&id, &data)
                .is_err()
        );

        let mut bytes = URL_SAFE_NO_PAD.decode(&data).unwrap();
        let last = bytes.len() - 1;
        bytes[last] ^= 1;
        assert!(keys.open(&id, &URL_SAFE_NO_PAD.encode(bytes)).is_err());
    }

    #[test]
    fn notes_and_highlights_travel_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        let written = desk.save_note(note("God so loved"), 10).unwrap();
        desk.save_note(note("A second"), 11).unwrap();
        desk.set_highlight("JHN", 3, 16..=18, Some(Colour::Yellow), 12)
            .unwrap();
        assert_eq!(desk.unsent().unwrap(), 5);
        let report = run(&mut desk, &link, 100);
        assert_eq!(report.sent, 5);
        assert_eq!(desk.unsent().unwrap(), 0);
        assert_eq!(desk.last_synced().unwrap(), Some(100));

        let report = run(&mut phone, &link, 101);
        assert_eq!((report.received, report.changed, report.sent), (5, 5, 0));
        assert_eq!(phone.note(&written.id).unwrap(), Some(written.clone()));
        assert_eq!(phone.highlights("JHN", 3).unwrap().len(), 3);

        // The phone changes one, removes one, and takes a highlight away.
        phone
            .save_note(
                NoteDraft {
                    id: Some(written.id.clone()),
                    ..note("God so loved the world")
                },
                20,
            )
            .unwrap();
        let second = phone.list_notes("second").unwrap().remove(0);
        phone.delete_note(&second.id, 21).unwrap();
        phone.set_highlight("JHN", 3, 17..=17, None, 22).unwrap();
        assert_eq!(run(&mut phone, &link, 102).sent, 3);

        let report = run(&mut desk, &link, 103);
        assert_eq!(report.changed, 3);
        assert_eq!(
            desk.note(&written.id).unwrap().unwrap().body,
            "God so loved the world"
        );
        assert_eq!(desk.note(&second.id).unwrap(), None);
        let verses: Vec<u16> = desk
            .highlights("JHN", 3)
            .unwrap()
            .iter()
            .map(|h| h.verse)
            .collect();
        assert_eq!(verses, [16, 18]);
        // Nothing went back: what came in was already on the server.
        assert_eq!(report.sent, 0);
    }

    #[test]
    fn favourites_and_chapters_read_travel_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        desk.set_read("JHN", 3, true, 10).unwrap();
        desk.set_favourite("JHN", 3, Some(16..=16), true, 11)
            .unwrap();
        desk.set_favourite("PSA", 23, None, true, 12).unwrap();
        assert_eq!(run(&mut desk, &link, 100).sent, 3);

        assert_eq!(run(&mut phone, &link, 101).changed, 3);
        assert_eq!(phone.read_chapters().unwrap().len(), 1);
        assert_eq!(phone.favourites().unwrap().len(), 2);

        phone.set_read("JHN", 3, false, 20).unwrap();
        phone.set_favourite("PSA", 23, None, false, 21).unwrap();
        run(&mut phone, &link, 102);
        assert_eq!(run(&mut desk, &link, 103).changed, 2);
        assert!(desk.read_chapters().unwrap().is_empty());
        let left: Vec<Option<u16>> = desk
            .favourites()
            .unwrap()
            .into_iter()
            .map(|favourite| favourite.verse)
            .collect();
        assert_eq!(left, [Some(16)]);
    }

    /// A desk and a phone that learn Psalm 23:1-2, the one having it from the other.
    fn two_learning(link: &Link) -> (Notebook, Notebook, Passage) {
        let key = SyncKey::generate().unwrap();
        let mut desk = device(&key);
        let mut phone = device(&key);
        let psalm = Passage {
            book: "PSA".into(),
            chapter: 23,
            verse: 1,
            end_chapter: 23,
            end_verse: 2,
        };
        desk.add_by_heart(&psalm, "2026-12-25", 10).unwrap();
        run(&mut desk, link, 100);
        run(&mut phone, link, 101);
        (desk, phone, psalm)
    }

    /// Syncs the one that goes first, the other, and the first again; then both must hold the
    /// same, and a sync more must change and send nothing. Returns what they hold.
    fn settle(desk: &mut Notebook, phone: &mut Notebook, link: &Link, desk_first: bool) -> ByHeart {
        {
            let (first, second) = if desk_first {
                (&mut *desk, &mut *phone)
            } else {
                (&mut *phone, &mut *desk)
            };
            run(first, link, 200);
            run(second, link, 201);
            run(first, link, 202);
        }
        let held = desk.by_heart().unwrap();
        assert_eq!(held, phone.by_heart().unwrap());
        for notebook in [desk, phone] {
            let report = run(notebook, link, 203);
            assert_eq!((report.changed, report.sent), (0, 0));
        }
        assert_eq!(link.0.borrow().records.len(), 1);
        held[0].clone()
    }

    #[test]
    fn a_verse_gone_over_on_two_devices_apart_keeps_both_days() {
        let mut ends = Vec::new();
        for desk_first in [true, false] {
            let link = Link::default();
            let (mut desk, mut phone, psalm) = two_learning(&link);
            // Apart, the desk knows it on the 25th and the phone does not yet on the 26th.
            desk.go_over(&psalm, HowItWent::Knew, "2026-12-25", 20)
                .unwrap();
            phone
                .go_over(&psalm, HowItWent::NotYet, "2026-12-26", 30)
                .unwrap();

            let held = settle(&mut desk, &mut phone, &link, desk_first);
            // Both times, and the rest as the phone, the later, left it: due the next day.
            assert_eq!(held.gone_over, [20, 30]);
            assert_eq!((held.step, held.due.as_deref()), (0, Some("2026-12-27")));
            // A record of its own, a moment after the phone's.
            assert_eq!(held.updated, 31);
            ends.push(held);
        }
        assert_eq!(ends[0], ends[1]);
    }

    #[test]
    fn a_verse_taken_out_on_one_device_keeps_the_day_of_the_other() {
        for desk_first in [true, false] {
            // Gone over on the desk, then taken out on the phone: it is out, and the day stays.
            let link = Link::default();
            let (mut desk, mut phone, psalm) = two_learning(&link);
            desk.go_over(&psalm, HowItWent::Knew, "2026-12-25", 20)
                .unwrap();
            phone.remove_by_heart(&psalm, 30).unwrap();
            let held = settle(&mut desk, &mut phone, &link, desk_first);
            assert_eq!((held.due, held.step, held.updated), (None, 0, 31));
            assert_eq!(held.gone_over, [20]);

            // Taken out on the phone, then gone over on the desk: the later stands, and it is
            // the desk's record as it was.
            let link = Link::default();
            let (mut desk, mut phone, psalm) = two_learning(&link);
            phone.remove_by_heart(&psalm, 15).unwrap();
            let gone = desk
                .go_over(&psalm, HowItWent::Knew, "2026-12-25", 20)
                .unwrap();
            assert_eq!(settle(&mut desk, &mut phone, &link, desk_first), gone);
        }
    }

    #[test]
    fn verses_by_heart_and_prayers_travel_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);
        let psalm = Passage {
            book: "PSA".into(),
            chapter: 23,
            verse: 1,
            end_chapter: 23,
            end_verse: 2,
        };

        desk.add_by_heart(&psalm, "2026-12-25", 10).unwrap();
        let prayer = desk
            .add_prayer("For Anna's new work", Some(&psalm), 11)
            .unwrap();
        desk.add_prayer("Rain for the farm", None, 12).unwrap();
        assert_eq!(run(&mut desk, &link, 100).sent, 3);
        assert_eq!(run(&mut desk, &link, 101).sent, 0);

        assert_eq!(run(&mut phone, &link, 102).changed, 3);
        assert_eq!(
            phone.by_heart().unwrap()[0].due.as_deref(),
            Some("2026-12-25")
        );
        let prayers = phone.prayers().unwrap();
        assert_eq!(prayers.len(), 2);
        assert_eq!(prayers[1].passage.as_ref(), Some(&psalm));

        let gone = phone
            .go_over(&psalm, HowItWent::Knew, "2026-12-25", 20)
            .unwrap();
        phone.set_answered(&prayer.id, true, 21).unwrap();
        phone.remove_prayer(&prayers[0].id, 22).unwrap();
        run(&mut phone, &link, 103);

        assert_eq!(run(&mut desk, &link, 104).changed, 3);
        let learnt = &desk.by_heart().unwrap()[0];
        assert_eq!(
            (learnt.step, learnt.due.as_deref()),
            (1, Some("2026-12-26"))
        );
        assert_eq!(learnt.gone_over, gone.gone_over);
        let left = desk.prayers().unwrap();
        assert_eq!(left.len(), 1);
        assert_eq!(left[0].answered, Some(21));
        // The removed prayer stays on the server as a marker that keeps only its id.
        let sealed = link.0.borrow().records.len();
        assert_eq!(sealed, 3);

        // Put back on the phone, it is on the desk again: the same row, no longer a marker.
        phone
            .change_prayer(&prayers[0].id, "Rain for the farm", None, None, 30)
            .unwrap();
        run(&mut phone, &link, 105);
        assert_eq!(run(&mut desk, &link, 106).changed, 1);
        let back = desk.prayers().unwrap();
        assert_eq!(back.len(), 2);
        assert_eq!(
            (back[0].id.as_str(), back[0].created),
            (prayers[0].id.as_str(), 12)
        );
        assert_eq!(link.0.borrow().records.len(), sealed);
    }

    #[test]
    fn a_film_watched_travels_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        desk.set_watched("GEN", 1, 10).unwrap();
        assert_eq!(run(&mut desk, &link, 100).sent, 1);
        assert_eq!(run(&mut phone, &link, 101).changed, 1);
        assert_eq!(phone.watched_chapters().unwrap()[0].watched, 10);
        assert!(phone.read_chapters().unwrap().is_empty());

        // Watched again on the phone: the later time is the one both keep.
        phone.set_watched("GEN", 1, 20).unwrap();
        run(&mut phone, &link, 102);
        assert_eq!(run(&mut desk, &link, 103).changed, 1);
        assert_eq!(desk.watched_chapters().unwrap()[0].watched, 20);
        assert_eq!(link.0.borrow().records.len(), 1);
    }

    #[test]
    fn a_question_read_travels_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        desk.set_learned("how-to-live", true, 10).unwrap();
        run(&mut desk, &link, 100);
        assert_eq!(run(&mut phone, &link, 101).changed, 1);
        assert_eq!(
            phone.learned_questions().unwrap()[0].question,
            "how-to-live"
        );

        phone.set_learned("how-to-live", false, 20).unwrap();
        run(&mut phone, &link, 102);
        run(&mut desk, &link, 103);
        assert!(desk.learned_questions().unwrap().is_empty());
        assert_eq!(link.0.borrow().records.len(), 1);
    }

    /// What a version from before films were marked does with a film watched: this code has not
    /// changed since, and to it `watched` was a kind like the one here.
    #[test]
    fn a_mark_of_a_kind_this_version_does_not_know_is_kept_and_sent_on() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut newer = device(&key);
        let mut older = device(&key);
        let kept = |notebook: &Notebook| -> Vec<(bool, i64, bool)> {
            notebook
                .conn()
                .prepare("SELECT marked, updated, dirty FROM marks WHERE kind = 'from_later'")
                .unwrap()
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
                .unwrap()
                .collect::<rusqlite::Result<_>>()
                .unwrap()
        };

        newer
            .conn()
            .execute(
                "INSERT INTO marks (kind, book, chapter, verse, marked, updated)
                 VALUES ('from_later', 'GEN', 1, 0, 1, 10)",
                [],
            )
            .unwrap();
        assert_eq!(run(&mut newer, &link, 100).sent, 1);

        // The older one takes it without acting on it, and does not send it back.
        older.set_read("GEN", 1, true, 50).unwrap();
        let report = run(&mut older, &link, 101);
        assert_eq!((report.changed, report.sent), (1, 1));
        assert_eq!(kept(&older), [(true, 10, false)]);
        assert_eq!(older.read_chapters().unwrap().len(), 1);
        assert!(older.favourites().unwrap().is_empty());
        assert_eq!(run(&mut older, &link, 102).sent, 0);
        assert_eq!(link.0.borrow().records.len(), 2);

        // Set up anew against an empty server, it sends everything it has: the mark goes out
        // as it came in.
        let server = Link::default();
        older
            .set_sync_setup(Some(&Setup {
                server: "https://sync.example".into(),
                key: key.clone(),
            }))
            .unwrap();
        assert_eq!(run(&mut older, &server, 200).sent, 2);
        let mut third = device(&key);
        run(&mut third, &server, 201);
        assert_eq!(kept(&third), [(true, 10, false)]);
    }

    #[test]
    fn a_record_of_a_kind_this_version_does_not_know_is_passed_over() {
        let unknown = r#"{"v":1,"kind":"something_new","id":"x","updated":5}"#;
        assert!(serde_json::from_str::<Versioned>(unknown).is_err());

        let key = SyncKey::generate().unwrap();
        let keys = key.keys();
        let link = Link::default();
        let id = keys.id("something_new:x");
        let data = keys.seal(&id, unknown.as_bytes()).unwrap();
        link.0.borrow_mut().records.push((1, Sealed { id, data }));
        link.0.borrow_mut().written = 1;
        let mut desk = device(&key);
        desk.set_read("JHN", 1, true, 10).unwrap();
        let report = run(&mut desk, &link, 100);
        assert_eq!((report.changed, report.sent), (0, 1));
        assert_eq!(desk.read_chapters().unwrap().len(), 1);
        // It stays on the server for a version that knows it.
        assert_eq!(link.0.borrow().records.len(), 2);
    }

    #[test]
    fn a_reading_plan_travels_between_two_devices() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        desk.start_plan("new-testament-90", "2026-12-01", 10)
            .unwrap();
        desk.set_read("MAT", 1, true, 11).unwrap();
        assert_eq!(run(&mut desk, &link, 100).sent, 2);

        assert_eq!(run(&mut phone, &link, 101).changed, 2);
        assert_eq!(phone.plan().unwrap(), desk.plan().unwrap());
        assert_eq!(phone.unsent().unwrap(), 0);

        // The phone moves the plan on, the desk hears of it.
        phone
            .start_plan("new-testament-90", "2026-12-05", 20)
            .unwrap();
        assert_eq!(run(&mut phone, &link, 102).sent, 1);
        assert_eq!(run(&mut desk, &link, 103).changed, 1);
        assert_eq!(desk.plan().unwrap().unwrap().start, "2026-12-05");

        // Stopping it on the desk stops it on the phone, and the chapter read stays read.
        desk.stop_plan(30).unwrap();
        run(&mut desk, &link, 104);
        assert_eq!(run(&mut phone, &link, 105).changed, 1);
        assert_eq!(phone.plan().unwrap(), None);
        assert_eq!(phone.read_chapters().unwrap().len(), 1);

        // Reading it again on the phone reads it again on the desk, from the same time.
        phone
            .restart_plan("new-testament-90", "2026-12-06", 35)
            .unwrap();
        run(&mut phone, &link, 106);
        assert_eq!(run(&mut desk, &link, 107).changed, 1);
        assert_eq!(desk.plan().unwrap().unwrap().since, Some(35));

        // Two devices that start plans of their own end up with the later one.
        desk.start_plan("gospels-30", "2026-12-20", 40).unwrap();
        phone
            .start_plan("psalms-proverbs-31", "2026-12-21", 41)
            .unwrap();
        run(&mut desk, &link, 200);
        run(&mut phone, &link, 201);
        run(&mut desk, &link, 202);
        for notebook in [&desk, &phone] {
            assert_eq!(notebook.plan().unwrap().unwrap().plan, "psalms-proverbs-31");
            assert_eq!(notebook.unsent().unwrap(), 0);
        }
    }

    #[test]
    fn a_plan_record_without_a_restart_is_written_as_before_and_read_by_every_version() {
        let before =
            r#"{"v":1,"kind":"plan","plan":"gospels-30","start":"2026-12-20","updated":5}"#;
        let read: Versioned = serde_json::from_str(before).unwrap();
        assert!(matches!(read.entry, Entry::Plan { since: None, .. }));
        assert_eq!(read.entry.to_json().unwrap(), before);
        let again = Entry::Plan {
            plan: Some("gospels-30".into()),
            start: Some("2026-12-20".into()),
            updated: 5,
            since: Some(4),
            minutes: None,
        };
        assert!(
            again
                .to_json()
                .unwrap()
                .ends_with(r#""updated":5,"since":4}"#)
        );
    }

    #[test]
    fn the_time_for_a_day_travels_with_the_plan() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut phone = device(&key);

        // Said before any plan is followed: it travels all the same.
        desk.set_day_minutes(Some(10), None, 10).unwrap();
        assert_eq!(run(&mut desk, &link, 100).sent, 1);
        assert_eq!(run(&mut phone, &link, 101).changed, 1);
        assert_eq!(phone.day_minutes().unwrap(), Some(10));
        assert_eq!(phone.plan().unwrap(), None);

        // A plan started on the phone is made for that time on both.
        phone.start_plan("bible-year", "2026-12-20", 20).unwrap();
        run(&mut phone, &link, 102);
        run(&mut desk, &link, 103);
        assert_eq!(desk.plan().unwrap(), phone.plan().unwrap());
        assert_eq!(desk.day_minutes().unwrap(), Some(10));

        // Another time in the middle of it, with the first day moved to keep the place.
        desk.set_day_minutes(Some(30), Some("2026-12-24"), 30)
            .unwrap();
        run(&mut desk, &link, 104);
        assert_eq!(run(&mut phone, &link, 105).changed, 1);
        assert_eq!(phone.day_minutes().unwrap(), Some(30));
        assert_eq!(phone.plan().unwrap().unwrap().start, "2026-12-24");

        // Stopping the plan keeps the time; taking the time back keeps the plan stopped.
        phone.stop_plan(40).unwrap();
        run(&mut phone, &link, 106);
        run(&mut desk, &link, 107);
        assert_eq!(desk.plan().unwrap(), None);
        assert_eq!(desk.day_minutes().unwrap(), Some(30));
        desk.set_day_minutes(None, None, 50).unwrap();
        run(&mut desk, &link, 108);
        run(&mut phone, &link, 109);
        assert_eq!(phone.day_minutes().unwrap(), None);
        for notebook in [&desk, &phone] {
            assert_eq!(notebook.unsent().unwrap(), 0);
        }
    }

    #[test]
    fn a_plan_record_with_a_time_is_read_by_a_version_from_before_without_it() {
        // The record as 0.3.32 knew it: the same names, read the same way, and no time.
        #[derive(Deserialize)]
        #[serde(tag = "kind", rename_all = "snake_case")]
        enum Before {
            Plan {
                plan: Option<String>,
                start: Option<String>,
                updated: i64,
                #[serde(default)]
                since: Option<i64>,
            },
        }
        #[derive(Deserialize)]
        struct VersionedBefore {
            v: u8,
            #[serde(flatten)]
            entry: Before,
        }

        let with_time = Entry::Plan {
            plan: Some("bible-year".into()),
            start: Some("2026-12-20".into()),
            updated: 5,
            since: None,
            minutes: Some(10),
        }
        .to_json()
        .unwrap();
        assert_eq!(
            with_time,
            r#"{"v":1,"kind":"plan","plan":"bible-year","start":"2026-12-20","updated":5,"minutes":10}"#
        );

        let read: VersionedBefore = serde_json::from_str(&with_time).unwrap();
        let Before::Plan {
            plan,
            start,
            updated,
            since,
        } = read.entry;
        assert_eq!(read.v, 1);
        assert_eq!(plan.as_deref(), Some("bible-year"));
        assert_eq!(start.as_deref(), Some("2026-12-20"));
        assert_eq!((updated, since), (5, None));

        // When it moves the plan it writes the record back without a time, and as the later
        // change that takes the time away everywhere: the plan stays, at its own length.
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        let mut before = device(&key);
        desk.set_day_minutes(Some(10), None, 1).unwrap();
        desk.start_plan("bible-year", "2026-12-20", 2).unwrap();
        run(&mut desk, &link, 100);
        run(&mut before, &link, 101);
        before
            .conn()
            .execute("UPDATE plan SET minutes = NULL", [])
            .unwrap();
        before.start_plan("bible-year", "2026-12-28", 9).unwrap();
        run(&mut before, &link, 102);
        assert_eq!(run(&mut desk, &link, 103).changed, 1);
        assert_eq!(desk.day_minutes().unwrap(), None);
        let kept = desk.plan().unwrap().unwrap();
        assert_eq!(
            (kept.plan.as_str(), kept.start.as_str()),
            ("bible-year", "2026-12-28")
        );
    }

    #[test]
    fn the_later_change_wins_whichever_device_syncs_first() {
        for later_syncs_first in [true, false] {
            let key = SyncKey::generate().unwrap();
            let link = Link::default();
            let mut desk = device(&key);
            let mut phone = device(&key);
            let id = desk.save_note(note("First"), 10).unwrap().id;
            run(&mut desk, &link, 100);
            run(&mut phone, &link, 100);

            let edit = |body: &str| NoteDraft {
                id: Some(id.clone()),
                ..note(body)
            };
            desk.save_note(edit("From the desk, later"), 50).unwrap();
            phone
                .save_note(edit("From the phone, earlier"), 40)
                .unwrap();

            if later_syncs_first {
                run(&mut desk, &link, 200);
                run(&mut phone, &link, 201);
            } else {
                run(&mut phone, &link, 200);
                run(&mut desk, &link, 201);
                run(&mut phone, &link, 202);
            }
            for notebook in [&desk, &phone] {
                assert_eq!(
                    notebook.note(&id).unwrap().unwrap().body,
                    "From the desk, later"
                );
            }
            // And it settles: another round changes nothing anywhere.
            assert_eq!(run(&mut desk, &link, 300).changed, 0);
            assert_eq!(run(&mut phone, &link, 301).changed, 0);
            assert_eq!(desk.unsent().unwrap() + phone.unsent().unwrap(), 0);
        }
    }

    #[test]
    fn the_server_learns_nothing_it_could_read() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        desk.save_note(note("God so loved"), 10).unwrap();
        desk.set_highlight("PSA", 23, 1..=1, Some(Colour::Green), 11)
            .unwrap();
        run(&mut desk, &link, 100);

        let server = link.0.borrow();
        assert_eq!(server.records.len(), 2);
        for (_, record) in &server.records {
            assert!(record.id.chars().all(|c| c.is_ascii_hexdigit()));
            let bytes = URL_SAFE_NO_PAD.decode(&record.data).unwrap();
            let text = String::from_utf8_lossy(&bytes);
            for secret in ["God", "JHN", "PSA", "green", "note", "highlight"] {
                assert!(!text.contains(secret), "{secret} is readable on the server");
            }
        }
    }

    #[test]
    fn joining_with_notes_of_its_own_merges_both_ways() {
        let key = SyncKey::generate().unwrap();
        let link = Link::default();
        let mut desk = device(&key);
        desk.save_note(note("Desk"), 10).unwrap();
        run(&mut desk, &link, 100);

        // A phone that had notes before it joined.
        let mut phone = Notebook::in_memory().unwrap();
        phone.save_note(note("Phone"), 20).unwrap();
        phone
            .set_sync_setup(Some(&Setup {
                server: "https://sync.example".into(),
                key,
            }))
            .unwrap();
        run(&mut phone, &link, 101);
        run(&mut desk, &link, 102);
        assert_eq!(desk.list_notes("").unwrap().len(), 2);
        assert_eq!(phone.list_notes("").unwrap().len(), 2);
    }
}
