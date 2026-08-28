/**
 * Fit-engine rule predicates.
 *
 * Each rule is a pure function of `(product, profile)`. It decides whether it
 * *applies* (returns `null` when it does not), and when it applies produces a
 * verdict minus `severity` — severity is resolved later by `evaluate.ts`, which
 * promotes a rule to `hard` when the capability key it `reads` appears in
 * `profile.hardConstraints`.
 *
 * Honesty rule (spec §6.1 / §6.2): when the input `Claim.value` is `null` and
 * the rule would otherwise apply, the verdict is `unknown` — never a silent
 * pass — and it carries that claim's evidence and confidence.
 *
 * This module must stay pure: it imports only from `../types`.
 */
import type {
  CapabilityKey,
  Evidence,
  Product,
  Profile,
  RuleId,
  Severity,
  TremorLevel,
  Verdict,
} from "../types";

/** `none → 0, mild → 1, moderate → 2, severe → 3`. Compare on rank, never on the string. */
export function tremorRank(t: TremorLevel): 0 | 1 | 2 | 3 {
  switch (t) {
    case "none":
      return 0;
    case "mild":
      return 1;
    case "moderate":
      return 2;
    case "severe":
      return 3;
  }
}

export interface RuleContext {
  product: Product;
  profile: Profile;
}

export type PartialVerdict = Omit<Verdict, "severity">;

export type Rule = {
  id: RuleId;
  defaultSeverity: Severity;
  /** Capability key checked against `profile.hardConstraints` by `evaluate.ts`. */
  reads: CapabilityKey;
  run(ctx: RuleContext): PartialVerdict | null;
};

/** Rule ids that are evaluated against the whole cart, not a single product. */
export const CART_RULE_IDS: ReadonlySet<RuleId> = new Set<RuleId>(["budget"]);

// ---- helpers ----

type ClaimLike = { evidence: Evidence; confidence: number };

function verdict(
  ruleId: RuleId,
  status: Verdict["status"],
  reason: string,
  claim: ClaimLike | null,
): PartialVerdict {
  return {
    ruleId,
    status,
    reason,
    evidence: claim ? claim.evidence : null,
    confidence: claim ? claim.confidence : 1,
  };
}

// ---- rules, in spec §6.1 order ----

const gripTorque: Rule = {
  id: "grip-torque",
  defaultSeverity: "hard",
  reads: "maxGripTorqueNm",
  run({ product, profile }) {
    const limit = profile.capabilities.maxGripTorqueNm;
    if (limit === null) return null;
    const claim = product.a11y.openingMechanism;
    if (claim.value === null) {
      return verdict(
        "grip-torque",
        "unknown",
        "No data on how much torque is needed to open this product.",
        claim,
      );
    }
    const needed = claim.value.requiredTorqueNm;
    if (needed > limit) {
      return verdict(
        "grip-torque",
        "fail",
        `Opening this product needs ${needed} Nm of torque; your grip limit is ${limit} Nm.`,
        claim,
      );
    }
    return verdict(
      "grip-torque",
      "pass",
      `Opening this product needs ${needed} Nm of torque; within your ${limit} Nm grip limit.`,
      claim,
    );
  },
};

const graspSpan: Rule = {
  id: "grasp-span",
  defaultSeverity: "hard",
  reads: "maxGraspSpanMm",
  run({ product, profile }) {
    const limit = profile.capabilities.maxGraspSpanMm;
    if (limit === null) return null;
    const claim = product.a11y.graspSpanMm;
    if (claim.value === null) {
      return verdict(
        "grasp-span",
        "unknown",
        "No data on how wide this product is to grasp.",
        claim,
      );
    }
    const span = claim.value;
    if (span > limit) {
      return verdict(
        "grasp-span",
        "fail",
        `This product is ${span} mm across; wider than your ${limit} mm grasp span.`,
        claim,
      );
    }
    return verdict(
      "grasp-span",
      "pass",
      `This product is ${span} mm across; within your ${limit} mm grasp span.`,
      claim,
    );
  },
};

const oneHanded: Rule = {
  id: "one-handed",
  defaultSeverity: "hard",
  reads: "oneHandedOnly",
  run({ product, profile }) {
    if (!profile.capabilities.oneHandedOnly) return null;
    const opening = product.a11y.openingMechanism;
    const twoHands = product.a11y.requiresTwoHands;
    if (opening.value === null) {
      return verdict(
        "one-handed",
        "unknown",
        "No data on whether this product can be operated one-handed.",
        opening,
      );
    }
    if (twoHands.value === null) {
      return verdict(
        "one-handed",
        "unknown",
        "No data on whether this product requires two hands.",
        twoHands,
      );
    }
    if (!opening.value.oneHandedOperable) {
      return verdict(
        "one-handed",
        "fail",
        "This product cannot be operated one-handed, and you shop one-handed.",
        opening,
      );
    }
    if (twoHands.value) {
      return verdict(
        "one-handed",
        "fail",
        "This product requires two hands to use, and you shop one-handed.",
        twoHands,
      );
    }
    return verdict(
      "one-handed",
      "pass",
      "This product can be operated with one hand.",
      opening,
    );
  },
};

