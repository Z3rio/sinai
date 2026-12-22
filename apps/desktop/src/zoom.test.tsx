import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppearanceOptions } from "./components/AppearanceMenu";
import { LEVELS, listenForZoom, nearest, stepped, useZoom, zoomKey } from "./zoom";

const textSize = () => document.documentElement.style.getPropertyValue("--text-size");
const press = (key: string, held: KeyboardEventInit = { ctrlKey: true }) =>
  zoomKey(new KeyboardEvent("keydown", { key, ...held }));

beforeEach(() => {
  localStorage.clear();
  useZoom.setState({ level: 1 });
  document.documentElement.removeAttribute("style");
});

describe("The sizes", () => {
  it("go one step at a time and stop at the ends", () => {
    expect(stepped(1, 1)).toBe(1.1);
    expect(stepped(1, -1)).toBe(0.9);
    expect(stepped(LEVELS[0], -1)).toBe(LEVELS[0]);
    expect(stepped(2, 1)).toBe(2);
  });

  it("take whatever was asked for to the closest there is", () => {
    expect(nearest(1.3)).toBe(1.25);
    expect(nearest(9)).toBe(2);
    expect(nearest(0)).toBe(0.8);
    expect(nearest(Number.NaN)).toBe(1);
  });
});

describe("The keys", () => {
  it("are plus, minus and nought with Ctrl, however the keyboard writes them", () => {
    expect(press("+")).toBe(1);
    expect(press("+", { ctrlKey: true, shiftKey: true })).toBe(1);
    expect(press("=")).toBe(1);
    expect(press("-")).toBe(-1);
    expect(press("0")).toBe(0);
  });

  it("are left alone without Ctrl, and with Alt, which writes other signs", () => {
    expect(press("+", {})).toBeNull();
    expect(press("0", { ctrlKey: true, altKey: true })).toBeNull();
    expect(press("a")).toBeNull();
  });
});

describe("The text's size, where the window is not zoomed whole", () => {
  let stop = () => {};
  afterEach(() => stop());

  it("is chosen in the settings, and remembered", async () => {
    const user = userEvent.setup();
    render(<AppearanceOptions />);
    const group = screen.getByRole("group", { name: "Text size" });
    expect(group).toHaveTextContent("100%");

    await user.click(screen.getByRole("button", { name: "Larger" }));
    expect(group).toHaveTextContent("110%");
    expect(textSize()).toBe("1.1");
    expect(localStorage.getItem("bible.zoom")).toBe("1.1");

    await user.click(screen.getByRole("button", { name: "110%. Back to 100%" }));
    expect(textSize()).toBe("1");
  });

  it("follows two fingers on the page, and nothing else", () => {
    stop = listenForZoom();
    render(
      <>
        <article className="page">
          <p>In the beginning</p>
        </article>
        <p>Elsewhere</p>
      </>,
    );
    const at = (...xs: number[]) => ({ touches: xs.map((clientX) => ({ clientX, clientY: 0 })) });
    const page = screen.getByText("In the beginning");

    fireEvent.touchStart(page, at(100, 200));
    fireEvent.touchMove(page, at(75, 225));
    expect(useZoom.getState().level).toBe(1.5);
    fireEvent.touchMove(page, at(100, 210));
    expect(useZoom.getState().level).toBe(1.1);
    fireEvent.touchEnd(page, at(100));
    fireEvent.touchMove(page, at(0, 400));
    expect(useZoom.getState().level).toBe(1.1);

    fireEvent.touchStart(screen.getByText("Elsewhere"), at(100, 200));
    fireEvent.touchMove(screen.getByText("Elsewhere"), at(0, 400));
    expect(useZoom.getState().level).toBe(1.1);
  });
});
