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
import { useEffect, useState, createContext, useContext, type ReactNode } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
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

export function usePendingConfirmations(): ReturnType<ConfirmRegistry["list"]> {
  const registry = useConfirmRegistry();
  const [pending, setPending] = useState(() => registry.list());
  useEffect(() => registry.subscribe(() => setPending(registry.list())), [registry]);
  return pending;
}

export function ConfirmDialogHost(): React.JSX.Element {
  const registry = useConfirmRegistry();
  const pending = usePendingConfirmations();
  const active = pending[0];

  useEffect(() => {
    registry.clearAll();
    const onHashChange = (): void => registry.clearAll();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      registry.clearAll();
    };
  }, [registry]);

  if (!active) return <></>;
  return (
    <AlertDialog.Root open onOpenChange={(open) => { if (!open) registry.reject(active.id); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="confirm-overlay" />
        <AlertDialog.Content className="confirm-dialog" aria-describedby="confirm-description">
          <AlertDialog.Title className="confirm-title">Please confirm this action</AlertDialog.Title>
          <AlertDialog.Description id="confirm-description" className="confirm-description">
            {active.detail}
          </AlertDialog.Description>
          <div className="action-row confirm-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="button button-secondary" onClick={() => registry.reject(active.id)}>Cancel</button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button type="button" className="button button-primary" onClick={() => registry.confirm(active.id)}>Confirm</button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
