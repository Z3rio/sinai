import { Star } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  commandFor,
  findCommands,
  matches,
  menuEntries,
  paneKind,
  registerCommand,
  registerMenu,
  registerPane,
  runCommand,
} from "./registry";

const undo: (() => void)[] = [];
afterEach(() => {
  for (const stop of undo.splice(0)) stop();
});

const press = (key: string, more: Partial<KeyboardEvent> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...more,
});

describe("the registry", () => {
  it("knows the kinds of pane registered, until they leave", () => {
    const stop = registerPane({ kind: "maps", title: "Maps", icon: Star, render: () => null });
    expect(paneKind("maps")?.title).toBe("Maps");
    stop();
    expect(paneKind("maps")).toBeUndefined();
  });

  it("runs a command by its keys, the platform's own modifier", () => {
    const run = vi.fn();
    undo.push(
      registerCommand({ id: "test-split", title: "Split", keys: { key: "\\", mod: true }, run }),
    );
    expect(commandFor(press("\\", { ctrlKey: true }), false)?.id).toBe("test-split");
    expect(commandFor(press("\\", { metaKey: true }), true)?.id).toBe("test-split");
    expect(commandFor(press("\\", { metaKey: true }), false)).toBeUndefined();
    expect(
      matches(
        { key: "f", mod: true, shift: true },
        press("F", { ctrlKey: true, shiftKey: true }),
        false,
      ),
    ).toBe(true);
    expect(
      matches({ key: "f", mod: true }, press("F", { ctrlKey: true, shiftKey: true }), false),
    ).toBe(false);
  });

  it("runs a command only when it can run", () => {
    const run = vi.fn();
    let ready = false;
    undo.push(registerCommand({ id: "test-later", title: "Later", when: () => ready, run }));
    expect(runCommand("test-later")).toBe(false);
    ready = true;
    expect(runCommand("test-later")).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });

  it("finds commands by every word, titles that start with the query first", () => {
    undo.push(
      registerCommand({ id: "test-a", title: "Show the maps", words: "places", run: () => {} }),
      registerCommand({ id: "test-b", title: "Maps of Paul's journeys", run: () => {} }),
    );
    expect(findCommands("maps").map((found) => found.id)).toEqual(["test-b", "test-a"]);
    expect(findCommands("show places").map((found) => found.id)).toEqual(["test-a"]);
    expect(findCommands("  ")).toEqual([]);
  });

  it("gathers right-click rows from every feature", () => {
    undo.push(
      registerMenu({
        id: "test-menu",
        entries: (target) =>
          target.matches(".here") ? [{ key: "x", label: "Do it", icon: Star, run: () => {} }] : [],
      }),
    );
    const here = document.createElement("div");
    here.className = "here";
    expect(menuEntries(here).map((entry) => entry.label)).toEqual(["Do it"]);
    expect(menuEntries(document.createElement("div"))).toEqual([]);
  });
});
