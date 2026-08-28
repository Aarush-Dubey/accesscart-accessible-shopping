/**
 * `ProductCard` — one product in the catalog grid (spec §9).
 *
 * The card is a `<li>` (the grid is a `<ul>`). There are no real image files in
 * the demo, so the `<img>` points at a neutral inline-SVG data URI — but it
 * always carries the product's real `imageAlt`, and `.product-photo-fallback`
 * holds the authored `physicalForm` so `imagery: "hidden"` swaps in words, never
 * an empty box (spec §5.3.1, §10).
 */
import type { FitState, Product } from "../../types";
import { useRoute } from "../nav";
import { FitBadge } from "./FitBadge";

/** Neutral 4×3 placeholder — the real information is in the `alt` text. */
export const PHOTO_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%274%27%20height%3D%273%27%3E%3Crect%20width%3D%274%27%20height%3D%273%27%20fill%3D%27%23d3d3d8%27%2F%3E%3C%2Fsvg%3E";

export function formatPrice(pounds: number): string {
  return `£${pounds.toFixed(2)}`;
}

export function ProductCard({
  product,
  fit,
}: {
  product: Product;
  fit: FitState;
}) {
  const { go } = useRoute();
  return (
    <li className="product-card">
      <img
        className="product-photo"
        src={PHOTO_PLACEHOLDER}
        alt={product.imageAlt}
      />
      <div className="product-photo-fallback" aria-hidden="true">
        {product.description.physicalForm}
      </div>
      <h3 className="product-card-name">{product.name}</h3>
      <p className="product-card-brand">{product.brand}</p>
      <p className="product-card-price">{formatPrice(product.price)}</p>
      <FitBadge fit={fit} />
      <button
        type="button"
        className="product-card-link"
        onClick={() => go("product", product.id)}
      >
        View details<span className="sr-only"> for {product.name}</span>
      </button>
    </li>
  );
}
