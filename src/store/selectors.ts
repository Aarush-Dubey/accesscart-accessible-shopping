/**
 * Derived views over `State`. Pure read-only functions — no mutation, no I/O.
 * The UI and the read-only WebMCP tools both read through these. This module
 * must not import `ui/`, `mcp/`, `react`, or `react-dom`.
 */
import type { CartLine, FitState, Order, Product, Verdict } from "../types";
import { CATALOG, productById } from "../data/catalog";
import { aggregate } from "../engine/aggregate";
import { evaluate } from "../engine/evaluate";
import type { State } from "./actions";

const RETURN_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export interface CatalogFitRow {
  product: Product;
  fit: FitState;
  verdicts: Verdict[];
}

export interface CartFitRow {
  line: CartLine;
  product: Product;
  fit: FitState;
  verdicts: Verdict[];
}

export function cartTotal(state: State): number {
  return state.cart.reduce((sum, line) => {
    const product = productById(line.productId);
    return sum + (product ? product.price * line.qty : 0);
  }, 0);
}

export function catalogWithFit(state: State): CatalogFitRow[] {
  return CATALOG.map((product) => {
    const verdicts = evaluate(product, state.profile);
    return { product, fit: aggregate(verdicts), verdicts };
  });
}

export function cartWithFit(state: State): CartFitRow[] {
  const total = cartTotal(state);
  const rows: CartFitRow[] = [];
  for (const line of state.cart) {
    const product = productById(line.productId);
    if (!product) continue;
    const verdicts = evaluate(product, state.profile, { cartTotal: total });
    rows.push({ line, product, fit: aggregate(verdicts), verdicts });
  }
  return rows;
}

export interface BudgetStatus {
  ceiling: number | null;
  total: number;
  over: boolean;
}

export function budgetStatus(state: State): BudgetStatus {
  const ceiling = state.profile.preferences.budgetCeiling;
  const total = cartTotal(state);
  return { ceiling, total, over: ceiling != null && total > ceiling };
}

export type OrderViewRow = Order & {
  cancellable: boolean;
  returnEligible: boolean;
};

export function orderView(state: State): OrderViewRow[] {
  const now = Date.parse(state.now);
  return state.orders.map((order) => {
    const cancellable =
      order.status === "placed" || order.status === "preparing";
    const returnEligible =
      order.status === "shipped" ||
      (order.status === "delivered" &&
        now - Date.parse(order.placedAt) <= RETURN_WINDOW_MS);
    return { ...order, cancellable, returnEligible };
  });
}
