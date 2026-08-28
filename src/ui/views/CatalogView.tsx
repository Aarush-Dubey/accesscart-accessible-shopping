/**
 * `CatalogView` — the catalog grid (spec §9).
 *
 * `catalogWithFit` is read through `useStore`, so an agent- or human-driven
 * persona change re-scores every card's `FitBadge` on the next render. The
 * category filter is a `<fieldset>` of checkboxes (all checked by default) and
 * filters client-side. The grid is a `<ul>`; each card is a `<li>`.
 */
import { useState } from "react";
import type { Category } from "../../types";
import { catalogWithFit } from "../../store/selectors";
import { useStore } from "../../store/StoreProvider";
import { ProductCard } from "../components/ProductCard";

const CATEGORIES: readonly Category[] = [
  "kitchen",
  "household",
  "personal-care",
  "pantry",
];

const CATEGORY_LABEL: Record<Category, string> = {
  kitchen: "Kitchen",
  household: "Household",
  "personal-care": "Personal care",
  pantry: "Pantry",
};

export function CatalogView() {
  const rows = useStore(catalogWithFit);
  const [active, setActive] = useState<ReadonlySet<Category>>(
    () => new Set(CATEGORIES),
  );

  const toggle = (category: Category): void => {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const visible = rows.filter((row) => active.has(row.product.category));

  return (
    <section aria-labelledby="catalog-heading">
      <h1 id="catalog-heading">Catalog</h1>

      <fieldset className="category-filter">
        <legend>Filter by category</legend>
        {CATEGORIES.map((category) => (
          <label key={category} className="category-filter-option">
            <input
              type="checkbox"
              checked={active.has(category)}
              onChange={() => toggle(category)}
            />
            {CATEGORY_LABEL[category]}
          </label>
        ))}
      </fieldset>

      <p className="catalog-count" role="status">
        Showing {visible.length} of {rows.length} products
      </p>

      <h2 className="sr-only">Products</h2>
      {visible.length === 0 ? (
        <p>No products match the selected categories.</p>
      ) : (
        <ul className="product-grid">
          {/* Card names are <h3>, one level below this heading (h1 → h2 → h3). */}
          {visible.map((row) => (
            <ProductCard
              key={row.product.id}
              product={row.product}
              fit={row.fit}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
