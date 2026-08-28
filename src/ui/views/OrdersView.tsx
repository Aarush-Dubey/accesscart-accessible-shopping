import { useState } from "react";
import type { ReturnReasonCode, ReturnResolution } from "../../types";
import { orderView } from "../../store/selectors";
import { useStore } from "../../store/StoreProvider";
import { formatPrice } from "../components/ProductCard";

export interface OrderCallbacks {
  onCancel: (orderId: string, productIds: string[] | null) => void;
  onReturn: (orderId: string, productIds: string[], resolution: ReturnResolution, reasonCode: ReturnReasonCode, note: string) => void;
}

export function OrdersView({ onCancel, onReturn }: OrderCallbacks) {
  const orders = useStore(orderView);
  const [returning, setReturning] = useState<string | null>(null);
  const [resolution, setResolution] = useState<ReturnResolution>("refund");
  const [reasonCode, setReasonCode] = useState<ReturnReasonCode>("wrong-fit");
  const [note, setNote] = useState("");

  return (
    <section aria-labelledby="orders-heading">
      <h1 id="orders-heading">Orders</h1>
      <p className="intro">Review what the assistant ordered, cancel what has not shipped, or request a return within the return window.</p>
      <div className="orders-list">
        {orders.map((order) => (
          <article key={order.id} className="order-card">
            <div className="order-header"><div><h2>{order.id}</h2><p className="muted">Placed {new Date(order.placedAt).toLocaleDateString()}</p></div><span className="order-status">{order.status}</span></div>
            <ul className="order-lines">{order.lines.map((line) => <li key={line.productId}><span>{line.qty} × {line.productId}</span><span>{formatPrice(line.unitPrice * line.qty)}</span><small>{line.reason}</small></li>)}</ul>
            <p className="order-total"><strong>Total {formatPrice(order.total)}</strong>{order.returns.length > 0 && ` · ${order.returns.length} return requested`}</p>
            <div className="action-row">
              {order.cancellable && <button type="button" className="button button-secondary" onClick={() => onCancel(order.id, null)}>Cancel order</button>}
              {order.returnEligible && <button type="button" className="button button-secondary" onClick={() => { setReturning(returning === order.id ? null : order.id); setNote(""); }}>Request a return</button>}
            </div>
            {returning === order.id && (
              <form className="return-form" onSubmit={(e) => { e.preventDefault(); onReturn(order.id, order.lines.map((line) => line.productId), resolution, reasonCode, note); setReturning(null); }}>
                <h3>Return all items in {order.id}</h3>
                <label>Resolution<select value={resolution} onChange={(e) => setResolution(e.target.value as ReturnResolution)}><option value="refund">Refund</option><option value="replacement">Replacement</option></select></label>
                <label>Reason<select value={reasonCode} onChange={(e) => setReasonCode(e.target.value as ReturnReasonCode)}>{(["could-not-operate", "wrong-fit", "damaged", "changed-mind"] as const).map((code) => <option key={code} value={code}>{code.replaceAll("-", " ")}</option>)}</select></label>
                <label>Note <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Optional detail" /></label>
                <div className="action-row"><button type="submit" className="button button-primary">Continue to confirmation</button><button type="button" className="button button-subtle" onClick={() => setReturning(null)}>Close</button></div>
              </form>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
