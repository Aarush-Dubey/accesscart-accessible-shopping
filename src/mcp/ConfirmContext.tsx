/**
 * React context holding the one app-wide `ConfirmRegistry`.
 *
 * A `.tsx` React file, deliberately outside the `src/mcp/**` lint import
 * boundary for React-only bridge code: it may import `react` and
 * `../store/StoreProvider`, but still never `../ui/*`.
 *
 * Task 16 adds a `ConfirmDialogHost` to this same file — it will read the same
 * registry through `useConfirmRegistry()` and render the pending confirmations
 * as a modal. Keep the provider owning exactly one registry instance so the
 * dialog host and `McpBridge` share it.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { createConfirmRegistry, type ConfirmRegistry } from "./confirm";

export const ConfirmContext = createContext<ConfirmRegistry | null>(null);

export function ConfirmProvider({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  // Lazy `useState` initializer — one registry for the life of the provider.
  const [registry] = useState<ConfirmRegistry>(() => createConfirmRegistry());
  return (
    <ConfirmContext.Provider value={registry}>
      {children}
    </ConfirmContext.Provider>
  );
}

/** The app-wide confirmation registry. Throws outside a `<ConfirmProvider>`. */
export function useConfirmRegistry(): ConfirmRegistry {
  const registry = useContext(ConfirmContext);
  if (registry === null) {
    throw new Error(
      "useConfirmRegistry must be used within a <ConfirmProvider>",
    );
  }
  return registry;
}
