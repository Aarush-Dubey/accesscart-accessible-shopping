import { describe, it, expect } from "vitest";
import { CATALOG, productById } from "./catalog";
import { SEED_ORDERS } from "./seed-orders";

describe("catalog", () => {
  it("has at least 70 products across all four categories", () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(70);
    const cats = new Set(CATALOG.map((p) => p.category));
    expect([...cats].sort()).toEqual([
      "household",
      "kitchen",
      "pantry",
      "personal-care",
    ]);
  });
  it("ids are unique", () => {
    expect(new Set(CATALOG.map((p) => p.id)).size).toBe(CATALOG.length);
  });
  it("has at least six products in every category", () => {
    for (const cat of ["kitchen", "household", "personal-care", "pantry"] as const) {
      expect(CATALOG.filter((p) => p.category === cat).length).toBeGreaterThanOrEqual(6);
    }
  });
  it("has at least 8 products with a null claim value", () => {
    const withUnknown = CATALOG.filter((p) =>
      Object.values(p.a11y).some((c) => c.value === null),
    );
    expect(withUnknown.length).toBeGreaterThanOrEqual(8);
  });
  it("contains the 3 near-identical personal-care bottles", () => {
    const set = CATALOG.filter(
      (p) =>
        p.category === "personal-care" &&
        /shampoo|conditioner|body wash/i.test(p.name),
    );
    expect(set.length).toBeGreaterThanOrEqual(3);
    const forms = new Set(set.map((p) => p.description.physicalForm));
    expect(forms.size).toBe(1); // same physical form -> genuinely confusable
    const spans = set.map((p) => p.a11y.graspSpanMm.value ?? 0);
    expect(Math.max(...spans) - Math.min(...spans)).toBeLessThanOrEqual(3);
  });
  it("every full-depth description has all seven fields", () => {
    const full = CATALOG.filter((p) => p.description.depth === "full");
    expect(full.length).toBeGreaterThanOrEqual(22);
    expect(full.length).toBeLessThanOrEqual(30);
    for (const p of full) {
      if (p.description.depth !== "full") continue;
      for (const f of [
        "sizeReference",
        "tactileLandmarks",
        "distinguishability",
        "visualAppearance",
        "colorContrastNote",
      ] as const)
        expect(p.description[f], `${p.id}.${f}`).toBeTruthy();
    }
  });
  it("has the pasta-sauce pair and a nut-bearing pantry sauce", () => {
    const jar = productById("pan-pasta-sauce-jar");
    const easy = productById("pan-pasta-sauce-easy");
    expect(jar?.a11y.openingMechanism.value).toMatchObject({
      requiredTorqueNm: 2.4,
      capDiameterMm: 85,
      oneHandedOperable: false,
    });
    expect(easy?.a11y.openingMechanism.value).toMatchObject({
      type: "pull-tab",
      requiredTorqueNm: 0,
      oneHandedOperable: true,
    });
    expect(
      CATALOG.some(
        (p) => p.category === "pantry" && p.allergens.includes("nuts"),
      ),
    ).toBe(true);
  });
});

describe("seed orders", () => {
  it("has exactly three orders: delivered, shipped, preparing", () => {
    expect(SEED_ORDERS.map((o) => o.status).sort()).toEqual([
      "delivered",
      "preparing",
      "shipped",
    ]);
  });
  it("every order line references a real product", () => {
    for (const o of SEED_ORDERS)
      for (const l of o.lines)
        expect(productById(l.productId), l.productId).toBeDefined();
  });
  it("order total equals sum of lines", () => {
    for (const o of SEED_ORDERS) {
      const sum = o.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
      expect(o.total).toBeCloseTo(sum, 2);
    }
  });
});
