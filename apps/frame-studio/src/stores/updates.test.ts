import { check } from "@tauri-apps/plugin-updater";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkForUpdate, useUpdates } from "./updates";

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn<typeof check>(),
}));

const found = { version: "1.2.0" } as Awaited<ReturnType<typeof check>>;

describe("checkForUpdate", () => {
  beforeEach(() => {
    vi.mocked(check).mockReset();
    useUpdates.setState({ update: null, checking: false, checkedAt: null });
  });

  it("keeps one check in flight, and shares its answer", async () => {
    let answer: (update: typeof found) => void = () => undefined;
    vi.mocked(check).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const first = checkForUpdate();
    const second = checkForUpdate();
    expect(check).toHaveBeenCalledTimes(1);
    expect(useUpdates.getState().checking).toBe(true);
    answer(found);
    await expect(first).resolves.toBe(found);
    await expect(second).resolves.toBe(found);
    expect(useUpdates.getState()).toMatchObject({
      update: found,
      checking: false,
    });
    expect(useUpdates.getState().checkedAt).not.toBeNull();
  });

  it("checks again once the last check is done, even after a failure", async () => {
    vi.mocked(check).mockRejectedValueOnce(new Error("offline"));
    await expect(checkForUpdate()).rejects.toThrow("offline");
    expect(useUpdates.getState().checking).toBe(false);
    vi.mocked(check).mockResolvedValueOnce(null);
    await expect(checkForUpdate()).resolves.toBeNull();
    expect(check).toHaveBeenCalledTimes(2);
  });
});
