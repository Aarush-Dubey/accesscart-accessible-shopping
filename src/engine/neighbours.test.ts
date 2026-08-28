import { describe, it, expect } from "vitest";
import { confusableNeighbours } from "./neighbours";
import { CATALOG, productById } from "../data/catalog";

const byId = (id: string) => {
  const p = productById(id);
  if (!p) throw new Error(`missing fixture ${id}`);
  return p;
};

describe("confusableNeighbours", () => {
  it("makes the three personal-care bottles mutual neighbours", () => {
    const trio = ["pc-shampoo", "pc-conditioner", "pc-bodywash"];
    for (const id of trio) {
      const out = confusableNeighbours(byId(id), CATALOG);
      const ids = out.map((n) => n.productId);
      for (const other of trio.filter((x) => x !== id)) {
        expect(ids).toContain(other);
      }
    }
  });

  it("gives distinguishing sentences that name the tactile landmark", () => {
    const out = confusableNeighbours(byId("pc-shampoo"), CATALOG);
    const conditioner = out.find((n) => n.productId === "pc-conditioner");
    expect(conditioner).toBeDefined();
    expect(conditioner!.differences.length).toBeGreaterThan(0);
    expect(conditioner!.differences.join(" ")).toMatch(/rib|bar|dot|cap|landmark/i);
  });

  it("orders neighbours closest-first by grasp-span delta", () => {
    const out = confusableNeighbours(byId("pc-shampoo"), CATALOG);
    // conditioner (47, delta 1) before bodywash (48, delta 2)
    const ci = out.findIndex((n) => n.productId === "pc-conditioner");
    const bi = out.findIndex((n) => n.productId === "pc-bodywash");
    expect(ci).toBeGreaterThanOrEqual(0);
    expect(bi).toBeGreaterThan(ci);
  });

  it("does not treat a kitchen appliance as a neighbour of a pantry jar", () => {
    const out = confusableNeighbours(byId("pan-pasta-sauce-jar"), CATALOG);
    const ids = out.map((n) => n.productId);
    expect(ids).not.toContain("kit-stand-mixer");
    expect(ids).not.toContain("kit-hand-mixer");
    for (const n of out) {
      expect(byId(n.productId).category).toBe("pantry");
    }
  });

  it("excludes the target itself", () => {
    const out = confusableNeighbours(byId("pc-shampoo"), CATALOG);
    expect(out.map((n) => n.productId)).not.toContain("pc-shampoo");
  });

  it("returns at most four neighbours", () => {
    for (const p of CATALOG) {
      expect(confusableNeighbours(p, CATALOG).length).toBeLessThanOrEqual(4);
    }
  });

  it("always includes an explicit id even when dissimilar", () => {
    const out = confusableNeighbours(byId("pc-shampoo"), CATALOG, [
      "pc-lotion-tub",
    ]);
    expect(out.map((n) => n.productId)).toContain("pc-lotion-tub");
  });

  it("handles null grasp-span / opening claims without throwing", () => {
    expect(() =>
      confusableNeighbours(byId("hh-glass-cleaner"), CATALOG),
    ).not.toThrow();
    expect(() =>
      confusableNeighbours(byId("pan-chopped-tomatoes"), CATALOG),
    ).not.toThrow();
  });
});
