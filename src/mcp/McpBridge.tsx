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
 * snapshot, and it must reflect a `dispatch` that happened synchronously
 * earlier in the same tool `execute`. So it reads `store.getSnapshot()`
 * directly (synchronous, current the instant `store.dispatch` returns) rather
 * than a React-scheduled `useStore` value. The store object is stable, so the
 * effect registers exactly once (`[]` deps) and stays correct as state changes.
 *
 * Confirmation registry: `McpBridge` reads the app-wide registry straight from
 * `ConfirmContext` when a `<ConfirmProvider>` is above it (the real app — this
 * is the same instance Task 16's dialog host uses). When there is no provider
 * (the isolated `McpBridge` test renders it under a bare `<StoreProvider>`), it
 * falls back to a private registry created once, so the effect still wires a
 * complete `ToolDeps`.
 */
import { useContext, useEffect, useState } from "react";
import { useStoreApi } from "../store/StoreProvider";
import { ConfirmContext } from "./ConfirmContext";
import { createConfirmRegistry, type ConfirmRegistry } from "./confirm";
import { registerTools } from "./register";
import { allTools } from "./tools";

export function McpBridge(): null {
  const store = useStoreApi();

  const contextRegistry = useContext(ConfirmContext);
  // Only build a fallback registry when there is no provider above (the
  // isolated McpBridge test); in the app the context registry is used.
  const [fallbackRegistry] = useState<ConfirmRegistry | null>(() =>
    contextRegistry ? null : createConfirmRegistry(),
  );
  const confirm = contextRegistry ?? fallbackRegistry;
  if (!confirm) {
    throw new Error("McpBridge: no confirmation registry available.");
  }

  useEffect(() => {
    const { dispose } = registerTools(
      allTools({
        getState: () => store.getSnapshot(),
        dispatch: store.dispatch,
        confirm,
      }),
    );
    return dispose;
    // Register once: `store`, `store.dispatch` and `confirm` are all stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
