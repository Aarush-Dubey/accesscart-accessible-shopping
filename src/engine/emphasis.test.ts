import { describe, it, expect } from "vitest";
import { emphasisOrder, orderVerdicts, type EmphasisTopic } from "./emphasis";
import type { Verdict } from "../types";
import { PERSONAS } from "../data/personas";

const ALL_TOPICS: EmphasisTopic[] = [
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
  "operation",
  "tactile-landmarks",
  "visual-appearance",
  "size",
  "contrast-note",
];

const v = (o: Partial<Verdict>): Verdict => ({
  ruleId: "grip-torque",
  status: "pass",
  reason: "",
  evidence: null,
  confidence: 1,
  severity: "soft",
  ...o,
});

describe("emphasisOrder", () => {
  it("puts operation & tactile first for a screen-reader user (Sam)", () => {
    const o = emphasisOrder(PERSONAS.sam);
    expect(o.indexOf("operation")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("tactile-landmarks")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("screen-reader")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("tactile")).toBeLessThan(o.indexOf("grip-torque"));
  });

  it("puts contrast topics ahead of grip topics for Sam", () => {
    const o = emphasisOrder(PERSONAS.sam);
    expect(o.indexOf("contrast")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("contrast-note")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("visual-appearance")).toBeLessThan(o.indexOf("grip-torque"));
  });

  it("puts grip topics first for Ren (low maxGripTorqueNm)", () => {
    const o = emphasisOrder(PERSONAS.ren);
    expect(o.indexOf("grip-torque")).toBeLessThan(o.indexOf("contrast"));
    expect(o.indexOf("grasp-span")).toBeLessThan(o.indexOf("contrast"));
    expect(o.indexOf("one-handed")).toBeLessThan(o.indexOf("contrast"));
  });

  it("leads with one-handed then tremor-controls for Devi", () => {
    const o = emphasisOrder(PERSONAS.devi);
    expect(o.indexOf("one-handed")).toBeLessThan(o.indexOf("tremor-controls"));
    expect(o.indexOf("tremor-controls")).toBeLessThan(o.indexOf("allergens"));
  });

  it("is a permutation containing every topic exactly once", () => {
    for (const persona of Object.values(PERSONAS)) {
      const o = emphasisOrder(persona);
      expect(o.length).toBe(ALL_TOPICS.length);
      expect(new Set(o).size).toBe(o.length);
      for (const t of ALL_TOPICS) expect(o).toContain(t);
    }
  });

  it("is deterministic", () => {
    expect(emphasisOrder(PERSONAS.sam)).toEqual(emphasisOrder(PERSONAS.sam));
  });
});

describe("orderVerdicts", () => {
  it("keeps a non-emphasised fail in the list", () => {
    const verdicts = [
      v({ ruleId: "contrast", status: "fail" }),
      v({ ruleId: "grip-torque", status: "pass", severity: "hard" }),
    ];
    const out = orderVerdicts(verdicts, PERSONAS.ren);
    expect(
      out.some((x) => x.ruleId === "contrast" && x.status === "fail"),
    ).toBe(true);
    expect(out.length).toBe(2);
  });

  it("sorts by emphasisOrder position (grip before contrast for Ren)", () => {
    const verdicts = [
      v({ ruleId: "contrast", status: "fail" }),
      v({ ruleId: "grip-torque", status: "fail", severity: "hard" }),
    ];
    const out = orderVerdicts(verdicts, PERSONAS.ren);
    expect(out[0]?.ruleId).toBe("grip-torque");
    expect(out[1]?.ruleId).toBe("contrast");
  });

  it("is a stable sort for equal-rank verdicts", () => {
    const a = v({ ruleId: "tactile", status: "fail", reason: "a" });
    const b = v({ ruleId: "tactile", status: "pass", reason: "b" });
    const out = orderVerdicts([a, b], PERSONAS.sam);
    expect(out.map((x) => x.reason)).toEqual(["a", "b"]);
  });

  it("never drops a verdict", () => {
    const verdicts = [
      v({ ruleId: "budget", status: "fail" }),
      v({ ruleId: "allergens", status: "fail", severity: "hard" }),
      v({ ruleId: "screen-reader", status: "unknown", severity: "hard" }),
    ];
    const out = orderVerdicts(verdicts, PERSONAS.devi);
    expect(out.length).toBe(3);
  });
});
