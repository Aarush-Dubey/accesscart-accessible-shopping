import { describe, it, expect, vi } from "vitest";
import { createConfirmRegistry } from "./confirm";

describe("confirm registry", () => {
  it("resolves the promise true when confirm() is called", async () => {
    const r = createConfirmRegistry();
    const { pendingId, promise } = r.create("checkout", "Place order for £12?");
    r.confirm(pendingId);
    expect(await promise).toBe(true);
  });
  it("resolves false on reject() and on clearAll()", async () => {
    const r = createConfirmRegistry();
    const a = r.create("cancel_order", "x");
    r.reject(a.pendingId);
    expect(await a.promise).toBe(false);
    const b = r.create("checkout", "y");
    r.clearAll();
    expect(await b.promise).toBe(false);
  });
  it("notifies subscribers on create and resolve", () => {
    const r = createConfirmRegistry();
    const fn = vi.fn();
    r.subscribe(fn);
    const { pendingId } = r.create("checkout", "x");
    r.confirm(pendingId);
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it("clearAll notifies subscribers", () => {
    const r = createConfirmRegistry();
    r.create("checkout", "x");
    r.create("cancel_order", "y");
    const fn = vi.fn();
    r.subscribe(fn);
    r.clearAll();
    expect(fn).toHaveBeenCalled();
  });
});
