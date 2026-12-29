//! A web page for every chapter: Sinai on the web as a search engine reads it, and what the app
//! needs to open on it at once.
//!
//! The web build (`apps/desktop/dist-web`) is one page, empty until the app is in. This writes
//! a ready-made page beside it for every chapter of every Bible in a folder of modules
//! (`kjv/john/3.html`), with the chapter's text and its guide; one for every book
//! (`kjv/john.html`), with the book's introduction and its chapters; the way to all of them
//! into the first page; and `sitemap.xml`, which lists them. Learn and each of its questions have
//! theirs too (`learn.html`, `learn/what-is-hell.html`; [`learn`]).
//!
//! Each is the web build's own page with a title, a description and the text put in, wearing
//! the reading surface's classes. A reader does not see it: it carries the engine's answers to
//! the first questions the app asks ([`Site::answers`]), so the app opens on the chapter as soon
//! as its script is in, and takes the page's place. Only where that takes seconds is the page
//! shown (`apps/desktop/src/styles/ahead.css`). The app reads and writes the same addresses and
//! titles (`apps/desktop/src/address.ts`): change them together.

mod learn;

use std::collections::HashMap;
use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use anyhow::{Context, Result, ensure};
use bible_core::content::{BreakKind, Heading, HeadingKind, Mark, Node, Reference, Text};
use bible_core::module::{Book, Guides, Kind, Module, ModuleInfo, kind_of};
use bible_service::{Notes, Service};
use serde::Deserialize;
use serde_json::{Value, json};

/// The colour of each part of the canon, a hue and a strength, and its books: the app's own
/// (`apps/desktop/src/sections.ts`), which a test holds these to.
const SECTIONS: [(&str, &str, &str); 7] = [
    ("155", "0.12", "GEN EXO LEV NUM DEU"),
    (
        "80",
        "0.12",
        "JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST",
    ),
    ("305", "0.12", "JOB PSA PRO ECC SNG"),
    (
        "38",
        "0.13",
        "ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL",
    ),
    ("258", "0.13", "MAT MRK LUK JHN ACT"),
    (
        "200",
        "0.1",
        "ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD",
    ),
    ("352", "0.13", "REV"),
];
/// Every other book is Apocrypha.
const APOCRYPHA: (&str, &str) = ("270", "0.065");

/// The colour of the part of the canon a book belongs to.
pub fn colour(book: &str) -> (&'static str, &'static str) {
    SECTIONS
        .iter()
        .find(|(_, _, books)| books.split(' ').any(|code| code == book))
        .map_or(APOCRYPHA, |&(hue, chroma, _)| (hue, chroma))
}

/// The longest description a search engine shows whole.
const DESCRIPTION: usize = 160;

/// What a build of pages wrote.
struct Written {
    translations: usize,
    books: usize,
    chapters: usize,
    questions: usize,
}

/// What the app says about a book before it is read
/// (`apps/desktop/src/content/introductions`), in English.
#[derive(Deserialize)]
struct Introduction {
    summary: String,
    about: Vec<String>,
    written: String,
    outline: Vec<OutlinePart>,
    passages: Vec<Passage>,
}

#[derive(Deserialize)]
struct OutlinePart {
    from: u16,
    to: u16,
    title: String,
}

#[derive(Deserialize)]
struct Passage {
    chapter: u16,
    verse: u16,
    to: Option<u16>,
    title: String,
}

/// One translation, with its books as addresses spell them.
struct Bible {
    module: Module,
    info: ModuleInfo,
    books: Vec<Book>,
    slugs: Vec<String>,
}

impl Bible {
    fn slug(&self, code: &str) -> Option<&str> {
        let at = self.books.iter().position(|book| book.code == code)?;
        self.slugs.get(at).map(String::as_str)
    }

    fn book(&self, code: &str) -> Option<&Book> {
        self.books.iter().find(|book| book.code == code)
    }

    fn has(&self, code: &str, chapter: u16) -> bool {
        self.book(code)
            .is_some_and(|book| book.chapters.contains(&chapter))
    }
}

/// The web build's page, cut where a page of its own differs from it.
struct Mould {
    /// Up to the language, the title, the description, the end of the head and the app's root;
    /// and the rest.
    parts: [String; 6],
    description: String,
}

/// What a page says of itself in its head.
struct Head<'a> {
    language: &'a str,
    /// The book whose colour the page wears. None keeps the app's first colour.
    book: Option<&'a str>,
    title: &'a str,
    /// None keeps the web build's own.
    description: Option<&'a str>,
    /// The page's address, from the folder the pages are in.
    path: &'a str,
    /// The way down to it from the site's first page: names and addresses.
    trail: &'a [(String, String)],
    /// What the app will ask first on this page, with the answers.
    answers: Vec<Value>,
}

impl Mould {
    fn new(page: &str) -> Result<Self> {
        let (language, (_, rest)) = around(page, "<html lang=\"", "\"")?;
        let (title, (_, rest)) = around(rest, "<title>", "</title>")?;
        let (description, (own, rest)) =
            around(rest, "<meta name=\"description\" content=\"", "\"")?;
        let (head, body) = before(rest, "</head>")?;
        let (above, root) = before(body, "<div id=\"root\">")?;
        Ok(Self {
            parts: [language, title, description, head, above, root].map(str::to_owned),
            description: own.to_owned(),
        })
    }
}

/// Splits `text` around what stands between `open` and the `close` after it: what comes before,
/// with `open`; and what stood between, with the rest from `close` on.
fn around<'a>(text: &'a str, open: &str, close: &str) -> Result<(&'a str, (&'a str, &'a str))> {
    let missing = || format!("the web build's page has no {open}");
    let start = text.find(open).with_context(missing)? + open.len();
    let length = text[start..].find(close).with_context(missing)?;
    Ok((
        &text[..start],
        (&text[start..start + length], &text[start + length..]),
    ))
}

/// Splits `text` before `mark`.
fn before<'a>(text: &'a str, mark: &str) -> Result<(&'a str, &'a str)> {
    let at = text
        .find(mark)
        .with_context(|| format!("the web build's page has no {mark}"))?;
    Ok(text.split_at(at))
}

/// Everything the pages are made from.
struct Site {
    /// `https://www.sinaibible.com`.
    origin: String,
    /// The folder the pages are in, `/read/`.
    base: String,
    bibles: Vec<Bible>,
    /// The chapter guides, by the language they are written in.
    guides: HashMap<String, Guides>,
    introductions: HashMap<String, Introduction>,
    /// Learn's, in their order.
    questions: Vec<learn::Question>,
    mould: Mould,
    /// The app's own engine, to answer as it does.
    engine: Service,
}

