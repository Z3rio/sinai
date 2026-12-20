import { invoke } from "@tauri-apps/api/core";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, MapPlace, Mention, PersonOrPlace } from "../types";
import { MapPane } from "./MapPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const mockedInvoke = vi.mocked(invoke);

const places: MapPlace[] = [
  {
    id: "Jerusalem@Jos.10.1-Rev",
    name: "Jerusalem",
    longitude: 35.23,
    latitude: 31.78,
    verses: 800,
    near: false,
  },
  {
    id: "Bethany@Mat.21.17-Jhn",
    name: "Bethany",
    longitude: 35.26,
    latitude: 31.77,
    verses: 11,
    near: false,
  },
  {
    id: "Capernaum@Mat.4.13-Jhn",
    name: "Capernaum",
    longitude: 35.57,
    latitude: 32.88,
    verses: 16,
    near: false,
  },
  {
    id: "Rome@Act.2.10-2Ti",
    name: "Rome",
    longitude: 12.48,
    latitude: 41.89,
    verses: 9,
    near: false,
  },
  {
    id: "Ephraim@Jhn.11.54",
    name: "Ephraim",
    longitude: 35.3,
    latitude: 31.95,
    verses: 1,
    near: false,
  },
  {
    id: "Bahurim@2Sa.3.16-19.16",
    name: "Bahurim",
    longitude: 35.25,
    latitude: 31.8,
    verses: 5,
    near: true,
  },
  {
    id: "India@Est.1.1-8.9",
    name: "India",
    longitude: 67.43,
    latitude: 23.99,
    verses: 2,
    near: false,
  },
];

const mention = (verse: number, id: string, name: string): Mention => ({
  verse,
  strong: "G0",
  id,
  name,
  kind: "place",
});

const chapters: Record<string, Mention[]> = {
  "JHN 11": [
    mention(1, "Bethany@Mat.21.17-Jhn", "Bethany"),
    { verse: 1, strong: "G3137", id: "Mary@Luk.10.39-Jhn", name: "Mary", kind: "person" },
    mention(18, "Jerusalem@Jos.10.1-Rev", "Jerusalem"),
    mention(18, "Bethany@Mat.21.17-Jhn", "Bethany"),
    mention(54, "Ephraim@Jhn.11.54", "Ephraim"),
  ],
  "ACT 28": [mention(14, "Rome@Act.2.10-2Ti", "Rome")],
};

const bethany: PersonOrPlace = {
  id: "Bethany@Mat.21.17-Jhn",
  kind: "place",
  name: "Bethany",
  summary: "Judea",
  meaning: "house of song",
  description: "A village on the Mount of Olives.",
  point: { longitude: 35.26, latitude: 31.77, site: "al-Eizariya" },
  relatives: [],
  verses: 11,
  samples: [{ book: "JHN", chapter: 11, verse: 1 }],
};

const books: Book[] = [
  { code: "JHN", name: "John", chapters: Array.from({ length: 21 }, (_, i) => i + 1) },
  { code: "ACT", name: "Acts", chapters: Array.from({ length: 28 }, (_, i) => i + 1) },
] as Book[];

/** The map's view, read back from the transform it draws the land with. */
function drawnView(container: HTMLElement): { x: number; y: number; zoom: number } {
  const land = container.querySelector(".map-land")?.parentElement;
  const transform = land?.getAttribute("transform") ?? "";
  const [tx, ty, zoom] = (transform.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number) as [
    number,
    number,
    number,
  ];
  return { x: tx, y: ty, zoom };
}

/** Renders the pane and waits for the map and the chapter's places to be drawn. */
async function drawn(book: string, chapter: number, onGo = () => {}) {
  const shown = render(<MapPane place={{ book, chapter }} onGo={onGo} books={books} />);
  await waitFor(() => {
    expect(shown.container.querySelector(".map-land")).not.toBeNull();
    expect(shown.container.querySelector(".map-legend")).not.toBeNull();
  });
  return shown;
}

