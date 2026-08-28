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
 * `catalog` / `product` render Task 13's real views; `cart` / `orders` /
 * `profile` render labelled placeholders until Task 15.
 */
import { useEffect } from "react";
import { useStore } from "./store/StoreProvider";
import { ConfirmProvider } from "./mcp/ConfirmContext";
import { McpBridge } from "./mcp/McpBridge";
import { LiveRegion } from "./ui/LiveRegion";
import { useRoute, type Route } from "./ui/nav";
import { applyDisplayMode } from "./ui/displayMode";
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
  const { route, productId, go } = useRoute();

  // Apply the display mode to <html> on mount and on every change. The mode is
  // seeded from OS `prefers-*` at store-hydration time (first load only, no
  // activity entry) by `<StoreProvider seedDisplayMode={readSystemPreferences()}>`
  // in `main.tsx`; explicit in-app changes thereafter win and re-persist.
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
      <main id="main" className="app-main" tabIndex={-1}>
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
