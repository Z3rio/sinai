# Natural voices for read aloud

Research of 20 December 2026; what was built from it since is at the end. Nothing was downloaded
for the research: every fact below comes from a project's
own pages, its repository, its Hugging Face model card and file list, or release metadata read
through the GitHub and crates.io APIs. Where a source could not be checked, this page says so.

**The question.** Read aloud uses the system's voices (`apps/desktop/src/speech.ts`). On
Windows, WebView2 offers only David, Mark, Zira and Bengt, which the owner finds unacceptable,
and Microsoft's natural voices are not open to other apps. The aim is a voice built into Sinai
that the reader downloads once and that then reads offline, for English (KJV) and Swedish
(Svenska 1917). It should be whichever sounds best, as long as it reads faster than real time
on an ordinary laptop and could run on an iPhone.

## Recommendation

- **English: Phonon 31M** (Gradium).
  - Apache-2.0, 65 MB.
  - The best-rated small open voice: it is above Kokoro in the public arena, and it is smaller
    and faster.
  - Its Rust runtime, `ptts`, is pure Rust: no native library and no phonemizer, so nothing
    GPL ships with it.
- **Swedish: Piper `sv_SE-nst-medium`** through sherpa-onnx.
  - CC0 data, 67 MB.
  - Its phonemes are made from the Svenska 1917 text when the module is built, so espeak-ng
    (GPL) is a build tool and never part of the app.
  - **Listen before deciding.** Kitten TTS 2 Mini's Swedish voices may well sound better, but
    no published comparison covers Swedish. It is Apache-2.0 and 83 MB, and it can be used as
    soon as sherpa-onnx supports it.
- **Not chosen.** Kokoro stays the fallback for English. Supertonic 3 (Swedish, use-restricted
  licence) and Phonon's Swedish model (non-commercial) are left out because of their licences,
  not their sound.

## What sounds best

