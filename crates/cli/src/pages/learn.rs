//! A page for Learn and for each of its questions (`apps/desktop/src/learn`), laid out as the app
//! lays them out (`QuestionPage.tsx`), with the verses they quote in the Bible the app opens with
//! and links between them. `apps/desktop/scripts/learn.mjs` hands the questions over as JSON.

use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use anyhow::{Context, Result};
use bible_core::content::Reference;
use serde::Deserialize;
use serde_json::{Value, json};

use super::{Bible, Head, Site, chapter_book, escape, range, shorten, slug, where_html, words};

/// A question, as `types.ts` has it.
#[derive(Deserialize)]
pub(super) struct Question {
    /// What other questions link to it by.
    id: String,
    pub(super) asks: String,
    line: String,
    short: String,
    pieces: Vec<Piece>,
    take: Vec<String>,
    attempt: String,
    read: ReadOn,
    watch: Option<Video>,
    sources: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Piece {
    Heading(String),
    Text(String),
    Verse(String),
    Terms(Vec<(String, String)>),
    Views(Vec<View>),
}

#[derive(Deserialize)]
struct View {
    name: String,
    held: String,
    because: String,
    verse: String,
    against: String,
}

#[derive(Deserialize)]
struct ReadOn {
    verse: String,
    about: String,
}

#[derive(Deserialize)]
struct Video {
    id: String,
    title: String,
    minutes: u16,
}

/// The questions of a file.
pub(super) fn read(file: &Path) -> Result<Vec<Question>> {
    let text =
        fs::read_to_string(file).with_context(|| format!("could not read {}", file.display()))?;
    serde_json::from_str(&text).with_context(|| format!("could not read {}", file.display()))
}

impl Question {
    /// The verses it quotes, in the order they stand.
    fn verses(&self) -> impl Iterator<Item = &str> {
        self.pieces.iter().flat_map(|piece| match piece {
            Piece::Verse(verse) => vec![verse.as_str()],
            Piece::Views(views) => views.iter().map(|view| view.verse.as_str()).collect(),
            _ => Vec::new(),
        })
    }

    /// Whether it quotes a chapter or sends the reader to it, as `questionsOf` has it.
    fn has(&self, book: &str, chapter: u16) -> bool {
        let begins = format!("{book} {chapter}:");
        self.verses()
            .chain([self.read.verse.as_str()])
            .any(|verse| verse.starts_with(&begins))
    }
}

fn reference(verse: &str) -> Result<Reference> {
    verse
        .parse()
        .map_err(|_| anyhow::anyhow!("a question quotes {verse}, which is no verse"))
}

impl Site {
    /// Learn's own address.
    pub(super) fn learn_path(&self) -> String {
        format!("{}learn", self.base)
    }

    pub(super) fn question_path(&self, question: &Question) -> String {
        format!("{}/{}", self.learn_path(), slug(&question.asks))
    }

    /// The Bible the app opens with when nobody has chosen one, and what it asks to find that out.
    fn opened(&self) -> Result<(&Bible, Value)> {
        let asked = self.answer("module_info", json!({}))?;
        let bible = self
            .bibles
            .iter()
            .find(|bible| asked[2]["id"] == json!(bible.info.id))
            .context("the engine opens with a Bible that has no pages")?;
        Ok((bible, asked))
    }

    /// Learn: its questions in their order.
    pub(super) fn learn(&self) -> Result<String> {
        let path = self.learn_path();
        let about = "What Christians believe and why, where they disagree, and what to do with it.";
        let mut ahead = format!(
            "<main class=\"page\">{}<header class=\"place-head\"><h1 class=\"place-title\">Learn</h1>\
             </header><p class=\"learn-about\">{about}</p><ol class=\"learn-list\">",
            where_html(&[
                ("Sinai", Some("/")),
                ("Read", Some(self.base.as_str())),
                ("Learn", None)
            ]),
        );
        for question in &self.questions {
            let _ = write!(
                ahead,
                "<li><p><a class=\"learn-asks\" href=\"{}\">{}</a></p>\
                 <p class=\"learn-line\">{}</p></li>",
                self.question_path(question),
                escape(&question.asks),
                escape(&question.line),
            );
        }
        ahead.push_str("</ol></main>");
        let mut answers = self.answers(&self.bibles)?;
        answers.push(self.opened()?.1);
        self.page(
            &Head {
                language: "en",
                book: None,
                title: "Questions about Christianity · Sinai",
                description: Some(about),
                path: &path,
                trail: &self.trail(&[("Learn".to_owned(), path.clone())]),
                answers,
            },
            &ahead,
        )
    }

