import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { initialState, useReader } from "../store";
import type { Book, ModuleInfo } from "../types";
import { registerBuiltins } from "../workspace/builtins";
import { findCommands, runCommand } from "../workspace/registry";
import { AboutDialog, useAbout } from "./AboutDialog";
import { Sidebar } from "./Sidebar";
import { SinaiMark } from "./SinaiMark";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: vi.fn() }));

const kjv: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: "eBible.org (eng-kjv)",
};

const books: Book[] = [{ code: "JHN", name: "John", group: "new_testament", chapters: [1, 2] }];

describe("Sinai's mark", () => {
  it("is a picture with a name only where nothing else names it", () => {
    const { container, rerender } = render(<SinaiMark width={40} label="Sinai" />);
    expect(screen.getByRole("img", { name: "Sinai" })).toHaveAttribute("height", "21.2");

    rerender(<SinaiMark width={20} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("waits in the middle of the page while the books come", () => {
    vi.mocked(invoke).mockReturnValue(new Promise(() => {}));
    useReader.setState(initialState);
    const { container } = render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(container.querySelector(".startup svg")).not.toBeNull();
  });
});

describe("About Sinai", () => {
  beforeEach(() => {
    vi.mocked(getVersion).mockResolvedValue("0.1.0");
    useAbout.setState({ open: false });
    useReader.setState({
      ...initialState,
      library: { status: "ready", info: kjv, books, modules: [kjv] },
    });
  });

  it("opens from the foot of the book list", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Sidebar books={books} />
        <AboutDialog />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "About Sinai" }));

    const about = screen.getByRole("dialog", { name: "Sinai" });
    expect(await screen.findByText("Version 0.1.0")).toBeInTheDocument();
    expect(about).toHaveTextContent("GNU General Public License");
    // The translations it has, with their licence and source, and the credits it owes.
    expect(about).toHaveTextContent("King James Version, public domain. eBible.org (eng-kjv).");
    expect(about).toHaveTextContent("www.STEPBible.org");
    expect(about).toHaveTextContent("OpenBible.info (CC BY 4.0)");
    // The way to help. Only a link that asks for a new window is handed to the browser.
    const help = screen.getByRole("link", { name: "www.sinaibible.com/support" });
    expect(help).toHaveAttribute("href", "https://www.sinaibible.com/support");
    expect(help).toHaveAttribute("target", "_blank");
  });

  it("closes on Escape and on Done", async () => {
    const user = userEvent.setup();
    render(<AboutDialog />);

    act(() => useAbout.getState().setOpen(true));
    expect(await screen.findByRole("dialog", { name: "Sinai" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => useAbout.getState().setOpen(true));
    await user.click(await screen.findByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves the version out where there is none to ask for", async () => {
    vi.mocked(getVersion).mockRejectedValue(new Error("not in Tauri"));
    render(<AboutDialog />);

    act(() => useAbout.getState().setOpen(true));
    expect(await screen.findByRole("dialog", { name: "Sinai" })).toBeInTheDocument();
    expect(screen.queryByText(/^Version/)).not.toBeInTheDocument();
  });

  it("is a command in the palette", () => {
    registerBuiltins();
    useReader.setState({ paletteOpen: true });

    expect(findCommands("about").map((command) => command.id)).toContain("about");
    expect(runCommand("about")).toBe(true);
    expect(useAbout.getState().open).toBe(true);
    expect(useReader.getState().paletteOpen).toBe(false);
  });
});
