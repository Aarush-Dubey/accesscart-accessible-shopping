/**
 * `ProductCard` — one product in the catalog grid (spec §9).
 *
 * Product photography is category-based: the catalog's authored alt text and
 * accessibility fit data remain product-specific, while the external
 * photography adds a quick visual cue without pretending to be exact package
 * photography. The authored physical form remains the fallback for
 * `imagery: "hidden"` and for a failed image request (spec §5.3.1, §10).
 */
import { useState } from "react";
import type { Category, FitState, Product } from "../../types";
import { useRoute } from "../nav";
import { FitBadge } from "./FitBadge";

const IMAGE_BY_CATEGORY: Record<Category, readonly string[]> = {
  kitchen: [
    "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=85",
  ],
  household: [
    "https://images.pexels.com/photos/5217901/pexels-photo-5217901.jpeg?auto=compress&cs=tinysrgb&w=1200",
    "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
  ],
  "personal-care": [
    "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=85",
  ],
  pantry: [
    "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=900&q=85",
  ],
};

function imageForProduct(product: Product): string {
  const hash = [...product.id].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const options = IMAGE_BY_CATEGORY[product.category];
  return options[hash % options.length] ?? options[0] ?? "";
}

export function ProductImage({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="product-image-wrap">
      {!failed && (
        <img
          className="product-photo"
          src={imageForProduct(product)}
          alt={product.imageAlt}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
      <div className="product-photo-fallback" aria-hidden={!failed}>
        {product.description.physicalForm}
        {failed && <span className="sr-only">{product.imageAlt}</span>}
      </div>
    </div>
  );
}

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
      <ProductImage product={product} />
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
