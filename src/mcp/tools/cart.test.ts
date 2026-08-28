/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { cartTools } from "./cart";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;
const blockedJar = () =>
  CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;

describe("add_to_cart", () => {
  it("refuses an empty reason", async () => {
    const res: any = await tool(cartTools(makeDeps("ren")), "add_to_cart")
      .execute({ productId: CATALOG[0]!.id, qty: 1, reason: "  " });
    expect(res.status).toBe("refused");
  });

  it("adds a good-fit product immediately", async () => {
    const deps = makeDeps("ren");
    const good = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: good.id, qty: 1, reason: "restock" });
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

  it("awaits the shopper for a blocked product, then adds when they confirm", async () => {
    const deps = makeDeps("ren");
    const call = tool(cartTools(deps), "add_to_cart")
      .execute({ productId: blockedJar().id, qty: 1, reason: "want it anyway" });
    // tool is now awaiting; nothing added yet
    expect(deps.confirm.list()).toHaveLength(1);
    expect(deps.getState().cart).toHaveLength(0);
    deps.confirm.confirm(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("ok");
    expect(deps.getState().cart).toHaveLength(1);
    expect(deps.confirm.list()).toHaveLength(0);
  });

  it("returns refused and adds nothing when the shopper cancels the blocked-item dialog", async () => {
    const deps = makeDeps("ren");
    const call = tool(cartTools(deps), "add_to_cart")
      .execute({ productId: blockedJar().id, qty: 1, reason: "want it anyway" });
    deps.confirm.reject(deps.confirm.list()[0]!.id);
    const res: any = await call;
    expect(res.status).toBe("refused");
    expect(deps.getState().cart).toHaveLength(0);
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
