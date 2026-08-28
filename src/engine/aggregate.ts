/**
 * Verdict aggregation — collapse a list of per-rule `Verdict`s into a single
 * `FitState`.
 *
 * Authoritative semantics: spec §6.2. `unknown` is a first-class outcome, never
 * hidden. Precedence is strictly top-down:
 *
 *   blocked  > unverified > caution > good
 *
 * | Fit state    | Condition                                                     |
 * |--------------|-------------------------------------------------------------- |
 * | `blocked`    | any `hard` rule returns `fail`                               |
 * | `unverified` | any `hard` rule returns `unknown`                            |
 * | `caution`    | any `soft` rule fails, OR a `hard` rule passes with conf<0.6  |
 * | `good`       | otherwise (including the empty list)                         |
 *
 * This module is pure: it imports only from `../types`.
 */
import type { FitState, Verdict } from "../types";

/** Confidence at or above this on a hard pass is "good"; below it is "caution". */
const LOW_CONFIDENCE = 0.6;

export function aggregate(verdicts: Verdict[]): FitState {
  const hard = verdicts.filter((v) => v.severity === "hard");

  if (hard.some((v) => v.status === "fail")) return "blocked";
  if (hard.some((v) => v.status === "unknown")) return "unverified";

  const softFail = verdicts.some(
    (v) => v.severity === "soft" && v.status === "fail",
  );
  const shakyHardPass = hard.some(
    (v) => v.status === "pass" && v.confidence < LOW_CONFIDENCE,
  );
  if (softFail || shakyHardPass) return "caution";

  return "good";
}

/** Precedence rank — higher is worse. */
const RANK: Record<FitState, number> = {
  good: 0,
  caution: 1,
  unverified: 2,
  blocked: 3,
};

/** The higher-precedence (worse) of two fit states. */
export function worstOf(a: FitState, b: FitState): FitState {
  return RANK[a] >= RANK[b] ? a : b;
}
