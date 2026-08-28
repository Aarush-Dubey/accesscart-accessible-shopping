import { describe, it, expect } from "vitest";
import { PERSONAS } from "./personas";

describe("personas", () => {
  it("has ren, devi, sam", () => {
    expect(Object.keys(PERSONAS).sort()).toEqual(["devi", "ren", "sam"]);
  });
  it("every hardConstraint names a real capability or preference key", () => {
    const keys = new Set([
      "maxGripTorqueNm",
      "maxGraspSpanMm",
      "oneHandedOnly",
      "maxLiftWeightG",
      "maxReachHeightCm",
      "minTextContrastRatio",
      "tremor",
      "usesScreenReader",
      "needsTactileMarkings",
      "avoidAllergens",
      "budgetCeiling",
    ]);
    for (const p of Object.values(PERSONAS))
      for (const k of p.hardConstraints) expect(keys.has(k)).toBe(true);
  });
});