/// Writes the pages, and says what was written.
pub fn write(
    modules: &Path,
    introductions: Option<&Path>,
    questions: Option<&Path>,
    site: &Path,
    address: &str,
) -> Result<()> {
    let written = build(modules, introductions, questions, site, address)?;
    println!(
        "Pages: {} translations, {} books, {} chapters, {} questions, in {}.",
        written.translations,
        written.books,
        written.chapters,
        written.questions,
        site.display()
    );
    Ok(())
}

/// Writes the pages into `site`, the web build, which is served at `address`
/// (`https://www.sinaibible.com/read/`).
fn build(
    modules: &Path,
    introductions: Option<&Path>,
    questions: Option<&Path>,
    site: &Path,
    address: &str,
) -> Result<Written> {
    let first = site.join("index.html");
    let page = fs::read_to_string(&first)
        .with_context(|| format!("could not read {}", first.display()))?;
    let mut made = Site::open(modules, introductions, &page, address)?;
    if let Some(file) = questions {
        made.questions = learn::read(file)?;
    }

    let mut written = Written {
        translations: made.bibles.len(),
        books: 0,
        chapters: 0,
        questions: made.questions.len(),
    };
    let mut addresses = vec![made.base.clone()];
    for bible in &made.bibles {
        let folder = site.join(&bible.info.id);
        for (book, slug) in bible.books.iter().zip(&bible.slugs) {
            fs::create_dir_all(folder.join(slug))?;
            fs::write(folder.join(format!("{slug}.html")), made.book(bible, book)?)?;
            addresses.push(made.book_path(bible, slug));
            written.books += 1;
            for &chapter in &book.chapters {
                fs::write(
                    folder.join(slug).join(format!("{chapter}.html")),
                    made.chapter(bible, book, chapter)?,
                )?;
                addresses.push(made.chapter_path(bible, slug, chapter));
                written.chapters += 1;
            }
        }
    }
    fs::write(&first, made.first()?)?;
    if !made.questions.is_empty() {
        let folder = site.join("learn");
        fs::create_dir_all(&folder)?;
        fs::write(site.join("learn.html"), made.learn()?)?;
        addresses.push(made.learn_path());
        for question in &made.questions {
            fs::write(
                folder.join(format!("{}.html", slug(&question.asks))),
                made.question(question)?,
            )?;
            addresses.push(made.question_path(question));
        }
    }

    let mut sitemap = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n",
    );
    for path in &addresses {
        let _ = writeln!(sitemap, "<url><loc>{}{path}</loc></url>", made.origin);
    }
    sitemap.push_str("</urlset>\n");
    fs::write(site.join("sitemap.xml"), sitemap)?;
    Ok(written)
}

impl Site {
    fn open(
        modules: &Path,
        introductions: Option<&Path>,
        page: &str,
        address: &str,
    ) -> Result<Self> {
        let host = address.find("://").map_or(0, |at| at + 3);
        let folder = address[host..].find('/').map(|at| host + at);
        let (origin, base) = address.split_at(folder.unwrap_or(address.len()));
        ensure!(
            base.starts_with('/') && base.ends_with('/'),
            "{address} is not the address of a folder, such as https://www.sinaibible.com/read/"
        );

        let mut bibles = Vec::new();
        let mut guides = HashMap::new();
        let mut files: Vec<_> = fs::read_dir(modules)
            .with_context(|| format!("could not read {}", modules.display()))?
            .filter_map(|entry| entry.ok().map(|entry| entry.path()))
            .filter(|path| path.extension().is_some_and(|ending| ending == "sqlite"))
            .collect();
        files.sort();
        for path in files {
            match kind_of(&path).with_context(|| format!("could not open {}", path.display()))? {
                Kind::Bible => bibles.push(Bible::open(&path)?),
                Kind::Guide => {
                    let guide = Guides::open(&path)?;
                    guides.insert(guide.info().language.clone(), guide);
                }
                _ => {}
            }
        }
        ensure!(!bibles.is_empty(), "{} has no Bible", modules.display());

        let mut read = HashMap::new();
        if let Some(folder) = introductions {
            for entry in fs::read_dir(folder)
                .with_context(|| format!("could not read {}", folder.display()))?
            {
                let path = entry?.path();
                if path.extension().is_some_and(|ending| ending == "json") {
                    let text = fs::read_to_string(&path)?;
                    let books: HashMap<String, Introduction> = serde_json::from_str(&text)
                        .with_context(|| format!("could not read {}", path.display()))?;
                    read.extend(books);
                }
            }
        }
        Ok(Self {
            origin: origin.to_owned(),
            base: base.to_owned(),
            bibles,
            guides,
            introductions: read,
            questions: Vec::new(),
            mould: Mould::new(page)?,
            engine: Service::open(Ok(modules), None, Notes::open_file(Path::new(":memory:"))),
        })
    }

