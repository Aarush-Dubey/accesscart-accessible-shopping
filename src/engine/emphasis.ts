/**
 * Adaptive output ordering (spec §6.3).
 *
 * `emphasisOrder` ranks the topics a read tool can surface — per-rule verdicts
 * plus the free-prose description fields — so the dimensions that matter to the
 * active profile lead. `orderVerdicts` applies that ranking to a verdict list.
 *
 * Hard constraint from the spec: emphasis **reorders and selects, it never omits
 * a `fail` or changes a `FitState`**. `orderVerdicts` is a pure stable sort — it
 * returns every verdict it was given, a non-emphasised `fail` included.
 *
 * This module is pure: it imports only from `../types` and `./rules`.
 */
import type { Profile, RuleId, Verdict } from "../types";
import { tremorRank } from "./rules";

/**
 * Everything a profile-aware read tool can put first: every `RuleId` verdict,
 * plus the description fields that have no rule of their own.
 */
export type EmphasisTopic =
  | RuleId
  | "operation"
  | "tactile-landmarks"
  | "visual-appearance"
  | "size"
  | "contrast-note";

/**
 * Canonical fallback ordering — rules in spec §6.1 order, then the prose-only
 * fields. Any topic a profile does not pull forward keeps this relative order
 * and lands after the ones it does.
 */
const BASE_ORDER: readonly EmphasisTopic[] = [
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

/**
 * A `maxGripTorqueNm` at or below this (roughly the torque of a stiff twist
 * cap) is a real grip limitation worth leading with.
 */
const GRIP_TORQUE_LEAD_THRESHOLD_NM = 2.0;

/**
 * Deterministic topic ranking for a profile. The result is always a permutation
 * of every `EmphasisTopic` exactly once: signal-driven topics move to the front
 * (in the priority order of the spec §6.3 table), everything else follows in
 * `BASE_ORDER`.
 */
export function emphasisOrder(profile: Profile): EmphasisTopic[] {
  const c = profile.capabilities;
  const lead: EmphasisTopic[] = [];

  // 1. Screen-reader user: how you operate it and how you tell it apart by touch.
  if (c.usesScreenReader) {
    lead.push("operation", "tactile-landmarks", "screen-reader", "tactile");
  }

  // 2. Low-vision / contrast-sensitive: the contrast verdict, the contrast note,
  //    then the rest of the visual prose.
  if (c.minTextContrastRatio !== null) {
    lead.push("contrast", "contrast-note", "visual-appearance");
  }

  // 3. One-handed or limited grip: operability and grasp dimensions.
  const lowGripTorque =
    c.maxGripTorqueNm !== null &&
    c.maxGripTorqueNm <= GRIP_TORQUE_LEAD_THRESHOLD_NM;
  if (c.oneHandedOnly || lowGripTorque) {
    lead.push("one-handed", "grip-torque", "grasp-span");
  }

  // 4. Moderate-or-worse tremor: what kind of controls it uses.
  if (tremorRank(c.tremor) >= tremorRank("moderate")) {
    lead.push("tremor-controls");
  }

  const seen = new Set<EmphasisTopic>();
  const order: EmphasisTopic[] = [];
  for (const topic of [...lead, ...BASE_ORDER]) {
    if (seen.has(topic)) continue;
    seen.add(topic);
    order.push(topic);
  }
  return order;
}

/**
 * Stable-sort `verdicts` by each verdict's `ruleId` position in
 * `emphasisOrder(profile)`. Every input verdict is returned — a `fail` that the
 * profile does not emphasise simply sorts later, it is never dropped, and no
 * `status` or `severity` is touched.
 */
export function orderVerdicts(
  verdicts: Verdict[],
  profile: Profile,
): Verdict[] {
  const order = emphasisOrder(profile);
  const rankOf = (ruleId: RuleId): number => {
    const i = order.indexOf(ruleId);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...verdicts].sort((a, b) => rankOf(a.ruleId) - rankOf(b.ruleId));
}
