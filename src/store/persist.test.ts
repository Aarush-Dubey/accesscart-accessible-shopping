import { describe, it, expect, beforeEach, vi } from "vitest";
import { PERSIST_KEY, loadState, saveState, resetState } from "./persist";
import { initialState, reducer } from "./reducer";

// jsdom in this setup does not expose a Storage implementation, so back the
// `localStorage` global with a minimal in-memory store for these tests.
function makeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", makeStorage());
});

describe("persist", () => {
  it("saveState then loadState round-trips the state", () => {
    const s = reducer(initialState(), {
      type: "ADD_TO_CART",
      productId: "kit-stand-mixer",
      qty: 1,
      reason: "x",
      actor: "human",
    });
    saveState(s);
    expect(loadState()).toEqual(s);
  });

  it("loadState returns null when the key is absent", () => {
    expect(loadState()).toBeNull();
  });

  it("loadState returns null when the stored JSON is malformed", () => {
    localStorage.setItem(PERSIST_KEY, "{bad json");
    expect(loadState()).toBeNull();
  });

  it("loadState returns null on a version mismatch", () => {
    localStorage.setItem(
      PERSIST_KEY,
      JSON.stringify({ __v: 2, state: initialState() }),
    );
    expect(loadState()).toBeNull();
  });

  it("resetState removes the key", () => {
    saveState(initialState());
    resetState();
    expect(localStorage.getItem(PERSIST_KEY)).toBeNull();
    expect(loadState()).toBeNull();
  });
});
