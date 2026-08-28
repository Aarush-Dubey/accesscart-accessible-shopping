import { cartWithFit, budgetStatus } from "../../store/selectors";
import { useDispatch, useStore } from "../../store/StoreProvider";
import { FitBadge } from "../components/FitBadge";
import { formatPrice } from "../components/ProductCard";
import { useRoute } from "../nav";

export function CartView({ onCheckout }: { onCheckout: () => void }) {
  const rows = useStore(cartWithFit);
  const budget = useStore(budgetStatus);
  const dispatch = useDispatch();
  const { go } = useRoute();

  return (
    <section aria-labelledby="cart-heading">
      <h1 id="cart-heading">Your cart</h1>
      {rows.length === 0 ? (
        <div className="empty-state">
          <p>Your cart is empty.</p>
          <button type="button" className="button button-primary" onClick={() => go("catalog")}>
            Browse the catalog
          </button>
        </div>
      ) : (
        <>
          <div className={`summary-card${budget.over ? " summary-warning" : ""}`} role="status">
            <div>
              <span className="summary-label">Cart total</span>
              <strong>{formatPrice(budget.total)}</strong>
            </div>
            <p>
              {budget.ceiling === null
                ? "No budget ceiling set."
                : budget.over
                  ? `This is ${formatPrice(budget.total - budget.ceiling)} over your ${formatPrice(budget.ceiling)} ceiling.`
                  : `Within your ${formatPrice(budget.ceiling)} budget.`}
            </p>
          </div>
          <ul className="cart-list">
            {rows.map((row) => {
              const concern = row.verdicts.find((v) => v.status !== "pass");
              return (
                <li key={row.product.id} className="cart-row">
                  <div className="cart-row-main">
                    <button type="button" className="text-button" onClick={() => go("product", row.product.id)}>
                      {row.product.name}
                    </button>
                    <p className="muted">{row.line.qty} × {formatPrice(row.product.price)} · {formatPrice(row.product.price * row.line.qty)}</p>
                    <p className="cart-reason"><strong>Why it is here:</strong> {row.line.reason}</p>
                    {concern && <p className="concern"><strong>Fit note:</strong> {concern.reason}</p>}
                  </div>
                  <div className="cart-row-actions">
                    <FitBadge fit={row.fit} />
                    <button
                      type="button"
                      className="button button-subtle"
                      onClick={() => dispatch({ type: "REMOVE_FROM_CART", productId: row.product.id, actor: "human" })}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="action-row">
            <button type="button" className="button button-primary" onClick={onCheckout}>
              Check out
            </button>
            <button type="button" className="button button-secondary" onClick={() => go("catalog")}>
              Continue shopping
            </button>
          </div>
        </>
      )}
    </section>
  );
}
