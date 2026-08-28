import { describe, it, expect } from "vitest";
import { aggregate, worstOf } from "./aggregate";
import type { FitState, Verdict } from "../types";

const v = (o: Partial<Verdict>): Verdict => ({
  ruleId: "grip-torque",
  status: "pass",
  reason: "",
  evidence: null,
  confidence: 0.9,
  severity: "soft",
  ...o,
});

describe("aggregate precedence", () => {
  it("hard fail -> blocked (even with other unknowns)", () => {
    expect(
      aggregate([
        v({ severity: "hard", status: "fail" }),
        v({ severity: "hard", status: "unknown" }),
      ]),
    ).toBe("blocked");
  });

  it("hard unknown, no hard fail -> unverified", () => {
    expect(
      aggregate([
        v({ severity: "hard", status: "unknown" }),
        v({ severity: "soft", status: "fail" }),
      ]),
    ).toBe("unverified");
  });

  it("soft fail only -> caution", () => {
    expect(aggregate([v({ severity: "soft", status: "fail" })])).toBe("caution");
  });

  it("hard pass with low confidence -> caution", () => {
    expect(
      aggregate([v({ severity: "hard", status: "pass", confidence: 0.4 })]),
    ).toBe("caution");
  });

  it("hard pass at exactly 0.6 confidence is not caution", () => {
    expect(
      aggregate([v({ severity: "hard", status: "pass", confidence: 0.6 })]),
    ).toBe("good");
  });

  it("a hard fail outranks a low-confidence hard pass", () => {
    expect(
      aggregate([
        v({ severity: "hard", status: "pass", confidence: 0.2 }),
        v({ severity: "hard", status: "fail" }),
      ]),
    ).toBe("blocked");
  });

  it("soft unknown alone does not move off good", () => {
    expect(aggregate([v({ severity: "soft", status: "unknown" })])).toBe("good");
  });

  it("a low-confidence soft pass does not cause caution", () => {
    expect(
      aggregate([v({ severity: "soft", status: "pass", confidence: 0.1 })]),
    ).toBe("good");
  });

  it("all clean -> good", () => {
    expect(
      aggregate([v({ status: "pass" }), v({ severity: "hard", status: "pass" })]),
    ).toBe("good");
  });

  it("empty -> good", () => {
    expect(aggregate([])).toBe("good");
  });
});

describe("worstOf", () => {
  const order: FitState[] = ["good", "caution", "unverified", "blocked"];

  it("returns the higher-precedence (worse) state", () => {
    expect(worstOf("good", "caution")).toBe("caution");
    expect(worstOf("caution", "unverified")).toBe("unverified");
    expect(worstOf("unverified", "blocked")).toBe("blocked");
    expect(worstOf("blocked", "good")).toBe("blocked");
  });

  it("is commutative across every pair", () => {
    for (const a of order)
      for (const b of order) expect(worstOf(a, b)).toBe(worstOf(b, a));
  });

  it("returns the state itself when both are equal", () => {
    for (const s of order) expect(worstOf(s, s)).toBe(s);
  });
});
