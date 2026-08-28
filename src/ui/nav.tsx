/**
 * Hash-based routing — no router dependency (spec §9, six UI surfaces).
 *
 * Routes:
 *   #/catalog            → catalog grid
 *   #/product/<id>       → product detail
 *   #/cart               → cart + audit
 *   #/orders             → order history
 *   #/profile            → persona picker + capability + display-mode controls
 *
 * Anything unrecognised (`""`, `"#/"`, a stray hash) resolves to `catalog`.
 */
import { useCallback, useEffect, useState } from "react";

export type Route = "catalog" | "product" | "cart" | "orders" | "profile";

const ROUTES: readonly Route[] = [
  "catalog",
  "product",
  "cart",
  "orders",
  "profile",
];

interface ParsedRoute {
  route: Route;
  productId: string | null;
}

function parseHash(hash: string): ParsedRoute {
  // Strip a leading "#" then a leading "/", then split.
  const path = hash.replace(/^#/, "").replace(/^\//, "");
  const [head, ...rest] = path.split("/");
  const candidate = head as Route;
  if (candidate === "product") {
    const id = rest.join("/");
    return { route: "product", productId: id.length > 0 ? id : null };
  }
  if (ROUTES.includes(candidate)) {
    return { route: candidate, productId: null };
  }
  return { route: "catalog", productId: null };
}

function currentHash(): string {
  return typeof window === "undefined" ? "" : window.location.hash;
}

export function useRoute(): {
  route: Route;
  productId: string | null;
  go: (r: Route, id?: string) => void;
} {
  const [parsed, setParsed] = useState<ParsedRoute>(() =>
    parseHash(currentHash()),
  );

  useEffect(() => {
    const onHashChange = (): void => setParsed(parseHash(currentHash()));
    // Re-sync on mount in case the hash changed before the listener attached.
    onHashChange();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const go = useCallback((r: Route, id?: string): void => {
    const next = r === "product" && id ? `#/product/${id}` : `#/${r}`;
    window.location.hash = next;
    // Update optimistically: jsdom (and some browsers) fire `hashchange`
    // asynchronously, so callers see the new route without waiting a tick.
    setParsed(parseHash(next));
  }, []);

  return { route: parsed.route, productId: parsed.productId, go };
}
