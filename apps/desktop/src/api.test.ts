import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wayToShare } from "./api";

describe("wayToShare", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearMocks();
  });

  it("has the app open the share sheet on Android, whose web view cannot", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Linux; Android 15) wv");
    const asked = vi.fn();
    mockIPC((command, args) => asked(command, args));

    const verse = { title: "John 3:16", text: "John 3:16\nFor God so loved the world" };
    await wayToShare()?.({ ...verse, url: "https://www.sinaibible.com/read/kjv/john/3#v16" });
    await wayToShare()?.(verse);
    expect(asked.mock.calls).toEqual([
      ["share", { text: `${verse.text}\nhttps://www.sinaibible.com/read/kjv/john/3#v16` }],
      ["share", { text: verse.text }],
    ]);
  });

  it("offers nothing where neither the browser nor the app can", () => {
    expect(wayToShare()).toBeNull();
  });
});