const liftWeight: Rule = {
  id: "lift-weight",
  defaultSeverity: "hard",
  reads: "maxLiftWeightG",
  run({ product, profile }) {
    const limit = profile.capabilities.maxLiftWeightG;
    if (limit === null) return null;
    const claim = product.a11y.weightG;
    if (claim.value === null) {
      return verdict(
        "lift-weight",
        "unknown",
        "No data on how much this product weighs.",
        claim,
      );
    }
    const weight = claim.value;
    if (weight > limit) {
      return verdict(
        "lift-weight",
        "fail",
        `This product weighs ${weight} g; heavier than your ${limit} g lifting limit.`,
        claim,
      );
    }
    return verdict(
      "lift-weight",
      "pass",
      `This product weighs ${weight} g; within your ${limit} g lifting limit.`,
      claim,
    );
  },
};

const contrast: Rule = {
  id: "contrast",
  defaultSeverity: "soft",
  reads: "minTextContrastRatio",
  run({ product, profile }) {
    const min = profile.capabilities.minTextContrastRatio;
    if (min === null) return null;
    const claim = product.a11y.textContrastRatio;
    if (claim.value === null) {
      return verdict(
        "contrast",
        "unknown",
        "No data on the label text contrast ratio for this product.",
        claim,
      );
    }
    const ratio = claim.value;
    if (ratio < min) {
      return verdict(
        "contrast",
        "fail",
        `The label text has a contrast ratio of ${ratio}; below your minimum of ${min}.`,
        claim,
      );
    }
    return verdict(
      "contrast",
      "pass",
      `The label text has a contrast ratio of ${ratio}; meets your minimum of ${min}.`,
      claim,
    );
  },
};

const tactile: Rule = {
  id: "tactile",
  defaultSeverity: "soft",
  reads: "needsTactileMarkings",
  run({ product, profile }) {
    if (!profile.capabilities.needsTactileMarkings) return null;
    const claim = product.a11y.tactileMarkings;
    if (claim.value === null) {
      return verdict(
        "tactile",
        "unknown",
        "No data on whether this product has tactile markings.",
        claim,
      );
    }
    if (claim.value === false) {
      return verdict(
        "tactile",
        "fail",
        "This product has no tactile markings, which you rely on.",
        claim,
      );
    }
    return verdict(
      "tactile",
      "pass",
      "This product has tactile markings.",
      claim,
    );
  },
};

const screenReader: Rule = {
  id: "screen-reader",
  defaultSeverity: "soft",
  reads: "usesScreenReader",
  run({ product, profile }) {
    if (!profile.capabilities.usesScreenReader) return null;
    const claim = product.a11y.screenReaderTested;
    if (claim.value === null) {
      return verdict(
        "screen-reader",
        "unknown",
        "No data on whether a screen reader has been tested with this product.",
        claim,
      );
    }
    if (claim.value === false) {
      return verdict(
        "screen-reader",
        "fail",
        "This product has not been tested with a screen reader, which you use.",
        claim,
      );
    }
    return verdict(
      "screen-reader",
      "pass",
      "This product has been tested with a screen reader.",
      claim,
    );
  },
};

const tremorControls: Rule = {
  id: "tremor-controls",
  defaultSeverity: "soft",
  reads: "tremor",
  run({ product, profile }) {
    const level = profile.capabilities.tremor;
    if (tremorRank(level) < tremorRank("moderate")) return null;
    const claim = product.a11y.controlType;
    if (claim.value === null) {
      return verdict(
        "tremor-controls",
        "unknown",
        "No data on what kind of controls this product uses.",
        claim,
      );
    }
    if (claim.value === "touchscreen") {
      return verdict(
        "tremor-controls",
        "fail",
        `This product is operated by a touchscreen, which is hard to use with your ${level} tremor.`,
        claim,
      );
    }
    return verdict(
      "tremor-controls",
      "pass",
      `This product is operated by ${claim.value} controls, not a touchscreen.`,
      claim,
    );
  },
};

const allergens: Rule = {
  id: "allergens",
  defaultSeverity: "hard",
  reads: "avoidAllergens",
  run({ product, profile }) {
    const avoid = profile.preferences.avoidAllergens;
    if (avoid.length === 0) return null;
    const hits = product.allergens.filter((a) => avoid.includes(a));
    if (hits.length > 0) {
      return verdict(
        "allergens",
        "fail",
        `This product contains ${hits.join(", ")}, which you asked to avoid.`,
        null,
      );
    }
    return verdict(
      "allergens",
      "pass",
      `This product contains none of the allergens you avoid (${avoid.join(", ")}).`,
      null,
    );
  },
};

/**
 * Cart-level rule (spec §6.1). Budget is a function of the whole cart total
 * versus `preferences.budgetCeiling`, so it has no verdict for a bare product
 * context — the actual math lives in `evaluate`/selectors. This entry keeps the
 * rule in the registry and in `CART_RULE_IDS`.
 */
const budget: Rule = {
  id: "budget",
  defaultSeverity: "soft",
  reads: "budgetCeiling",
  run() {
    return null;
  },
};

export const RULES: Rule[] = [
  gripTorque,
  graspSpan,
  oneHanded,
  liftWeight,
  contrast,
  tactile,
  screenReader,
  tremorControls,
  allergens,
  budget,
];
