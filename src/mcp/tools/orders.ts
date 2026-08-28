/**
 * Order tools (spec §7, rows 9-12).
 *
 * `checkout`, `cancel_order`, and `request_return` are all *gated* (spec §8.1,
 * controller ruling C6): they validate, then **block** on a human confirmation —
 * `execute` awaits `deps.confirm.create(...).promise` and does not return until
 * the shopper clicks Confirm or Cancel in the UI. The agent has no way to
 * confirm on its own — there is no `confirm` input. On Confirm the action
 * dispatches and `ok` is returned; on Cancel (or `clearAll`) nothing mutates and
 * the tool returns `refused("Cancelled by the shopper.")`. `list_orders` is a
 * read-only view.
 *
 * §7.1 scripted beat: cancelling a shipped/delivered order refuses (before any
 * pending is created) and points at `request_return`. §7.2: a `replacement`
 * return runs the fit engine so the shopper is not offered the same trap twice.
 */
import type {
  Order,
  OrderLine,
  ReturnReasonCode,
  ReturnRecord,
  ReturnResolution,
} from "../../types";
import { CATALOG, productById } from "../../data/catalog";
import { findAlternatives } from "../../engine/alternatives";
import { newId } from "../../store/actions";
import type { Action } from "../../store/actions";
import { cartTotal, orderView } from "../../store/selectors";
import { ok, refused } from "../respond";
import type { ToolResponse } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

const RESOLUTIONS: readonly ReturnResolution[] = ["refund", "replacement"];
const REASON_CODES: readonly ReturnReasonCode[] = [
  "could-not-operate",
  "wrong-fit",
  "damaged",
  "changed-mind",
];

const sumLines = (lines: OrderLine[]): number =>
  lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);

interface ListOrdersInput {
  status?: unknown;
}
interface CancelOrderInput {
  orderId?: unknown;
  productIds?: unknown;
}
interface RequestReturnInput {
  orderId?: unknown;
  productIds?: unknown;
  resolution?: unknown;
  reasonCode?: unknown;
  note?: unknown;
}

