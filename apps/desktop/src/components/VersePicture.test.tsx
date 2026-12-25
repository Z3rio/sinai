import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { drawLookBack } from "../lookBackPicture";
import { lookBackOf, periodOf } from "../stats";
import { drawPicture } from "../versePicture";
import { usePicture, VersePicture } from "./VersePicture";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock(import("../versePicture"), async (original) => ({
  ...(await original()),
  readyPicture: vi.fn(async () => ({ words: [], print: null })),
  drawPicture: vi.fn(() => true),
}));
vi.mock(import("../lookBackPicture"), async (original) => ({
  ...(await original()),
  readyLookBack: vi.fn(async () => {}),
  drawLookBack: vi.fn(() => true),
}));

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return { canvas: this } as unknown as null;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(new Blob(["png"], { type: "image/png" })),
  );
});

afterEach(() => {
  act(() => usePicture.getState().close());
  vi.restoreAllMocks();
  localStorage.clear();
});

function open() {
  render(<VersePicture />);
  act(() =>
    usePicture.getState().show({
      book: "PSA",
      chapter: 23,
      reference: "Psalm 23:1",
      translation: "King James Version",
      verses: [],
    }),
  );
  return userEvent.setup();
}

it("saves the picture under the verse's name, and says so only once it is kept", async () => {
  const user = open();
  const save = screen.getByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());

  vi.mocked(invoke).mockResolvedValueOnce(false);
  await user.click(save);
  expect(screen.getByRole("status")).toHaveTextContent("");

  vi.mocked(invoke).mockResolvedValueOnce(true);
  await user.click(save);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved."));
  expect(invoke).toHaveBeenLastCalledWith("save_picture", {
    name: "Psalm-23.1.png",
    picture: expect.any(Uint8Array),
  });

  vi.mocked(invoke).mockRejectedValueOnce("The disk is full.");
  await user.click(save);
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Save did not work here."),
  );
});

it("remembers the look chosen", async () => {
  const user = open();
  await user.click(screen.getByRole("button", { name: "Ink" }));
  await waitFor(() => expect(vi.mocked(drawPicture).mock.lastCall?.[2]).toBe("ink"));
  act(() => usePicture.getState().close());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  open();
  await waitFor(() =>
    expect(screen.getAllByRole("button", { name: "Ink" })[0]).toHaveAttribute(
      "aria-pressed",
      "true",
    ),
  );
});

it("says so when the verses are too long for one picture", async () => {
  vi.mocked(drawPicture).mockReturnValue(false);
  open();
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Choose fewer."));
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});

it("draws a year looked back at, and saves it under the year's name", async () => {
  render(<VersePicture />);
  const back = lookBackOf([], [], periodOf("year", "2026-12-25"), "2026-12-25");
  act(() => usePicture.getState().show({ back, book: "PSA", most: null }));
  expect(screen.getByRole("heading")).toHaveTextContent("Reading in 2026 as a picture");
  const save = screen.getByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());
  expect(vi.mocked(drawLookBack).mock.lastCall?.[1]).toMatchObject({ back, book: "PSA" });

  vi.mocked(invoke).mockResolvedValueOnce(true);
  await userEvent.click(save);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved."));
  expect(invoke).toHaveBeenLastCalledWith("save_picture", {
    name: "Reading-in-2026.png",
    picture: expect.any(Uint8Array),
  });
});
