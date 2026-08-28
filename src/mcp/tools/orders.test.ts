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
      .execute({ orderId: shipped.id });
    expect(res.status).toBe("refused");
    expect(res.reason).toMatch(/request_return/);
    expect(deps.confirm.list()).toHaveLength(0);
  });

  it("refuses a delivered order with wording covering shipped-or-delivered", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const res: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: delivered.id });
    expect(res.status).toBe("refused");
    expect(res.reason).toMatch(/shipped or been delivered/);
    expect(res.reason).toMatch(/request_return/);
  });

  it("cancels a preparing order after the shopper confirms", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const call = tool(orderTools(deps), "cancel_order").execute({ orderId: prep.id });
    expect(deps.confirm.list()).toHaveLength(1);
    deps.confirm.confirm(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === prep.id)!.status).toBe("cancelled");
    expect(deps.confirm.list()).toHaveLength(0);
  });

  it("returns refused and leaves the order untouched when the shopper cancels the dialog", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const call = tool(orderTools(deps), "cancel_order").execute({ orderId: prep.id });
    deps.confirm.reject(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("refused");
    expect(deps.getState().orders.find((o) => o.id === prep.id)!.status).toBe("preparing");
  });
});

describe("checkout", () => {
  it("refuses an empty cart before creating any pending", async () => {
    const deps = makeDeps("ren");
    const res: any = await tool(orderTools(deps), "checkout").execute({});
    expect(res.status).toBe("refused");
    expect(deps.confirm.list()).toHaveLength(0);
  });

  it("places the order once the shopper confirms, and clears the cart", async () => {
    const deps = makeDeps("ren");
    const good = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    deps.dispatch({ type: "ADD_TO_CART", productId: good.id, qty: 1, reason: "x", actor: "agent" });
    const before = deps.getState().orders.length;
    const call = tool(orderTools(deps), "checkout").execute({});
    expect(deps.confirm.list()).toHaveLength(1);
    deps.confirm.confirm(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("ok");
    expect(deps.getState().orders.length).toBe(before + 1);
    expect(deps.getState().cart).toHaveLength(0);
  });

  it("returns refused and places nothing when the shopper cancels", async () => {
    const deps = makeDeps("ren");
    const good = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    deps.dispatch({ type: "ADD_TO_CART", productId: good.id, qty: 1, reason: "x", actor: "agent" });
    const before = deps.getState().orders.length;
    const call = tool(orderTools(deps), "checkout").execute({});
    deps.confirm.reject(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("refused");
    expect(deps.getState().orders.length).toBe(before);
    expect(deps.getState().cart).toHaveLength(1);
  });
});

describe("request_return", () => {
  it("replacement proposes an accessible alternative after the shopper confirms", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const pid = delivered.lines[0]!.productId;
    const call = tool(orderTools(deps), "request_return").execute({
      orderId: delivered.id, productIds: [pid], resolution: "replacement",
      reasonCode: "could-not-operate",
    });
    expect(deps.confirm.list()).toHaveLength(1);
    deps.confirm.confirm(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === delivered.id)!.returns).toHaveLength(1);
  });

  it("refuses a not-yet-shipped (preparing) order before creating any pending", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const pid = prep.lines[0]!.productId;
    const res: any = await tool(orderTools(deps), "request_return").execute({
      orderId: prep.id, productIds: [pid], resolution: "refund",
      reasonCode: "changed-mind",
    });
    expect(res.status).toBe("refused");
    expect(deps.confirm.list()).toHaveLength(0);
  });

  it("returns refused and files nothing when the shopper cancels the dialog", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const pid = delivered.lines[0]!.productId;
    const call = tool(orderTools(deps), "request_return").execute({
      orderId: delivered.id, productIds: [pid], resolution: "refund",
      reasonCode: "changed-mind",
    });
    deps.confirm.reject(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("refused");
    expect(deps.getState().orders.find((o) => o.id === delivered.id)!.returns).toHaveLength(0);
  });
});
