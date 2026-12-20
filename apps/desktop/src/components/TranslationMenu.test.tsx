import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialState, useReader } from "../store";
import type { Book, Chapter, ModuleInfo } from "../types";
import { TranslationMenu } from "./TranslationMenu";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

const kjv: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
  added: false,
};

const added: ModuleInfo = {
  id: "kjvplus",
  name: "King James Version with Strong's Numbers",
  abbreviation: "KJV+",
  language: "en",
  license: "Unknown",
  source: "e-Sword module kjv+.bblx",
  added: true,
};

const books: Book[] = [{ code: "JHN", name: "John", group: "new_testament", chapters: [1] }];
const john1: Chapter = {
  book: "JHN",
  chapter: 1,
  verses: [{ number: 1, nodes: [{ text: "In the beginning." }] }],
};

const mockedInvoke = vi.mocked(invoke);
const mockedOpen = vi.mocked(open);

/** Serves a library that holds `shelf`, and takes in `added` when asked to add a Bible. */
function serve(shelf: ModuleInfo[], adding: () => Promise<ModuleInfo> = async () => added) {
  let modules = [...shelf];
  mockedInvoke.mockImplementation(async (command, args) => {
    const { id } = (args ?? {}) as { id?: string };
    switch (command) {
      case "add_bible": {
        const module = await adding();
        modules = [...modules, module];
        return module;
      }
      case "remove_bible":
        modules = modules.filter((module) => module.id !== id);
        return null;
      case "list_modules":
        return modules;
      case "use_module":
        return modules.find((module) => module.id === id);
      case "list_books":
        return books;
      case "get_chapter":
        return john1;
      default:
        throw new Error(`unexpected command ${command}`);
    }
  });
  useReader.setState({
    ...initialState,
    page: { kind: "text" },
    reading: { status: "ready", location: { book: "JHN", chapter: 1 }, chapter: john1 },
    library: { status: "ready", info: shelf[0] ?? kjv, books, modules: shelf },
  });
}

/** The menu as the top bar shows it, following the store. */
function Bar() {
  const library = useReader((state) => state.library);
  if (library.status !== "ready") return null;
  return <TranslationMenu info={library.info} modules={library.modules} />;
}

describe("TranslationMenu", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
    mockedOpen.mockReset();
    localStorage.clear();
  });

  it("offers to add a Bible even with one translation", async () => {
    serve([kjv]);
    const user = userEvent.setup();
    render(<Bar />);

    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    expect(screen.getByRole("button", { name: "Add a Bible…" })).toBeInTheDocument();
  });

  it("adds the chosen file and switches to it", async () => {
    serve([kjv]);
    mockedOpen.mockResolvedValue("C:\\Bibles\\kjv+.bblx");
    const user = userEvent.setup();
    render(<Bar />);

    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    await user.click(screen.getByRole("button", { name: "Add a Bible…" }));

    expect(mockedOpen).toHaveBeenCalledWith(
      expect.objectContaining({
        multiple: false,
        filters: [expect.objectContaining({ extensions: ["bblx", "bbli", "zip"] })],
      }),
    );
    expect(mockedInvoke).toHaveBeenCalledWith("add_bible", { path: "C:\\Bibles\\kjv+.bblx" });
    await waitFor(() => expect(useReader.getState().library).toMatchObject({ info: added }));
    expect(mockedInvoke).toHaveBeenCalledWith("use_module", { id: "kjvplus" });
    expect(screen.getByRole("button", { name: `Translation: ${added.name}` })).toBeInTheDocument();
    // The menu closes once the new Bible is being read.
    expect(screen.queryByRole("button", { name: "Add a Bible…" })).not.toBeInTheDocument();
  });

  it("shows the file being added, then why it could not be", async () => {
    let fail: (reason: string) => void = () => {};
    serve([kjv], () => new Promise((_, reject) => (fail = reject)));
    mockedOpen.mockResolvedValue("/home/reader/niv.bblx");
    const user = userEvent.setup();
    render(<Bar />);

    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    await user.click(screen.getByRole("button", { name: "Add a Bible…" }));
    expect(await screen.findByText("Adding niv.bblx…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adding niv.bblx…" })).toBeDisabled();

    // The menu stays open while it works, even when the reader clicks elsewhere.
    await user.click(document.body);
    fail("niv.bblx is locked (encrypted or compressed), so its text cannot be read.");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "niv.bblx is locked (encrypted or compressed), so its text cannot be read.",
    );
    expect(useReader.getState().library).toMatchObject({ info: kjv, modules: [kjv] });
  });

  it("does nothing when the picker is cancelled", async () => {
    serve([kjv]);
    mockedOpen.mockResolvedValue(null);
    const user = userEvent.setup();
    render(<Bar />);

    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    await user.click(screen.getByRole("button", { name: "Add a Bible…" }));
    expect(mockedInvoke).not.toHaveBeenCalledWith("add_bible", expect.anything());
    expect(screen.getByRole("button", { name: "Add a Bible…" })).toBeEnabled();
  });

  it("removes an added Bible after asking once more, and only those", async () => {
    serve([kjv, added]);
    const user = userEvent.setup();
    render(<Bar />);

    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    expect(screen.queryByRole("button", { name: `Remove ${kjv.name}` })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Remove ${added.name}` }));
    expect(mockedInvoke).not.toHaveBeenCalledWith("remove_bible", expect.anything());
    await user.click(screen.getByRole("button", { name: `Remove ${added.name}?` }));

    expect(mockedInvoke).toHaveBeenCalledWith("remove_bible", { id: "kjvplus" });
    await waitFor(() => expect(useReader.getState().library).toMatchObject({ modules: [kjv] }));
  });

  it("is a plain label on a phone, where Bibles are not added", () => {
    const agent = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone)");
    serve([kjv]);
    render(<Bar />);

    expect(screen.queryByRole("button", { name: /Translation/ })).not.toBeInTheDocument();
    expect(screen.getByTitle("King James Version")).toHaveTextContent("KJV");
    agent.mockRestore();
  });
});