    /// A question of the app's with the engine's answer, as `apps/desktop/src/web/core.ts` looks
    /// for it.
    #[allow(
        clippy::needless_pass_by_value,
        reason = "written as `json!` at every call"
    )]
    fn answer(&self, command: &str, args: Value) -> Result<Value> {
        let answer = self
            .engine
            .call(command, &args, 0)
            .with_context(|| format!("the engine has no {command}"))?
            .map_err(anyhow::Error::msg)?;
        Ok(json!([command, args, answer]))
    }

    /// What the app asks before it can show `bibles` (the one the address names, or any the
    /// reader may have read last), with the answers. Choosing one starts its search index, so
    /// that is answered here.
    fn answers(&self, bibles: &[Bible]) -> Result<Vec<Value>> {
        let mut answers = vec![self.answer("list_modules", json!({}))?];
        for Bible { info, .. } in bibles {
            answers.push(json!(["use_module", { "id": info.id }, info]));
            answers.push(self.answer("list_books", json!({ "module": info.id }))?);
        }
        Ok(answers)
    }

    /// What it asks to show a chapter.
    fn chapter_answers(&self, bible: &Bible, book: &Book, chapter: u16) -> Result<Vec<Value>> {
        let mut answers = self.answers(std::slice::from_ref(bible))?;
        let (book, language) = (&book.code, &bible.info.language);
        answers.push(self.answer(
            "get_chapter",
            json!({ "book": book, "chapter": chapter, "module": bible.info.id }),
        )?);
        answers.push(self.answer(
            "chapter_guide",
            json!({ "book": book, "chapter": chapter, "language": language }),
        )?);
        Ok(answers)
    }

    fn book_path(&self, bible: &Bible, slug: &str) -> String {
        format!("{}{}/{slug}", self.base, bible.info.id)
    }

    fn chapter_path(&self, bible: &Bible, slug: &str, chapter: u16) -> String {
        format!("{}/{chapter}", self.book_path(bible, slug))
    }

    /// Where a reference goes in a translation: its first verse. None where the translation
    /// has no such chapter.
    fn place(&self, bible: &Bible, reference: &Reference) -> Option<String> {
        let slug = bible.slug(&reference.book)?;
        bible.has(&reference.book, reference.chapter).then(|| {
            format!(
                "{}#v{}",
                self.chapter_path(bible, slug, reference.chapter),
                reference.verse
            )
        })
    }

    /// A whole page: the web build's own, with `head` in its head and `ahead` over the app.
    fn page(&self, head: &Head, ahead: &str) -> Result<String> {
        let [language, title, description, end, above, root] = &self.mould.parts;
        let address = format!("{}{}", self.origin, head.path);
        // The web build's own description stands as it was written; one of ours is made safe.
        let said = head
            .description
            .map_or_else(|| self.mould.description.clone(), escape);
        let trail: Vec<_> = head
            .trail
            .iter()
            .enumerate()
            .map(|(at, (name, path))| {
                json!({
                    "@type": "ListItem",
                    "position": at + 1,
                    "name": name,
                    "item": format!("{}{path}", self.origin),
                })
            })
            .collect();
        let data = serde_json::to_string(&json!({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": trail,
        }))?
        // Nothing in the data may end the script it is in.
        .replace("</", "<\\/");
        let answers = serde_json::to_string(&head.answers)?.replace("</", "<\\/");

        let mut page = String::with_capacity(self.mould.parts.iter().map(String::len).sum());
        page.push_str(language);
        page.push_str(head.language);
        if let Some(book) = head.book {
            let (hue, chroma) = colour(book);
            let _ = write!(page, "\" style=\"--accent-h:{hue};--accent-c:{chroma}");
        }
        page.push_str(title);
        page.push_str(&escape(head.title));
        page.push_str(description);
        page.push_str(&said);
        page.push_str(end);
        let _ = write!(
            page,
            "  <link rel=\"canonical\" href=\"{address}\">\n    \
             <meta property=\"og:site_name\" content=\"Sinai\">\n    \
             <meta property=\"og:type\" content=\"article\">\n    \
             <meta property=\"og:title\" content=\"{title}\">\n    \
             <meta property=\"og:description\" content=\"{said}\">\n    \
             <meta property=\"og:url\" content=\"{address}\">\n    \
             <meta property=\"og:image\" content=\"{origin}/og.png\">\n    \
             <meta name=\"twitter:card\" content=\"summary_large_image\">\n    \
             <script type=\"application/ld+json\">{data}</script>\n  ",
            title = escape(head.title),
            origin = self.origin,
        );
        page.push_str(above);
        let _ = write!(
            page,
            "<div id=\"ahead\" class=\"ahead scroller\">{ahead}</div>\n    \
             <script id=\"answers\" type=\"application/json\">{answers}</script>\n    "
        );
        page.push_str(root);
        Ok(page)
    }

    /// The first page: the way to every book of every translation.
    fn first(&self) -> Result<String> {
        let mut ahead = String::from(
            "<main class=\"book\"><header class=\"book-head\">\
             <h1 class=\"chapter-title book-title\">Read the Bible</h1>\
             <p class=\"book-summary\">Chapter by chapter, with short guides to what happens \
             and why it matters. Free, with no account and no advertising.</p></header>",
        );
        self.links(&mut ahead, "Learn", self.questions.iter());
        for bible in &self.bibles {
            let _ = write!(
                ahead,
                "<section class=\"book-part\" lang=\"{}\"><h2 class=\"home-heading\">{}</h2>\
                 <ul class=\"ahead-list\">",
                escape(&bible.info.language),
                escape(&bible.info.name),
            );
            for (book, slug) in bible.books.iter().zip(&bible.slugs) {
                let _ = write!(
                    ahead,
                    "<li><a href=\"{}\">{}</a></li>",
                    self.book_path(bible, slug),
                    escape(&book.name),
                );
            }
            ahead.push_str("</ul></section>");
        }
        ahead.push_str(
            "<p class=\"ahead-credit\"><a href=\"/\">Sinai</a> is a free, open-source Bible \
             reader for computers, phones and the browser.</p></main>",
        );
        self.page(
            &Head {
                language: "en",
                book: None,
                title: "Read the Bible online · Sinai",
                description: None,
                path: &self.base,
                trail: &self.trail(&[]),
                answers: {
                    let mut answers = self.answers(&self.bibles)?;
                    answers.push(self.answer("module_info", json!({}))?);
                    answers
                },
            },
            &ahead,
        )
    }

    /// The way down to a page: the site, the reader, and `more`.
    fn trail(&self, more: &[(String, String)]) -> Vec<(String, String)> {
        let mut trail = vec![
            ("Sinai".to_owned(), "/".to_owned()),
            ("Read".to_owned(), self.base.clone()),
        ];
        trail.extend_from_slice(more);
        trail
    }

    /// A book's own page: what it is about, where the app has an introduction to it in the
    /// translation's language, and its chapters.
    fn book(&self, bible: &Bible, book: &Book) -> Result<String> {
        let slug = bible.slug(&book.code).unwrap_or_default();
        let path = self.book_path(bible, slug);
        let introduction = self
            .introductions
            .get(&book.code)
            .filter(|_| bible.info.language == "en");
        let chapters = book.chapters.len();
        let named = format!(
            "{} · {} · {chapters} {}",
            book.name,
            bible.info.name,
            if chapters == 1 { "chapter" } else { "chapters" }
        );

        let mut ahead = format!(
            "<main class=\"book\" lang=\"{}\">{}<header class=\"book-head\">\
             <h1 class=\"chapter-title book-title\">{}</h1>",
            escape(&bible.info.language),
            where_html(&[
                ("Sinai", Some("/")),
                ("Read", Some(self.base.as_str())),
                (bible.info.name.as_str(), None)
            ]),
            escape(&book.name),
        );
        if let Some(introduction) = introduction {
            let _ = write!(
                ahead,
                "<p class=\"book-summary\">{}</p>",
                escape(&introduction.summary)
            );
        }
        ahead.push_str(
            "</header><section class=\"book-part\"><h2 class=\"home-heading\">Chapters</h2>\
             <ol class=\"book-grid\">",
        );
        for &chapter in &book.chapters {
            let _ = write!(
                ahead,
                "<li><a class=\"book-cell\" href=\"{}\">{chapter}</a></li>",
                self.chapter_path(bible, slug, chapter),
            );
        }
        ahead.push_str("</ol></section>");
        if let Some(introduction) = introduction {
            self.introduction(&mut ahead, bible, book, introduction);
        }
        let _ = write!(ahead, "{}</main>", self.credit(bible, book, None));

        self.page(
            &Head {
                language: &bible.info.language,
                book: Some(&book.code),
                title: &format!(
                    "{} · {} ({}) · Sinai",
                    book.name, bible.info.name, bible.info.abbreviation
                ),
                description: Some(
                    introduction.map_or(named.as_str(), |known| known.summary.as_str()),
                ),
                path: &path,
                trail: &self.trail(&[(book.name.clone(), path.clone())]),
                answers: self.answers(std::slice::from_ref(bible))?,
            },
            &ahead,
        )
    }

    /// A book's introduction, as its page in the app sets it out (`BookPage.tsx`).
    fn introduction(&self, ahead: &mut String, bible: &Bible, book: &Book, known: &Introduction) {
        let slug = bible.slug(&book.code).unwrap_or_default();
        ahead.push_str(
            "<section class=\"book-part\"><h2 class=\"home-heading\">About the book</h2>",
        );
        for paragraph in &known.about {
            let _ = write!(ahead, "<p class=\"book-text\">{}</p>", escape(paragraph));
        }
        let _ = write!(
            ahead,
            "<h3 class=\"book-subheading\">Who wrote it, and when</h3>\
             <p class=\"book-text\">{}</p></section>",
            escape(&known.written)
        );

        let row = |ahead: &mut String, path: String, place: String, title: &str, serif: &str| {
            let _ = write!(
                ahead,
                "<li><a class=\"book-row\" href=\"{path}\">\
                 <span class=\"book-row-place\">{place}</span>\
                 <span class=\"book-row-title{serif}\">{}</span></a></li>",
                escape(title)
            );
        };
        let outline: Vec<_> = known
            .outline
            .iter()
            .filter(|part| book.chapters.contains(&part.from))
            .collect();
        if !outline.is_empty() {
            ahead.push_str(
                "<section class=\"book-part\"><h2 class=\"home-heading\">How it goes</h2>\
                 <ol class=\"book-rows\">",
            );
            for part in outline {
                let path = self.chapter_path(bible, slug, part.from);
                row(ahead, path, range(part.from, part.to), &part.title, "");
            }
            ahead.push_str("</ol></section>");
        }
        let passages: Vec<_> = known
            .passages
            .iter()
            .filter(|passage| book.chapters.contains(&passage.chapter))
            .collect();
        if !passages.is_empty() {
            ahead.push_str(
                "<section class=\"book-part\"><h2 class=\"home-heading\">Well-known passages</h2>\
                 <ul class=\"book-rows\">",
            );
            for passage in passages {
                let path = format!(
                    "{}#v{}",
                    self.chapter_path(bible, slug, passage.chapter),
                    passage.verse
                );
                let place = format!(
                    "{}:{}",
                    passage.chapter,
                    range(passage.verse, passage.to.unwrap_or(passage.verse))
                );
                row(ahead, path, place, &passage.title, " book-row-serif");
            }
            ahead.push_str("</ul></section>");
        }
    }

    /// A chapter's page: its guide, then its text, verse by verse.
    fn chapter(&self, bible: &Bible, book: &Book, chapter: u16) -> Result<String> {
        let slug = bible.slug(&book.code).unwrap_or_default();
        let path = self.chapter_path(bible, slug, chapter);
        let above = self.book_path(bible, slug);
        let text = bible.module.chapter(&book.code, chapter)?;
        let name = chapter_book(&book.name);
        let guide = match self.guides.get(&bible.info.language) {
            Some(guides) => guides.chapter(&book.code, chapter)?,
            None => None,
        };

        let mut ahead = format!(
            "<main class=\"page\" lang=\"{}\">{}<div class=\"chapter-head\">\
             <h1 class=\"chapter-title\">{} <span class=\"chapter-number\">{chapter}</span></h1>\
             </div>",
            escape(&bible.info.language),
            where_html(&[
                ("Sinai", Some("/")),
                ("Read", Some(self.base.as_str())),
                (book.name.as_str(), Some(above.as_str())),
                (bible.info.name.as_str(), None),
            ]),
            escape(name),
        );
        if let Some(guide) = &guide {
            let credit = self
                .guides
                .get(&bible.info.language)
                .and_then(|guides| guides.info().source.clone())
                .unwrap_or_default();
            let _ = write!(
                ahead,
                "<section class=\"chapter-about\" data-open aria-label=\"About this chapter\">\
                 <div class=\"chapter-about-body\"><div class=\"chapter-about-inner\">\
                 <div class=\"chapter-about-content\">{}\
                 <p class=\"chapter-about-credit\">{}</p></div></div></div></section>",
                self.guide(bible, &guide.nodes),
                escape(&credit),
            );
        }
        ahead.push_str("<div class=\"scripture\" data-layout=\"verses\">");
        for verse in &text.verses {
            verse_html(&mut ahead, verse.number, &verse.nodes);
        }
        ahead.push_str("</div><nav class=\"ahead-ways\" aria-label=\"Other chapters\">");
        let at = book.chapters.iter().position(|&here| here == chapter);
        let beside = |step: isize| {
            at.and_then(|at| at.checked_add_signed(step))
                .and_then(|at| book.chapters.get(at))
        };
        match beside(-1) {
            Some(&before) => {
                let _ = write!(
                    ahead,
                    "<a rel=\"prev\" href=\"{}\">← {} {before}</a>",
                    self.chapter_path(bible, slug, before),
                    escape(name)
                );
            }
            None => ahead.push_str("<span></span>"),
        }
        if let Some(&after) = beside(1) {
            let _ = write!(
                ahead,
                "<a rel=\"next\" href=\"{}\">{} {after} →</a>",
                self.chapter_path(bible, slug, after),
                escape(name)
            );
        }
        ahead.push_str("</nav>");
        self.asked_of(&mut ahead, bible, &book.code, chapter);
        let _ = write!(ahead, "{}</main>", self.credit(bible, book, Some(chapter)));

        let point = guide.as_ref().map(|guide| point_of(&guide.nodes));
        let opening = || words(text.verses.iter().flat_map(|verse| &verse.nodes));
        let description = shorten(
            &point
                .filter(|point| !point.is_empty())
                .unwrap_or_else(opening),
        );
        self.page(
            &Head {
                language: &bible.info.language,
                book: Some(&book.code),
                title: &format!(
                    "{name} {chapter} · {} ({}) · Sinai",
                    bible.info.name, bible.info.abbreviation
                ),
                description: Some(&description),
                path: &path,
                trail: &self.trail(&[
                    (book.name.clone(), above.clone()),
                    (format!("{name} {chapter}"), path.clone()),
                ]),
                answers: self.chapter_answers(bible, book, chapter)?,
            },
            &ahead,
        )
    }

    /// Whose text this is, and where else the same book or chapter can be read.
    fn credit(&self, bible: &Bible, book: &Book, chapter: Option<u16>) -> String {
        let mut credit = format!(
            "<p class=\"ahead-credit\">{}. {}.",
            escape(&bible.info.name),
            escape(&bible.info.license)
        );
        if let Some(source) = &bible.info.source {
            let _ = write!(credit, " {}.", escape(source));
        }
        let others: Vec<String> = self
            .bibles
            .iter()
            .filter(|other| other.info.id != bible.info.id)
            .filter_map(|other| {
                let slug = other.slug(&book.code)?;
                let path = match chapter {
                    Some(chapter) if other.has(&book.code, chapter) => {
                        self.chapter_path(other, slug, chapter)
                    }
                    Some(_) => return None,
                    None => self.book_path(other, slug),
                };
                Some(format!(
                    "<a href=\"{path}\" hreflang=\"{}\">{}</a>",
                    escape(&other.info.language),
                    escape(&other.info.name)
                ))
            })
            .collect();
        if !others.is_empty() {
            let _ = write!(credit, " Also in: {}.", others.join(", "));
        }
        credit.push_str("</p>");
        credit
    }

    /// A guide as the app lays it out (`chapterAbout.ts`): its first paragraph is the point, a
    /// paragraph that opens with a reference is a step through the chapter, and the rest are
    /// headings and paragraphs.
    fn guide(&self, bible: &Bible, nodes: &[Node]) -> String {
        enum Block<'a> {
            Heading(&'a str),
            Paragraph(Vec<&'a Text>),
        }
        let mut blocks = Vec::new();
        let mut paragraph = Vec::new();
        for node in nodes {
            match node {
                Node::Text(text) => paragraph.push(text),
                Node::Note(_) => {}
                Node::Break(_) | Node::Heading(_) => {
                    if !paragraph.is_empty() {
                        blocks.push(Block::Paragraph(std::mem::take(&mut paragraph)));
                    }
                    if let Node::Heading(heading) = node {
                        blocks.push(Block::Heading(&heading.text));
                    }
                }
            }
        }
        if !paragraph.is_empty() {
            blocks.push(Block::Paragraph(paragraph));
        }

        let mut out = String::new();
        let mut steps = false;
        for (at, block) in blocks.iter().enumerate() {
            let step = match block {
                Block::Paragraph(content) => content.split_first().and_then(|(first, rest)| {
                    let reference = first.reference.as_ref().filter(|_| !rest.is_empty())?;
                    Some((*first, reference, rest))
                }),
                Block::Heading(_) => None,
            };
            if step.is_some() != steps {
                out.push_str(if steps {
                    "</ul>"
                } else {
                    "<ul class=\"chapter-about-steps\">"
                });
                steps = !steps;
            }
            match (block, step) {
                (_, Some((first, reference, rest))) => {
                    let label = escape(&first.text);
                    let verses = match self.place(bible, reference) {
                        Some(place) => format!(
                            "<a class=\"chapter-about-verses\" href=\"{place}\">{label}</a>"
                        ),
                        None => format!("<span class=\"chapter-about-verses\">{label}</span>"),
                    };
                    let _ = write!(
                        out,
                        "<li class=\"chapter-about-step\">{verses}<span>{}</span></li>",
                        self.run(bible, rest).trim_start()
                    );
                }
                (Block::Heading(text), _) => {
                    let _ = write!(
                        out,
                        "<h2 class=\"chapter-about-heading\">{}</h2>",
                        escape(text)
                    );
                }
                (Block::Paragraph(content), None) => {
                    let class = if at == 0 {
                        " class=\"chapter-about-point\""
                    } else {
                        ""
                    };
                    let _ = write!(out, "<p{class}>{}</p>", self.run(bible, content));
                }
            }
        }
        if steps {
            out.push_str("</ul>");
        }
        out
    }

    /// A guide's words, with its marks and the references in it as links.
    fn run(&self, bible: &Bible, content: &[&Text]) -> String {
        content.iter().fold(String::new(), |mut out, text| {
            let place = text
                .reference
                .as_ref()
                .and_then(|reference| self.place(bible, reference));
            match place {
                Some(place) => {
                    let _ = write!(
                        out,
                        "<a class=\"chapter-about-link\" href=\"{place}\">{}</a>",
                        marked(text)
                    );
                }
                None => out.push_str(&marked(text)),
            }
            out
        })
    }
}

