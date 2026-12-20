//! Core library for Sinai, a Bible reader.
//!
//! Holds the canon, the content model, the module file format, search, and the reader's notes. It knows nothing about any
//! user interface, so the same code can sit behind a desktop shell, a phone app or a web build.

pub mod canon;
pub mod content;
pub mod error;
pub mod module;
pub mod notes;
pub mod search;

pub use error::{Error, Result};