export function orderTools(deps: ToolDeps): ToolDef[] {
  /**
   * Shared gated shape (C6): open a pending confirmation and await the human.
   * `makeAction` is a thunk so ids (`newId`) are only minted after the shopper
   * confirms — nothing is burned on cancel. `buildOk` receives the dispatched
   * action so the response reports exactly what was written.
   */
  const gate = async <A extends Action>(
    toolName: string,
    detail: string,
    makeAction: () => A,
    buildOk: (action: A) => ToolResponse,
  ): Promise<ToolResponse> => {
    const { promise } = deps.confirm.create(toolName, detail);
    const confirmed = await promise;
    if (!confirmed) return refused("Cancelled by the shopper.");
    const action = makeAction();
    deps.dispatch(action);
    return buildOk(action);
  };

  const checkout: ToolDef = {
    name: "checkout",
    description:
      "Place an order for everything in the cart, then clear it. Refuses an empty cart. The shopper must approve in the app: this call blocks until they confirm or cancel, then returns the placed order (with id and total) or a refusal. The agent cannot approve on its own.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => {
      const state = deps.getState();
      if (state.cart.length === 0) {
        return refused("The cart is empty — nothing to check out.");
      }

      const total = cartTotal(state);
      const n = state.cart.length;
      const detail = `Place order for £${total.toFixed(2)} (${n} item${
        n === 1 ? "" : "s"
      })?`;

      return gate(
        "checkout",
        detail,
        () => ({
          type: "CHECKOUT" as const,
          orderId: newId("ord"),
          placedAt: deps.getState().now,
          actor: "agent" as const,
        }),
        (action) =>
          ok(`Order placed: £${total.toFixed(2)}.`, {
            orderId: action.orderId,
            total,
          }),
      );
    },
  };

  const list_orders: ToolDef = {
    name: "list_orders",
    description:
      "List the shopper's orders, newest data included: every line, the order status, whether it can still be cancelled, whether it is within the return window, and any returns already requested. Optionally filter to a single status. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["placed", "preparing", "shipped", "delivered", "cancelled"],
          description: "Keep only orders with this status.",
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { status } = (input ?? {}) as ListOrdersInput;
      const wanted = typeof status === "string" ? status : null;
      const orders = orderView(deps.getState()).filter(
        (o) => wanted === null || o.status === wanted,
      );
      return ok(
        `${orders.length} order${orders.length === 1 ? "" : "s"}${
          wanted ? ` with status "${wanted}"` : ""
        }.`,
        { orders },
      );
    },
  };

  const cancel_order: ToolDef = {
    name: "cancel_order",
    description:
      "Cancel a whole order or specific items, before it ships. Refuses if the order has already shipped or been delivered — use request_return for those. Refuses an order that is already cancelled. The shopper must approve in the app: this call blocks until they confirm or cancel, then reports the refund amount or a refusal. The agent cannot approve on its own.",
    inputSchema: {
      type: "object",
      properties: {
        orderId: { type: "string", description: "Id of the order to cancel." },
        productIds: {
          type: "array",
          items: { type: "string" },
          description:
            "Product ids to remove from the order. Omit to cancel the whole order.",
        },
      },
      required: ["orderId"],
      additionalProperties: false,
    },
    execute: async (input) => {
      const { orderId, productIds } = (input ?? {}) as CancelOrderInput;
      const id = typeof orderId === "string" ? orderId : "";
      const order: Order | undefined = deps
        .getState()
        .orders.find((o) => o.id === id);
      if (!order) return refused(`No order with id "${String(orderId)}".`);

      if (order.status === "shipped") {
        return refused(
          "This order has already shipped. Try request_return instead.",
        );
      }
      if (order.status === "delivered") {
        return refused(
          "This order has already shipped or been delivered. Try request_return instead.",
        );
      }
      if (order.status === "cancelled") {
        return refused("This order is already cancelled.");
      }

      const ids =
        Array.isArray(productIds) && productIds.every((p) => typeof p === "string")
          ? (productIds as string[])
          : null;
      if (ids && ids.length > 0) {
        const inOrder = new Set(order.lines.map((l) => l.productId));
        const missing = ids.filter((p) => !inOrder.has(p));
        if (missing.length) {
          return refused(
            `Order ${order.id} has no line for ${missing.join(", ")}.`,
          );
        }
      }

      const partial = ids !== null && ids.length > 0;
      const cancelledLines = partial
        ? order.lines.filter((l) => ids!.includes(l.productId))
        : order.lines;
      const refundAmount = sumLines(cancelledLines);
      const cancelIds: string[] | null = partial ? ids : null;

      const detail = partial
        ? `Cancel ${ids!.length} item${ids!.length === 1 ? "" : "s"} from order ${
            order.id
          } (£${refundAmount.toFixed(2)} refund)?`
        : `Cancel order ${order.id} entirely (£${refundAmount.toFixed(2)} refund)?`;

      return gate(
        "cancel_order",
        detail,
        () => ({
          type: "CANCEL_ORDER" as const,
          orderId: order.id,
          productIds: cancelIds,
          actor: "agent" as const,
        }),
        () =>
          ok(
            partial
              ? `Removed ${ids!.length} item${
                  ids!.length === 1 ? "" : "s"
                } from order ${order.id}. Refund: £${refundAmount.toFixed(2)}.`
              : `Cancelled order ${order.id}. Refund: £${refundAmount.toFixed(2)}.`,
            { orderId: order.id, refundAmount },
          ),
      );
    },
  };

  const request_return: ToolDef = {
    name: "request_return",
    description:
      "Request a return on a delivered (within 30 days) or shipped order. Refuses an unknown or return-ineligible order, or product ids not on the order. A refund return computes the amount from the returned lines; a replacement return runs the fit engine to propose an accessible alternative that does not repeat the failure, and refuses if none is in stock. The shopper must approve in the app: this call blocks until they confirm or cancel. The agent cannot approve on its own.",
    inputSchema: {
      type: "object",
      properties: {
        orderId: { type: "string", description: "Id of the order to return from." },
        productIds: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          description: "Product ids from the order to return.",
        },
        resolution: {
          type: "string",
          enum: ["refund", "replacement"],
          description: "Whether the shopper wants money back or a replacement item.",
        },
        reasonCode: {
          type: "string",
          enum: ["could-not-operate", "wrong-fit", "damaged", "changed-mind"],
          description: "Why the item is coming back.",
        },
        note: { type: "string", description: "Optional free-text detail." },
      },
      required: ["orderId", "productIds", "resolution", "reasonCode"],
      additionalProperties: false,
    },
    execute: async (input) => {
      const { orderId, productIds, resolution, reasonCode, note } =
        (input ?? {}) as RequestReturnInput;

      const id = typeof orderId === "string" ? orderId : "";
      const view = orderView(deps.getState()).find((o) => o.id === id);
      if (!view) return refused(`No order with id "${String(orderId)}".`);
      if (!view.returnEligible) {
        return refused(
          `Order ${view.id} is not eligible for a return (status "${view.status}").`,
        );
      }

      if (
        !Array.isArray(productIds) ||
        productIds.length === 0 ||
        !productIds.every((p) => typeof p === "string")
      ) {
        return refused("`productIds` must be a non-empty array of product ids.");
      }
      const ids = productIds as string[];
      const inOrder = new Set(view.lines.map((l) => l.productId));
      const missing = ids.filter((p) => !inOrder.has(p));
      if (missing.length) {
        return refused(`Order ${view.id} has no line for ${missing.join(", ")}.`);
      }

      if (!RESOLUTIONS.includes(resolution as ReturnResolution)) {
        return refused('`resolution` must be "refund" or "replacement".');
      }
      if (!REASON_CODES.includes(reasonCode as ReturnReasonCode)) {
        return refused(
          `\`reasonCode\` must be one of ${REASON_CODES.join(", ")}.`,
        );
      }
      const res = resolution as ReturnResolution;
      const matched = view.lines.filter((l) => ids.includes(l.productId));

      let refundAmount: number | null = null;
      let replacementProductId: string | null = null;
      if (res === "refund") {
        refundAmount = sumLines(matched);
      } else {
        const first = productById(ids[0] ?? "");
        if (!first) return refused(`No product with id "${String(ids[0])}".`);
        const alt = findAlternatives(
          first,
          deps.getState().profile,
          CATALOG,
          [],
        )[0];
        if (!alt) {
          return refused(
            "No accessible replacement in stock; a refund is available.",
          );
        }
        replacementProductId = alt.product.id;
      }

      const noteText = typeof note === "string" ? note : "";

      const detail =
        res === "refund"
          ? `Request a £${(refundAmount ?? 0).toFixed(2)} refund on order ${
              view.id
            }?`
          : `Request a replacement (${
              productById(replacementProductId ?? "")?.name ?? replacementProductId
            }) on order ${view.id}?`;

      return gate(
        "request_return",
        detail,
        () => ({
          type: "REQUEST_RETURN" as const,
          orderId: view.id,
          record: {
            id: newId("ret"),
            lineProductIds: ids,
            resolution: res,
            reasonCode: reasonCode as ReturnReasonCode,
            note: noteText,
            refundAmount,
            replacementProductId,
            createdAt: deps.getState().now,
          } satisfies ReturnRecord,
          actor: "agent" as const,
        }),
        (action) =>
          ok(
            res === "refund"
              ? `Return filed: £${(refundAmount ?? 0).toFixed(2)} refund on order ${
                  view.id
                }.`
              : `Return filed: replacement ${
                  productById(replacementProductId ?? "")?.name ??
                  replacementProductId
                } on order ${view.id}.`,
            { record: action.record },
          ),
      );
    },
  };

  return [checkout, list_orders, cancel_order, request_return];
}
