import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "./api";
import { fetchVoices, resetNaturalVoices, TRY_EVERY, useNaturalVoices } from "./naturalVoices";
import type { NaturalVoice } from "./types";

vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  naturalVoices: vi.fn(),
  downloadVoice: vi.fn(),
  removeVoice: vi.fn(),
  cancelVoiceDownload: vi.fn(),
}));

const pack: NaturalVoice = {
  id: "phonon-en",
  language: "en",
  name: "Phonon",
  size: 68_893_129,
  installed: false,
  usable: true,
  downloading: false,
};
const list = vi.mocked(api.naturalVoices);
const download = vi.mocked(api.downloadVoice);

describe("downloading the voices by itself", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    resetNaturalVoices();
    list.mockReset().mockResolvedValue([pack]);
    download.mockReset().mockResolvedValue([{ ...pack, installed: true }]);
    vi.mocked(api.removeVoice).mockReset().mockResolvedValue([pack]);
    vi.mocked(api.cancelVoiceDownload).mockReset().mockResolvedValue(undefined);
  });

  it("happens once, and not where they are here or cannot be used", async () => {
    await fetchVoices();
    expect(download).toHaveBeenCalledTimes(1);
    expect(useNaturalVoices.getState().packs[0]?.installed).toBe(true);

    localStorage.clear();
    list.mockResolvedValue([{ ...pack, installed: true }]);
    await fetchVoices();
    list.mockResolvedValue([{ ...pack, usable: false }]);
    await fetchVoices();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it("is tried again a day after it failed, not at every start", async () => {
    download.mockRejectedValue("The connection was lost.");
    const start = Date.now();
    await fetchVoices(start);
    await fetchVoices(start + 60_000);
    expect(download).toHaveBeenCalledTimes(1);
    await fetchVoices(start + TRY_EVERY);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it("does not bring back what the reader removed or cancelled, until they ask", async () => {
    await fetchVoices();
    await useNaturalVoices.getState().remove(pack.id);
    await fetchVoices(Date.now() + TRY_EVERY);
    expect(download).toHaveBeenCalledTimes(1);

    await useNaturalVoices.getState().download(pack.id);
    useNaturalVoices.getState().cancel(pack.id);
    await fetchVoices(Date.now() + 2 * TRY_EVERY);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it("waits while the device is offline or on mobile data, and tries at the next start", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await fetchVoices();
    vi.stubGlobal("navigator", { onLine: true, connection: { type: "cellular" } });
    await fetchVoices();
    expect(download).not.toHaveBeenCalled();
    vi.stubGlobal("navigator", { onLine: true, connection: { type: "wifi" } });
    await fetchVoices();
    expect(download).toHaveBeenCalledTimes(1);
  });
});
