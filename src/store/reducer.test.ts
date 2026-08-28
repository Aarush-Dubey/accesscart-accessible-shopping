import { describe, it, expect } from "vitest";
import { reducer, initialState } from "./reducer";
import type { ProfilePatch } from "./actions";
import { PERSONAS } from "../data/personas";

const first = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("expected a value");
  return x;
};

const s0 = initialState();
const seedProduct = () => first(first(s0.orders[0]).lines[0]).productId;

describe("reducer — cart", () => {
  it("ADD_TO_CART appends a line and an activity entry", () => {
    const s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 1,
      reason: "restock",
      actor: "agent",
    });
    expect(s.cart).toHaveLength(1);
    expect(first(s.activity.at(-1))).toMatchObject({
      actor: "agent",
      kind: "ADD_TO_CART",
      undoable: true,
    });
  });

  it("ADD_TO_CART of an existing productId increments qty and refreshes reason", () => {
    let s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 1,
      reason: "first",
      actor: "human",
    });
    s = reducer(s, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 2,
      reason: "second",
      actor: "human",
    });
    expect(s.cart).toHaveLength(1);
    expect(first(s.cart[0])).toMatchObject({ qty: 3, reason: "second" });
  });

  it("UNDO of ADD_TO_CART removes the line", () => {
    const s1 = reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 1,
      reason: "x",
      actor: "human",
    });
    const entryId = first(s1.activity.at(-1)).id;
    const s2 = reducer(s1, { type: "UNDO", entryId, actor: "human" });
    expect(s2.cart).toHaveLength(0);
    expect(s2.activity).toHaveLength(s1.activity.length); // no new entry
  });

  it("REMOVE_FROM_CART drops the line and is not undoable", () => {
    let s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 1,
      reason: "x",
      actor: "human",
    });
    s = reducer(s, {
      type: "REMOVE_FROM_CART",
      productId: seedProduct(),
      actor: "human",
    });
    expect(s.cart).toHaveLength(0);
    expect(first(s.activity.at(-1))).toMatchObject({
      kind: "REMOVE_FROM_CART",
      undoable: false,
    });
    const entryId = first(s.activity.at(-1)).id;
    const s2 = reducer(s, { type: "UNDO", entryId, actor: "human" });
    expect(s2.cart).toHaveLength(0);
  });

  it("UNDO with an unknown entryId is a no-op", () => {
    const s = reducer(s0, { type: "UNDO", entryId: "nope", actor: "human" });
    expect(s).toEqual(s0);
  });
});

describe("reducer — checkout / orders", () => {
  it("CHECKOUT clears the cart and creates a placed order with priced lines", () => {
    let s = reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 2,
      reason: "x",
      actor: "human",
    });
    const before = s.orders.length;
    s = reducer(s, {
      type: "CHECKOUT",
      orderId: "ord-x",
      placedAt: s.now,
      actor: "human",
    });
    expect(s.cart).toHaveLength(0);
    expect(s.orders).toHaveLength(before + 1);
    const order = first(s.orders.at(-1));
    expect(order).toMatchObject({ id: "ord-x", status: "placed" });
    expect(first(order.lines[0]).unitPrice).toBeGreaterThan(0);
    expect(order.total).toBeCloseTo(first(order.lines[0]).unitPrice * 2);
    expect(first(s.activity.at(-1))).toMatchObject({
      kind: "CHECKOUT",
      undoable: false,
    });
  });

  it("CANCEL_ORDER with productIds null sets status cancelled", () => {
    const preparing = first(s0.orders.find((o) => o.status === "preparing"));
    const s = reducer(s0, {
      type: "CANCEL_ORDER",
      orderId: preparing.id,
      productIds: null,
      actor: "human",
    });
    expect(first(s.orders.find((o) => o.id === preparing.id)).status).toBe(
      "cancelled",
    );
  });

  it("CANCEL_ORDER partial removes lines, recomputes total, keeps status", () => {
    const delivered = first(s0.orders.find((o) => o.status === "delivered"));
    const dropId = first(delivered.lines[0]).productId;
    const s = reducer(s0, {
      type: "CANCEL_ORDER",
      orderId: delivered.id,
      productIds: [dropId],
      actor: "human",
    });
    const after = first(s.orders.find((o) => o.id === delivered.id));
    expect(after.lines.some((l) => l.productId === dropId)).toBe(false);
    expect(after.status).toBe("delivered");
    expect(after.total).toBeCloseTo(
      after.lines.reduce((t, l) => t + l.unitPrice * l.qty, 0),
    );
  });

  it("REQUEST_RETURN appends a return record", () => {
    const delivered = first(s0.orders.find((o) => o.status === "delivered"));
    const s = reducer(s0, {
      type: "REQUEST_RETURN",
      orderId: delivered.id,
      record: {
        id: "ret-1",
        lineProductIds: [first(delivered.lines[0]).productId],
        resolution: "refund",
        reasonCode: "could-not-operate",
        note: "",
        refundAmount: 5,
        replacementProductId: null,
        createdAt: s0.now,
      },
      actor: "agent",
    });
    expect(first(s.orders.find((o) => o.id === delivered.id)).returns).toHaveLength(
      1,
    );
  });
});

