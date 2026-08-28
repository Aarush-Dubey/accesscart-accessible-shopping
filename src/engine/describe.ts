/**
 * Shared description-ordering (spec §7.0, §6.3).
 *
 * `describedSentences` sequences a product's free-prose description fields by the
 * same `emphasisOrder(profile)` ranking every other read tool uses, and keeps
 * `physicalForm` (always present) just behind the leading sentence. Both the
 * `describe_product` tool and the UI's `DescribePanel` consume this one function
 * so the "the whole system speaks to your profile" contract cannot drift.
 *
 * This module is pure: it imports only from `../types` and `./emphasis`.
 */
import type { Product, ProductDescription, Profile } from "../types";
import type { EmphasisTopic } from "./emphasis";
import { emphasisOrder } from "./emphasis";

/**
 * Emphasis topic → the free-prose description field it maps to. Topics with no
 * prose field of their own (the rule ids) are absent and simply skipped.
 */
const DESCRIPTION_FIELD: Partial<
  Record<EmphasisTopic, (d: ProductDescription) => string | undefined>
> = {
  operation: (d) => d.operation,
  "tactile-landmarks": (d) => d.tactileLandmarks,
  "visual-appearance": (d) => d.visualAppearance,
  size: (d) => d.sizeReference,
  "contrast-note": (d) => d.colorContrastNote,
};

/**
 * The product's description sentences, ordered for `profile`. `physicalForm` is
 * always included, right behind the leading sentence (or first, when nothing
 * else was surfaced). Sentences are de-duplicated.
 */
export function describedSentences(
  product: Product,
  profile: Profile,
): string[] {
  const order = emphasisOrder(profile);
  const described: string[] = [];
  const seen = new Set<string>();
  for (const topic of order) {
    const read = DESCRIPTION_FIELD[topic];
    if (!read) continue;
    const sentence = read(product.description);
    if (sentence && !seen.has(sentence)) {
      seen.add(sentence);
      described.push(sentence);
    }
  }
  if (!seen.has(product.description.physicalForm)) {
    described.splice(
      Math.min(1, described.length),
      0,
      product.description.physicalForm,
    );
  }
  return described;
}
