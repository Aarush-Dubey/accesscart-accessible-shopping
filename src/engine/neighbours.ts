/**
 * Confusable-neighbour diffing (spec §7.0, step 2 & 3).
 *
 * `describe_product` answers *"once this is in my bathroom, how do I tell it
 * apart from the conditioner?"* — which needs a live comparison, not a stored
 * string. `confusableNeighbours` finds the same-category products a shopper is
 * most likely to mix up with the target, then describes what actually
 * distinguishes each one from it.
 *
 * Similarity works catalog-wide because `description.physicalForm` is present on
 * every product regardless of `depth`.
 *
 * This module is pure: it imports only from `../types`.
 */
import type { Product } from "../types";

export interface NeighbourDiff {
  productId: string;
  name: string;
  /** Human sentences: "Ridged cap, not smooth." Non-empty. */
  differences: string[];
}

/** Grasp spans within this many mm count as "the same size in the hand". */
const GRASP_SPAN_SIMILARITY_MM = 5;

/** Weight difference (as a fraction of the target) worth calling out. */
const WEIGHT_DELTA_FRACTION = 0.15;

function readable(s: string): string {
  return s.replace(/-/g, " ");
}

/**
 * Sentences describing what tells `cand` apart from `target`. Draws on the
 * candidate's own discriminators first, then falls back to structural deltas.
 * Never empty.
 */
function describeDifferences(target: Product, cand: Product): string[] {
  const out: string[] = [];
  const td = target.description;
  const cd = cand.description;

  // The candidate's own "how to tell it apart" line, when the author wrote one.
  if (cd.distinguishability) out.push(cd.distinguishability);

  // Tactile landmarks, when they actually differ.
  if (cd.tactileLandmarks && cd.tactileLandmarks !== td.tactileLandmarks) {
    out.push(`Tactile landmark: ${cd.tactileLandmarks}`);
  }

  // Opening mechanism.
  const to = target.a11y.openingMechanism.value;
  const co = cand.a11y.openingMechanism.value;
  if (co && to && co.type !== to.type) {
    out.push(`Opens with a ${readable(co.type)}, not a ${readable(to.type)}.`);
  } else if (co && !to) {
    out.push(
      `Opens with a ${readable(co.type)}; the original's opening is undocumented.`,
    );
  }

  // Grasp span.
  const ts = target.a11y.graspSpanMm.value;
  const cs = cand.a11y.graspSpanMm.value;
  if (ts !== null && cs !== null && Math.abs(cs - ts) >= 1) {
    const rel = cs > ts ? "wider" : "narrower";
    out.push(`Slightly ${rel} to hold — about ${cs} mm across versus ${ts} mm.`);
  }

  // Weight.
  const tw = target.a11y.weightG.value;
  const cw = cand.a11y.weightG.value;
  if (
    tw !== null &&
    cw !== null &&
    tw > 0 &&
    Math.abs(cw - tw) / tw >= WEIGHT_DELTA_FRACTION
  ) {
    const rel = cw > tw ? "heavier" : "lighter";
    out.push(`Noticeably ${rel} — about ${cw} g versus ${tw} g.`);
  }

  // Size reference prose, when distinct.
  if (cd.sizeReference && cd.sizeReference !== td.sizeReference) {
    out.push(cd.sizeReference);
  }

  // Price.
  if (cand.price !== target.price) {
    out.push(
      `Priced at ${cand.price.toFixed(2)} versus ${target.price.toFixed(2)}.`,
    );
  }

  if (out.length === 0) {
    out.push(
      "Same category and a very similar shape; no distinguishing features are documented.",
    );
  }
  return out;
}

/**
 * The same-category products most confusable with `target`, closest first.
 *
 * A pool product is a neighbour when it shares `target`'s `category` **and**
 * either its grasp span is within {@link GRASP_SPAN_SIMILARITY_MM} of the
 * target's or its `physicalForm` string is identical. Ids in `explicitIds` are
 * always included (they were asked for by name), ahead of the similarity-matched
 * ones. `target` is never in its own list. At most 4 are returned.
 *
 * Null grasp-span or opening claims are handled gracefully: a null span just
 * means similarity falls back to the `physicalForm` string.
 */
export function confusableNeighbours(
  target: Product,
  pool: Product[],
  explicitIds: string[] = [],
): NeighbourDiff[] {
  const explicit = new Set(explicitIds);
  const targetSpan = target.a11y.graspSpanMm.value;

  const seen = new Set<string>();
  const rows: { product: Product; delta: number; forced: boolean }[] = [];

  for (const p of pool) {
    if (p.id === target.id || seen.has(p.id)) continue;

    const forced = explicit.has(p.id);
    const span = p.a11y.graspSpanMm.value;
    const delta =
      targetSpan !== null && span !== null
        ? Math.abs(span - targetSpan)
        : Number.POSITIVE_INFINITY;

    const similar =
      p.category === target.category &&
      (delta <= GRASP_SPAN_SIMILARITY_MM ||
        p.description.physicalForm === target.description.physicalForm);

    if (!forced && !similar) continue;

    seen.add(p.id);
    rows.push({ product: p, delta, forced });
  }

  rows.sort((a, b) => {
    if (a.forced !== b.forced) return a.forced ? -1 : 1;
    if (a.delta === b.delta) return 0;
    return a.delta - b.delta;
  });

  return rows.slice(0, 4).map(({ product }) => ({
    productId: product.id,
    name: product.name,
    differences: describeDifferences(target, product),
  }));
}
