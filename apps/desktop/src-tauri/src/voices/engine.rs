//! What turns a line into sound. The interface asks for one line at a time (what one person says
//! in one verse), so an engine only ever sees a sentence or a few: it does not need to stream.

use std::path::Path;
use std::sync::Arc;

use ptts::checkpoint::{Checkpoint, ResolveOptions};
use ptts::preprocess::Lang;
use ptts::synth::{DeviceKind, Quant, SpeechOptions, Synth};

use super::{EngineKind, Pack, sound};

/// Mono sound: samples from -1 to 1 at `sample_rate` a second.
#[derive(Debug, Clone, PartialEq)]
pub struct Audio {
    pub sample_rate: u32,
    pub samples: Vec<f32>,
}

/// A voice that can speak. One is loaded per pack and kept, and may be used from several
/// threads at once.
pub trait Engine: Send + Sync {
    /// `text` read aloud by `voice` at `speed`, where 1 is the pace of someone reading aloud. A
    /// voice the pack does not have is read by its narrator.
    fn synthesize(&self, text: &str, voice: &str, speed: f32) -> Result<Audio, String>;
}

/// Whether this build of Sinai can speak with packs made for `kind`.
pub const fn built_in(kind: EngineKind) -> bool {
    match kind {
        EngineKind::Phonon | EngineKind::Tone => true,
        // Joins the build with the Swedish voice (docs/research/natural-voices.md). Until then its
        // pack is not offered.
        EngineKind::SherpaVits => false,
    }
}

/// Loads the engine for `pack`, installed in `folder`.
pub fn load(pack: &Pack, folder: &Path) -> Result<Arc<dyn Engine>, String> {
    match pack.engine {
        EngineKind::Tone => Ok(Arc::new(Tone)),
        EngineKind::Phonon => Phonon::load(folder)
            .map(|phonon| Arc::new(phonon) as Arc<dyn Engine>)
            .map_err(|error| format!("The {} voices could not be opened: {error}.", pack.name)),
        // sherpa-onnx: `OfflineTts::create` with the pack's VITS model and tokens, phonemes
        // from `piper-phonemize`.
        EngineKind::SherpaVits => Err(format!(
            "The {} voice needs a part that is not in this version of Sinai.",
            pack.name
        )),
    }
}

/// Refuses what no voice can read.
fn check(text: &str, speed: f32) -> Result<(), String> {
    if text.trim().is_empty() {
        return Err("There is nothing to read.".to_owned());
    }
    if !(0.25..=4.0).contains(&speed) {
        return Err("That speed is out of range.".to_owned());
    }
    Ok(())
}

/// The voices of the English pack, each in a file of its name, and how many letters a second it
/// reads when left to itself (measured over the lines in `the_cast_reads`). The first narrates.
pub const CAST: [(&str, f32); 16] = [
    ("spencer", 17.7),
    ("hugh", 18.6),
    ("vyrmathrax", 14.1),
    ("edwin", 18.9),
    ("sterling", 19.7),
    ("miles", 19.1),
    ("alfie", 20.4),
    ("teddy", 19.0),
    ("grub", 15.6),
    ("mortlake", 15.0),
    ("fennick", 18.3),
    ("bryony", 19.1),
    ("everly", 17.6),
    ("morwenna", 14.9),
    ("stairs", 14.8),
    ("azgorath", 14.4),
];

/// The pace every voice is brought to, in letters a second: about 165 words a minute, as a person
/// reads the Bible aloud. Left to themselves the voices talk a good deal faster.
const PACE: f32 = 14.5;

/// Gradium's Phonon.
struct Phonon(Synth);

impl Phonon {
    fn load(folder: &Path) -> ptts::Result<Self> {
        let options = ResolveOptions {
            quant: Quant::Q80,
            weights: None,
        };
        let checkpoint = Checkpoint::resolve(folder, options)?;
        let mut builder = checkpoint.builder(Lang::En).device(DeviceKind::Cpu);
        for (voice, _) in CAST {
            builder = builder.add_voice(voice, folder.join(format!("{voice}.safetensors")));
        }
        builder.build().map(Self)
    }

    /// `text` as `voice` says it, at the voice's own pace. Now and then a voice drops a word or
    /// says one twice, which shows in the length: such a take is thrown away and the line said
    /// again, and the best of three is kept.
    #[allow(clippy::cast_precision_loss, reason = "a few seconds of samples")]
    fn take(&self, text: &str, voice: &str, pace: f32) -> ptts::Result<Vec<f32>> {
        let rate = self.0.sample_rate();
        let expected = 0.25 + text.chars().count() as f32 / pace;
        let mut best: Option<(f32, Vec<f32>)> = None;
        for seed in 1..=3 {
            let options = SpeechOptions::default().voice(voice).seed(seed);
            let samples = sound::trim(&self.0.say_with(text, &options)?, rate);
            let off = (samples.len() as f32 / rate as f32 / expected).ln().abs();
            if best.as_ref().is_none_or(|(least, _)| off < *least) {
                best = Some((off, samples));
            }
            if off < 0.4 {
                break;
            }
        }
        Ok(best.map(|(_, samples)| samples).unwrap_or_default())
    }
}

