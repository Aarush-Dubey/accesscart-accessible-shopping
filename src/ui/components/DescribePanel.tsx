/**
 * `DescribePanel` — the "Describe this" surface on the product-detail view
 * (spec §7.0, §9, §10).
 *
 * A collapsed `<button aria-expanded>` toggling a region. On open it renders:
 *
 * 1. `described[]` — the product's free-prose description sentences, ordered by
 *    the SAME profile emphasis the `describe_product` tool uses. That tool keeps
 *    its field-ordering logic inline (`src/mcp/tools/describe.ts`) and the UI
 *    import boundary forbids `ui/ -> mcp/`, so the ordering is replicated here
 *    against the shared `emphasisOrder(profile)` primitive. `physicalForm` is
 *    always present and sits just behind the leading sentence.
 * 2. `neighbours[]` — a live `confusableNeighbours` diff against the whole
 *    catalog, each rendered as "Tell it apart from {name}: {differences}".
 *
 * A `depth: "basic"` product shows a note instead of confabulated detail.
 */
import { useId, useState } from "react";
import type { EmphasisTopic } from "../../engine/emphasis";
import type { Product, ProductDescription, Profile } from "../../types";
import { CATALOG } from "../../data/catalog";
import { emphasisOrder } from "../../engine/emphasis";
import { confusableNeighbours } from "../../engine/neighbours";
import { useStore } from "../../store/StoreProvider";

/** Emphasis topic -> the prose field it maps to. Rule-id topics have no prose
 * field of their own and are simply skipped. Mirrors `describe.ts`. */
const DESCRIPTION_FIELD: Partial<
  Record<EmphasisTopic, (d: ProductDescription) => string | undefined>
> = {
  operation: (d) => d.operation,
  "tactile-landmarks": (d) => d.tactileLandmarks,
  "visual-appearance": (d) => d.visualAppearance,
  size: (d) => d.sizeReference,
  "contrast-note": (d) => d.colorContrastNote,
};

/** The `described[]` list, ordered exactly as `describe_product` orders it. */
export function describedSentences(product: Product, profile: Profile): string[] {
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

export function DescribePanel({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  const profile = useStore((s) => s.profile);

  const described = describedSentences(product, profile);
  const neighbours = confusableNeighbours(product, CATALOG);

  return (
    <section className="describe-panel">
      <button
        type="button"
        className="describe-toggle"
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen((o) => !o)}
      >
        Describe this product without the picture
      </button>
      <div id={regionId} hidden={!open} className="describe-body">
        {open && (
          <>
            {product.description.depth === "basic" && (
              <p className="describe-note">
                Only a basic description is available for this product.
              </p>
            )}
            <ol className="describe-sentences">
              {described.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ol>
            {neighbours.length > 0 && (
              <>
                <h2>Telling it apart from similar products</h2>
                <ul className="describe-neighbours">
                  {neighbours.map((n) => (
                    <li key={n.productId}>
                      Tell it apart from {n.name}: {n.differences.join(" ")}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