describe("reducer — persona / profile / display (P1, P2)", () => {
  it("P1: SELECT_PERSONA sam seeds displayMode 1.5 / high and swaps the profile", () => {
    const s = reducer(s0, {
      type: "SELECT_PERSONA",
      personaId: "sam",
      actor: "human",
    });
    expect(s.displayMode.textScale).toBe(1.5);
    expect(s.displayMode.contrast).toBe("high");
    expect(s.profile.id).toBe("sam");
    expect(first(s.activity.at(-1))).toMatchObject({
      kind: "SELECT_PERSONA",
      undoable: true,
    });
  });

  it("P1: SELECT_PERSONA resets display mode from default, not merge over current", () => {
    let s = reducer(s0, {
      type: "SET_DISPLAY_MODE",
      patch: { density: "spacious", motion: "reduced" },
      actor: "human",
    });
    s = reducer(s, { type: "SELECT_PERSONA", personaId: "ren", actor: "human" });
    expect(s.displayMode.density).toBe("comfortable");
    expect(s.displayMode.motion).toBe("full");
  });

  it("UNDO of SELECT_PERSONA restores the prior profile and display mode", () => {
    const s1 = reducer(s0, {
      type: "SELECT_PERSONA",
      personaId: "sam",
      actor: "human",
    });
    const entryId = first(s1.activity.at(-1)).id;
    const s2 = reducer(s1, { type: "UNDO", entryId, actor: "human" });
    expect(s2.profile.id).toBe(s0.profile.id);
    expect(s2.displayMode).toEqual(s0.displayMode);
  });

  it("P2: UPDATE_PROFILE shallow-merges capabilities and preferences", () => {
    const patch: ProfilePatch = {
      capabilities: { maxGripTorqueNm: 5 },
      preferences: { budgetCeiling: 40 },
    };
    const s = reducer(s0, { type: "UPDATE_PROFILE", patch, actor: "human" });
    expect(s.profile.capabilities.maxGripTorqueNm).toBe(5);
    // untouched keys survive
    expect(s.profile.capabilities.maxGraspSpanMm).toBe(
      PERSONAS.ren.capabilities.maxGraspSpanMm,
    );
    expect(s.profile.preferences.budgetCeiling).toBe(40);
    expect(s.profile.preferences.avoidAllergens).toEqual([]);
  });

  it("P2: UPDATE_PROFILE replaces hardConstraints wholesale when present", () => {
    const s = reducer(s0, {
      type: "UPDATE_PROFILE",
      patch: { hardConstraints: ["budgetCeiling"] },
      actor: "human",
    });
    expect(s.profile.hardConstraints).toEqual(["budgetCeiling"]);
  });

  it("UNDO of UPDATE_PROFILE restores the prior profile", () => {
    const s1 = reducer(s0, {
      type: "UPDATE_PROFILE",
      patch: { capabilities: { maxGripTorqueNm: 99 } },
      actor: "human",
    });
    const entryId = first(s1.activity.at(-1)).id;
    const s2 = reducer(s1, { type: "UNDO", entryId, actor: "human" });
    expect(s2.profile).toEqual(s0.profile);
  });

  it("SET_DISPLAY_MODE merges the patch and UNDO reverts it", () => {
    const s1 = reducer(s0, {
      type: "SET_DISPLAY_MODE",
      patch: { textScale: 2 },
      actor: "agent",
    });
    expect(s1.displayMode.textScale).toBe(2);
    const entryId = first(s1.activity.at(-1)).id;
    const s2 = reducer(s1, { type: "UNDO", entryId, actor: "agent" });
    expect(s2.displayMode).toEqual(s0.displayMode);
  });
});

describe("reducer — purity", () => {
  it("does not mutate the input state on any action", () => {
    const snap = JSON.stringify(s0);
    reducer(s0, { type: "SELECT_PERSONA", personaId: "sam", actor: "human" });
    reducer(s0, {
      type: "ADD_TO_CART",
      productId: seedProduct(),
      qty: 1,
      reason: "x",
      actor: "human",
    });
    reducer(s0, {
      type: "CHECKOUT",
      orderId: "z",
      placedAt: s0.now,
      actor: "human",
    });
    expect(JSON.stringify(s0)).toBe(snap);
  });

  it("never mutates state.now", () => {
    const s = reducer(s0, {
      type: "SET_DISPLAY_MODE",
      patch: { textScale: 2 },
      actor: "human",
    });
    expect(s.now).toBe(s0.now);
  });
});
