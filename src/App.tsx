/**
 * Minimal app shell. Later tasks (7, 11, 12, 16) build out routing, the store
 * provider, the MCP bridge, the activity panel, and the confirmation dialog.
 */
export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <span className="app-title">AccessCart</span>
      </header>
      <main id="main" className="app-main">
        AccessCart
      </main>
    </>
  );
}
