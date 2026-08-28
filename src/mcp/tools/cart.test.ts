/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { cartTools } from "./cart";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("add_to_cart", () => {
  it("refuses an empty reason", async () => {
    const res: any = await tool(cartTools(makeDeps("ren")), "add_to_cart")
      .execute({ productId: CATALOG[0]!.id, qty: 1, reason: "  " });
    expect(res.status).toBe("refused");
  });
  it("needs confirmation for a blocked product", async () => {
    const deps = makeDeps("ren");
    const jar = CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: jar.id, qty: 1, reason: "want it anyway" });
    expect(res.status).toBe("needs_confirmation");
    expect(deps.getState().cart).toHaveLength(0);
  });
  it("adds a good-fit product immediately", async () => {
    const deps = makeDeps("ren");
    const ok = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: ok.id, qty: 1, reason: "restock" });
    expect(res.status).toBe("ok");
    expect(deps.getState().cart).toHaveLength(1);
  });
  it("refuses a quantity beyond available stock", async () => {
    const deps = makeDeps("ren");
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: CATALOG[0]!.id, qty: 99999, reason: "bulk" });
    expect(res.status).toBe("refused");
    expect(deps.getState().cart).toHaveLength(0);
  });
  it("settles the pending confirmation on the confirm re-call and adds once", async () => {
    const deps = makeDeps("ren");
    const jar = CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;
    const add = tool(cartTools(deps), "add_to_cart");

    const first: any = await add.execute({ productId: jar.id, qty: 1, reason: "want it anyway" });
    expect(first.status).toBe("needs_confirmation");
    expect(deps.confirm.list()).toHaveLength(1);

    const second: any = await add.execute({ productId: jar.id, qty: 1, reason: "want it anyway", confirm: true });
    expect(second.status).toBe("ok");
    expect(deps.confirm.list()).toHaveLength(0);
    expect(deps.getState().cart).toHaveLength(1);
    expect(deps.getState().cart[0]!.qty).toBe(1);
  });
});

describe("review_cart", () => {
  it("flags an allergen conflict for Sam", async () => {
    const deps = makeDeps("sam");
    const pesto = CATALOG.find((p) => p.allergens.includes("nuts"))!;
    deps.dispatch({ type: "ADD_TO_CART", productId: pesto.id, qty: 1, reason: "x", actor: "agent" });
    const res: any = await tool(cartTools(deps), "review_cart").execute({});
    expect(res.allergenConflicts.length).toBeGreaterThan(0);
  });
});
