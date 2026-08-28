/**
 * "Find me something that actually works" (spec §7.2, `find_alternative`).
 *
 * Given a product that does not fit the active profile, `findAlternatives`
 * returns same-category products that **pass every rule the original currently
 * fails** — so the shopper is not sent the same trap twice. `excludeRules` drops
 * failures the shopper has chosen to accept (e.g. the return flow excludes the
 * rule the original failed), which widens the candidate set.
 *
 * This module is pure: it imports only from `../types`, `./evaluate`, and
 * `./aggregate`.
 */
import type { FitState, Product, Profile, RuleId } from "../types";
import { evaluate } from "./evaluate";
import { aggregate, worstOf } from "./aggregate";

export interface Alternative {
  product: Product;
  /** Rule ids the target failed that this candidate passes. */
  nowPasses: RuleId[];
  fit: FitState;
}

const MAX_ALTERNATIVES = 5;

/**
 * Same-category products (never the target) that pass every rule `target`
 * currently fails for `profile`, minus `excludeRules`. Sorted by `fit`
 * (best first, using the aggregate precedence) then `price` ascending, capped at
 * {@link MAX_ALTERNATIVES}.
 *
 * A candidate must carry an explicit `pass` verdict for each required rule — an
 * `unknown` does not qualify, because the point is an item that demonstrably
 * works.
 */
export function findAlternatives(
  target: Product,
  profile: Profile,
  pool: Product[],
  excludeRules: RuleId[] = [],
): Alternative[] {
  const excluded = new Set(excludeRules);

  const required: RuleId[] = evaluate(target, profile)
    .filter((v) => v.status === "fail" && !excluded.has(v.ruleId))
    .map((v) => v.ruleId);

  const results: Alternative[] = [];

  for (const candidate of pool) {
    if (candidate.id === target.id) continue;
    if (candidate.category !== target.category) continue;

    const verdicts = evaluate(candidate, profile);
    const passed = new Set<RuleId>(
      verdicts.filter((v) => v.status === "pass").map((v) => v.ruleId),
    );

    if (!required.every((ruleId) => passed.has(ruleId))) continue;

    results.push({
      product: candidate,
      nowPasses: required.filter((ruleId) => passed.has(ruleId)),
      fit: aggregate(verdicts),
    });
  }

  results.sort((a, b) => {
    if (a.fit !== b.fit) {
      // worstOf returns the worse state; the worse one sorts later.
      return worstOf(a.fit, b.fit) === a.fit ? 1 : -1;
    }
    return a.product.price - b.product.price;
  });

  return results.slice(0, MAX_ALTERNATIVES);
}
