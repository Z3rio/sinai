import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReminder } from "../reminder";
import { useSettings } from "../settings";
import { initialState, useReader } from "../store";
import type { ModuleInfo } from "../types";
import { updatesInitialState, useUpdates } from "../updates";
import { Settings } from "./Settings";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: async () => "0.2.1" }));

const bible = (id: string, name: string): ModuleInfo => ({
  id,
  name,
  abbreviation: id.toUpperCase(),
  language: "en",
  license: "Public Domain",
  source: null,
});
const kjv = bible("kjv", "King James Version");

describe("Settings", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockResolvedValue([]);
    useReader.setState({
      ...initialState,
      library: {
        status: "ready",
        info: kjv,
        books: [],
        modules: [kjv, bible("bsb", "Berean Standard Bible")],
      },
    });
    useSettings.setState({ open: false, page: null });
  });
  afterEach(() => useUpdates.setState(updatesInitialState));

  it("opens at the first page, turns to the others, and gives the focus back", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Settings />
      </>,
    );
    screen.getByRole("button", { name: "Before" }).focus();
    act(() => useSettings.getState().show());

    const settings = within(screen.getByRole("dialog", { name: "Settings" }));
    expect(settings.getByRole("heading", { name: "Reading" })).toBeInTheDocument();
    for (const page of ["Appearance", "Today", "Bibles", "Read aloud", "Sync", "About Sinai"]) {
      await user.click(settings.getByRole("button", { name: page }));
      expect(settings.getByRole("heading", { name: page })).toBeInTheDocument();
      expect(settings.getByRole("button", { name: page })).toHaveAttribute("aria-current", "page");
    }

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
  });

  it("lists the Bibles, with the one being read marked", () => {
    render(<Settings />);
    act(() => useSettings.getState().show("bibles"));
    expect(screen.getByRole("button", { name: /King James Version/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /Berean Standard Bible/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("says where voices come from on a device without any", () => {
    render(<Settings />);
    act(() => useSettings.getState().show("aloud"));
    expect(screen.getByText(/There are no voices on this device/)).toBeInTheDocument();
  });

  it("keeps what Today puts first", async () => {
    const user = userEvent.setup();
    render(<Settings />);
    act(() => useSettings.getState().show("today"));
    const listen = await screen.findByRole("button", { name: "Listen" });
    expect(screen.getByRole("button", { name: "Read" })).toHaveAttribute("aria-pressed", "true");
    await user.click(listen);
    expect(listen).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem("bible.welcome") ?? "{}")).toMatchObject({
      first: "listen",
    });
  });

  it("offers the reminder only where the phone can show one, and asks its leave", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Settings />);
    act(() => useSettings.getState().show("today"));
    await screen.findByRole("switch", { name: "Days in a row" });
    expect(screen.queryByRole("switch", { name: "A reminder each day" })).toBeNull();
    unmount();

    const ask = vi.fn();
    Object.assign(globalThis, { SinaiReminder: { allowed: () => false, ask, set: vi.fn() } });
    useReminder.setState({ on: false, at: "08:00" });
    try {
      render(<Settings />);
      const reminder = await screen.findByRole("switch", { name: "A reminder each day" });
      expect(reminder).not.toBeChecked();
      expect(screen.queryByLabelText("The hour of the reminder")).toBeNull();

      await user.click(reminder);
      expect(ask).toHaveBeenCalledTimes(1);
      // The phone has said no: the page says where to allow it.
      expect(screen.getByText(/does not let Sinai show notices/)).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText("The hour of the reminder"), {
        target: { value: "21:30" },
      });
      expect(JSON.parse(localStorage.getItem("bible.reminder") ?? "{}")).toEqual({
        on: true,
        at: "21:30",
      });
    } finally {
      Reflect.deleteProperty(globalThis, "SinaiReminder");
      useReminder.setState({ on: false, at: "08:00" });
    }
  });

  it("offers the reminder on an iPhone, whose leave is asked for when it is turned on", async () => {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
    const agent = vi
      .spyOn(navigator, "userAgent", "get")
      .mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    // The phone says no, to the look and to the question.
    vi.mocked(invoke).mockImplementation(async (command) =>
      command === "reminder_allowed" || command === "ask_reminder" ? false : [],
    );
    useReminder.setState({ on: false, at: "08:00", allowed: false });
    const user = userEvent.setup();
    try {
      render(<Settings />);
      act(() => useSettings.getState().show("today"));
      const reminder = await screen.findByRole("switch", { name: "A reminder each day" });
      expect(invoke).not.toHaveBeenCalledWith("ask_reminder");

      await user.click(reminder);
      expect(invoke).toHaveBeenCalledWith("ask_reminder");
      expect(
        await screen.findByText(/in the phone’s settings, under Notifications and Sinai/),
      ).toBeInTheDocument();
    } finally {
      agent.mockRestore();
      Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
      useReminder.setState({ on: false, at: "08:00", allowed: false });
    }
  });

  it("keeps whether chapters heard are marked as read", async () => {
    const user = userEvent.setup();
    vi.mocked(invoke).mockResolvedValue([{ id: "phonon-en", language: "en", usable: true }]);
    render(<Settings />);
    act(() => useSettings.getState().show("aloud"));
    const mark = await screen.findByRole("switch", { name: "Mark as read after listening" });
    expect(mark).not.toBeChecked();
    await user.click(mark);
    expect(mark).toBeChecked();
    expect(JSON.parse(localStorage.getItem("bible.speech") ?? "{}")).toMatchObject({
      markHeard: true,
    });
  });

  it("looks for an update when asked, and offers the one it finds", async () => {
    const user = userEvent.setup();
    vi.mocked(invoke).mockImplementation(async (command) =>
      command === "check_update" ? null : [],
    );
    useUpdates.setState({ here: true });
    render(<Settings />);
    act(() => useSettings.getState().show("about"));

    await user.click(screen.getByRole("button", { name: "Check now" }));
    expect(await screen.findByText("Sinai is up to date.")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Look for updates" }));
    expect(localStorage.getItem("bible.update-check")).toBe("false");

    vi.mocked(invoke).mockImplementation(async (command) =>
      command === "check_update" ? { version: "0.3.0" } : [],
    );
    await user.click(screen.getByRole("button", { name: "Check now" }));
    await user.click(await screen.findByRole("button", { name: "Update to 0.3.0" }));
    expect(invoke).toHaveBeenCalledWith("install_update");
  });
});
