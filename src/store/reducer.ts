/**
 * The single source of truth for AccessCart.
 *
 * `reducer` is pure and immutable: it never mutates the input `state` or any of
 * its nested objects/arrays, and always returns a fresh `State`. Every non-`UNDO`
 * action appends exactly one `ActivityEntry` (spec §8 — the activity log is the
 * co-presence surface). This module must not import `ui/`, `mcp/`, `react`, or
 * `react-dom`.
 */
import type { Order, OrderLine } from "../types";
import { productById } from "../data/catalog";
import { PERSONAS, DEFAULT_DISPLAY_MODE, PERSONA_DISPLAY } from "../data/personas";
import {
  newId,
  type Action,
  type ActionType,
  type ActivityEntry,
  type State,
  type UndoSnapshot,
} from "./actions";

export { initialState, newId } from "./actions";
export type { State } from "./actions";

/** Only these action kinds can be reversed by `UNDO`. */
const UNDOABLE: ReadonlySet<ActionType> = new Set<ActionType>([
  "ADD_TO_CART",
  "SET_DISPLAY_MODE",
  "UPDATE_PROFILE",
  "SELECT_PERSONA",
]);

const lineTotal = (lines: OrderLine[]): number =>
  lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);

function apply(state: State, action: Action): State {
  switch (action.type) {
    case "SELECT_PERSONA": {
      // P1 — reset display mode from the default, then swap the profile.
      return {
        ...state,
        profile: structuredClone(PERSONAS[action.personaId]),
        displayMode: {
          ...DEFAULT_DISPLAY_MODE,
          ...(PERSONA_DISPLAY[action.personaId] ?? {}),
        },
      };
    }

    case "UPDATE_PROFILE": {
      // P2 — shallow-merge capabilities/preferences; replace hardConstraints.
      const { patch } = action;
      return {
        ...state,
        profile: {
          ...state.profile,
          capabilities: patch.capabilities
            ? { ...state.profile.capabilities, ...patch.capabilities }
            : state.profile.capabilities,
          preferences: patch.preferences
            ? { ...state.profile.preferences, ...patch.preferences }
            : state.profile.preferences,
          hardConstraints: patch.hardConstraints
            ? [...patch.hardConstraints]
            : state.profile.hardConstraints,
        },
      };
    }

    case "SET_DISPLAY_MODE":
      return {
        ...state,
        displayMode: { ...state.displayMode, ...action.patch },
      };

    case "ADD_TO_CART": {
      const has = state.cart.some((l) => l.productId === action.productId);
      const cart = has
        ? state.cart.map((l) =>
            l.productId === action.productId
              ? { ...l, qty: l.qty + action.qty, reason: action.reason }
              : l,
          )
        : [
            ...state.cart,
            {
              productId: action.productId,
              qty: action.qty,
              reason: action.reason,
            },
          ];
      return { ...state, cart };
    }

    case "REMOVE_FROM_CART":
      return {
        ...state,
        cart: state.cart.filter((l) => l.productId !== action.productId),
      };

    case "CHECKOUT": {
      const lines: OrderLine[] = state.cart.map((l) => ({
        productId: l.productId,
        qty: l.qty,
        unitPrice: productById(l.productId)?.price ?? 0,
        reason: l.reason,
      }));
      const order: Order = {
        id: action.orderId,
        placedAt: action.placedAt,
        status: "placed",
        lines,
        total: lineTotal(lines),
        returns: [],
      };
      return { ...state, orders: [...state.orders, order], cart: [] };
    }

    case "CANCEL_ORDER": {
      const { orderId, productIds } = action;
      return {
        ...state,
        orders: state.orders.map((o) => {
          if (o.id !== orderId) return o;
          if (productIds === null)
            return { ...o, status: "cancelled" as const };
          const lines = o.lines.filter(
            (l) => !productIds.includes(l.productId),
          );
          return { ...o, lines, total: lineTotal(lines) };
        }),
      };
    }

    case "REQUEST_RETURN": {
      const { orderId, record } = action;
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === orderId ? { ...o, returns: [...o.returns, record] } : o,
        ),
      };
    }

    case "UNDO":
      // Handled in `reducer` before `apply` is called.
      return state;
  }
}

function undoSnapshotFor(state: State, type: ActionType): UndoSnapshot | undefined {
  switch (type) {
    case "ADD_TO_CART":
      return { cart: state.cart };
    case "SET_DISPLAY_MODE":
      return { displayMode: state.displayMode };
    case "UPDATE_PROFILE":
      return { profile: state.profile };
    case "SELECT_PERSONA":
      return { profile: state.profile, displayMode: state.displayMode };
    default:
      return undefined;
  }
}

function summarize(state: State, action: Action): string {
  switch (action.type) {
    case "SELECT_PERSONA":
      return `Switched to ${PERSONAS[action.personaId].label}`;
    case "UPDATE_PROFILE":
      return "Updated capability profile";
    case "SET_DISPLAY_MODE": {
      const axes = Object.keys(action.patch);
      return `Changed display settings (${axes.join(", ") || "no-op"})`;
    }
    case "ADD_TO_CART": {
      const name = productById(action.productId)?.name ?? action.productId;
      return `Added ${action.qty} × ${name} to the cart`;
    }
    case "REMOVE_FROM_CART": {
      const name = productById(action.productId)?.name ?? action.productId;
      return `Removed ${name} from the cart`;
    }
    case "CHECKOUT":
      return `Placed order ${action.orderId} (${state.cart.length} line${
        state.cart.length === 1 ? "" : "s"
      })`;
    case "CANCEL_ORDER":
      return action.productIds === null
        ? `Cancelled order ${action.orderId}`
        : `Removed ${action.productIds.length} item(s) from order ${action.orderId}`;
    case "REQUEST_RETURN":
      return `Requested a ${action.record.resolution} for order ${action.orderId}`;
    case "UNDO":
      return "Undo";
  }
}

function applyUndo(state: State, entryId: string): State {
  const entry = state.activity.find((e) => e.id === entryId);
  if (!entry || !entry.undoable || !entry.undo) return state;
  const { profile, displayMode, cart } = entry.undo;
  return {
    ...state,
    ...(profile ? { profile } : {}),
    ...(displayMode ? { displayMode } : {}),
    ...(cart ? { cart } : {}),
  };
}

export function reducer(state: State, action: Action): State {
  if (action.type === "UNDO") return applyUndo(state, action.entryId);

  const next = apply(state, action);
  const entry: ActivityEntry = {
    id: newId("act"),
    at: state.now,
    actor: action.actor,
    kind: action.type,
    summary: summarize(state, action),
    undoable: UNDOABLE.has(action.type),
    undo: undoSnapshotFor(state, action.type),
  };
  return { ...next, activity: [...next.activity, entry] };
}
