import { describe, it, expect } from "vitest";
import { CART_RULE_IDS, RULES, tremorRank } from "./rules";
import type { Rule } from "./rules";
import { PERSONAS } from "../data/personas";
import { makeProduct, TEST_CONFIDENCE } from "../test/factories";

const rule = (id: string): Rule => {
  const r = RULES.find((x) => x.id === id);
  if (!r) throw new Error(`no rule ${id}`);
  return r;
};

describe("tremorRank", () => {
  it("maps the four levels to 0..3", () => {
    expect(tremorRank("none")).toBe(0);
    expect(tremorRank("mild")).toBe(1);
    expect(tremorRank("moderate")).toBe(2);
    expect(tremorRank("severe")).toBe(3);
  });

  it("orders none < mild < moderate < severe", () => {
    expect(tremorRank("none")).toBeLessThan(tremorRank("mild"));
    expect(tremorRank("mild")).toBeLessThan(tremorRank("moderate"));
    expect(tremorRank("moderate")).toBeLessThan(tremorRank("severe"));
  });
});

describe("RULES registry", () => {
  it("lists all 10 rules in spec order", () => {
    expect(RULES.map((r) => r.id)).toEqual([
      "grip-torque",
      "grasp-span",
      "one-handed",
      "lift-weight",
      "contrast",
      "tactile",
      "screen-reader",
      "tremor-controls",
      "allergens",
      "budget",
    ]);
  });

  it("each rule declares the capability key it reads", () => {
    const reads = Object.fromEntries(RULES.map((r) => [r.id, r.reads]));
    expect(reads).toMatchObject({
      "grip-torque": "maxGripTorqueNm",
      "grasp-span": "maxGraspSpanMm",
      "one-handed": "oneHandedOnly",
      "lift-weight": "maxLiftWeightG",
      contrast: "minTextContrastRatio",
      tactile: "needsTactileMarkings",
      "screen-reader": "usesScreenReader",
      "tremor-controls": "tremor",
      allergens: "avoidAllergens",
      budget: "budgetCeiling",
    });
  });

  it("default severities match the spec table", () => {
    const sev = Object.fromEntries(RULES.map((r) => [r.id, r.defaultSeverity]));
    expect(sev).toEqual({
      "grip-torque": "hard",
      "grasp-span": "hard",
      "one-handed": "hard",
      "lift-weight": "hard",
      contrast: "soft",
      tactile: "soft",
      "screen-reader": "soft",
      "tremor-controls": "soft",
      allergens: "hard",
      budget: "soft",
    });
  });

  it("run() never returns a severity field", () => {
    const v = rule("grip-torque").run({
      product: makeProduct({ torqueNm: 0.5 }),
      profile: PERSONAS.ren,
    });
    expect(v).not.toBeNull();
    expect(v && "severity" in v).toBe(false);
    expect(v?.ruleId).toBe("grip-torque");
  });
});