impl Bible {
    fn open(path: &Path) -> Result<Self> {
        let module =
            Module::open(path).with_context(|| format!("could not open {}", path.display()))?;
        let info = module.info().clone();
        ensure!(
            !info.id.is_empty()
                && info
                    .id
                    .chars()
                    .all(|letter| letter.is_ascii_lowercase() || letter.is_ascii_digit()),
            "{}: an address cannot spell the id {:?}",
            path.display(),
            info.id
        );
        let books = module.books()?;
        let slugs: Vec<String> = books.iter().map(|book| slug(&book.name)).collect();
        for (at, spelled) in slugs.iter().enumerate() {
            ensure!(
                !spelled.is_empty() && !slugs[..at].contains(spelled),
                "{}: two books would have the address {spelled:?}",
                path.display()
            );
        }
        Ok(Self {
            module,
            info,
            books,
            slugs,
        })
    }
}

/// A book's name before a chapter's number, as `chapterBook` in `navigation.ts` gives it.
pub fn chapter_book(name: &str) -> &str {
    if name == "Psalms" { "Psalm" } else { name }
}

/// A book's name as an address spells it: "1 Samuel" is `1-samuel`, "Höga visan" `hoga-visan`.
pub fn slug(name: &str) -> String {
    let mut slug = String::new();
    for letter in name.to_lowercase().chars() {
        let letter = match letter {
            'å' | 'ä' => 'a',
            'ö' => 'o',
            other => other,
        };
        if letter.is_ascii_lowercase() || letter.is_ascii_digit() {
            slug.push(letter);
        } else if !slug.is_empty() && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    slug.trim_end_matches('-').to_owned()
}

/// Chapters or verses from one to another, or the one.
fn range(from: u16, to: u16) -> String {
    if to == from {
        from.to_string()
    } else {
        format!("{from}–{to}")
    }
}

/// Text as it stands in a page and in an attribute.
fn escape(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for letter in text.chars() {
        match letter {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            other => out.push(other),
        }
    }
    out
}

/// A run of text with its marks, as the reading surface's classes (`marks.ts`).
fn marked(text: &Text) -> String {
    let words = escape(&text.text);
    if text.marks.is_empty() {
        return words;
    }
    let classes: Vec<&str> = text
        .marks
        .iter()
        .map(|mark| match mark {
            Mark::Added => "mark-added",
            Mark::DivineName => "mark-divine-name",
            Mark::WordsOfJesus => "mark-words-of-jesus",
            Mark::Foreign => "mark-foreign",
            Mark::Italic => "mark-italic",
            Mark::Bold => "mark-bold",
        })
        .collect();
    format!("<span class=\"{}\">{words}</span>", classes.join(" "))
}

/// Where a page is: the way up from it, the last of which may be only a name.
fn where_html(trail: &[(&str, Option<&str>)]) -> String {
    let mut out = String::from("<nav class=\"ahead-where\" aria-label=\"Where this is\">");
    for (at, (name, path)) in trail.iter().enumerate() {
        if at > 0 {
            out.push_str("<span aria-hidden=\"true\">›</span>");
        }
        match path {
            Some(path) => {
                let _ = write!(out, "<a href=\"{path}\">{}</a>", escape(name));
            }
            None => {
                let _ = write!(out, "<span>{}</span>", escape(name));
            }
        }
    }
    out.push_str("</nav>");
    out
}

fn heading_html(heading: &Heading) -> String {
    let words = escape(&heading.text);
    match heading.heading {
        HeadingKind::Section => format!("<h2 class=\"scripture-section\">{words}</h2>"),
        HeadingKind::Title => format!("<p class=\"scripture-title\">{words}</p>"),
        HeadingKind::Summary => format!("<p class=\"scripture-summary\">{words}</p>"),
    }
}

/// One verse as the reading surface sets it verse by verse (`ChapterText.tsx`): the headings
/// above it, its number, and its lines, of prose or of poetry. Footnotes are left to the app.
fn verse_html(out: &mut String, number: u16, nodes: &[Node]) {
    let mut lines: Vec<(u8, String)> = vec![(0, String::new())];
    // The verse opens a paragraph or a stanza, and stands a little apart.
    let mut opens = false;
    let mut begun = false;
    let mut below = String::new();
    for node in nodes {
        match node {
            Node::Text(text) => {
                begun |= !text.text.trim().is_empty();
                if let Some((_, line)) = lines.last_mut() {
                    line.push_str(&marked(text));
                }
            }
            Node::Break(change) => {
                let level = match change.kind {
                    BreakKind::Line => change.level.unwrap_or(1).clamp(1, 4),
                    BreakKind::Paragraph | BreakKind::Blank => 0,
                };
                if begun {
                    // A blank line inside a verse is left out: the lines stay together.
                    if change.kind != BreakKind::Blank {
                        lines.push((level, String::new()));
                    }
                } else if change.kind == BreakKind::Line {
                    lines = vec![(level, String::new())];
                } else {
                    opens = true;
                }
            }
            Node::Heading(heading) if begun => below.push_str(&heading_html(heading)),
            Node::Heading(heading) => out.push_str(&heading_html(heading)),
            Node::Note(_) => {}
        }
    }
    let _ = write!(
        out,
        "<div class=\"verse\" id=\"v{number}\"{}><span class=\"verse-label\">{number}</span><div>",
        if opens { " data-opens" } else { "" }
    );
    for (level, line) in lines.iter().filter(|(_, line)| !line.trim().is_empty()) {
        if *level == 0 {
            let _ = write!(out, "<p class=\"verse-prose\">{}</p>", line.trim());
        } else {
            let _ = write!(
                out,
                "<p class=\"scripture-line\" data-level=\"{level}\">{}</p>",
                line.trim()
            );
        }
    }
    out.push_str("</div></div>");
    out.push_str(&below);
}

/// The plain words of nodes, as far as a description needs them.
fn words<'a>(nodes: impl Iterator<Item = &'a Node>) -> String {
    let mut joined = String::new();
    for node in nodes {
        match node {
            Node::Text(text) => joined.push_str(&text.text),
            Node::Break(_) => joined.push(' '),
            Node::Heading(_) | Node::Note(_) => {}
        }
        if joined.len() > 4 * DESCRIPTION {
            break;
        }
    }
    joined.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// A guide's point: its first paragraph, in plain words.
fn point_of(nodes: &[Node]) -> String {
    words(
        nodes
            .iter()
            .take_while(|node| matches!(node, Node::Text(_))),
    )
}

/// Words cut to what a search engine shows of a description, at the end of a word.
fn shorten(text: &str) -> String {
    if text.chars().count() <= DESCRIPTION {
        return text.to_owned();
    }
    let mut short = String::new();
    for word in text.split(' ') {
        if short.chars().count() + word.chars().count() + 1 >= DESCRIPTION {
            break;
        }
        if !short.is_empty() {
            short.push(' ');
        }
        short.push_str(word);
    }
    format!("{}…", short.trim_end_matches([',', ';', ':', '.']))
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, reason = "a test fails by panicking")]

    use bible_core::module::{Guide, GuideWriter, ModuleWriter};
    use tempfile::TempDir;

    use super::*;

    const PAGE: &str = "<!doctype html>\n<html lang=\"en\" class=\"tint\">\n  <head>\n    \
        <title>Sinai</title>\n    <script type=\"module\" src=\"/read/assets/index.js\"></script>\n    \
        <meta name=\"description\" content=\"Read the Bible in your browser.\">\n  </head>\n  \
        <body>\n    <div id=\"root\"></div>\n  </body>\n</html>\n";

    fn info(id: &str, name: &str, language: &str) -> ModuleInfo {
        ModuleInfo {
            id: id.into(),
            name: name.into(),
            abbreviation: id.to_uppercase(),
            language: language.into(),
            license: "Public Domain".into(),
            source: Some("Written for the test".into()),
        }
    }

    /// A web build with one page, and modules: a Bible in English with a guide, and one in
    /// Swedish without.
    fn site() -> (TempDir, std::path::PathBuf, std::path::PathBuf) {
        let dir = TempDir::new().unwrap();
        let (modules, built) = (dir.path().join("modules"), dir.path().join("site"));
        fs::create_dir_all(&modules).unwrap();
        fs::create_dir_all(&built).unwrap();
        fs::write(built.join("index.html"), PAGE).unwrap();

        let mut bible = ModuleWriter::create(
            &modules.join("kjv.sqlite"),
            &info("kjv", "King James Version", "en"),
        )
        .unwrap();
        bible.add_book("JHN", "John").unwrap();
        bible.add_book("1SA", "1 Samuel").unwrap();
        let said = Node::Text(Text {
            text: "Ye must be born again.".into(),
            marks: vec![Mark::WordsOfJesus],
            ..Text::default()
        });
        bible
            .add_verse(
                "JHN",
                3,
                1,
                &[
                    Node::paragraph(),
                    Node::text("There was a man of the Pharisees <named> Nicodemus:"),
                ],
            )
            .unwrap();
        bible
            .add_verse("JHN", 3, 2, &[Node::text("Jesus answered, "), said])
            .unwrap();
        bible
            .add_verse("JHN", 4, 1, &[Node::line(2), Node::text("He left Judaea.")])
            .unwrap();
        bible
            .add_verse("1SA", 1, 1, &[Node::text("Now there was a certain man.")])
            .unwrap();
        bible.finish().unwrap();

        let mut swedish = ModuleWriter::create(
            &modules.join("swe1917.sqlite"),
            &info("swe1917", "Svenska 1917", "sv"),
        )
        .unwrap();
        swedish.add_book("JHN", "Johannes").unwrap();
        swedish
            .add_verse(
                "JHN",
                3,
                1,
                &[Node::text("Men bland fariséerna var en man.")],
            )
            .unwrap();
        swedish.finish().unwrap();

        let mut guide = GuideWriter::create(
            &modules.join("guide-en.sqlite"),
            &info("guide-en", "Chapter guides", "en"),
        )
        .unwrap();
        guide.add_book("JHN", "John").unwrap();
        let verses = Node::Text(Text {
            text: "1–2".into(),
            reference: Some("JHN 3:1-2".parse().unwrap()),
            ..Text::default()
        });
        guide
            .add_guide(&Guide {
                book: "JHN".into(),
                chapter: 3,
                nodes: vec![
                    Node::text("Nicodemus comes to Jesus by night."),
                    Node::Heading(Heading {
                        heading: HeadingKind::Section,
                        text: "What happens".into(),
                    }),
                    verses,
                    Node::text(" A teacher asks how anyone can be born again."),
                ],
            })
            .unwrap();
        guide.finish().unwrap();
        (dir, modules, built)
    }

    #[test]
    fn spells_books_as_the_app_does() {
        // The same names and spellings as apps/desktop/src/address.test.ts: the two must agree.
        for (name, spelled) in [
            ("John", "john"),
            ("1 Samuel", "1-samuel"),
            ("Song of Solomon", "song-of-solomon"),
            ("Esther (Greek)", "esther-greek"),
            ("Första Moseboken", "forsta-moseboken"),
            ("Höga visan", "hoga-visan"),
            (
                "Asarjas bön och de tre männens lovsång",
                "asarjas-bon-och-de-tre-mannens-lovsang",
            ),
            ("Tillägg till Ester", "tillagg-till-ester"),
        ] {
            assert_eq!(slug(name), spelled);
        }
        // One of the Psalms is "Psalm 23", at /psalms/23.
        assert_eq!(chapter_book("Psalms"), "Psalm");
        assert_eq!(chapter_book("John"), "John");
    }

    #[test]
    fn colours_books_as_the_app_does() {
        let app = include_str!("../../../apps/desktop/src/sections.ts");
        for (hue, chroma, books) in SECTIONS {
            let colour = format!("hue: {hue}, chroma: {chroma} }}");
            let id = app
                .lines()
                .find(|line| line.contains(&colour))
                .and_then(|line| line.split('"').nth(1))
                .unwrap();
            assert!(app.contains(&format!("  {id}: \"{books}\",")), "{id}");
        }
        let (hue, chroma) = APOCRYPHA;
        assert!(app.contains(&format!(
            "id: \"apocrypha\", label: \"Apocrypha\", hue: {hue}, chroma: {chroma} }}"
        )));
        assert_eq!(colour("PSA"), ("305", "0.12"));
        assert_eq!(colour("TOB"), APOCRYPHA);
    }

    #[test]
    fn a_chapter_has_a_page_with_its_text_its_guide_and_the_ways_on() {
        let (_dir, modules, built) = site();
        let written = build(&modules, None, None, &built, "https://example.org/read/").unwrap();
        assert_eq!(
            (written.translations, written.books, written.chapters),
            (2, 3, 4)
        );

        let page = fs::read_to_string(built.join("kjv/john/3.html")).unwrap();
        assert!(page.contains("<html lang=\"en\" style=\"--accent-h:258;--accent-c:0.13\""));
        assert!(page.contains("<title>John 3 · King James Version (KJV) · Sinai</title>"));
        assert!(page.contains("content=\"Nicodemus comes to Jesus by night.\""));
        assert!(
            page.contains("<link rel=\"canonical\" href=\"https://example.org/read/kjv/john/3\">")
        );
        // The app's own page is still all there, around what was put in.
        assert!(page.contains("<script type=\"module\" src=\"/read/assets/index.js\"></script>"));
        // What the app needs to open on it, and then the app's own place.
        let (_, rest) = page
            .split_once("</div>\n    <script id=\"answers\" type=\"application/json\">")
            .unwrap();
        let (answers, rest) = rest.split_once("</script>").unwrap();
        assert!(rest.starts_with("\n    <div id=\"root\"></div>"));
        let answers: Vec<(String, Value, Value)> = serde_json::from_str(answers).unwrap();
        let asked: Vec<&str> = answers.iter().map(|(asked, ..)| asked.as_str()).collect();
        assert_eq!(
            asked,
            [
                "list_modules",
                "use_module",
                "list_books",
                "get_chapter",
                "chapter_guide"
            ]
        );
        let (_, args, chapter) = &answers[3];
        assert_eq!(
            *args,
            json!({ "book": "JHN", "chapter": 3, "module": "kjv" })
        );
        assert_eq!(chapter["verses"][0]["number"], 1);
        // The text, with what must not be read as markup made safe, and Jesus' words marked.
        assert!(page.contains(
            "<div class=\"verse\" id=\"v1\" data-opens><span class=\"verse-label\">1</span>\
             <div><p class=\"verse-prose\">There was a man of the Pharisees &lt;named&gt; Nicodemus:</p>"
        ));
        assert!(page.contains("<span class=\"mark-words-of-jesus\">Ye must be born again.</span>"));
        // The guide: its point, then a step that goes to its verses.
        assert!(
            page.contains(
                "<p class=\"chapter-about-point\">Nicodemus comes to Jesus by night.</p>"
            )
        );
        assert!(page.contains(
            "<ul class=\"chapter-about-steps\"><li class=\"chapter-about-step\">\
             <a class=\"chapter-about-verses\" href=\"/read/kjv/john/3#v1\">1–2</a>\
             <span>A teacher asks how anyone can be born again.</span></li></ul>"
        ));
        // On to the next chapter, none before the first, and across to the other translation.
        assert!(page.contains("<a rel=\"next\" href=\"/read/kjv/john/4\">John 4 →</a>"));
        assert!(!page.contains("rel=\"prev\""));
        assert!(
            page.contains("<a href=\"/read/swe1917/johannes/3\" hreflang=\"sv\">Svenska 1917</a>")
        );

        // A chapter without a guide is described by its own first words, and poetry is set in.
        let next = fs::read_to_string(built.join("kjv/john/4.html")).unwrap();
        assert!(next.contains("content=\"He left Judaea.\""));
        assert!(next.contains("<p class=\"scripture-line\" data-level=\"2\">He left Judaea.</p>"));
        assert!(!next.contains("chapter-about"));
        let swedish = fs::read_to_string(built.join("swe1917/johannes/3.html")).unwrap();
        assert!(swedish.starts_with("<!doctype html>\n<html lang=\"sv\""));
    }

    #[test]
    fn books_the_first_page_and_the_sitemap_lead_to_every_chapter() {
        let (dir, modules, built) = site();
        let introductions = dir.path().join("introductions");
        fs::create_dir_all(&introductions).unwrap();
        fs::write(
            introductions.join("new.json"),
            r#"{"JHN": {"summary": "John tells who Jesus is.", "about": ["A gospel."],
                "written": "By John.", "outline": [{"from": 3, "to": 4, "title": "Signs"}],
                "passages": [{"chapter": 3, "verse": 16, "title": "God so loved"},
                             {"chapter": 9, "verse": 1, "title": "Not in this book"}]}}"#,
        )
        .unwrap();
        build(
            &modules,
            Some(&introductions),
            None,
            &built,
            "https://example.org/read/",
        )
        .unwrap();

        let book = fs::read_to_string(built.join("kjv/john.html")).unwrap();
        assert!(book.contains("<title>John · King James Version (KJV) · Sinai</title>"));
        assert!(book.contains("content=\"John tells who Jesus is.\""));
        assert!(book.contains("<a class=\"book-cell\" href=\"/read/kjv/john/3\">3</a>"));
        assert!(
            book.contains("href=\"/read/kjv/john/3\"><span class=\"book-row-place\">3–4</span>")
        );
        assert!(
            book.contains(
                "href=\"/read/kjv/john/3#v16\"><span class=\"book-row-place\">3:16</span>"
            )
        );
        assert!(!book.contains("Not in this book"));
        // The introductions are in English: a Swedish book has its chapters only.
        let swedish = fs::read_to_string(built.join("swe1917/johannes.html")).unwrap();
        assert!(swedish.contains("content=\"Johannes · Svenska 1917 · 1 chapter\""));
        assert!(!swedish.contains("John tells who Jesus is."));

        let first = fs::read_to_string(built.join("index.html")).unwrap();
        assert!(first.contains("<title>Read the Bible online · Sinai</title>"));
        assert!(first.contains("content=\"Read the Bible in your browser.\""));
        assert!(first.contains("<li><a href=\"/read/kjv/1-samuel\">1 Samuel</a></li>"));
        assert!(first.contains("<li><a href=\"/read/swe1917/johannes\">Johannes</a></li>"));

        let sitemap = fs::read_to_string(built.join("sitemap.xml")).unwrap();
        for address in [
            "/read/",
            "/read/kjv/john",
            "/read/kjv/john/4",
            "/read/swe1917/johannes/3",
        ] {
            assert!(sitemap.contains(&format!(
                "<url><loc>https://example.org{address}</loc></url>"
            )));
        }
        assert_eq!(sitemap.matches("<url>").count(), 1 + 3 + 4);
    }

    #[test]
    fn learn_and_each_of_its_questions_have_a_page() {
        let (dir, modules, built) = site();
        let questions = dir.path().join("learn.json");
        fs::write(
            &questions,
            r#"[{"id": "birth", "asks": "What is it to be born again?", "line": "A teacher asks.",
                 "words": "born", "short": "A *new* beginning, not a second birth.",
                 "pieces": [
                   {"heading": "Where it is from"}, {"text": "Jesus says it <once>."},
                   {"verse": "JHN 3:1-2"}, {"verse": "ROM 8:1"},
                   {"terms": [["Again", "Or from above. [Who asked?](who)"]]},
                   {"views": [{"name": "At once", "held": "some", "because": "It is.",
                               "verse": "JHN 4:1", "against": "It takes time."}]}],
                 "take": ["Ask."], "attempt": "Read it aloud.",
                 "read": {"verse": "JHN 3:1", "about": "the night visit"},
                 "watch": {"id": "abc", "title": "Born twice", "minutes": 12},
                 "sources": ["John, *Gospel*"]},
                {"id": "who", "asks": "Who asked?", "line": "One man.", "words": "",
                 "short": "Nicodemus.", "pieces": [], "take": [], "attempt": "",
                 "read": {"verse": "ROM 8:1", "about": "not in this Bible"}, "sources": []}]"#,
        )
        .unwrap();
        let address = "https://example.org/read/";
        let written = build(&modules, None, Some(&questions), &built, address).unwrap();
        assert_eq!(written.questions, 2);

        let page =
            fs::read_to_string(built.join("learn/what-is-it-to-be-born-again.html")).unwrap();
        for part in [
            "<title>What is it to be born again? · Sinai</title>",
            "<link rel=\"canonical\" href=\"https://example.org/read/learn/what-is-it-to-be-born-again\">",
            "<p class=\"question-short\">A <em>new</em> beginning, not a second birth.</p>",
            "<p>Jesus says it &lt;once&gt;.</p>",
            // Both verses, in the Bible the app opens with, and the way to them.
            "href=\"/read/kjv/john/3#v1\">John 3:1–2</a> <span class=\"passage-words\">There was a man \
             of the Pharisees &lt;named&gt; Nicodemus: Jesus answered, Ye must be born again.</span>",
            "<dd>Or from above. <a class=\"question-link\" href=\"/read/learn/who-asked\">Who asked?</a></dd>",
            "<p class=\"question-held\">Held by some.</p>",
            "<li>John, <em>Gospel</em></li>",
            "<li><a href=\"/read/learn/who-asked\">Who asked?</a></li>",
            "[\"get_chapter\",{\"book\":\"JHN\",\"chapter\":4},",
        ] {
            assert!(page.contains(part), "{part}");
        }
        // That Bible has no Romans, so nothing is quoted from it.
        assert!(!page.contains("Romans"));

        let learn = fs::read_to_string(built.join("learn.html")).unwrap();
        assert!(learn.contains("<title>Questions about Christianity · Sinai</title>"));
        assert!(learn.contains("href=\"/read/learn/who-asked\">Who asked?</a>"));
        // A chapter in English leads to the questions that quote it, and the first page to all.
        let to = "<a href=\"/read/learn/what-is-it-to-be-born-again\">";
        for (file, leads) in [
            ("kjv/john/3.html", true),
            ("kjv/1-samuel/1.html", false),
            ("swe1917/johannes/3.html", false),
            ("index.html", true),
        ] {
            let page = fs::read_to_string(built.join(file)).unwrap();
            assert_eq!(page.contains(to), leads, "{file}");
        }
        let sitemap = fs::read_to_string(built.join("sitemap.xml")).unwrap();
        assert!(sitemap.contains("<loc>https://example.org/read/learn</loc>"));
        assert!(sitemap.contains("<loc>https://example.org/read/learn/who-asked</loc>"));
    }

    #[test]
    fn a_long_description_ends_at_a_word() {
        let long = "word ".repeat(60);
        let short = shorten(long.trim());
        assert!(short.chars().count() <= DESCRIPTION && short.ends_with("word…"));
        assert_eq!(shorten("Short enough."), "Short enough.");
    }
}
