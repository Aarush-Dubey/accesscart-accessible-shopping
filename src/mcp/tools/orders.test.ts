/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { orderTools } from "./orders";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("cancel_order", () => {
  it("refuses a shipped order and points to request_return", async () => {
    const deps = makeDeps("ren");
    const shipped = deps.getState().orders.find((o) => o.status === "shipped")!;
    const res: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: shipped.id, confirm: true });
    expect(res.status).toBe("refused");
    expect(res.reason).toMatch(/request_return/);
  });
  it("cancels a preparing order after confirmation", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const first: any = await tool(orderTools(deps), "cancel_order").execute({ orderId: prep.id });
    expect(first.status).toBe("needs_confirmation");
    const second: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: prep.id, confirm: true });
    expect(second.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === prep.id)!.status).toBe("cancelled");
  });
  it("refuses a delivered order with wording covering shipped-or-delivered", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const res: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: delivered.id, confirm: true });
    expect(res.status).toBe("refused");
    expect(res.reason).toMatch(/shipped or been delivered/);
    expect(res.reason).toMatch(/request_return/);
  });
});

describe("checkout", () => {
  it("refuses an empty cart", async () => {
    const deps = makeDeps("ren");
    const res: any = await tool(orderTools(deps), "checkout").execute({});
    expect(res.status).toBe("refused");
  });
  it("settles the pending confirmation on the confirm re-call and dispatches exactly once", async () => {
    const deps = makeDeps("ren");
    const good = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    deps.dispatch({ type: "ADD_TO_CART", productId: good.id, qty: 1, reason: "x", actor: "agent" });
    const before = deps.getState().orders.length;
    const checkout = tool(orderTools(deps), "checkout");

    const first: any = await checkout.execute({});
    expect(first.status).toBe("needs_confirmation");
    expect(deps.confirm.list()).toHaveLength(1);

    const second: any = await checkout.execute({ confirm: true });
    expect(second.status).toBe("ok");
    expect(deps.confirm.list()).toHaveLength(0);
    expect(deps.getState().orders.length).toBe(before + 1);
  });
});

describe("request_return", () => {
  it("replacement proposes an accessible alternative", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const pid = delivered.lines[0]!.productId;
    const res: any = await tool(orderTools(deps), "request_return").execute({
      orderId: delivered.id, productIds: [pid], resolution: "replacement",
      reasonCode: "could-not-operate", confirm: true,
    });
    expect(res.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === delivered.id)!.returns).toHaveLength(1);
  });
  it("refuses a not-yet-shipped (preparing) order", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const pid = prep.lines[0]!.productId;
    const res: any = await tool(orderTools(deps), "request_return").execute({
      orderId: prep.id, productIds: [pid], resolution: "refund",
      reasonCode: "changed-mind", confirm: true,
    });
    expect(res.status).toBe("refused");
  });
});
