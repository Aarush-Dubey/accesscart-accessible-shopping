import { describe, it, expect } from "vitest";
import { reducer, initialState } from "./reducer";
import {
  catalogWithFit,
  cartWithFit,
  cartTotal,
  budgetStatus,
  orderView,
} from "./selectors";
import { CATALOG } from "../data/catalog";

const first = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("expected a value");
  return x;
};

const s0 = initialState();

describe("catalogWithFit / cartWithFit", () => {
  it("catalogWithFit has one row per catalog product", () => {
    const rows = catalogWithFit(s0);
    expect(rows).toHaveLength(CATALOG.length);
    expect(first(rows[0])).toHaveProperty("fit");
    expect(first(rows[0])).toHaveProperty("verdicts");
  });

  it("cartWithFit carries the budget signal in cart context", () => {
    let s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: "kit-stand-mixer",
      qty: 3,
      reason: "x",
      actor: "human",
    });
    s = reducer(s, {
      type: "SELECT_PERSONA",
      personaId: "ren",
      actor: "human",
    });
    // re-add: SELECT_PERSONA does not clear the cart
    const rows = cartWithFit(s);
    expect(rows).toHaveLength(1);
    expect(first(rows[0]).verdicts.some((v) => v.ruleId === "budget")).toBe(true);
  });
});

describe("cartTotal / budgetStatus", () => {
  it("cartTotal sums unitPrice * qty from the catalog", () => {
    const s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: "kit-stand-mixer",
      qty: 2,
      reason: "x",
      actor: "human",
    });
    expect(cartTotal(s)).toBeCloseTo(first(CATALOG.find((p) => p.id === "kit-stand-mixer")).price * 2);
  });

  it("budgetStatus.over flips when the cart exceeds Ren's £80 ceiling", () => {
    const empty = budgetStatus(s0);
    expect(empty).toMatchObject({ ceiling: 80, over: false });
    const s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: "kit-stand-mixer",
      qty: 3,
      reason: "x",
      actor: "human",
    });
    expect(budgetStatus(s).over).toBe(true);
  });
});

describe("orderView", () => {
  it("marks the preparing seed cancellable, the shipped seed return-eligible", () => {
    const rows = orderView(s0);
    const preparing = first(rows.find((o) => o.status === "preparing"));
    const shipped = first(rows.find((o) => o.status === "shipped"));
    expect(preparing.cancellable).toBe(true);
    expect(shipped.cancellable).toBe(false);
    expect(shipped.returnEligible).toBe(true);
  });

  it("a delivered order within 30 days of state.now is return-eligible", () => {
    const rows = orderView(s0);
    const delivered = first(rows.find((o) => o.status === "delivered"));
    expect(delivered.returnEligible).toBe(true);
    expect(delivered.cancellable).toBe(false);
  });

  it("a delivered order older than 30 days is not return-eligible", () => {
    const stale = {
      ...s0,
      orders: s0.orders.map((o) =>
        o.status === "delivered"
          ? { ...o, placedAt: "2026-06-01T10:00:00Z" }
          : o,
      ),
    };
    const delivered = first(
      orderView(stale).find((o) => o.status === "delivered"),
    );
    expect(delivered.returnEligible).toBe(false);
  });
});
