import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "./api";
import { CHECK_EVERY, lookForUpdates, updatesInitialState, useUpdates } from "./updates";

vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  updatesHere: vi.fn(),
  checkUpdate: vi.fn(),
}));

const here = vi.mocked(api.updatesHere);
const check = vi.mocked(api.checkUpdate);

describe("looking for updates", () => {
  beforeEach(() => {
    localStorage.clear();
    useUpdates.setState(updatesInitialState);
    here.mockReset().mockResolvedValue(true);
    check.mockReset().mockResolvedValue(null);
  });

  it("looks once a day, and only where the copy updates itself", async () => {
    // A check is stamped with the time it ran.
    const start = Date.now();
    await lookForUpdates(start);
    await lookForUpdates(start + 60_000);
    expect(check).toHaveBeenCalledTimes(1);
    await lookForUpdates(start + CHECK_EVERY + 60_000);
    expect(check).toHaveBeenCalledTimes(2);

    localStorage.clear();
    here.mockResolvedValue(false);
    await lookForUpdates(1_000);
    expect(check).toHaveBeenCalledTimes(2);
    expect(useUpdates.getState().here).toBe(false);
  });

  it("does not look on its own once the reader turns it off, and remembers that", async () => {
    useUpdates.getState().setAuto(false);
    await lookForUpdates(1_000);
    expect(check).not.toHaveBeenCalled();
    expect(localStorage.getItem("bible.update-check")).toBe("false");
  });

  it("says nothing when a look on its own fails, but says why when asked", async () => {
    check.mockRejectedValue("Sinai could not look for an update: offline.");
    await lookForUpdates(CHECK_EVERY);
    expect(useUpdates.getState().message).toBeNull();
    // A failed look does not count as the day's.
    await lookForUpdates(CHECK_EVERY + 60_000);
    expect(check).toHaveBeenCalledTimes(2);

    await useUpdates.getState().check();
    expect(useUpdates.getState().message).toBe("Sinai could not look for an update: offline.");
  });
});
