import { describe, it, expect } from "vitest";
import { evaluate } from "./evaluate";
import { aggregate } from "./aggregate";
import type { FitState } from "../types";
import { CATALOG } from "../data/catalog";
import { PERSONAS } from "../data/personas";

const first = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("expected a value");
  return x;
};

describe("evaluate — severity promotion", () => {
  it("promotes severity to hard when the rule's key is a hard constraint", () => {
    const jar = first(
      CATALOG.find(
        (p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4,
      ),
    );
    const vs = evaluate(jar, PERSONAS.ren);
    const grip = first(vs.find((x) => x.ruleId === "grip-torque"));
    expect(grip.severity).toBe("hard");
    expect(grip.status).toBe("fail");
    expect(aggregate(vs)).toBe("blocked");
  });

  it("leaves a rule at its default severity when the key is not hard", () => {
    // Sam reads minTextContrastRatio but it is not in her hardConstraints.
    const lowContrast = first(
      CATALOG.find((p) => (p.a11y.textContrastRatio.value ?? 99) < 7),
    );
    const vs = evaluate(lowContrast, PERSONAS.sam);
    const contrast = first(vs.find((x) => x.ruleId === "contrast"));
    expect(contrast.severity).toBe("soft");
  });

  it("runs only rules that apply (non-null run result), skipping cart rules", () => {
    const vs = evaluate(CATALOG[0]!, PERSONAS.ren);
    // Ren: grip-torque, grasp-span, lift-weight apply; nothing else, no budget.
    expect(new Set(vs.map((x) => x.ruleId))).toEqual(
      new Set(["grip-torque", "grasp-span", "lift-weight"]),
    );
  });
});

describe("evaluate — budget gating", () => {
  it("omits the budget verdict unless cartTotal is supplied", () => {
    const vs = evaluate(CATALOG[0]!, PERSONAS.ren);
    expect(vs.some((x) => x.ruleId === "budget")).toBe(false);
  });

  it("omits the budget verdict when the profile has no budget ceiling", () => {
    const vs = evaluate(CATALOG[0]!, PERSONAS.devi, { cartTotal: 9999 });
    expect(vs.some((x) => x.ruleId === "budget")).toBe(false);
  });

  it("emits a failing budget verdict when cartTotal exceeds Ren's ceiling", () => {
    const vs = evaluate(CATALOG[0]!, PERSONAS.ren, { cartTotal: 200 });
    const budget = first(vs.find((x) => x.ruleId === "budget"));
    expect(budget.status).toBe("fail");
    expect(budget.severity).toBe("soft");
    expect(budget.reason).toMatch(/200/);
    expect(budget.reason).toMatch(/80/);
    expect(budget.reason).toMatch(/[.!?]$/);
  });

  it("emits a passing budget verdict when cartTotal is within Ren's ceiling", () => {
    const vs = evaluate(CATALOG[0]!, PERSONAS.ren, { cartTotal: 12 });
    const budget = first(vs.find((x) => x.ruleId === "budget"));
    expect(budget.status).toBe("pass");
  });
});

describe("evaluate + aggregate — catalog balance (controller ruling C2)", () => {
  it("every persona can reach every fit state somewhere in the catalog", () => {
    const wanted: FitState[] = ["good", "caution", "unverified", "blocked"];
    for (const persona of Object.values(PERSONAS)) {
      const states = new Set(
        CATALOG.map((p) => aggregate(evaluate(p, persona))),
      );
      for (const s of wanted)
        expect(states, `${persona.id} / ${s}`).toContain(s);
    }
  });
});

describe("evaluate + aggregate — alternative coverage (controller ruling C3)", () => {
  it("every blocked product has a viable same-category alternative", () => {
    for (const persona of Object.values(PERSONAS)) {
      for (const p of CATALOG) {
        const pv = evaluate(p, persona);
        if (aggregate(pv) !== "blocked") continue;
        const failed = new Set(
          pv.filter((x) => x.status === "fail").map((x) => x.ruleId),
        );
        const alt = CATALOG.find((q) => {
          if (q.id === p.id || q.category !== p.category) return false;
          const qv = evaluate(q, persona);
          if (aggregate(qv) === "blocked") return false;
          return qv.some((x) => x.status === "pass" && failed.has(x.ruleId));
        });
        expect(
          alt,
          `${persona.id} / ${p.id} fails [${[...failed].join(", ")}]`,
        ).toBeTruthy();
      }
    }
  });
});
