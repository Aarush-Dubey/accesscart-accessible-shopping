import { useEffect } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import {
  StoreProvider,
  useStore,
  useDispatch,
  useLatestActivity,
} from "./StoreProvider";
import { PERSIST_KEY } from "./persist";
import { initialState } from "./actions";

// jsdom in this setup does not expose a Storage implementation, so back the
// `localStorage` global with a minimal in-memory store for these tests
// (same approach as persist.test.ts).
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function Probe() {
  const cartLen = useStore((s) => s.cart.length);
  const dispatch = useDispatch();
  return (
    <button
      onClick={() =>
        dispatch({
          type: "ADD_TO_CART",
          productId: "x",
          qty: 1,
          reason: "r",
          actor: "human",
        })
      }
    >
      cart:{cartLen}
    </button>
  );
}

describe("StoreProvider", () => {
  it("dispatch updates subscribed components", () => {
    render(
      <StoreProvider>
        <Probe />
      </StoreProvider>,
    );
    expect(screen.getByRole("button")).toHaveTextContent("cart:0");
    act(() => {
      screen.getByRole("button").click();
    });
    expect(screen.getByRole("button")).toHaveTextContent("cart:1");
  });

  it("does not re-render a selector subscriber when an unrelated slice changes", () => {
    const renders = { count: 0 };

    function CartCount() {
      const cartLen = useStore((s) => s.cart.length);
      // Count commits via an effect — a bailed-out render never commits, so a
      // stable count across the dispatch proves the subscriber did not re-render.
      useEffect(() => {
        renders.count += 1;
      });
      return <span>cart:{cartLen}</span>;
    }

    function Controls() {
      const dispatch = useDispatch();
      return (
        <button
          onClick={() =>
            dispatch({
              type: "SET_DISPLAY_MODE",
              patch: { contrast: "high" },
              actor: "human",
            })
          }
        >
          contrast
        </button>
      );
    }

    render(
      <StoreProvider>
        <CartCount />
        <Controls />
      </StoreProvider>,
    );

    const rendersAfterMount = renders.count;
    expect(rendersAfterMount).toBeGreaterThan(0);

    act(() => {
      screen.getByRole("button", { name: "contrast" }).click();
    });

    // The cart slice is untouched by SET_DISPLAY_MODE, so the subscriber
    // must not re-render.
    expect(renders.count).toBe(rendersAfterMount);
    expect(screen.getByText("cart:0")).toBeInTheDocument();
  });

  it("emits no React warnings during a dispatch cycle", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <StoreProvider>
          <Probe />
        </StoreProvider>,
      );
      act(() => {
        screen.getByRole("button").click();
      });
      act(() => {
        screen.getByRole("button").click();
      });
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("useLatestActivity returns the most recent activity entry", () => {
    function Latest() {
      const entry = useLatestActivity();
      const dispatch = useDispatch();
      return (
        <button
          onClick={() =>
            dispatch({
              type: "SET_DISPLAY_MODE",
              patch: { density: "spacious" },
              actor: "agent",
            })
          }
        >
          {entry ? entry.summary : "none"}
        </button>
      );
    }

    render(
      <StoreProvider>
        <Latest />
      </StoreProvider>,
    );
    expect(screen.getByRole("button")).toHaveTextContent("none");
    act(() => {
      screen.getByRole("button").click();
    });
    expect(screen.getByRole("button")).toHaveTextContent(/Changed display settings/);
  });

  it("persists to localStorage, debounced by 200ms", () => {
    vi.useFakeTimers();
    try {
      render(
        <StoreProvider>
          <Probe />
        </StoreProvider>,
      );
      act(() => {
        screen.getByRole("button").click();
      });

      // Not written synchronously.
      expect(localStorage.getItem(PERSIST_KEY)).toBeNull();

      act(() => {
        vi.advanceTimersByTime(200);
      });

      const raw = localStorage.getItem(PERSIST_KEY);
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw as string).state.cart).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("seeds displayMode from seedDisplayMode on a genuine first load, with no activity entry", () => {
    function Probe2() {
      const motion = useStore((s) => s.displayMode.motion);
      const activityLen = useStore((s) => s.activity.length);
      return (
        <span>
          {motion}:{activityLen}
        </span>
      );
    }

    render(
      <StoreProvider seedDisplayMode={{ motion: "reduced" }}>
        <Probe2 />
      </StoreProvider>,
    );
    // Baked into the initial snapshot — not dispatched.
    expect(screen.getByText("reduced:0")).toBeInTheDocument();
  });

  it("ignores seedDisplayMode when persisted state exists (explicit choice wins)", () => {
    const persisted = initialState();
    persisted.displayMode = { ...persisted.displayMode, motion: "full" };
    localStorage.setItem(
      PERSIST_KEY,
      JSON.stringify({ __v: 1, state: persisted }),
    );

    function Probe3() {
      const motion = useStore((s) => s.displayMode.motion);
      return <span>motion:{motion}</span>;
    }

    render(
      <StoreProvider seedDisplayMode={{ motion: "reduced" }}>
        <Probe3 />
      </StoreProvider>,
    );
    expect(screen.getByText("motion:full")).toBeInTheDocument();
  });

  it("throws when hooks are used outside a StoreProvider", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    function Orphan() {
      useDispatch();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/StoreProvider/);
    errorSpy.mockRestore();
  });
});
