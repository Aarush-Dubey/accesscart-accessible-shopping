/**
 * Mounts the WebMCP tool layer.
 *
 * On mount it registers all 14 tools (`allTools`) with the page's
 * `getModelContext()` target and returns the disposer as the effect cleanup, so
 * unmount aborts the registration `AbortController`. It renders nothing.
 *
 * A `.tsx` React bridge file: outside the `src/mcp/**` lint import boundary for
 * React-only code — it may import `react` and `../store/StoreProvider`, never
 * `../ui/*`.
 *
 * `getState` must return *live* store state at call time, not a mount-time
 * snapshot: a ref is refreshed on every render from `useStore`, and the
 * `getState` closure reads that ref. The effect therefore registers exactly
 * once (`[]` deps) and stays correct as state changes.
 *
 * Confirmation registry: `McpBridge` reads the app-wide registry straight from
 * `ConfirmContext` when a `<ConfirmProvider>` is above it (the real app — this
 * is the same instance Task 16's dialog host uses). When there is no provider
 * (the isolated `McpBridge` test renders it under a bare `<StoreProvider>`), it
 * falls back to a private registry created once, so the effect still wires a
 * complete `ToolDeps`.
 */
import { useContext, useEffect, useRef, useState } from "react";
import { useDispatch, useStore } from "../store/StoreProvider";
import type { State } from "../store/actions";
import { ConfirmContext } from "./ConfirmContext";
import { createConfirmRegistry } from "./confirm";
import { registerTools } from "./register";
import { allTools } from "./tools";

export function McpBridge(): null {
  const state = useStore((s) => s);
  const stateRef = useRef<State>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const dispatch = useDispatch();

  const contextRegistry = useContext(ConfirmContext);
  const [fallbackRegistry] = useState(createConfirmRegistry);
  const confirm = contextRegistry ?? fallbackRegistry;

  useEffect(() => {
    const { dispose } = registerTools(
      allTools({
        getState: () => stateRef.current,
        dispatch,
        confirm,
      }),
    );
    return dispose;
    // Register once: `getState` reads the ref, so it never goes stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
