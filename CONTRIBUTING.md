# Contributing

Thank you for wanting to help. The project is young, so the most useful thing right now is to
open an issue before starting anything large: the design is still moving.

Everything to do, every known bug and the ideas parked for later are
[issues](https://github.com/Z3rio/sinai/issues). Report a bug or suggest something with
[a new issue](https://github.com/Z3rio/sinai/issues/new/choose); look for the `good first issue` label for a place to start.

## Before you send a pull request

```sh
pnpm install   # also installs the git hooks
pnpm check     # lint, formatting, type check, tests: the same as CI
```

The checks are strict on purpose:

- **Rust**: `rustfmt`, Clippy with warnings as errors (including `pedantic`), no `unsafe`, no
  `unwrap` outside tests. The one exception to `unsafe` is
  `apps/desktop/src-tauri/src/snap.rs`, which has to call Windows itself. New logic in `crates/` comes with unit tests.
- **TypeScript**: strict mode with `noUncheckedIndexedAccess`, Biome for lint and formatting,
  Vitest for tests.

`crates/core` must stay free of interface code and of anything that only works on the desktop. CI
checks that it, `crates/import` and `crates/service` still compile to WebAssembly (`wasm32-unknown-unknown`), for
Sinai on the web; that needs clang, which compiles SQLite for it, so it is not part of
`pnpm check`.
A change to the module file layout must update [docs/module-format.md](docs/module-format.md).

The app collects nothing about its users, and its only network requests are to the reader's
own sync server; on a computer, a daily look at GitHub for a new version, which the reader can
turn off; once, the download of the natural voices from Hugging Face; and, once for each, the
drawings of a film that did not come with the app, from Sinai's own site, when the reader presses
to watch it. A change that adds a request or collects anything needs an issue and agreement
first.

## Bible texts

Only add texts that are in the public domain or whose licence clearly allows redistribution, and
record where the text came from next to it in `data/sources`.

## Licence of contributions

The project is licensed GPL-3.0-or-later, and the texts written for it, the chapter guides and the
introductions to the books, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). So that the project can also offer paid extras such as
hosted sync or an app-store build, contributors will be asked to agree to a contributor
agreement that gives the maintainer the right to distribute their contribution under other terms
as well. The public code stays under the GPL and the texts under CC BY-SA, and what you
contributed stays yours.

The agreement text is not written yet. Until it is, please say in your pull request that you
accept this.
