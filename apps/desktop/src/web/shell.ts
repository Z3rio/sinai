// Sinai on the web: stand-ins for the parts of Tauri a web page has no use for. A page has no
// window of its own to draw or open, and no file to pick; the interface asks for them only in
// the app. The web build puts this module in place of them (vite.config.ts).

// The version a release sets (docs/release.md).
import { version } from "../../src-tauri/tauri.conf.json";

export async function getVersion(): Promise<string> {
  return version;
}

const page = {
  label: "main",
  listen: async () => () => {},
};

export function getCurrentWindow() {
  return page;
}

export function getCurrentWebviewWindow() {
  return page;
}

export async function emit(): Promise<void> {}

export async function listen(): Promise<() => void> {
  return () => {};
}

export async function open(): Promise<null> {
  return null;
}
