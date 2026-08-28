/**
 * Minimal app shell. Later tasks (11, 12, 16) build out routing, the MCP
 * bridge, the activity panel, and the confirmation dialog. Task 7 wires the
 * store: the header shows the active profile label via `useStore`.
 */
import { useStore } from "./store/StoreProvider";

export default function App() {
  const profileLabel = useStore((s) => s.profile.label);
  return (
    <>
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
    </>
  );
}