impl Engine for Phonon {
    fn synthesize(&self, text: &str, voice: &str, speed: f32) -> Result<Audio, String> {
        check(text, speed)?;
        let (voice, pace) = CAST
            .into_iter()
            .find(|(name, _)| *name == voice)
            .unwrap_or(CAST[0]);
        let sample_rate = self.0.sample_rate();
        let said = self
            .take(&as_said(text), voice, pace)
            .map_err(|error| format!("The natural voice could not read this: {error}."))?;
        let slowed = (PACE / pace).clamp(0.75, 1.1);
        let mut samples = sound::at_pace(&said, slowed * speed, sample_rate);
        sound::level(&mut samples);
        Ok(Audio {
            sample_rate,
            samples,
        })
    }
}

/// Words of the King James that the voices stumble on, as they should be said. The voices take
/// plain letters only, so a word can only be spelled as it sounds. Only words they were measured
/// to say wrong, and their kin, are here: stedfast, musick and bason they already read right.
const SAID: [(&str, &str); 22] = [
    ("calledst", "called'st"),
    ("carcase", "carcass"),
    ("carcases", "carcasses"),
    ("didst", "did'st"),
    ("dost", "dust"),
    ("doth", "duhth"),
    ("ere", "air"),
    ("jubile", "jubilee"),
    ("lothe", "loathe"),
    ("lothed", "loathed"),
    ("lotheth", "loatheth"),
    ("lothing", "loathing"),
    ("plaister", "plaster"),
    ("plaistered", "plastered"),
    ("rereward", "rearward"),
    ("saidst", "said'st"),
    ("saith", "sayeth"),
    ("subtil", "subtle"),
    ("subtilly", "subtly"),
    ("subtilty", "subtlety"),
    // With a capital it is said "though".
    ("thou", "thou"),
    ("ye", "yee"),
];

/// Verbs whose -eth and -est the voices swallow ("maketh" as "makes", "goest" as "ghost") unless
/// an apostrophe sets the ending apart: "make'eth". Most other verbs they read right.
const VERBS: [&str; 22] = [
    "bear", "cause", "come", "cri", "desire", "die", "do", "give", "go", "hate", "hide", "judge",
    "leave", "lie", "liv", "love", "make", "rejoic", "rule", "save", "see", "take",
];

/// How to spell `word` so that it is said right, if the voices would not. Always in small
/// letters: the engine gives the first word its capital.
fn respelled(word: &str) -> Option<String> {
    let word = word.to_lowercase();
    if let Some((_, said)) = SAID.iter().find(|(written, _)| *written == word) {
        return Some((*said).to_owned());
    }
    if word.contains("shew") {
        return Some(word.replace("shew", "show"));
    }
    let stem = word
        .strip_suffix("eth")
        .or_else(|| word.strip_suffix("est"))?;
    let verb = VERBS
        .iter()
        .find(|verb| verb.strip_suffix('e').unwrap_or(verb) == stem)?;
    Some(format!("{verb}'{}", &word[stem.len()..]))
}

