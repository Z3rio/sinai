//! Core library for Sinai, a Bible reader.
//!
//! Holds the canon, the content model and the module file format. It knows nothing about any
//! user interface, so the same code can sit behind a desktop shell, a phone app or a web build.

pub mod canon;
pub mod content;
pub mod error;
pub mod module;
pub mod search;

pub use error::{Error, Result};
