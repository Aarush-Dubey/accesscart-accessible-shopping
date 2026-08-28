/**
 * `evaluate` — run every applicable fit rule for one (product, profile) pair and
 * return the resulting `Verdict[]`.
 *
 * Responsibilities (spec §6.1):
 * - Run every *non-cart* rule (`CART_RULE_IDS` are skipped here). A rule that
 *   returns `null` from `run()` does not apply and contributes no verdict.
 * - Resolve each verdict's `severity`: `"hard"` when the capability key the rule
 *   `reads` appears in `profile.hardConstraints`, otherwise `rule.defaultSeverity`.
 * - The cart-level `budget` rule is evaluated here only when the caller passes a
 *   `cartTotal` AND the profile has a `budgetCeiling`. It compares the two and
 *   emits a pass/fail verdict with a human-readable reason naming both numbers.
 *
 * This module is pure: it imports only from `../types` and `./rules`.
 */
import type { CapabilityKey, Product, Profile, Verdict } from "../types";
import { CART_RULE_IDS, RULES } from "./rules";

export interface EvaluateOptions {
  /** Cart subtotal, in the same currency as `Product.price`. Enables `budget`. */
  cartTotal?: number;
}

function severityFor(
  reads: CapabilityKey,
  defaultSeverity: Verdict["severity"],
  profile: Profile,
): Verdict["severity"] {
  return profile.hardConstraints.includes(reads) ? "hard" : defaultSeverity;
}

const BUDGET_RULE = RULES.find((r) => r.id === "budget");

export function evaluate(
  product: Product,
  profile: Profile,
  opts?: EvaluateOptions,
): Verdict[] {
  const verdicts: Verdict[] = [];

  for (const rule of RULES) {
    if (CART_RULE_IDS.has(rule.id)) continue;
    const partial = rule.run({ product, profile });
    if (partial === null) continue;
    verdicts.push({
      ...partial,
      severity: severityFor(rule.reads, rule.defaultSeverity, profile),
    });
  }

  const ceiling = profile.preferences.budgetCeiling;
  if (opts?.cartTotal != null && ceiling != null && BUDGET_RULE) {
    const total = opts.cartTotal;
    const over = total > ceiling;
    verdicts.push({
      ruleId: "budget",
      status: over ? "fail" : "pass",
      reason: over
        ? `The cart total of ${total} is over your budget ceiling of ${ceiling}.`
        : `The cart total of ${total} is within your budget ceiling of ${ceiling}.`,
      evidence: null,
      confidence: 1,
      severity: severityFor(
        BUDGET_RULE.reads,
        BUDGET_RULE.defaultSeverity,
        profile,
      ),
    });
  }

  return verdicts;
}