There is no independent listening test in Swedish. For English, the only independent one is
Artificial Analysis's Speech Arena, which ranks models by blind votes. Its open-weights board
([source](https://artificialanalysis.ai/text-to-speech/leaderboard/open-weights), read today)
puts:

| Model                                                 | Elo       | Size                                           | Fits a laptop CPU and a phone?                  |
| ----------------------------------------------------- | --------- | ---------------------------------------------- | ----------------------------------------------- |
| Fish Audio Drama 3, Breeze TTS 2, Ming-3.0 (0.5B)     | 1174–1279 | hundreds of millions to billions of parameters | No                                              |
| **Phonon 31M (English)**                              | **1105**  | 31M                                            | Yes                                             |
| Fish Audio S2 Pro, Step Audio EditX, Voxtral TTS (4B) | 1096–1101 | large                                          | No                                              |
| Magpie-Multilingual 357M                              | 1060      | 357M                                           | Four times Kokoro's size; not looked at further |
| **Kokoro 82M v1.0**                                   | **1060**  | 82M                                            | Yes                                             |
| Chatterbox, VibeVoice 1.5B, XTTS v2, StyleTTS 2       | 884–1021  | large or older                                 | No                                              |

- The models above Phonon are GPU-sized and were not looked at further.
- Piper, Kitten, Supertonic and Pocket TTS are not on the board.

Gradium's own blind test agrees on English, but it is the vendor's and should be weighed as
such ([blog](https://gradium.ai/blog/release-phonon-open-weight)):

| Model           | Elo        | Word error rate on hard sentences |
| --------------- | ---------- | --------------------------------- |
| Phonon 31M      | 2098       | 1.70%                             |
| Pocket TTS 100M | 2056       | not stated                        |
| Kokoro          | 2043       | 3.50%                             |
| Kitten TTS      | not stated | 7.40%                             |

For reading a long passage, two other things matter:

- **Steady prosody across sentences.** Every model here works sentence by sentence. Sinai
  already reads one verse at a time, so that suits all of them.
- **Correct names.** Phonon reads raw text through a SentencePiece tokenizer. Kokoro and Piper
  need a phonemizer; Kokoro's built-in lexicon in sherpa-onnx silently drops words it does not
  know ([sherpa-onnx issue #4247](https://github.com/k2-fsa/sherpa-onnx/issues/4247), still
  open), which would drop names like "Mahershalalhashbaz". Every option should be tried on a
  chapter of Chronicles before it ships.

Piper's voices are older VITS models at 22 kHz. They are clear but plainly synthetic beside
Kokoro or Phonon. For Swedish, though, they are the voices with the clearest provenance.

## The candidates

### English

**Phonon 31M**

- Licence: weights, tokenizer and voices Apache-2.0; the runtime `ptts` is MIT OR Apache-2.0
  ([model card](https://huggingface.co/gradium/phonon-31m-en)).
- Training data is not stated. It builds on Kyutai's Pocket TTS and Mimi codec.
- Size: 65.05 MB (files below). Output is 24 kHz mono.
- Speed, from Gradium's own figures:

  | Machine                   | Faster than real time | First sound after |
  | ------------------------- | --------------------- | ----------------- |
  | MacBook Air M5, 1 core    | 11.6×                 | 13.6 ms           |
  | MacBook Air M5, 4 threads | 29.9×                 | 6.9 ms            |
  | Raspberry Pi 5            | 3.7×                  | 38 ms             |
  | Snapdragon 8 Elite Gen 5  | 24×                   | 7.5 ms            |

  No iPhone figure is published.
- Runtime: [`ptts`](https://crates.io/crates/ptts) 0.10.0, released 2026-12-20, on the
  [xn](https://github.com/LaurentMazare/xn) tensor library.
  - Default features are pure Rust: rayon and `xn-gemm`.
  - The `hf` feature adds the `tokenizers` crate with default features off and `fancy-regex`,
    which is also pure Rust. It does no network access without the `hub` feature
    ([repository](https://github.com/gradium-ai/xn-ptts)).
  - There is also a C library, a Swift package with Core ML (iOS 18+), and WebAssembly.
- Voices: one default voice, and about 100 more in `gradium/phonon-voices`.
- **Risk: it is very young.** It was released in October 2026 and had five releases this month
  alone (0.8.3 to 0.10.0), so expect API churn. Pin the crate and the model commit.

**Kokoro-82M v1.0**

- Licence: Apache-2.0 weights ([model card](https://huggingface.co/hexgrad/Kokoro-82M)).
- Training data, as the card describes it: "permissive/non-copyrighted audio", including
  synthetic audio from closed commercial voices. That is not a copyright problem for Sinai,
  but it is worth knowing.
- Best English voices ([grades](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)):
  `af_heart` (A), `af_bella` (A-), `bf_emma` (B-). The male voices are C+ at best. It has no
  Swedish.
- Size in sherpa-onnx's package:

  | Package | Model  | Archive |
  | ------- | ------ | ------- |
  | fp32    | 326 MB | 350 MB  |
  | int8    | 114 MB | 132 MB  |

- Speed:
  - About 7.3× real time on one M5 core (Gradium's comparison).
  - On an iPad Pro with an A12X ([third-party test](https://voiceping-landingpage-prod.pages.dev/en/blog/research-offline-tts-eval/)),
    fp32 ran at real-time factor 0.62 using 833 MB of memory. int8 was _slower_ (RTF 1.6–1.8).
  - That memory use is a real risk on phones with 4 GB of RAM.
- Needs phonemes: espeak-ng through `piper-phonemize`, or the lexicon that drops unknown words.

**Pocket TTS** (Kyutai, 100M)

- CC-BY-4.0 and gated behind a sign-in.
- English, French, German, Portuguese, Italian and Spanish; no Swedish.
- About 6× real time on an M4 CPU ([card](https://huggingface.co/kyutai/pocket-tts)).
- Phonon builds on it and scores above it.

**Piper English**

- `en_GB-alba-medium` and `en_US-libritts_r-medium` are CC BY 4.0, 63–79 MB.
- **Avoid `en_US-lessac-high`:** its data is licensed "exclusively for Research Purposes".

**Kitten TTS v0.8** (English)

- Apache-2.0, 25–80 MB, in sherpa-onnx.
- Its word error rate is the highest of those measured (7.4%).

**Windows' own natural voices**

- The only route is NaturalVoiceSAPIAdapter, which uses "encryption keys extracted from system
  files".
- Its own README says Microsoft "hasn't yet allowed third-party apps to use" these voices and
  that it "can stop working at any time"
  ([adapter](https://github.com/gexgd0419/NaturalVoiceSAPIAdapter)).
- Not viable.

### Swedish

**Piper `sv_SE-nst-medium`**

- Trained from scratch by KBLab (National Library of Sweden), released CC0-1.0
  ([KBLab](https://huggingface.co/KBLab/piper-tts-nst-swedish),
  [rhasspy card](https://huggingface.co/rhasspy/piper-voices/tree/main/sv/sv_SE/nst/medium)).
- Data: NST Swedish, which Språkbanken lists as CC Zero
  ([sbr-17](https://www.nb.no/sprakbanken/en/resource-catalogue/oai-nb-no-sbr-17/)). The
  single-speaker set KBLab cites (sbr-18) returned 404, so its page could not be checked.
- Sizes:

  | Variant | Model (.onnx) | sherpa-onnx archive |
  | ------- | ------------- | ------------------- |
  | fp32    | 63 MB         | 67 MB               |
  | int8    | —             | 21 MB               |

- 22,050 Hz.
- Piper voices are very fast: real-time factor 0.077 on a Galaxy S10 for a low-quality voice,
  in the same test as above.
- KBLab notes that espeak-ng mispronounces some words
  ([blog](https://kb-labb.github.io/posts/2023-05-24-swedish-text-to-speech)).

**Other Piper Swedish voices**

- **`sv_SE-alma-medium`:** CC BY 4.0 by its card, so it needs attribution. Same size as nst.
- **`sv_SE-lisa-medium`:** no licence or data stated. Avoid.

**Kitten TTS 2 Mini**

- Apache-2.0 ([card](https://huggingface.co/KittenML/kitten-tts-2-mini)).
- 16 languages, including Swedish, with three voices: Astrid, Elsa and Oskar.
- 82.7 MB int8 (47.5 MB int4). 24 kHz.
- Needs espeak-ng phonemes. Training data is not stated.
- Not yet in sherpa-onnx: support is tracked in issue #4456 and PR #4530, both open.
- **The likeliest better-sounding Swedish voice under an open licence. Listen to it first.**

**Supertonic 3** (Supertone)

- 31 languages including Swedish, 10 voices each, about 99M parameters, reading raw text
  ([card](https://huggingface.co/Supertone/supertonic-3)).
- Its ONNX files come to 398 MB:

  | File                      | Size     |
  | ------------------------- | -------- |
  | `vector_estimator.onnx`   | 256.5 MB |
  | `vocoder.onnx`            | 101.4 MB |
  | `text_encoder.onnx`       | 36.4 MB  |
  | `duration_predictor.onnx` | 3.7 MB   |

- **Licence: BigScience OpenRAIL-M.** It bans a list of uses, and every distributor must pass
  those bans on and "require all of Your users" to keep them
  ([licence](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE)).
- That is not an open licence, and it sits badly with Sinai's GPL and its "Open" principle.
  Left out unless the owner decides otherwise.

**Phonon 40M Swedish** (`gradium/phonon-40m-sv`)

- 74.6 MB. Probably the most natural of all, judging by the English results.
- **CC BY-NC 4.0** ([card](https://huggingface.co/gradium/phonon-40m-sv)). Non-commercial
  terms rule out the planned app-store build and conflict with the GPL's freedom to sell
  copies. Left out.

**Kokoro Swedish fine-tune** (`Joakim/kokoro-sv-voices`)

- Apache-2.0, trained on CC0 Swedish data.
- PyTorch only, needs the author's own Swedish G2P, and its author calls it a first version.
- Not ready.

## Licences, and how they fit Sinai

Sinai is GPL-3.0-or-later. CONTRIBUTING.md also plans to distribute builds, such as an App
Store build, under other terms, through a contributor agreement. That agreement covers code
contributed to Sinai. It cannot relicense third-party GPL code.

**Engines**

- sherpa-onnx: Apache-2.0 ([LICENSE](https://github.com/k2-fsa/sherpa-onnx/blob/master/LICENSE)).
- onnxruntime: MIT.
- `ptts` and `xn`: MIT OR Apache-2.0.
- All fine, including in an App Store build.
- Apache-2.0 asks for the licence text and any NOTICE to travel with the app: an
  acknowledgements page.

**Weights and data**

| Voice          | Licence                    | What Sinai must do                                   |
| -------------- | -------------------------- | ---------------------------------------------------- |
| Phonon 31M     | Apache-2.0                 | Include the licence text                             |
| Kokoro         | Apache-2.0                 | Include the licence text                             |
| Kitten 2       | Apache-2.0                 | Include the licence text                             |
| Piper nst      | CC0                        | Nothing (credit KBLab and Språkbanken as a courtesy) |
| Piper alma     | CC BY 4.0                  | Attribute                                            |
| Supertonic 3   | OpenRAIL-M, use-restricted | Left out                                             |
| Phonon Swedish | CC BY-NC                   | Left out                                             |

**The phonemizer is the one real problem.**

- espeak-ng is GPL-3.0-or-later ([README](https://github.com/espeak-ng/espeak-ng)), and the
  `piper-phonemize` crate that wraps it is GPL-3.0-or-later too.
- Linked into Sinai's GPL builds, that is allowed.
- Linked into a build distributed under other terms, it would not be.
- sherpa-onnx itself dropped espeak-ng in v2.0.0
  ([PR #4055](https://github.com/k2-fsa/sherpa-onnx/pull/4055): "GPL-free after this PR").
  Callers now pass phonemes in themselves.

**The way around it: make the phonemes when the module is built, not in the app.**

- Svenska 1917 is a fixed, bundled text. `pnpm modules` can run espeak-ng as a tool on the
  build machine and store each verse's phonemes, either in the voice pack or in a side table
  of the module.
- At reading time the app hands those phonemes to sherpa-onnx through
  `GenerationConfig.phoneme_codepoints`.
- The output of a GPL program is not covered by the GPL, so no GPL code ships in the app.
- The cost: a few MB of phoneme text per translation, and a step in `pnpm modules`.
- English with Phonon needs nothing of the kind.

**App Store**

- Guideline 2.5.2 forbids downloading "code which introduces or changes features"; voice
  weights are data.
- Guideline 4.2.3(ii) asks an app that downloads resources to "disclose the size of the
  download and prompt users before doing so"
  ([guidelines](https://developer.apple.com/app-store/review/guidelines/)).
- The download card does exactly that.

## How the build gets the engine

**Phonon (`ptts`)**

- An ordinary crate: Cargo fetches its source with the rest of `Cargo.lock`.
- It downloads nothing at build time and links no native library (feature `hf` only; never
  `hub`).
- It should build for `aarch64-apple-ios` like the rest of the Rust code, because it is pure
  Rust. Not yet tried.
- CI (`ci.yml`, `ios.yml`): no new steps, only compile time.

**sherpa-onnx (`sherpa-onnx` 2.0.4 crate, Apache-2.0)**

- Its `build.rs` downloads prebuilt libraries from the GitHub release at build time with
  `ureq`. Two variables change that:
  - `SHERPA_ONNX_ARCHIVE_DIR` takes archives fetched beforehand.
  - `SHERPA_ONNX_LIB_DIR` uses libraries already unpacked.
- The libraries it picks, from release v2.0.4:

  | Platform         | Archive                                                                                        | Size     | SHA-256                                                            |
  | ---------------- | ---------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------ |
  | Windows x64      | `sherpa-onnx-v2.0.4-win-x64-static-MT-Release-lib.tar.bz2`                                     | 130.4 MB | `e20324f24f74efd6977b7b17bd21f0304e019c49f57f03fc81b40302c29a2be3` |
  | Windows x64 (MD) | `sherpa-onnx-v2.0.4-win-x64-static-MD-Release-lib.tar.bz2`                                     | 101.7 MB | `c9afb449c896c823fe29fb46d1a7e05fb064258547b3496ad227fad9f8ddaf07` |
  | macOS            | `sherpa-onnx-v2.0.4-osx-universal2-static-lib.tar.bz2`                                         | 45.7 MB  | `01472b216a893aca2f05f4d51b8c6c5f3a33e6cfe6df172bcf05a33595b73b07` |
  | Linux x64        | `sherpa-onnx-v2.0.4-linux-x64-static-lib.tar.bz2`                                              | 25.4 MB  | `26b2dcc7d07885bf3d0662c656bd6f8bdd24f83dad024fead68b1571aba052ed` |
  | iOS              | `sherpa-onnx-v2.0.4-ios-shared-onnxruntime-static.xcframework.zip` (release tag `xcframework`) | 34.5 MB  | `0b32e79eb69e2bca443ec173a84045e91415293eb772abc64822097f0d5d5c15` |

- **Windows:** the crate takes the static-CRT ("MT") build. Rust uses the dynamic CRT, so
  mixing them may fail to link. Point `SHERPA_ONNX_LIB_DIR` at the MD build.
- **iOS:** the crate supports iOS only as a framework.
  - `build.rs` copies `sherpa-onnx.xcframework` beside `src-tauri`, and it is listed under
    `bundle.iOS.frameworks` in `tauri.conf.json`.
  - It must exist before `tauri ios init`. The repository's own Tauri example does this with
    `setup-ios.sh` ([example](https://github.com/k2-fsa/sherpa-onnx/tree/master/tauri-examples)).
- **CI:**
  - `ci.yml` needs a step on each of the three systems that fetches the archive, checks its
    SHA-256 and caches it (`actions/cache`, keyed by version), then sets
    `SHERPA_ONNX_ARCHIVE_DIR`, so `build.rs` never reaches the network itself.
  - `ios.yml` needs the same for the xcframework before `tauri ios init --ci`.
- **Possibly simpler: `tract`.** It is a pure-Rust ONNX runtime and might run a Piper VITS
  model and avoid all of this. Not verified.

## What it would cost

### Downloaded by the build (only for the Swedish engine)

The sherpa-onnx library archives in the table above: one per platform the build targets.

- 25–130 MB each, fetched once per CI cache.
- Phonon adds nothing beyond its crate sources (`ptts` is a 0.3 MB crate).

### Downloaded by the app (only when the reader presses Download)

Written into `apps/desktop/src-tauri/src/voices/mod.rs`, address, size and SHA-256 for every file:

- **English (Phonon), 68,893,129 bytes (about 69 MB):** the model, its configuration and its
  tokenizer from `gradium/phonon-31m-en`, and sixteen voices of about 256 KB from
  `gradium/phonon-voices`, both pinned to a commit. The download refuses a pack with a checksum
  missing.
- **Swedish (Piper NST), 67,144,884 bytes (about 67 MB):** `vits-piper-sv_SE-nst-medium.tar.bz2`
  from sherpa-onnx's `tts-models` release. Not offered yet.
- **Pinned files that might move.** The `tts-models` release on GitHub is a rolling tag. If
  the archive is ever replaced, its checksum will no longer match and the download will stop,
  which is the safe failure.
- **Alternatives to listen to, and their files:**

  | Voice             | Archive                                | Bytes       | SHA-256                                                            |
  | ----------------- | -------------------------------------- | ----------- | ------------------------------------------------------------------ |
  | Kitten TTS 2 Mini | `kitten_tts_2_mini.onnx`               | 82,711,386  | `fa821c1cdd8f7fbfdbd5d1cae0a767673871d62696b85af7db059a9bd26b42d2` |
  | Kokoro fp32       | `kokoro-multi-lang-v1_0.tar.bz2`       | 349,886,476 | `60703707bc05ccd48d60e1eb723f38b07d6e474795a0b6a588d7220400e0f7a4` |
  | Kokoro int8       | `kokoro-int8-multi-lang-v1_0.tar.bz2`  | 132,353,410 | `72c347230107ef8a31098ec4d468a605244beef5f1ed00db97efa13518800653` |
  | Piper alma        | `vits-piper-sv_SE-alma-medium.tar.bz2` | 67,154,700  | `4ab8212595575e52595bc95c37d0b4f79450c0f00b63496346cdc5941d913edc` |

  Kitten also needs `voices_sv.npz`, 1,567,468 bytes.

## The iPhone

- **Phonon.** Pure Rust, so it compiles into the same static library Tauri already builds,
  with no framework to embed. The CPU path should run well above real time on a recent iPhone,
  given 24× on a current Snapdragon, but that is not measured. Gradium's Swift package (Core
  ML, iOS 18+) is faster still, but would sit outside the Rust code.
- **Piper through sherpa-onnx.**
  - Fast and small: about 63 MB of weights, a few hundred MB of memory at most.
  - The engine comes as a 34.5 MB dynamic framework in the app bundle, and the build needs a
    step before `tauri ios init`.
- **Kokoro.** The one measured device needed 833 MB and ran only 1.6× faster than real time.
  It is a poor fit for phones.
- **Sound.**
  - Web Audio plays the verses. The audio context is woken inside the press that starts
    reading, as the system voice already has to be on the iPhone.
  - Reading with the screen locked is not covered by this change. It needs an audio session
    set to playback, and is worth a separate look.

## What is built now

- **English reads with a cast** (Phonon 31M through `ptts` 0.10.1, sixteen of its voices).
  - The owner heard samples on 23 December 2026: good enough for now, though one can hear they are
    made by a computer.
  - The pack is 68.9 MB: the model at commit `a924866d`, and the voices from
    `gradium/phonon-voices` at commit `6eb68203`. Every address and checksum is in
    `apps/desktop/src-tauri/src/voices/mod.rs`.
- **Rust:** `apps/desktop/src-tauri/src/voices/` holds:
  - `mod.rs`, the catalogue, and the commands to download, remove and speak;
  - `download.rs`, which streams each file through SHA-256 into a `.part` folder and renames it
    once everything matches;
  - `engine.rs`, the engine: each line is made, checked for length (a small model now and then
    drops or repeats words) and made again from another seed if it is off;
  - `sound.rs`, which trims the line, brings each voice to the same loudness and to one pace.
  - Packs live in `voices/` in the app data folder, beside `notes.sqlite`. On a phone they are where
    its backup leaves them out: the caches on an iPhone, `no_backup` on Android.
- **Frontend:**
  - `lines.ts` splits a chapter where the speaker changes (`pnpm prepare:lines` works out where).
  - `audioVoice.ts` makes the lines ahead while one plays, and lines them up with their pauses.
  - `naturalVoices.ts` holds the packs and the download state.
  - `speech.ts` chooses who reads: the natural voices unless the reader picked a system voice,
    falling back to the system's voices.
  - `components/Listening.tsx` is the listening view.
- **Speed:** about 4.4 to 5.1 times real time on the owner's Windows computer.
- **To measure voices again:** `the_cast_reads` in `engine.rs`, an ignored test, reads with every
  voice of a pack on disk, writes the sound and prints each voice's own pace.

**Left for Swedish** (issue #14):

- add the phonemes step to `pnpm modules`;
- add `sherpa-onnx` and archive unpacking (`tar`, `bzip2`);
- add the CI cache steps;
- then turn on `built_in` for Piper.
