/**
 * `ProductView` — the product-detail surface (spec §6.3, §7, §9, §10).
 *
 * Verdicts are computed live from the store profile and ordered with
 * `orderVerdicts(profile)` before they reach `VerdictTable`; the `FitBadge`
 * shows `aggregate` of that same list. `DescribePanel` carries the non-visual
 * description and neighbour diffs. No add-to-cart yet (Task 14/16).
 */
import { aggregate } from "../../engine/aggregate";
import { evaluate } from "../../engine/evaluate";
import { orderVerdicts } from "../../engine/emphasis";
import { productById } from "../../data/catalog";
import { useStore } from "../../store/StoreProvider";
import { useRoute } from "../nav";
import { DescribePanel } from "../components/DescribePanel";
import { FitBadge } from "../components/FitBadge";
import { VerdictTable } from "../components/VerdictTable";
import { PHOTO_PLACEHOLDER, formatPrice } from "../components/ProductCard";

export function ProductView({ productId, onAdd }: { productId: string; onAdd?: (productId: string) => void }) {
  const profile = useStore((s) => s.profile);
  const { go } = useRoute();
  const product = productById(productId);

  if (!product) {
    return (
      <section aria-labelledby="product-heading">
        <h1 id="product-heading">Product not found</h1>
        <p>No product matches &ldquo;{productId}&rdquo;.</p>
        <button type="button" onClick={() => go("catalog")}>
          Back to catalog
        </button>
      </section>
    );
  }

  const verdicts = orderVerdicts(evaluate(product, profile), profile);
  const fit = aggregate(verdicts);

  return (
    <section aria-labelledby="product-heading" className="product-detail">
      <h1 id="product-heading">{product.name}</h1>
      <p className="product-detail-brand">{product.brand}</p>
      <p className="product-detail-price">{formatPrice(product.price)}</p>

      <img
        className="product-photo"
        src={PHOTO_PLACEHOLDER}
        alt={product.imageAlt}
      />
      <div className="product-photo-fallback" aria-hidden="true">
        {product.description.physicalForm}
      </div>

      <FitBadge fit={fit} />

      <div className="action-row">
        <button type="button" className="button button-primary" onClick={() => onAdd?.(product.id)}>
          Add to cart
        </button>
        <span className="muted">You will review and confirm at checkout.</span>
      </div>

      <VerdictTable verdicts={verdicts} />

      <DescribePanel product={product} />

      <p>
        <button type="button" onClick={() => go("catalog")}>
          Back to catalog
        </button>
      </p>
    </section>
  );
}
