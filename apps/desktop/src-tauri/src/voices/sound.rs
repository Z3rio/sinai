//! What is done to a voice's sound before it is played, so that a cast of many voices sounds like
//! one reading: silence cut from its ends, all of them as loud as each other, and the pace.
#![allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "lengths of a few seconds of samples, and factors near 1"
)]

/// Quieter than this, on average over 10 ms, is silence. A last `d` or `t`, or the ring of a deep
/// voice, is no louder than 0.002; between lines the voices are at 0.0002.
const SILENCE: f32 = 0.0006;
/// How loud every voice is made, as the root mean square of where it speaks.
const LOUDNESS: f32 = 0.11;

/// `samples` without the silence before and after the words, but for a breath of it.
pub fn trim(samples: &[f32], sample_rate: u32) -> Vec<f32> {
    let window = (sample_rate / 100).max(1) as usize;
    let loud = |piece: &[f32]| {
        piece.iter().map(|sample| sample.abs()).sum::<f32>() / piece.len() as f32 > SILENCE
    };
    let first = samples.chunks(window).position(loud).unwrap_or(0);
    let last = samples.chunks(window).rposition(loud).unwrap_or(0);
    let start = first.saturating_sub(2) * window;
    let end = ((last + 6) * window).min(samples.len());
    samples.get(start..end).unwrap_or_default().to_vec()
}

/// `samples` made as loud as every other voice, its peaks rounded off rather than cut.
pub fn level(samples: &mut [f32]) {
    let (sum, count) = samples
        .iter()
        .filter(|sample| sample.abs() > 0.01)
        .fold((0.0, 0u32), |(sum, count), sample| {
            (sum + sample * sample, count + 1)
        });
    if count == 0 {
        return;
    }
    let gain = LOUDNESS / (sum / count as f32).sqrt();
    let peak = samples.iter().fold(0.0f32, |peak, x| peak.max(x.abs())) * gain;
    for sample in samples {
        let louder = *sample * gain;
        *sample = if peak > 0.95 { louder.tanh() } else { louder };
    }
}

/// The same voice at `rate` of its pace, its pitch unchanged: short overlapping pieces laid closer
/// together or further apart, each taken from where it best follows on from the last (WSOLA).
pub fn at_pace(samples: &[f32], rate: f32, sample_rate: u32) -> Vec<f32> {
    let hop = (sample_rate / 40) as usize;
    let (piece, look) = (hop * 2, hop * 3 / 5);
    if (rate - 1.0).abs() < 0.03 || samples.len() < piece * 3 {
        return samples.to_vec();
    }
    let mut padded = vec![0.0; look];
    padded.extend_from_slice(samples);
    padded.resize(padded.len() + piece + look * 2, 0.0);
    let window: Vec<f32> = (0..piece)
        .map(|n| 0.5 - 0.5 * (std::f32::consts::TAU * n as f32 / piece as f32).cos())
        .collect();
    let mut out = vec![0.0f32; (padded.len() as f32 / rate) as usize + piece * 2];
    let mut at = look;
    let mut placed = 0;
    loop {
        let want = (placed as f32 * hop as f32 * rate) as usize + look;
        if want + piece + look + hop >= padded.len() {
            break;
        }
        at = if placed == 0 {
            want
        } else {
            // What would have come next, had the last piece simply gone on.
            best_match(&padded, at + hop, want - look, look * 2, piece)
        };
        let to = placed * hop;
        for ((slot, sample), weight) in out[to..].iter_mut().zip(&padded[at..]).zip(&window) {
            *slot += sample * weight;
        }
        placed += 1;
    }
    out.truncate(placed * hop);
    out
}

/// Where in `sound`, from `from` and up to `span` after it, the `piece` samples are most like
/// those at `like`.
fn best_match(sound: &[f32], like: usize, from: usize, span: usize, piece: usize) -> usize {
    let pattern = &sound[like..like + piece];
    let score = |at: usize| {
        let (dot, energy) = sound[at..at + piece]
            .iter()
            .zip(pattern)
            .fold((0.0, 1e-6), |(dot, energy), (a, b)| {
                (dot + a * b, energy + a * a)
            });
        dot / f32::sqrt(energy)
    };
    (from..=from + span)
        .map(|at| (at, score(at)))
        .max_by(|a, b| a.1.total_cmp(&b.1))
        .map_or(from, |(at, _)| at)
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: u32 = 24_000;

    fn hum(seconds: f32) -> Vec<f32> {
        (0..(seconds * RATE as f32) as usize)
            .map(|n| 0.3 * (std::f32::consts::TAU * 150.0 * n as f32 / RATE as f32).sin())
            .collect()
    }

    fn crossings_a_second(samples: &[f32]) -> f32 {
        let crossed = samples.windows(2).filter(|w| w[0] <= 0.0 && w[1] > 0.0);
        crossed.count() as f32 * RATE as f32 / samples.len() as f32
    }

    #[test]
    fn a_slower_or_faster_pace_changes_the_length_and_not_the_pitch() {
        let sound = hum(2.0);
        for rate in [0.8, 1.25, 1.5] {
            let paced = at_pace(&sound, rate, RATE);
            let wanted = sound.len() as f32 / rate;
            assert!((paced.len() as f32 / wanted - 1.0).abs() < 0.05, "{rate}");
            assert!((crossings_a_second(&paced) - 150.0).abs() < 4.0, "{rate}");
            assert!(paced.iter().all(|sample| sample.abs() < 0.4), "{rate}");
        }
        assert_eq!(at_pace(&sound, 1.0, RATE), sound);
        assert_eq!(at_pace(&[0.1; 50], 0.8, RATE), [0.1; 50]);
    }

    #[test]
    fn silence_goes_from_both_ends_and_stays_between_the_words() {
        let mut sound = vec![0.0; RATE as usize];
        sound.extend(hum(1.0));
        sound.extend(vec![0.0; RATE as usize / 2]);
        sound.extend(hum(1.0));
        sound.extend(vec![0.0; RATE as usize]);
        let trimmed = trim(&sound, RATE);
        let seconds = trimmed.len() as f32 / RATE as f32;
        assert!((2.5..2.6).contains(&seconds), "{seconds}");
        // A last sound far softer than the words, as in "field", is not silence.
        let soft: Vec<f32> = hum(0.1).iter().map(|sample| sample * 0.01).collect();
        sound.truncate(sound.len() - RATE as usize);
        sound.extend(vec![0.0; RATE as usize / 10]);
        sound.extend(soft);
        sound.extend(vec![0.0; RATE as usize]);
        let longer = trim(&sound, RATE).len() - trimmed.len();
        assert!(
            longer.abs_diff(RATE as usize / 5) <= RATE as usize / 100,
            "{longer}"
        );
        assert!(trim(&[], RATE).is_empty());
    }

    #[test]
    fn a_quiet_voice_and_a_loud_one_come_out_alike() {
        let loudness = |by: f32| {
            let mut sound: Vec<f32> = hum(1.0).iter().map(|sample| sample * by).collect();
            level(&mut sound);
            assert!(sound.iter().all(|sample| sample.abs() <= 1.0));
            (sound.iter().map(|x| x * x).sum::<f32>() / sound.len() as f32).sqrt()
        };
        assert!((loudness(0.2) - loudness(2.0)).abs() < 0.01);
        let mut silence = [0.0; 100];
        level(&mut silence);
        assert!(silence.iter().all(|sample| sample.abs() < 1e-9));
    }
}
