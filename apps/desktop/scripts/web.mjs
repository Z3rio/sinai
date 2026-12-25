// Prepares Sinai on the web: builds the engine (crates/web) for WebAssembly, and puts it in
// web-files/ with the bundled modules gzipped, under names that carry a hash of what they hold,
// and files.json, which names them, the translations apart and each with what it is, so all can be
// offered before they are fetched. Beside them go the drawings of every film, for the apps, which
// fetch a film the first time it is watched (src-tauri/src/films.rs). The web build (`vite --mode web`)
// serves that folder as it is. A file's name changes whenever it does, so a browser may keep
// any of them for good; only files.json is asked for again. Needs clang, which compiles SQLite for the
// browser, and wasm-bindgen's command (`cargo install wasm-bindgen-cli`, at the version in
// Cargo.lock).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const modules = `${root}apps/desktop/src-tauri/resources/modules/`;
const out = `${root}apps/desktop/web-files/`;

// On Windows clang is rarely on the path; LLVM's installer puts it here.
const llvm = "C:/Program Files/LLVM/bin/";
const env = { ...process.env };
if (process.platform === "win32" && existsSync(`${llvm}clang.exe`)) {
  env.CC_wasm32_unknown_unknown ??= `${llvm}clang.exe`;
  env.AR_wasm32_unknown_unknown ??= `${llvm}llvm-ar.exe`;
}

const run = (command, args) => execFileSync(command, args, { cwd: root, env, stdio: "inherit" });
const hash = (...contents) => {
  const sum = createHash("sha256");
  for (const content of contents) sum.update(content);
  return sum.digest("hex").slice(0, 12);
};

run("cargo", ["build", "--release", "-p", "bible-web", "--target", "wasm32-unknown-unknown"]);
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}modules`, { recursive: true });
run("wasm-bindgen", [
  "--target",
  "web",
  "--no-typescript",
  "--out-dir",
  `${out}engine/new`,
  `${root}target/wasm32-unknown-unknown/release/bible_web.wasm`,
]);
// The engine's script finds its WebAssembly beside it, so the two move into a folder together.
const built = readdirSync(`${out}engine/new`).sort();
const engine = `engine/${hash(...built.map((file) => readFileSync(`${out}engine/new/${file}`)))}/`;
renameSync(`${out}engine/new`, `${out}${engine}`);

// The translation asked for is fetched first, with the chapter guides in its language, then the
// others, then the study modules.
const files = { engine, bibles: [], study: [] };
for (const name of readdirSync(modules)
  .filter((name) => name.endsWith(".sqlite"))
  .sort()) {
  const database = new DatabaseSync(`${modules}${name}`, { readOnly: true });
  const rows = database.prepare("SELECT key, value FROM meta").all();
  database.close();
  const { kind, ...info } = Object.fromEntries(rows.map(({ key, value }) => [key, value]));
  const packed = gzipSync(readFileSync(`${modules}${name}`), { level: 9 });
  const file = `modules/${name.replace(/\.sqlite$/, "")}.${hash(packed)}.sqlite.gz`;
  writeFileSync(`${out}${file}`, packed);
  const fetched = { name, file, size: packed.length };
  if (kind === "bible") files.bibles.push({ ...fetched, info: { ...info, added: false } });
  else files.study.push(kind === "guide" ? { ...fetched, guides: info.language } : fetched);
}
writeFileSync(`${out}files.json`, JSON.stringify(files));
// The films' drawings, each under the name an app asks for it by: with the start of its checksum,
// so a film drawn anew has new addresses and an older app finds nothing at the old ones. Every
// drawing there is, read from the films' folders: a new film needs no telling, and which films
// come with an app is that app's own matter (scripts/film-art.ts).
const art = `${root}apps/desktop/src/film/art/`;
const films = readdirSync(art);
for (const film of films) {
  mkdirSync(`${out}films/${film}`, { recursive: true });
  for (const name of readdirSync(`${art}${film}`).filter((name) => name.endsWith(".webp"))) {
    const sum = hash(readFileSync(`${art}${film}/${name}`));
    copyFileSync(`${art}${film}/${name}`, `${out}films/${film}/${name.slice(0, -5)}.${sum}.webp`);
  }
}
const icons = `${root}apps/desktop/src-tauri/icons/`;
copyFileSync(`${icons}128x128.png`, `${out}icon.png`);
copyFileSync(`${icons}icon.png`, `${out}icon-512.png`);
// What a browser needs to put Sinai on the home screen or in the dock, as an app of its own.
writeFileSync(
  `${out}manifest.webmanifest`,
  JSON.stringify({
    name: "Sinai",
    description: "A quiet place to read the Bible.",
    start_url: ".",
    scope: ".",
    display: "standalone",
    background_color: "#171614",
    theme_color: "#171614",
    icons: [
      { src: "icon.png", sizes: "128x128", type: "image/png" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  }),
);
console.log(
  `Web files: ${files.bibles.length} translations, ${files.study.length} study modules, ${films.length} films.`,
);