    /// The page of one question.
    pub(super) fn question(&self, question: &Question) -> Result<String> {
        let (bible, opened) = self.opened()?;
        let above = self.learn_path();
        let path = self.question_path(question);
        let mut ahead = format!(
            "<main class=\"page question\">{}<header class=\"place-head\">\
             <h1 class=\"place-title\">{}</h1></header><div class=\"question-words\"><p class=\"question-short\">{}</p>",
            where_html(&[
                ("Sinai", Some("/")),
                ("Read", Some(self.base.as_str())),
                ("Learn", Some(above.as_str())),
                (question.asks.as_str(), None),
            ]),
            escape(&question.asks),
            self.written(&question.short),
        );
        for piece in &question.pieces {
            self.piece(&mut ahead, bible, piece)?;
        }
        ahead.push_str(
            "<section class=\"question-take\"><h2 class=\"question-heading\">Take this with \
             you</h2><ul>",
        );
        for line in &question.take {
            let _ = write!(ahead, "<li>{}</li>", self.written(line));
        }
        let _ = write!(
            ahead,
            "</ul><h3>Try it this week</h3><p>{}</p></section>",
            self.written(&question.attempt)
        );

        let on = reference(&question.read.verse)?;
        if let (Some(place), Some(book)) = (self.place(bible, &on), bible.book(&on.book)) {
            let _ = write!(
                ahead,
                "<p><a class=\"question-link\" href=\"{place}\">Read {} {}, {}</a></p>",
                escape(chapter_book(&book.name)),
                on.chapter,
                escape(&question.read.about),
            );
        }
        if let Some(video) = &question.watch {
            let _ = write!(
                ahead,
                "<section class=\"question-watch\"><h3>Hear it argued</h3><p>Cliffe and Stuart \
                 Knechtle take questions from students on American campuses. This is one side of \
                 it: they argue for the Christian faith.</p><p><a class=\"question-link\" \
                 href=\"https://www.youtube.com/watch?v={}\">{}</a>, {} min on YouTube</p></section>",
                escape(&video.id),
                escape(&video.title),
                video.minutes,
            );
        }
        ahead.push_str(
            "<section class=\"question-sources\"><h2>Where these ideas come from</h2><ul>",
        );
        for source in &question.sources {
            let _ = write!(ahead, "<li>{}</li>", self.written(source));
        }
        ahead.push_str("</ul></section>");
        let others = self
            .questions
            .iter()
            .filter(|other| other.id != question.id);
        self.links(&mut ahead, "More questions", others);
        ahead.push_str("</div></main>");

        // The app asks for the chapters the verses are from, to quote them: with those here, the
        // page is whole before the engine is in.
        let mut answers = self.answers(&self.bibles)?;
        answers.push(opened);
        let mut asked = Vec::new();
        for verse in question.verses() {
            let Reference { book, chapter, .. } = reference(verse)?;
            if bible.has(&book, chapter) && !asked.contains(&(book.clone(), chapter)) {
                answers
                    .push(self.answer("get_chapter", json!({ "book": book, "chapter": chapter }))?);
                asked.push((book, chapter));
            }
        }
        self.page(
            &Head {
                language: "en",
                book: None,
                title: &format!("{} · Sinai", question.asks),
                description: Some(&shorten(&question.short)),
                path: &path,
                trail: &self.trail(&[
                    ("Learn".to_owned(), above),
                    (question.asks.clone(), path.clone()),
                ]),
                answers,
            },
            &ahead,
        )
    }

    /// The way from a chapter in English to the questions that quote it, as at its end in the app.
    pub(super) fn asked_of(&self, ahead: &mut String, bible: &Bible, book: &str, chapter: u16) {
        if bible.info.language == "en" {
            let asked = self
                .questions
                .iter()
                .filter(|question| question.has(book, chapter));
            self.links(ahead, "Learn", asked);
        }
    }