/// `text` as it is handed to a voice: without quotation marks and brackets, which it can only
/// stumble on, and ending as a sentence, so that a voice does not trail off.
fn as_said(text: &str) -> String {
    let letters: Vec<char> = text.chars().collect();
    let mut out = String::with_capacity(text.len());
    for (at, &letter) in letters.iter().enumerate() {
        let before = at.checked_sub(1).and_then(|n| letters.get(n));
        let inside = before.is_some_and(|c| c.is_alphabetic())
            && letters.get(at + 1).is_some_and(|c| c.is_alphabetic());
        match letter {
            '\u{2019}' | '\'' if inside => out.push('\''),
            '\u{201c}' | '\u{201d}' | '"' | '\u{2018}' | '\u{2019}' | '\'' | '(' | ')' | '['
            | ']' => {}
            '\u{2014}' => out.push_str(", "),
            other => out.push(other),
        }
    }
    let words: Vec<String> = out
        .split_whitespace()
        .map(|word| {
            let bare = word.trim_matches(|c: char| !c.is_alphabetic());
            respelled(bare).map_or_else(|| word.to_owned(), |said| word.replace(bare, &said))
        })
        .collect();
    let mut said = words.join(" ");
    let end = said.trim_end_matches([',', ';', ':', ' ']).len();
    let pauses = end < said.len();
    said.truncate(end);
    if pauses {
        said.push(',');
    } else if said.ends_with(char::is_alphanumeric) {
        said.push('.');
    }
    // The engine would give it back its capital; a comma before it keeps it small, and is not heard.
    if said.split(|c: char| !c.is_alphabetic()).next() == Some("thou") {
        said.insert_str(0, ", ");
    }
    said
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
    fn synthesize(&self, text: &str, _voice: &str, speed: f32) -> Result<Audio, String> {
        check(text, speed)?;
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
        let short = Tone.synthesize("Jesus wept.", "", 1.0).unwrap();
        let long = Tone
            .synthesize("In the beginning God created the heaven.", "", 1.0)
            .unwrap();
        let fast = Tone.synthesize("Jesus wept.", "", 2.0).unwrap();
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
        assert!(Tone.synthesize("  ", "", 1.0).is_err());
        assert!(Tone.synthesize("Amen.", "", 0.0).is_err());
    }

    #[test]
    fn lines_are_handed_over_as_they_should_be_said() {
        assert_eq!(
            as_said("\u{201c}Call upon the Lord\u{2019}s name,\u{201d}"),
            "Call upon the Lord's name,"
        );
        assert_eq!(
            as_said("Now the serpent was subtil, more than any"),
            "Now the serpent was subtle, more than any."
        );
        assert_eq!(
            as_said("(for he said, \u{2018}Go\u{2014}now.\u{2019})"),
            "for he said, Go, now."
        );
        assert_eq!(as_said("Where art thou?"), "Where art thou?");
    }

    #[test]
    fn old_words_are_spelled_as_they_sound() {
        assert_eq!(
            as_said("For God doth know that in the day ye eat thereof,"),
            "For God duhth know that in the day yee eat thereof,"
        );
        assert_eq!(
            as_said("He maketh me; he leadeth me: Whither thou goest, seest thou?"),
            "He make'eth me; he leadeth me: Whither thou go'est, see'est thou?"
        );
        assert_eq!(
            as_said("The voice of one that crieth, Shew us, and he sheweth"),
            "The voice of one that cri'eth, show us, and he showeth."
        );
        // Never with a capital, wherever it stands.
        assert_eq!(
            as_said("Thou shalt not kill. Thou shalt not steal."),
            ", thou shalt not kill. thou shalt not steal."
        );
        assert_eq!(as_said("Though he slay me"), "Though he slay me.");
        // Names and words that only look alike.
        for line in [
            "Seth and Heth.",
            "His teeth are the best.",
            "Love the priest.",
        ] {
            assert_eq!(as_said(line), line);
        }
    }

    /// Reads a line in every voice and prints its pace, for `CAST`. It needs the pack, so it is
    /// run by hand: `PACK=<folder> cargo test -p bible-desktop the_cast -- --ignored --nocapture`,
    /// and with `OUT=<folder>` it keeps what was said.
    #[test]
    #[ignore = "needs the voices, which are not in the repository"]
    #[allow(clippy::cast_precision_loss, reason = "a few seconds of samples")]
    fn the_cast_reads() {
        let folder = std::path::PathBuf::from(std::env::var("PACK").unwrap());
        let phonon = Phonon::load(&folder).unwrap();
        let lines = [
            "Comfort ye, comfort ye my people, saith your God.",
            "How long wilt thou forget me, O Lord? for ever? how long wilt thou hide thy face from me?",
            "And it came to pass in those days, that there went out a decree from Caesar Augustus.",
            "I have fought a good fight, I have finished my course, I have kept the faith.",
        ];
        for (voice, pace) in CAST {
            let (mut letters, mut seconds) = (0, 0.0);
            let began = std::time::Instant::now();
            for line in lines {
                letters += line.chars().count();
                seconds += phonon.take(line, voice, pace).unwrap().len() as f32 / 24_000.0;
            }
            let took = began.elapsed().as_secs_f32();
            let own = letters as f32 / (seconds - 0.25 * lines.len() as f32);
            println!(
                "(\"{voice}\", {own:.1}), // {:.1}x real time",
                seconds / took
            );
            if let Ok(out) = std::env::var("OUT") {
                let audio = phonon.synthesize(lines[0], voice, 1.0).unwrap();
                let file = Path::new(&out).join(format!("{voice}.wav"));
                std::fs::write(file, super::super::wav::encode(&audio)).unwrap();
            }
        }
    }

    /// Says the lines of a chapter's film to files, to be measured (apps/desktop/scripts/film.py):
    /// a name, a voice and the words in each row of LINES, to OUT.
    #[test]
    #[ignore = "needs the voices, which are not in the repository"]
    fn says_a_film() {
        let path = |name| std::path::PathBuf::from(std::env::var(name).unwrap());
        let phonon = Phonon::load(&path("PACK")).unwrap();
        for line in std::fs::read_to_string(path("LINES")).unwrap().lines() {
            let mut parts = line.split('\t');
            let [name, voice, text] = [(); 3].map(|()| parts.next().unwrap());
            let file = path("OUT").join(format!("{name}.wav"));
            let audio = phonon.synthesize(text, voice, 1.0).unwrap();
            std::fs::write(file, super::super::wav::encode(&audio)).unwrap();
        }
    }
}
