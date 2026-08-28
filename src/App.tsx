import { useCallback, useEffect } from "react";
import { useDispatch, useStore } from "./store/StoreProvider";
import { cartTotal, orderView } from "./store/selectors";
import { newId } from "./store/actions";
import { CATALOG, productById } from "./data/catalog";
import { findAlternatives } from "./engine/alternatives";
import { evaluate } from "./engine/evaluate";
import { aggregate } from "./engine/aggregate";
import type { ReturnReasonCode, ReturnResolution } from "./types";
import {
  ConfirmDialogHost,
  ConfirmProvider,
  useConfirmRegistry,
  usePendingConfirmations,
} from "./mcp/ConfirmContext";
import { McpBridge } from "./mcp/McpBridge";
import { LiveRegion } from "./ui/LiveRegion";
import { useRoute, type Route } from "./ui/nav";
import { applyDisplayMode } from "./ui/displayMode";
import { CatalogView } from "./ui/views/CatalogView";
import { ProductView } from "./ui/views/ProductView";
import { CartView } from "./ui/views/CartView";
import { OrdersView } from "./ui/views/OrdersView";
import { ProfileView } from "./ui/views/ProfileView";
import { ActivityLog } from "./ui/components/ActivityLog";

const NAV_ITEMS: { route: Route; label: string }[] = [
  { route: "catalog", label: "Catalog" },
  { route: "cart", label: "Cart" },
  { route: "orders", label: "Orders" },
  { route: "profile", label: "Profile" },
];

interface RouteActions {
  onAdd: (productId: string) => void;
  onCheckout: () => void;
  onCancel: (orderId: string, productIds: string[] | null) => void;
  onReturn: (
    orderId: string,
    productIds: string[],
    resolution: ReturnResolution,
    reasonCode: ReturnReasonCode,
    note: string,
  ) => void;
}

function RouteView({ route, productId, ...actions }: { route: Route; productId: string | null } & RouteActions) {
  if (route === "catalog") return <CatalogView />;
  if (route === "product") return productId ? <ProductView productId={productId} onAdd={actions.onAdd} /> : <CatalogView />;
  if (route === "cart") return <CartView onCheckout={actions.onCheckout} />;
  if (route === "orders") return <OrdersView onCancel={actions.onCancel} onReturn={actions.onReturn} />;
  return <ProfileView />;
}

function Shell() {
  const profileLabel = useStore((s) => s.profile.label);
  const profile = useStore((s) => s.profile);
  const displayMode = useStore((s) => s.displayMode);
  const cart = useStore((s) => s.cart);
  const total = useStore(cartTotal);
  const orders = useStore(orderView);
  const now = useStore((s) => s.now);
  const dispatch = useDispatch();
  const registry = useConfirmRegistry();
  const pending = usePendingConfirmations();
  const { route, productId, go } = useRoute();

  useEffect(() => applyDisplayMode(displayMode), [displayMode]);

  const onCheckout = useCallback(() => {
    if (cart.length === 0) return;
    const { promise } = registry.create("checkout", `Place order for £${total.toFixed(2)} (${cart.length} item${cart.length === 1 ? "" : "s"})?`);
    void promise.then((confirmed) => {
      if (confirmed) dispatch({ type: "CHECKOUT", orderId: newId("ord"), placedAt: now, actor: "human" });
    });
  }, [cart.length, dispatch, now, registry, total]);

  const onAdd = useCallback((productId: string) => {
    const product = productById(productId);
    if (!product) return;
    const fit = aggregate(evaluate(product, profile));
    const action = { type: "ADD_TO_CART" as const, productId, qty: 1, reason: "Shopper reviewed the fit and chose this item.", actor: "human" as const };
    if (fit !== "blocked") {
      dispatch(action);
      return;
    }
    const lead = evaluate(product, profile).find((verdict) => verdict.severity === "hard" && verdict.status === "fail");
    const { promise } = registry.create("add_to_cart", `Add ${product.name} anyway? ${lead?.reason ?? "It is blocked for this profile."}`);
    void promise.then((confirmed) => { if (confirmed) dispatch(action); });
  }, [dispatch, profile, registry]);

  const onCancel = useCallback((orderId: string, productIds: string[] | null) => {
    const order = orders.find((item) => item.id === orderId);
    if (!order) return;
    const lines = productIds === null ? order.lines : order.lines.filter((line) => productIds.includes(line.productId));
    const refund = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
    const detail = productIds === null
      ? `Cancel order ${order.id} entirely (£${refund.toFixed(2)} refund)?`
      : `Cancel ${productIds.length} item${productIds.length === 1 ? "" : "s"} from order ${order.id} (£${refund.toFixed(2)} refund)?`;
    const { promise } = registry.create("cancel_order", detail);
    void promise.then((confirmed) => {
      if (confirmed) dispatch({ type: "CANCEL_ORDER", orderId, productIds, actor: "human" });
    });
  }, [dispatch, orders, registry]);

  const onReturn = useCallback((orderId: string, productIds: string[], resolution: ReturnResolution, reasonCode: ReturnReasonCode, note: string) => {
    const order = orders.find((item) => item.id === orderId);
    if (!order) return;
    const lines = order.lines.filter((line) => productIds.includes(line.productId));
    const refundAmount = resolution === "refund" ? lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0) : null;
    let replacementProductId: string | null = null;
    if (resolution === "replacement") {
      const original = productById(productIds[0] ?? "");
      replacementProductId = original ? findAlternatives(original, profile, CATALOG)[0]?.product.id ?? null : null;
      if (!replacementProductId) return;
    }
    const replacementName = replacementProductId ? productById(replacementProductId)?.name : null;
    const detail = resolution === "refund"
      ? `Request a £${(refundAmount ?? 0).toFixed(2)} refund on order ${order.id}?`
      : `Request a replacement (${replacementName ?? replacementProductId}) on order ${order.id}?`;
    const { promise } = registry.create("request_return", detail);
    void promise.then((confirmed) => {
      if (confirmed) dispatch({
        type: "REQUEST_RETURN",
        orderId,
        record: { id: newId("ret"), lineProductIds: productIds, resolution, reasonCode, note, refundAmount, replacementProductId, createdAt: now },
        actor: "human",
      });
    });
  }, [dispatch, now, orders, profile, registry]);

  return (
    <>
      <McpBridge />
      <ConfirmDialogHost />
      <LiveRegion assertiveMessage={pending[0]?.detail ?? ""} />
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="app-header">
        <span className="app-title">AccessCart</span>
        <nav aria-label="Main" className="app-nav"><ul className="app-nav-list">
          {NAV_ITEMS.map((item) => <li key={item.route}><button type="button" className="app-nav-link" aria-current={route === item.route ? "page" : undefined} onClick={() => go(item.route)}>{item.label}</button></li>)}
        </ul></nav>
        <span className="app-profile">{profileLabel}</span>
      </header>
      <main id="main" className="app-main" tabIndex={-1}>
        <RouteView route={route} productId={productId} onAdd={onAdd} onCheckout={onCheckout} onCancel={onCancel} onReturn={onReturn} />
      </main>
      <aside aria-label="Activity" className="app-activity"><h2>Activity</h2><ActivityLog /></aside>
    </>
  );
}

export default function App() {
  return <ConfirmProvider><Shell /></ConfirmProvider>;
}