describe("grip-torque", () => {
  const r = rule("grip-torque");

  it("fails when required torque exceeds the profile limit", () => {
    const v = r.run({
      product: makeProduct({ torqueNm: 2.4 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/2\.4/);
    expect(v?.reason).toMatch(/1\.2/);
    expect(v?.reason).toMatch(/[.!?]$/);
  });

  it("passes when required torque is within the limit, carrying evidence", () => {
    const v = r.run({
      product: makeProduct({ torqueNm: 0.5 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("pass");
    expect(v?.reason).toMatch(/0\.5/);
    expect(v?.evidence?.source).toBe("manufacturer");
    expect(v?.confidence).toBe(TEST_CONFIDENCE);
  });

  it("is unknown when the opening-mechanism claim is null", () => {
    const v = r.run({
      product: makeProduct({ opening: null }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("unknown");
    expect(v?.evidence?.detail).toBe("test");
    expect(v?.confidence).toBe(TEST_CONFIDENCE);
  });

  it("does not apply when the profile has no grip limit", () => {
    expect(
      r.run({ product: makeProduct({ torqueNm: 2.4 }), profile: PERSONAS.sam }),
    ).toBeNull();
  });
});

describe("grasp-span", () => {
  const r = rule("grasp-span");

  it("fails when the product is wider than the grasp span", () => {
    const v = r.run({
      product: makeProduct({ graspMm: 80 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/80/);
    expect(v?.reason).toMatch(/70/);
  });

  it("passes when the product fits the grasp span", () => {
    const v = r.run({
      product: makeProduct({ graspMm: 55 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the grasp-span claim is null", () => {
    const v = r.run({
      product: makeProduct({ graspMm: null }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when the profile has no grasp-span limit", () => {
    expect(
      r.run({ product: makeProduct({ graspMm: 80 }), profile: PERSONAS.devi }),
    ).toBeNull();
  });
});

describe("one-handed", () => {
  const r = rule("one-handed");

  it("fails when the opening mechanism is not one-handed operable", () => {
    const v = r.run({
      product: makeProduct({ oneHanded: false }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("fail");
  });

  it("fails when the product requires two hands", () => {
    const v = r.run({
      product: makeProduct({ oneHanded: true, twoHands: true }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/two hands/i);
  });

  it("passes when one-handed operable and not requiring two hands", () => {
    const v = r.run({
      product: makeProduct({ oneHanded: true, twoHands: false }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the opening-mechanism claim is null", () => {
    const v = r.run({
      product: makeProduct({ opening: null }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("unknown");
  });

  it("fails on !oneHandedOperable even when the two-hands claim is null", () => {
    const v = r.run({
      product: makeProduct({ oneHanded: false, twoHands: null }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("fail");
  });

  it("is unknown when the two-hands claim is null", () => {
    const v = r.run({
      product: makeProduct({ oneHanded: true, twoHands: null }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when the profile is not one-handed-only", () => {
    expect(
      r.run({ product: makeProduct({ oneHanded: false }), profile: PERSONAS.ren }),
    ).toBeNull();
  });
});

describe("lift-weight", () => {
  const r = rule("lift-weight");

  it("fails when the product is heavier than the lifting limit", () => {
    const v = r.run({
      product: makeProduct({ weightG: 2500 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/2500/);
    expect(v?.reason).toMatch(/2000/);
  });

  it("passes when the product is within the lifting limit", () => {
    const v = r.run({
      product: makeProduct({ weightG: 300 }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the weight claim is null", () => {
    const v = r.run({
      product: makeProduct({ weightG: null }),
      profile: PERSONAS.ren,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when the profile has no lifting limit", () => {
    expect(
      r.run({ product: makeProduct({ weightG: 2500 }), profile: PERSONAS.devi }),
    ).toBeNull();
  });
});

describe("contrast", () => {
  const r = rule("contrast");

  it("fails when text contrast is below the profile minimum", () => {
    const v = r.run({
      product: makeProduct({ contrast: 3.5 }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/3\.5/);
    expect(v?.reason).toMatch(/7/);
  });

  it("passes when text contrast meets the profile minimum", () => {
    const v = r.run({
      product: makeProduct({ contrast: 8 }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the contrast claim is null", () => {
    const v = r.run({
      product: makeProduct({ contrast: null }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when the profile has no contrast minimum", () => {
    expect(
      r.run({ product: makeProduct({ contrast: 3.5 }), profile: PERSONAS.ren }),
    ).toBeNull();
  });
});

describe("tactile", () => {
  const r = rule("tactile");

  it("fails when the product has no tactile markings", () => {
    const v = r.run({
      product: makeProduct({ tactile: false }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("fail");
  });

  it("passes when the product has tactile markings", () => {
    const v = r.run({
      product: makeProduct({ tactile: true }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the tactile-markings claim is null", () => {
    const v = r.run({
      product: makeProduct({ tactile: null }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when the profile does not need tactile markings", () => {
    expect(
      r.run({ product: makeProduct({ tactile: false }), profile: PERSONAS.ren }),
    ).toBeNull();
  });
});

describe("screen-reader", () => {
  const r = rule("screen-reader");

  it("fails when the product has not been screen-reader tested", () => {
    const v = r.run({
      product: makeProduct({ srTested: false }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("fail");
  });

  it("passes when the product has been screen-reader tested", () => {
    const v = r.run({
      product: makeProduct({ srTested: true }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the screen-reader claim is null", () => {
    const v = r.run({
      product: makeProduct({ srTested: null }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("unknown");
    expect(v?.reason).toBe(
      "No data on whether a screen reader has been tested with this product.",
    );
  });

  it("does not apply when the profile does not use a screen reader", () => {
    expect(
      r.run({ product: makeProduct({ srTested: false }), profile: PERSONAS.ren }),
    ).toBeNull();
  });
});

describe("tremor-controls", () => {
  const r = rule("tremor-controls");

  it("fails when the control type is a touchscreen", () => {
    const v = r.run({
      product: makeProduct({ control: "touchscreen" }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/touchscreen/i);
  });

  it("passes when the control type is not a touchscreen", () => {
    const v = r.run({
      product: makeProduct({ control: "physical-button" }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("pass");
  });

  it("is unknown when the control-type claim is null", () => {
    const v = r.run({
      product: makeProduct({ control: null }),
      profile: PERSONAS.devi,
    });
    expect(v?.status).toBe("unknown");
  });

  it("does not apply when tremor is below moderate", () => {
    expect(
      r.run({
        product: makeProduct({ control: "touchscreen" }),
        profile: PERSONAS.ren,
      }),
    ).toBeNull();
  });
});

describe("allergens", () => {
  const r = rule("allergens");

  it("fails when a product allergen intersects the avoid list", () => {
    const v = r.run({
      product: makeProduct({ allergens: ["nuts", "soy"] }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/nuts/);
  });

  it("passes when there is no allergen intersection", () => {
    const v = r.run({
      product: makeProduct({ allergens: ["soy"] }),
      profile: PERSONAS.sam,
    });
    expect(v?.status).toBe("pass");
  });

  it("does not apply when the profile avoids no allergens", () => {
    expect(
      r.run({
        product: makeProduct({ allergens: ["nuts"] }),
        profile: PERSONAS.ren,
      }),
    ).toBeNull();
  });
});

describe("budget", () => {
  const r = rule("budget");

  it("is registered as a cart-level rule", () => {
    expect(CART_RULE_IDS.has("budget")).toBe(true);
  });

  it("returns null for a bare product context (cart math lives elsewhere)", () => {
    expect(
      r.run({ product: makeProduct(), profile: PERSONAS.ren }),
    ).toBeNull();
  });

  it("only budget is a cart-level rule", () => {
    expect([...CART_RULE_IDS]).toEqual(["budget"]);
  });
});
