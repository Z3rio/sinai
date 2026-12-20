import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WindowControls } from "./WindowControls";

/** The window as the app sees it: maximised or not, and the listeners it was given. */
const appWindow = vi.hoisted(() => {
  const state = {
    maximized: false,
    resized: [] as (() => void)[],
    focusChanged: [] as ((event: { payload: boolean }) => void)[],
  };
  return {
    state,
    minimize: vi.fn(async () => {}),
    toggleMaximize: vi.fn(async () => {
      state.maximized = !state.maximized;
      for (const listener of state.resized) listener();
    }),
    close: vi.fn(async () => {}),
    isMaximized: vi.fn(async () => state.maximized),
    isFocused: vi.fn(async () => true),
    onResized: vi.fn(async (listener: () => void) => {
      state.resized.push(listener);
      return () => {};
    }),
    onFocusChanged: vi.fn(async (listener: (event: { payload: boolean }) => void) => {
      state.focusChanged.push(listener);
      return () => {};
    }),
  };
});

vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => appWindow }));

describe("WindowControls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    appWindow.state.maximized = false;
    appWindow.state.resized = [];
    appWindow.state.focusChanged = [];
  });

  it("minimises, maximises and restores, and closes the window", async () => {
    const user = userEvent.setup();
    render(<WindowControls />);

    await user.click(screen.getByRole("button", { name: "Minimise" }));
    expect(appWindow.minimize).toHaveBeenCalledOnce();

    await user.click(await screen.findByRole("button", { name: "Maximise" }));
    expect(appWindow.toggleMaximize).toHaveBeenCalledOnce();
    // The button follows the window, whoever maximised it.
    await user.click(await screen.findByRole("button", { name: "Restore" }));
    expect(await screen.findByRole("button", { name: "Maximise" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(appWindow.close).toHaveBeenCalledOnce();
  });

  it("goes quieter while the window is in the background", async () => {
    const { container } = render(<WindowControls />);
    const controls = container.querySelector(".window-controls");
    await vi.waitFor(() => expect(appWindow.state.focusChanged).toHaveLength(1));

    act(() => {
      for (const listener of appWindow.state.focusChanged) listener({ payload: false });
    });
    expect(controls).toHaveAttribute("data-focused", "false");

    act(() => {
      for (const listener of appWindow.state.focusChanged) listener({ payload: true });
    });
    expect(controls).toHaveAttribute("data-focused", "true");
  });

  it("keeps the controls out of the tab order, as the system's own are", () => {
    render(<WindowControls />);
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveAttribute("tabindex", "-1");
    }
  });
});
