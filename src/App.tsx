/**
 * Minimal app shell. Later tasks (12, 16) build out routing, the activity
 * panel, and the confirmation dialog. Task 7 wires the store: the header shows
 * the active profile label via `useStore`. Task 11 mounts the WebMCP bridge:
 * `<ConfirmProvider>` owns the one confirmation registry, `<McpBridge/>`
 * registers all 14 tools on mount.
 */
import { useStore } from "./store/StoreProvider";
import { ConfirmProvider } from "./mcp/ConfirmContext";
import { McpBridge } from "./mcp/McpBridge";

export default function App() {
  const profileLabel = useStore((s) => s.profile.label);
  return (
    <ConfirmProvider>
      <McpBridge />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <span className="app-title">AccessCart</span>
        <span className="app-profile">{profileLabel}</span>
      </header>
      <main id="main" className="app-main">
        AccessCart
      </main>
    </ConfirmProvider>
  );
}
