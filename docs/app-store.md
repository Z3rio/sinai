# The App Store listing

What to fill in on App Store Connect for Sinai, ready to paste. Signing up and TestFlight are in
[apple.md](apple.md#testflight-from-github); the listing is the last step before the app goes in
for review.

Each field below says where it goes. The limits are Apple's; every text here keeps to them.

## App information

| Field              | Value                                                    |
| ------------------ | -------------------------------------------------------- |
| Name (30)          | `Sinai Bible`                                            |
| Subtitle (30)      | `Read and study, offline`                                |
| Primary category   | Reference                                                |
| Secondary category | Books                                                    |
| Content rights     | Yes, it has third-party content, with the rights (below) |
| Age rating         | Infrequent violence and mature themes (see below)        |
| Price              | Free                                                     |
| Countries          | All but France, China mainland and the United Kingdom    |

"Sinai" alone is taken on the App Store, by an unrelated app. On the phone the app is still
called Sinai, under its icon.

**Content rights.** The texts are in the public domain (the King James Version, the Berean
Standard Bible, Svenska 1917, Matthew Henry, Jamieson-Fausset-Brown, Easton, Hitchcock), written
for Sinai, or under licences that allow this use and ask for credit (CC BY 4.0 for the
cross-references, people and places; MIT for who speaks). That is still content by others, so the
answer is Yes, with the rights. The credits are in the [README](../README.md#credits) and in
About Sinai.

**Countries.** France wants an encryption declaration of its own ([apple.md](apple.md), step 7).
China mainland wants a filing for every app, and permits for books and religious texts; its two
questions under App Compliance (a security assessment, AI services) are answered No. The EU's
trader status is declared: Zerio AB is a trader. In the United Kingdom the
Crown holds the right to print the King James Version, which Cambridge University Press
administers: ask them before offering it there.

**Age rating.** The Bible's text has violence and mature themes here and there, so both are
answered Infrequent, as YouVersion does (13+). Other Bible apps answer differently (December
2026): Bible Gateway 9+; Blue Letter Bible 4+, with none. For the rest Sinai has nothing to
declare: no web access, no advertising, no chat, nothing shared between readers.

**On a Mac** the iPhone app is not offered: Sinai has an app of its own there.

## The addresses

| Field              | Value                                |
| ------------------ | ------------------------------------ |
| Privacy policy URL | `https://www.sinaibible.com/privacy` |
| Support URL        | `https://www.sinaibible.com/support` |
| Marketing URL      | `https://www.sinaibible.com`         |

## Promotional text (170)

The one text that can change without a new version.

> The King James Version, the Berean Standard Bible and Svenska 1917, with the Hebrew and Greek,
> commentaries, cross-references and a map. Free, offline, and no account.

## Description (4000)

> A quiet place to read the Bible.
>
> Sinai is a Bible reader made to be read in: the text set like a well-made book, in calm ink and
> warm paper, with the colour of the part of the Bible you are in. It opens where you stopped, and
> asks nothing of you.
>
> READS LIKE A BOOK
> • Verse by verse or in paragraphs, in four text widths, light or dark
> • Set in Literata, a typeface made for long reading
> • A dock at the foot goes between home, the text, the books and study, and folds away as you read
>
> STUDY BESIDE THE TEXT
> • Matthew Henry's Concise Commentary and Jamieson, Fausset and Brown, from Genesis to Revelation
> • Any verse in every translation at once
> • The passages each verse links to, from 340,000 cross-references
> • The Hebrew and Greek word behind each word of the King James Version, with Strong's dictionaries
> • 5,000 themes from Nave's Topical Bible, each leading to its verses
> • A card for each person and place the text names
> • A map of the Bible lands that works offline
> • A short guide at the head of every chapter from Genesis to Revelation: what it says, what
>   happens, and words a reader today may not know
>
> NOTES AND HIGHLIGHTS
> • Five highlight colours, notes on a verse or a passage, and favourites
> • Any verse as a picture to save or send, beside its book's block print
> • Everything saved as you type
>
> LISTEN
> • Read aloud by a cast: a narrator, and other voices for those who speak (English, fetched
>   once, about 69 MB), or with your device's own voice
> • The words fill in as they are heard, with who is speaking
> • In plain words: what is happening, and the same verse in today's English, while you listen
> • Reads on with the phone locked, with its controls on the lock screen
> • Genesis 3 as a film of moving block prints, the first of its kind
>
> SEARCH AND PLANS
> • Search the whole Bible as you type, with phrases in quotes, or ask what the Bible says about
>   something and read the verses on it
> • Reading plans, from a first month for newcomers to the Bible in a year, side by side, as it
>   happened or cover to cover, and your progress through every book
> • Recall: one short question at a time on what you have read, with no score kept
>
> THREE TRANSLATIONS
> • The King James Version, the Berean Standard Bible and Svenska 1917 come with it
>
> YOURS ALONE
> • Works offline: the Bibles, commentaries, map and typefaces are all in the app
> • No account, no ads, no tracking, no analytics
> • Optional sync between your devices through a server you run yourself, sealed on your device
>   before anything leaves it
> • Free and open source, on GitHub under the GPL
>
> Sinai is named after Mount Sinai.

## Keywords (100)

Separated by commas, without spaces. The name and the category are searched already, so they are
not repeated here.

```text
bible,kjv,king james,scripture,offline,study,commentary,reading plan,devotional,svenska,verse
```

## App Privacy

Answer **Data Not Collected**. Sinai sends nothing to its makers: notes stay on the device, sync
goes only to a server the reader runs themselves (sealed, so even that server cannot read it), and
the phone app does not look for updates. What the app sends, in full, is on the privacy page
(`apps/site/privacy.html`).

## Encryption

Apple asks about encryption for every build. The answer is yours to give: what Sinai uses and why
it counts is in [apple.md](apple.md#testflight-from-github), step 7.

## Notes for the reviewer

> Sinai needs no account and works fully offline, so the whole app can be tried without signing in.
> Sync (Settings, Sync) is optional and connects to a server the reader runs themselves; it is not
> needed to review the app. Reading aloud uses the voices installed on the device until the
> natural voices are here: about 69 MB of data, no code, downloaded once in the background from
> Hugging Face. The app works without them, and Settings, Read aloud shows them and removes them.
> Three of the films come with the app. The drawings of any other (1 to 4 MB of pictures, no code)
> are fetched from www.sinaibible.com only when the reader presses to watch that film and agrees.

## Screenshots

Apple needs two sets, because the app runs on iPhone and iPad: **6.3-inch iPhone** (1206 × 2622)
and **13-inch iPad** (2752 × 2064, landscape). The other sizes are made from these by Apple.

Upload them in this order (Media Manager, linked from the version's screenshots):

| iPhone                                   | iPad                                     |
| ---------------------------------------- | ---------------------------------------- |
| 1. Home: where you left off, progress    | 1. John 3 beside the commentary          |
| 2. John 3 with its guide                 | 2. Genesis 3 as a film                   |
| 3. Listening to John 3, with plain words | 3. Listening to Genesis 1, as God speaks |
| 4. Genesis 3 as a film                   | 4. Isaiah 40 beside the map, dark        |
| 5. Study: the commentary                 | 5. Home                                  |
| 6. Isaiah 40, dark                       |                                          |
| 7. John 3:16 highlighted, dock folded    |                                          |
| 8. The books, with progress              |                                          |

The listening view and the film are taken in the desktop app, which has the natural voices, made to
the size of an iPhone or an iPad with its safe area set. The others come from the built web version
(`pnpm --filter desktop web:build`), the same interface with the real texts, in headless Chrome,
with some reading marked. They are not kept in the repository (they weigh about 15 MB, and each
version wants new ones). The current set, from 0.3.16, is in `docs/app-store/screenshots/iphone` and
`ipad`, which git ignores.