    /// Links to questions under a heading, and nothing where there are none.
    pub(super) fn links<'a>(
        &self,
        ahead: &mut String,
        heading: &str,
        questions: impl Iterator<Item = &'a Question>,
    ) {
        let rows: String = questions.fold(String::new(), |mut rows, question| {
            let _ = write!(
                rows,
                "<li><a href=\"{}\">{}</a></li>",
                self.question_path(question),
                escape(&question.asks)
            );
            rows
        });
        if !rows.is_empty() {
            let _ = write!(
                ahead,
                "<section class=\"book-part\"><h2 class=\"home-heading\">{heading}</h2>\
                 <ul class=\"ahead-list\">{rows}</ul></section>"
            );
        }
    }

    fn piece(&self, ahead: &mut String, bible: &Bible, piece: &Piece) -> Result<()> {
        match piece {
            Piece::Heading(heading) => {
                let _ = write!(
                    ahead,
                    "<h2 class=\"question-heading\">{}</h2>",
                    escape(heading)
                );
            }
            Piece::Text(text) => {
                let _ = write!(ahead, "<p>{}</p>", self.written(text));
            }
            Piece::Verse(verse) => self.quote(ahead, bible, verse)?,
            Piece::Terms(terms) => {
                ahead.push_str("<dl class=\"question-terms\">");
                for (term, about) in terms {
                    let _ = write!(
                        ahead,
                        "<div class=\"question-term\"><dt>{}</dt><dd>{}</dd></div>",
                        escape(term),
                        self.written(about)
                    );
                }
                ahead.push_str("</dl>");
            }
            Piece::Views(views) => {
                ahead.push_str("<ol class=\"question-views\">");
                for view in views {
                    let _ = write!(
                        ahead,
                        "<li><h3>{}</h3><p class=\"question-held\">Held by {}.</p><p>{}</p>",
                        escape(&view.name),
                        escape(&view.held),
                        self.written(&view.because)
                    );
                    self.quote(ahead, bible, &view.verse)?;
                    let _ = write!(
                        ahead,
                        "<p><strong>What others answer.</strong> {}</p></li>",
                        self.written(&view.against)
                    );
                }
                ahead.push_str("</ol>");
            }
        }
        Ok(())
    }

    /// A verse, or a few, in `bible`'s words, with its place as a link. Nothing where that Bible
    /// does not have it.
    fn quote(&self, ahead: &mut String, bible: &Bible, verse: &str) -> Result<()> {
        let at = reference(verse)?;
        let (Some(place), Some(book)) = (self.place(bible, &at), bible.book(&at.book)) else {
            return Ok(());
        };
        let chapter = bible.module.chapter(&at.book, at.chapter)?;
        let quoted: Vec<String> = chapter
            .verses
            .iter()
            .filter(|verse| (at.verse..=at.end_verse).contains(&verse.number))
            .map(|verse| words(verse.nodes.iter()))
            .collect();
        let _ = write!(
            ahead,
            "<blockquote class=\"question-verse\" lang=\"{}\"><a class=\"passage-name\" \
             href=\"{place}\">{} {}:{}</a> <span class=\"passage-words\">{}</span></blockquote>",
            escape(&bible.info.language),
            escape(chapter_book(&book.name)),
            at.chapter,
            range(at.verse, at.end_verse),
            escape(&quoted.join(" ")),
        );
        Ok(())
    }

    /// A question's words, with what stands between `*` in italics and `[…](id)` as a link to
    /// another question (`wordsOf` in `QuestionPage.tsx`).
    fn written(&self, text: &str) -> String {
        let mut out = String::new();
        for (at, run) in escape(text).split('*').enumerate() {
            let mut rest = run;
            let mut linked = String::new();
            while let Some((before, asks, id, after)) = link_in(rest) {
                let to = self.questions.iter().find(|question| question.id == id);
                linked.push_str(before);
                match to {
                    Some(to) => {
                        let _ = write!(
                            linked,
                            "<a class=\"question-link\" href=\"{}\">{asks}</a>",
                            self.question_path(to)
                        );
                    }
                    None => linked.push_str(asks),
                }
                rest = after;
            }
            linked.push_str(rest);
            if at % 2 == 1 {
                let _ = write!(out, "<em>{linked}</em>");
            } else {
                out.push_str(&linked);
            }
        }
        out
    }
}

/// The first `[words](id)` in a text: what comes before it, its two parts, and what comes after.
fn link_in(text: &str) -> Option<(&str, &str, &str, &str)> {
    let (before, rest) = text.split_once('[')?;
    let (asks, rest) = rest.split_once("](")?;
    let (id, after) = rest.split_once(')')?;
    Some((before, asks, id, after))
}
