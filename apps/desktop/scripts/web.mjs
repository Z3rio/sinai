// Prepares Sinai on the web: builds the engine (crates/web) for WebAssembly, and puts it in
// web-files/ with the bundled modules gzipped and a list of them by kind. The web build
// (`vite --mode web`) serves that folder as it is. Needs clang, which compiles SQLite for the
// browser, and wasm-bindgen's command (`cargo install wasm-bindgen-cli`, at the version in
// Cargo.lock).
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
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
run("cargo", ["build", "--release", "-p", "bible-web", "--target", "wasm32-unknown-unknown"]);
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}modules`, { recursive: true });
run("wasm-bindgen", [
  "--target",
  "web",
  "--no-typescript",
  "--out-dir",
  `${out}engine`,
  `${root}target/wasm32-unknown-unknown/release/bible_web.wasm`,
]);

// The translations are fetched first, so reading can start before the study modules are in.
const list = { bibles: [], study: [] };
for (const name of readdirSync(modules)
  .filter((name) => name.endsWith(".sqlite"))
  .sort()) {
  const database = new DatabaseSync(`${modules}${name}`, { readOnly: true });
  const kind = database.prepare("SELECT value FROM meta WHERE key = 'kind'").get()?.value;
  database.close();
  (kind === "bible" ? list.bibles : list.study).push(name);
  writeFileSync(
    `${out}modules/${name}.gz`,
    gzipSync(readFileSync(`${modules}${name}`), { level: 9 }),
  );
}
writeFileSync(`${out}modules/modules.json`, JSON.stringify(list));
copyFileSync(`${root}apps/desktop/src-tauri/icons/128x128.png`, `${out}icon.png`);
console.log(`Web files: ${list.bibles.length} translations, ${list.study.length} study modules.`);
