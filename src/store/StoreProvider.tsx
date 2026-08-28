/**
 * The React bridge over the pure store (`reducer` + `selectors` + `persist`).
 *
 * One `Store` instance lives in a ref for the lifetime of a `StoreProvider`.
 * Components subscribe through `useStore(selector)` and only re-render when their
 * selected slice changes; `useDispatch` hands back the store's `dispatch`.
 *
 * This is a `.tsx` React file and is deliberately outside the lint import
 * boundary — it may import `react` and the store freely.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector";
import type { DisplayMode } from "../types";
import type { Action, ActivityEntry, State } from "./actions";
import { initialState } from "./actions";
import { reducer } from "./reducer";
import { loadState, saveState } from "./persist";

/** How long to wait after the last change before writing to `localStorage`. */
const PERSIST_DEBOUNCE_MS = 200;

interface Store {
  getSnapshot(): State;
  subscribe(onChange: () => void): () => void;
  dispatch(action: Action): void;
}

function createStore(initial: State): Store {
  let state = initial;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => state,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    dispatch(action) {
      const next = reducer(state, action);
      if (next === state) return;
      state = next;
      for (const listener of listeners) listener();
    },
  };
}

const StoreContext = createContext<Store | null>(null);

function useStoreContext(hook: string): Store {
  const store = useContext(StoreContext);
  if (store === null) {
    throw new Error(`${hook} must be used within a <StoreProvider>`);
  }
  return store;
}

export function StoreProvider({
  children,
  seedDisplayMode,
}: {
  children: ReactNode;
  /**
   * First-load-only display-mode seed (OS `prefers-*` — see
   * `readSystemPreferences`). Applied **only** when there is no persisted
   * state: a returning user's explicit in-app choices always win (spec §10).
   * Baked into the initial snapshot, so it never produces an `ActivityEntry`
   * or an undo target.
   */
  seedDisplayMode?: Partial<DisplayMode>;
}): ReactNode {
  // Hydrate once: `loadState()` on mount, `initialState()` as fallback. The
  // lazy `useState` initializer runs a single time for the life of the
  // provider; the store instance is never replaced, so the setter is unused.
  const [store] = useState<Store>(() => {
    const persisted = loadState();
    if (persisted) return createStore(persisted);
    const base = initialState();
    return createStore({
      ...base,
      displayMode: { ...base.displayMode, ...(seedDisplayMode ?? {}) },
    });
  });

  // Debounced persistence: schedule a `saveState` on every change, resetting the
  // timer each time; flush nothing on unmount but clear the pending timer.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = store.subscribe(() => {
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        saveState(store.getSnapshot());
      }, PERSIST_DEBOUNCE_MS);
    });
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      unsubscribe();
    };
  }, [store]);

  return (
    <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
  );
}

/**
 * Subscribe to a slice of state. Re-renders only when `selector(state)` changes
 * by `Object.is`. `useSyncExternalStoreWithSelector` memoizes the selection, so
 * the "getSnapshot should be cached" warning cannot fire even though our
 * selectors return fresh values.
 */
export function useStore<T>(selector: (s: State) => T): T {
  const store = useStoreContext("useStore");
  return useSyncExternalStoreWithSelector(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
    selector,
    Object.is,
  );
}

export function useDispatch(): (action: Action) => void {
  return useStoreContext("useDispatch").dispatch;
}

/**
 * The raw store object (`getSnapshot` / `subscribe` / `dispatch`) for code that
 * needs a *synchronous* read of current state right after a `dispatch` — e.g.
 * the WebMCP bridge, where a tool dispatches then reads state back within one
 * `execute`. `getSnapshot()` reflects the dispatch the instant it returns;
 * `useStore`'s React-scheduled value does not. UI components should keep using
 * `useStore` / `useDispatch`.
 */
export function useStoreApi(): Store {
  return useStoreContext("useStoreApi");
}

/** The newest activity entry, or `null` before anything has happened. */
export function useLatestActivity(): ActivityEntry | null {
  return useStore((s) => s.activity.at(-1) ?? null);
}
