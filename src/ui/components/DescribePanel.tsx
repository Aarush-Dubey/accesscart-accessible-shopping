/**
 * `DescribePanel` — the "Describe this" surface on the product-detail view
 * (spec §7.0, §9, §10).
 *
 * A collapsed `<button aria-expanded>` toggling a region. On open it renders:
 *
 * 1. `described[]` — the product's free-prose description sentences, ordered by
 *    the SAME profile emphasis the `describe_product` tool uses: both call the
 *    shared `describedSentences` helper in `src/engine/describe.ts`, so the
 *    ordering cannot drift. `physicalForm` is always present and sits just
 *    behind the leading sentence.
 * 2. `neighbours[]` — a live `confusableNeighbours` diff against the whole
 *    catalog, each rendered as "Tell it apart from {name}: {differences}".
 *
 * A `depth: "basic"` product shows a note instead of confabulated detail.
 */
import { useId, useState } from "react";
import type { Product } from "../../types";
import { CATALOG } from "../../data/catalog";
import { describedSentences } from "../../engine/describe";
import { confusableNeighbours } from "../../engine/neighbours";
import { useStore } from "../../store/StoreProvider";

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
