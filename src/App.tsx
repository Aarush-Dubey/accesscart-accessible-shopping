/**
 * App shell: landmarks, hash routing, the ARIA live region, and the
 * display-mode application layer (spec §8, §9, §10).
 *
 * Landmark structure is exactly one each of `<header>`, `<nav>` (labelled),
 * `<main>`, `<aside>` (labelled) — no nesting. `<ConfirmProvider>` still wraps
 * `<McpBridge/>`; Task 16 replaces the `<aside>` placeholder with the real
 * activity log + confirmation dialog host and feeds `LiveRegion`'s assertive
 * channel.
 *
 * The view components (Tasks 13–15) do not exist yet — each route renders a
 * labelled placeholder so the shell, routing, and a11y wiring are testable now.
 */
import { useEffect, useRef } from "react";
import { useStore, useDispatch } from "./store/StoreProvider";
import { ConfirmProvider } from "./mcp/ConfirmContext";
import { McpBridge } from "./mcp/McpBridge";
import { LiveRegion } from "./ui/LiveRegion";
import { useRoute, type Route } from "./ui/nav";
import { applyDisplayMode, readSystemPreferences } from "./ui/displayMode";
import { CatalogView } from "./ui/views/CatalogView";
import { ProductView } from "./ui/views/ProductView";

const NAV_ITEMS: { route: Route; label: string }[] = [
  { route: "catalog", label: "Catalog" },
  { route: "cart", label: "Cart" },
  { route: "orders", label: "Orders" },
  { route: "profile", label: "Profile" },
];

const PLACEHOLDER_META: Record<
  "cart" | "orders" | "profile",
  { heading: string; task: string }
> = {
  cart: { heading: "Cart", task: "Task 15" },
  orders: { heading: "Orders", task: "Task 15" },
  profile: { heading: "Profile", task: "Task 15" },
};

function RouteView({
  route,
  productId,
}: {
  route: Route;
  productId: string | null;
}) {
  if (route === "catalog") return <CatalogView />;
  if (route === "product") {
    return productId ? <ProductView productId={productId} /> : <CatalogView />;
  }
  const meta = PLACEHOLDER_META[route];
  return (
    <section aria-labelledby="view-heading">
      <h1 id="view-heading">{meta.heading}</h1>
      <p className="placeholder-note">Built in {meta.task}.</p>
    </section>
  );
}

function Shell() {
  const profileLabel = useStore((s) => s.profile.label);
  const displayMode = useStore((s) => s.displayMode);
  const dispatch = useDispatch();
  const { route, productId, go } = useRoute();

  // Seed the display mode from OS-level accessibility preferences once, on
  // first mount. Choice: we always dispatch the `readSystemPreferences()`
  // patch, even when the user had explicit prefs persisted from a prior
  // session. The patch only ever carries `motion: "reduced"` and/or
  // `contrast: "high"` — re-asserting the operating system's reduced-motion /
  // high-contrast request over a persisted mode is the correct default (spec
  // §10: system prefs seed the mode; explicit *in-app* changes thereafter win,
  // and any such change re-persists and is re-applied on the next render).
  // `seeded` guards against a second dispatch under StrictMode's effect
  // double-invoke, which would append a duplicate activity entry.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    const patch = readSystemPreferences();
    if (Object.keys(patch).length > 0) {
      dispatch({ type: "SET_DISPLAY_MODE", patch, actor: "human" });
    }
  }, [dispatch]);

  // Apply the display mode to <html> on mount and on every change.
  useEffect(() => {
    applyDisplayMode(displayMode);
  }, [displayMode]);

  return (
    <>
      <McpBridge />
      <LiveRegion />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <span className="app-title">AccessCart</span>
        <nav aria-label="Main" className="app-nav">
          <ul className="app-nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.route}>
                <button
                  type="button"
                  className="app-nav-link"
                  aria-current={route === item.route ? "page" : undefined}
                  onClick={() => go(item.route)}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <span className="app-profile">{profileLabel}</span>
      </header>
      <main id="main" className="app-main">
        <RouteView route={route} productId={productId} />
      </main>
      <aside aria-label="Activity" className="app-activity">
        <h2>Activity</h2>
        <p>Activity panel — Task 16.</p>
      </aside>
    </>
  );
}

export default function App() {
  return (
    <ConfirmProvider>
      <Shell />
    </ConfirmProvider>
  );
}
