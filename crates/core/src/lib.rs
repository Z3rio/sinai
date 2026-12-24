//! Core library for Sinai, a Bible reader.
//!
//! Holds the canon, the content model, the module file format, search, the people and places the
//! text names, the reader's notes and syncing them. It knows nothing about any user interface, so
//! the same code can sit behind a desktop shell, a phone app or a web build.

pub mod by_heart;
pub mod canon;
pub mod content;
pub mod error;
pub mod module;
pub mod notes;
pub mod numbering;
pub mod plans;
pub mod prayers;
pub mod search;
pub mod study;
pub mod sync;

pub use error::{Error, Result};
