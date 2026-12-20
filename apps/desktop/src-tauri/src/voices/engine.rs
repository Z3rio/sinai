//! What turns a verse into sound. The interface asks for one verse at a time, so an engine only
//! ever sees a sentence or a few: it does not need to stream.

use std::path::Path;
use std::sync::Arc;

use super::{EngineKind, Pack};

/// Mono sound: samples from -1 to 1 at `sample_rate` a second.
#[derive(Debug, Clone, PartialEq)]
pub struct Audio {
    pub sample_rate: u32,
    pub samples: Vec<f32>,
}

/// A voice that can speak. One is loaded per pack and kept, and may be used from several
/// threads at once.
pub trait Engine: Send + Sync {
    /// `text` read aloud at `speed`, where 1 is the voice's own pace.
    fn synthesize(&self, text: &str, speed: f32) -> Result<Audio, String>;
}

/// Whether this build of Sinai can speak with packs made for `kind`.
pub const fn built_in(kind: EngineKind) -> bool {
    match kind {
        // The engines join the build once the owner has agreed to what they download:
        // see docs/research/natural-voices.md. Until then their packs are not offered.
        EngineKind::Phonon | EngineKind::SherpaVits => false,
        EngineKind::Tone => true,
    }
}

/// Loads the engine for `pack`, installed in `folder`.
pub fn load(pack: &Pack, folder: &Path) -> Result<Arc<dyn Engine>, String> {
    let _ = folder;
    match pack.engine {
        EngineKind::Tone => Ok(Arc::new(Tone)),
        // Phonon: `ptts::Checkpoint::locate(folder)`, then `builder(Lang::En).build()`.
        // sherpa-onnx: `OfflineTts::create` with the pack's VITS model and tokens, phonemes
        // from `piper-phonemize`.
        EngineKind::Phonon | EngineKind::SherpaVits => Err(format!(
            "The {} voice needs a part that is not in this version of Sinai.",
            pack.name
        )),
    }
}

/// A stand-in voice for tests: a soft tone, longer for longer text and shorter when faster, so
/// the whole path from the interface to the speakers can be tried without a real voice.
pub struct Tone;

impl Tone {
    pub const SAMPLE_RATE: u32 = 24_000;
}

impl Engine for Tone {
    #[allow(
        clippy::cast_precision_loss,
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "a few seconds of samples, always positive"
    )]
    fn synthesize(&self, text: &str, speed: f32) -> Result<Audio, String> {
        if text.trim().is_empty() {
            return Err("There is nothing to read.".to_owned());
        }
        if !(0.25..=4.0).contains(&speed) {
            return Err("That speed is out of range.".to_owned());
        }
        let rate = f64::from(Self::SAMPLE_RATE);
        // About as long as a person takes to say it: 60 ms a letter.
        let seconds = 0.06 * text.chars().count() as f64 / f64::from(speed);
        let length = (seconds * rate).round() as usize;
        let fade = (rate * 0.01) as usize;
        let samples = (0..length)
            .map(|n| {
                let t = n as f64 / rate;
                let edge = n.min(length - 1 - n);
                let envelope = if edge < fade {
                    edge as f64 / fade as f64
                } else {
                    1.0
                };
                (0.2 * envelope * (std::f64::consts::TAU * 220.0 * t).sin()) as f32
            })
            .collect();
        Ok(Audio {
            sample_rate: Self::SAMPLE_RATE,
            samples,
        })
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    #[test]
    fn the_tone_follows_the_length_of_the_text_and_the_speed() {
        let short = Tone.synthesize("Jesus wept.", 1.0).unwrap();
        let long = Tone
            .synthesize("In the beginning God created the heaven.", 1.0)
            .unwrap();
        let fast = Tone.synthesize("Jesus wept.", 2.0).unwrap();
        assert_eq!(short.sample_rate, 24_000);
        assert!(long.samples.len() > short.samples.len());
        assert_eq!(fast.samples.len(), short.samples.len() / 2);
        assert!(short.samples.iter().all(|sample| sample.abs() <= 0.2));
        assert!(
            short
                .samples
                .first()
                .is_some_and(|first| first.abs() < 1e-6)
        );
        assert!(Tone.synthesize("  ", 1.0).is_err());
        assert!(Tone.synthesize("Amen.", 0.0).is_err());
    }
}
