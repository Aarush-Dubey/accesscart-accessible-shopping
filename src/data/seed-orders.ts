/**
 * Three seed orders that give the order-history / cancel / return flows
 * something real to act on from the first render.
 *
 * Relative to the demo date 2026-08-28:
 * - ord-1001 delivered ~10 days ago
 * - ord-1002 shipped ~3 days ago (cancel must refuse -> redirect to returns)
 * - ord-1003 preparing, placed today (cancel is allowed)
 *
 * Every line references a real catalog id; `total` is the sum of
 * `unitPrice * qty` across the lines.
 */
import type { Order } from "../types";

export const SEED_ORDERS: Order[] = [
  {
    id: "ord-1001",
    placedAt: "2026-08-18T10:00:00Z",
    status: "delivered",
    lines: [
      {
        productId: "pan-penne",
        qty: 2,
        unitPrice: 1.2,
        reason: "Store-cupboard staple; reordering the usual pasta.",
      },
      {
        productId: "kit-nonstick-pan",
        qty: 1,
        unitPrice: 18.0,
        reason: "Lightweight pan chosen after the cast-iron skillet proved too heavy to lift.",
      },
    ],
    total: 20.4,
    returns: [],
  },
  {
    id: "ord-1002",
    placedAt: "2026-08-25T10:00:00Z",
    status: "shipped",
    lines: [
      {
        productId: "hh-detergent-pods",
        qty: 1,
        unitPrice: 12.0,
        reason: "Pods replace the 5 L jug, which was too heavy and stiff to pour one-handed.",
      },
    ],
    total: 12.0,
    returns: [],
  },
  {
    id: "ord-1003",
    placedAt: "2026-08-28T09:00:00Z",
    status: "preparing",
    lines: [
      {
        productId: "pc-shampoo",
        qty: 1,
        unitPrice: 4.5,
        reason: "Everyday shampoo; the raised bars make it easy to tell from the conditioner by touch.",
      },
      {
        productId: "pan-pasta-sauce-easy",
        qty: 1,
        unitPrice: 3.0,
        reason: "Pull-tab sauce jar that opens without a strong grip.",
      },
    ],
    total: 7.5,
    returns: [],
  },
];
