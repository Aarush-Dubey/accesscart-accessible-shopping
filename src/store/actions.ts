/**
 * The store's action vocabulary and state shape.
 *
 * Both the UI and the WebMCP tools dispatch these actions and nothing else
 * mutates state (spec §8 — one state machine, two drivers). This module is pure
 * types plus two tiny deterministic helpers; it must not import `ui/`, `mcp/`,
 * `react`, or `react-dom`.
 */
import type {
  Capabilities,
  CapabilityKey,
  CartLine,
  DisplayMode,
  Order,
  Preferences,
  Profile,
  ReturnRecord,
} from "../types";
import { PERSONAS, DEFAULT_DISPLAY_MODE, PERSONA_DISPLAY } from "../data/personas";
import { SEED_ORDERS } from "../data/seed-orders";

export type Actor = "human" | "agent";

export type PersonaId = "ren" | "devi" | "sam";

/**
 * Partial profile update (controller ruling P2 — `DeepPartial` is undefined).
 * `capabilities` / `preferences` shallow-merge into the current profile;
 * `hardConstraints`, when present, replaces the array wholesale.
 */
export interface ProfilePatch {
  capabilities?: Partial<Capabilities>;
  preferences?: Partial<Preferences>;
  hardConstraints?: CapabilityKey[];
}

export type Action =
  | { type: "SELECT_PERSONA"; personaId: PersonaId; actor: Actor }
  | { type: "UPDATE_PROFILE"; patch: ProfilePatch; actor: Actor }
  | { type: "SET_DISPLAY_MODE"; patch: Partial<DisplayMode>; actor: Actor }
  | {
      type: "ADD_TO_CART";
      productId: string;
      qty: number;
      reason: string;
      actor: Actor;
    }
  | { type: "REMOVE_FROM_CART"; productId: string; actor: Actor }
  | { type: "CHECKOUT"; orderId: string; placedAt: string; actor: Actor }
  | {
      type: "CANCEL_ORDER";
      orderId: string;
      productIds: string[] | null;
      actor: Actor;
    }
  | { type: "REQUEST_RETURN"; orderId: string; record: ReturnRecord; actor: Actor }
  | { type: "UNDO"; entryId: string; actor: Actor };

export type ActionType = Action["type"];

/**
 * Pre-action snapshot of the slices an `UNDO` needs to restore. Stored on the
 * `ActivityEntry` it belongs to; only present when `undoable` is true.
 */
export interface UndoSnapshot {
  profile?: Profile;
  displayMode?: DisplayMode;
  cart?: CartLine[];
}

export interface ActivityEntry {
  id: string;
  at: string;
  actor: Actor;
  kind: ActionType;
  summary: string;
  undoable: boolean;
  /** Internal — consumed by the reducer's `UNDO` handler only. */
  undo?: UndoSnapshot;
}

export interface State {
  profile: Profile;
  displayMode: DisplayMode;
  cart: CartLine[];
  orders: Order[];
  activity: ActivityEntry[];
  /**
   * Fixed session clock for time-based eligibility (controller ruling P3).
   * Set once in `initialState()`; never mutated by any action.
   */
  now: string;
}

/** The demo date. */
export const INITIAL_NOW = "2026-08-28T12:00:00Z";

export function initialState(): State {
  return {
    profile: structuredClone(PERSONAS.ren),
    displayMode: { ...DEFAULT_DISPLAY_MODE, ...(PERSONA_DISPLAY.ren ?? {}) },
    cart: [],
    orders: structuredClone(SEED_ORDERS),
    activity: [],
    now: INITIAL_NOW,
  };
}

let idCounter = 0;

/** `prefix-N` with a module-level counter — deterministic within a session. */
export const newId = (prefix: string): string => `${prefix}-${++idCounter}`;
