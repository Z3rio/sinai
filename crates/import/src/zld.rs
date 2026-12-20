//! Reads dictionaries in `CrossWire`'s SWORD format (the `zLD` driver), such as Easton's Bible
//! Dictionary and Hitchcock's Bible Names.
//!
//! A zLD dictionary is four files with one name: `.idx` has an 8-byte record for each entry
//! (where its record in `.dat` starts, and how long it is); a `.dat` record is the headword, a
//! newline, then the block the text is in and its place in the block (4 bytes each); `.zdx` says
//! where each block is in `.zdt`, which holds the blocks compressed with zlib. An unpacked block
//! starts with the number of entries in it, then the start and length of each, then the texts.
//! A record whose text starts with `@LINK` points to another headword instead.

use std::path::{Path, PathBuf};

use crate::Error;

/// One entry of a dictionary.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    /// The headword, as the module writes it (usually in capitals: `AARON`).
    pub key: String,
    /// The entry's text, in the module's own markup (TEI for Easton and Hitchcock).
    pub text: String,
}

/// Reads a SWORD dictionary unpacked at `root`, the folder that holds `mods.d` and `modules`.
/// Linked entries are left out; their targets are entries of their own.
pub fn read_dictionary(root: &Path) -> Result<Vec<Entry>, Error> {
    read_files(&data_path(root)?)
}

/// Reads the dictionary whose four files are `base` with the extensions `idx`, `dat`, `zdx` and
/// `zdt`.
pub fn read_files(base: &Path) -> Result<Vec<Entry>, Error> {
    let read = |extension: &str| {
        let path = base.with_extension(extension);
        std::fs::read(&path).map_err(|source| Error::Read { path, source })
    };
    parse(&read("idx")?, &read("dat")?, &read("zdx")?, &read("zdt")?)
}

/// Where the module's `.conf` says its files are.
fn data_path(root: &Path) -> Result<PathBuf, Error> {
    let folder = root.join("mods.d");
    let conf = std::fs::read_dir(&folder)
        .map_err(|source| Error::Read {
            path: folder.clone(),
            source,
        })?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .find(|path| {
            path.extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("conf"))
        })
        .ok_or_else(|| Error::Damaged(format!("no .conf file in {}", folder.display())))?;
    let text = std::fs::read(&conf).map_err(|source| Error::Read {
        path: conf.clone(),
        source,
    })?;
    let text = String::from_utf8_lossy(&text);
    let value = |key: &str| {
        text.lines()
            .find_map(|line| line.strip_prefix(key)?.strip_prefix('='))
            .map(str::trim)
    };
    if !value("ModDrv").is_some_and(|driver| driver.eq_ignore_ascii_case("zLD")) {
        return Err(Error::Unsupported(
            "only zLD dictionaries can be read so far".into(),
        ));
    }
    let data = value("DataPath").ok_or_else(|| Error::Damaged("no DataPath".into()))?;
    Ok(root.join(data.trim_start_matches("./")))
}

fn u32_at(bytes: &[u8], at: usize) -> Option<usize> {
    let word: [u8; 4] = bytes.get(at..at.checked_add(4)?)?.try_into().ok()?;
    usize::try_from(u32::from_le_bytes(word)).ok()
}

