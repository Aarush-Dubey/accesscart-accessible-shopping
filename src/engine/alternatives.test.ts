import { describe, it, expect } from "vitest";
import { findAlternatives } from "./alternatives";
import { CATALOG, productById } from "../data/catalog";
import { PERSONAS } from "../data/personas";

const byId = (id: string) => {
  const p = productById(id);
  if (!p) throw new Error(`missing fixture ${id}`);
  return p;
};

describe("findAlternatives", () => {
  it("offers the pull-tab pasta jar to Ren, now passing grip-torque", () => {
    const out = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
    );
    const easy = out.find((a) => a.product.id === "pan-pasta-sauce-easy");
    expect(easy).toBeDefined();
    expect(easy!.nowPasses).toContain("grip-torque");
    expect(easy!.fit).toBe("good");
  });

  it("only proposes same-category products, never the target", () => {
    const out = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
    );
    for (const a of out) {
      expect(a.product.category).toBe("pantry");
      expect(a.product.id).not.toBe("pan-pasta-sauce-jar");
    }
  });

  it("every candidate genuinely passes the rules the target failed", () => {
    const out = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
    );
    // twist-cap jar fails grip-torque for Ren (2.4 Nm > 1.2 Nm)
    for (const a of out) {
      expect(a.nowPasses).toContain("grip-torque");
    }
  });

  it("excludeRules widens the result set", () => {
    const strict = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
    );
    const widened = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
      ["grip-torque"],
    );
    expect(widened.length).toBeGreaterThan(strict.length);
  });

  it("sorts good fits before worse fits, then by price ascending", () => {
    const out = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
    );
    const rank = { good: 0, caution: 1, unverified: 2, blocked: 3 };
    for (let i = 1; i < out.length; i++) {
      const prev = out[i - 1]!;
      const cur = out[i]!;
      expect(rank[prev.fit]).toBeLessThanOrEqual(rank[cur.fit]);
      if (prev.fit === cur.fit) {
        expect(prev.product.price).toBeLessThanOrEqual(cur.product.price);
      }
    }
  });

  it("returns at most five alternatives", () => {
    const out = findAlternatives(
      byId("pan-pasta-sauce-jar"),
      PERSONAS.ren,
      CATALOG,
      ["grip-torque"],
    );
    expect(out.length).toBeLessThanOrEqual(5);
  });

  it("returns nothing extra when the target already fits", () => {
    // pull-tab jar passes everything for Ren, so no rule is failed;
    // with no failed rules every same-category product vacuously qualifies.
    const out = findAlternatives(
      byId("pan-pasta-sauce-easy"),
      PERSONAS.ren,
      CATALOG,
    );
    for (const a of out) expect(a.nowPasses).toEqual([]);
  });
});