/** Where a place's dot is drawn on the screen. */
function onScreen(container: HTMLElement, dot: Element): [number, number] {
  const { x, y, zoom } = drawnView(container);
  return [Number(dot.getAttribute("cx")) * zoom + x, Number(dot.getAttribute("cy")) * zoom + y];
}

beforeEach(() => {
  // A pane 800 by 600, and a reader who wants no motion, so every move is at once.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly report: ResizeObserverCallback) {}
      observe() {
        this.report(
          [{ contentRect: { width: 800, height: 600 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
  mockedInvoke.mockImplementation(async (command, args) => {
    const given = (args ?? {}) as Record<string, unknown>;
    if (command === "places_on_map") return places;
    if (command === "chapter_names") return chapters[`${given.book} ${given.chapter}`] ?? [];
    if (command === "person_or_place") {
      if (given.id === bethany.id) return bethany;
      throw `there is no person or place ${given.id as string}`;
    }
    throw `unknown command ${command}`;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockedInvoke.mockReset();
});

describe("MapPane", () => {
  it("draws today's borders until they are turned off, and remembers that", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    const { container, unmount } = await drawn("JHN", 11);
    const toggle = screen.getByRole("button", { name: "Today's countries" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".map-border")).not.toBeNull();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".map-border")).toBeNull();
    unmount();
    const again = await drawn("JHN", 11);
    expect(screen.getByRole("button", { name: "Today's countries" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(again.container.querySelector(".map-border")).toBeNull();
    localStorage.clear();
  });

  it("draws every place on the map and marks and lists the chapter's", async () => {
    const { container } = await drawn("JHN", 11);
    const legend = screen.getByRole("region", { name: "Places in John 11" });
    // Each place once, in the order the chapter names them; Mary is a person.
    expect(
      within(legend)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Bethany", "Jerusalem", "Ephraim"]);
    // India lies beyond the map's cut; the chapter's three are marked, the rest small dots.
    expect(container.querySelectorAll(".map-dot-marked")).toHaveLength(3);
    expect(container.querySelectorAll(".map-dot")).toHaveLength(3);
    // A place whose site is not known is an open ring at the place it is near.
    expect(container.querySelectorAll(".map-dot[data-near]")).toHaveLength(1);
    const labels = [...container.querySelectorAll(".map-label")].map((label) => label.textContent);
    expect(labels).toContain("Jerusalem");
    expect(container.querySelector('.map-label[data-strong=""]')?.textContent).toBeTruthy();
    expect(labels).not.toContain("Rome");
  });

  it("opens a place's card from the list and goes to a verse from it", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    await drawn("JHN", 11, onGo);
    await user.click(screen.getByRole("button", { name: "Bethany" }));
    expect(await screen.findByRole("heading", { name: "Bethany" })).toBeInTheDocument();
    // The pane is the map, so the card draws none of its own, but says where the place is.
    expect(screen.queryByRole("img", { name: "Map: Bethany" })).toBeNull();
    expect(screen.getByText("Today: al-Eizariya")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "JHN 11:1" }));
    expect(onGo).toHaveBeenCalledWith({ book: "JHN", chapter: 11, verse: 1 });

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("region", { name: "Places in John 11" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Map of the Bible lands" })).toHaveFocus();

    // Escape closes it too, wherever in the card the focus is.
    await user.click(screen.getByRole("button", { name: "Bethany" }));
    await user.click(await screen.findByRole("button", { name: "JHN 11:1" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("heading", { name: "Bethany" })).toBeNull();
    expect(screen.getByRole("group", { name: "Map of the Bible lands" })).toHaveFocus();
  });

  it("opens the card of a place pressed on the map, but not at the end of a drag", async () => {
    const { container } = await drawn("JHN", 11);
    const svg = container.querySelector("svg.map-svg") as SVGSVGElement;
    const dot = container.querySelectorAll(".map-dot-marked")[0] as Element;

    // Dragged from the dot, the map moves and no card opens.
    const [x, y] = onScreen(container, dot);
    const before = drawnView(container);
    fireEvent.pointerDown(svg, {
      pointerId: 1,
      clientX: x,
      clientY: y,
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerMove(svg, {
      pointerId: 1,
      clientX: x + 30,
      clientY: y + 10,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(svg, {
      pointerId: 1,
      clientX: x + 30,
      clientY: y + 10,
      pointerType: "mouse",
    });
    expect(drawnView(container).x).toBeCloseTo(before.x + 30);
    expect(screen.queryByRole("heading", { name: "Bethany" })).toBeNull();

    // Pressed where it is now, its card opens.
    const [px, py] = onScreen(container, dot);
    fireEvent.pointerDown(svg, {
      pointerId: 2,
      clientX: px + 2,
      clientY: py,
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(svg, { pointerId: 2, clientX: px + 2, clientY: py, pointerType: "mouse" });
    expect(await screen.findByRole("heading", { name: "Bethany" })).toBeInTheDocument();
    expect(container.querySelector(".map-ring")).not.toBeNull();
  });

  it("pans with the arrow keys and zooms with the keys, the buttons and the wheel", async () => {
    const user = userEvent.setup();
    const { container } = await drawn("JHN", 11);
    const map = screen.getByRole("group", { name: "Map of the Bible lands" });
    map.focus();

    const start = drawnView(container);
    await user.keyboard("{ArrowRight}");
    expect(drawnView(container).x).toBeCloseTo(start.x - 64);
    await user.keyboard("{ArrowLeft}");
    expect(drawnView(container).x).toBeCloseTo(start.x);

    await user.keyboard("+");
    expect(drawnView(container).zoom).toBeCloseTo(start.zoom * 1.5);
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(drawnView(container).zoom).toBeCloseTo(start.zoom);
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(drawnView(container).zoom).toBeCloseTo(start.zoom * 1.5);

    fireEvent.wheel(map, { deltaY: 200, clientX: 400, clientY: 300 });
    expect(drawnView(container).zoom).toBeLessThan(start.zoom * 1.5);

    // 0 frames the chapter's places again.
    map.focus();
    await user.keyboard("0");
    const framed = drawnView(container);
    expect(framed.zoom).toBeGreaterThan(start.zoom);
  });

  it("moves to a new chapter's places when they are out of sight, and stays when they are not", async () => {
    const { container, rerender } = await drawn("JHN", 11);
    const israel = drawnView(container);

    rerender(<MapPane place={{ book: "ACT", chapter: 28 }} onGo={() => {}} books={books} />);
    await screen.findByRole("region", { name: "Places in Acts 28" });
    // Rome fits at the zoom the map is at, so the map goes across to it without zooming.
    await waitFor(() => expect(drawnView(container).x).not.toBeCloseTo(israel.x));
    expect(drawnView(container).zoom).toBeCloseTo(israel.zoom);
    const rome = container.querySelector(".map-dot-marked") as Element;
    const [x, y] = onScreen(container, rome);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(800);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(600);

    // Zoomed out over Rome, the way back to John 11 finds its places in sight: no move.
    const map = screen.getByRole("group", { name: "Map of the Bible lands" });
    map.focus();
    for (let step = 0; step < 6; step += 1) fireEvent.keyDown(map, { key: "-" });
    const out = drawnView(container);
    expect(out.zoom).toBeLessThan(israel.zoom / 4);
    rerender(<MapPane place={{ book: "JHN", chapter: 11 }} onGo={() => {}} books={books} />);
    await screen.findByRole("region", { name: "Places in John 11" });
    expect(drawnView(container)).toEqual(out);
  });

  it("says so when a chapter names no place on the map", async () => {
    render(<MapPane place={{ book: "JHN", chapter: 3 }} onGo={() => {}} books={books} />);
    expect(await screen.findByText("John 3 names no place on the map.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show the land of Israel" })).toBeInTheDocument();
  });
});