/// Reads the entries out of the four files' contents.
fn parse(idx: &[u8], dat: &[u8], zdx: &[u8], zdt: &[u8]) -> Result<Vec<Entry>, Error> {
    let damaged = |what: &str| Error::Damaged(format!("dictionary: {what}"));
    let mut blocks: Vec<Option<Vec<u8>>> = vec![None; zdx.len() / 8];
    let mut entries = Vec::with_capacity(idx.len() / 8);
    for record in idx.chunks_exact(8) {
        let start = u32_at(record, 0).ok_or_else(|| damaged("index"))?;
        let size = u32_at(record, 4).ok_or_else(|| damaged("index"))?;
        let found = dat
            .get(start..start + size)
            .ok_or_else(|| damaged("an index record runs past the end"))?;
        let newline = found
            .iter()
            .position(|&byte| byte == b'\n')
            .ok_or_else(|| damaged("a headword has no end"))?;
        let key = String::from_utf8_lossy(&found[..newline])
            .trim_end_matches('\r')
            .to_owned();
        let rest = &found[newline + 1..];
        if rest.starts_with(b"@LINK") {
            continue;
        }
        let block = u32_at(rest, 0).ok_or_else(|| damaged("an entry has no block"))?;
        let within = u32_at(rest, 4).ok_or_else(|| damaged("an entry has no block"))?;
        let unpacked = match blocks.get_mut(block) {
            Some(Some(unpacked)) => unpacked,
            Some(slot) => {
                let at = u32_at(zdx, block * 8).ok_or_else(|| damaged("block index"))?;
                let length = u32_at(zdx, block * 8 + 4).ok_or_else(|| damaged("block index"))?;
                let packed = zdt
                    .get(at..at + length)
                    .ok_or_else(|| damaged("a block runs past the end"))?;
                let unpacked = miniz_oxide::inflate::decompress_to_vec_zlib(packed)
                    .map_err(|_| damaged("a block does not decompress"))?;
                slot.insert(unpacked)
            }
            None => return Err(damaged("an entry points to a missing block")),
        };
        let count = u32_at(unpacked, 0).ok_or_else(|| damaged("block"))?;
        if within >= count {
            return Err(damaged("an entry points past the end of its block"));
        }
        let text_at = u32_at(unpacked, 4 + within * 8).ok_or_else(|| damaged("block"))?;
        let text_size = u32_at(unpacked, 8 + within * 8).ok_or_else(|| damaged("block"))?;
        let text = unpacked
            .get(text_at..text_at + text_size)
            .ok_or_else(|| damaged("an entry runs past its block"))?;
        // Some blocks end each text with a NUL.
        let text = String::from_utf8_lossy(text)
            .trim_end_matches('\0')
            .to_owned();
        entries.push(Entry { key, text });
    }
    Ok(entries)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Builds the four files of a dictionary of `(headword, text)`, all in one block, plus a
    /// linked headword.
    fn files(entries: &[(&str, &str)]) -> (Vec<u8>, Vec<u8>, Vec<u8>, Vec<u8>) {
        let mut block = Vec::new();
        let count = u32::try_from(entries.len()).unwrap();
        block.extend(count.to_le_bytes());
        let mut at = 4 + entries.len() * 8;
        for (_, text) in entries {
            block.extend(u32::try_from(at).unwrap().to_le_bytes());
            block.extend(u32::try_from(text.len()).unwrap().to_le_bytes());
            at += text.len();
        }
        for (_, text) in entries {
            block.extend(text.as_bytes());
        }
        let zdt = miniz_oxide::deflate::compress_to_vec_zlib(&block, 6);
        let mut zdx = Vec::new();
        zdx.extend(0u32.to_le_bytes());
        zdx.extend(u32::try_from(zdt.len()).unwrap().to_le_bytes());

        let mut idx = Vec::new();
        let mut dat = Vec::new();
        let mut add = |record: Vec<u8>| {
            idx.extend(u32::try_from(dat.len()).unwrap().to_le_bytes());
            idx.extend(u32::try_from(record.len()).unwrap().to_le_bytes());
            dat.extend(record);
        };
        for (number, (key, _)) in entries.iter().enumerate() {
            let mut record = format!("{key}\n").into_bytes();
            record.extend(0u32.to_le_bytes());
            record.extend(u32::try_from(number).unwrap().to_le_bytes());
            add(record);
        }
        add(b"JOSEPHUS\n@LINK JOSEPH\n".to_vec());
        (idx, dat, zdx, zdt)
    }

    #[test]
    fn entries_come_out_of_their_blocks() {
        let (idx, dat, zdx, zdt) = files(&[
            (
                "AARON",
                "<entryFree n=\"Aaron\"><def>a teacher; lofty</def></entryFree>",
            ),
            ("JOSEPH", "<def>increase; addition</def>\0"),
        ]);
        let entries = parse(&idx, &dat, &zdx, &zdt).unwrap();
        assert_eq!(
            entries,
            [
                Entry {
                    key: "AARON".into(),
                    text: "<entryFree n=\"Aaron\"><def>a teacher; lofty</def></entryFree>".into(),
                },
                Entry {
                    key: "JOSEPH".into(),
                    text: "<def>increase; addition</def>".into(),
                },
            ]
        );
    }

    #[test]
    fn damaged_files_are_an_error() {
        let (idx, dat, zdx, zdt) = files(&[("AARON", "a teacher")]);
        assert!(parse(&idx, &dat[..3], &zdx, &zdt).is_err());
        assert!(parse(&idx, &dat, &zdx, &zdt[..4]).is_err());
        assert!(parse(&idx, &dat, &[], &zdt).is_err());
    }
}
