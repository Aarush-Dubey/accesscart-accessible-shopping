/**
 * Cart tools (spec §7, rows 7-8).
 *
 * `add_to_cart` is a reversible write that becomes *gated* when the product is
 * `blocked` for the active profile (spec §8.1): it returns `needs_confirmation`
 * without mutating, and only dispatches once the human confirms — either by the
 * agent re-calling with `{ confirm: true }` or by the confirm-registry promise
 * resolving `true` from the UI.
 *
 * `review_cart` is a read-only audit: per-line fit, total vs. budget, allergen
 * conflicts, and claims a hard rule for this profile can't verify.
 */
import type { RuleId } from "../../types";
import { productById } from "../../data/catalog";
import { evaluate } from "../../engine/evaluate";
import { aggregate } from "../../engine/aggregate";
import {
  budgetStatus,
  cartTotal,
  cartWithFit,
} from "../../store/selectors";
import { ok, refused, needsConfirmation } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

/** The `a11y` claim key each rule reads — used to name an unverified claim. */
const RULE_ATTRIBUTE: Partial<Record<RuleId, string>> = {
  "grip-torque": "openingMechanism",
  "grasp-span": "graspSpanMm",
  "one-handed": "openingMechanism",
  "lift-weight": "weightG",
  contrast: "textContrastRatio",
  tactile: "tactileMarkings",
  "screen-reader": "screenReaderTested",
  "tremor-controls": "controlType",
};

interface AddToCartInput {
  productId?: unknown;
  qty?: unknown;
  reason?: unknown;
  confirm?: unknown;
}

export function cartTools(deps: ToolDeps): ToolDef[] {
  const add_to_cart: ToolDef = {
    name: "add_to_cart",
    description:
      "Add a product to the shopper's cart. Every add requires a non-empty `reason` recorded on the line so the shopper can later see why it is there. Refuses an unknown product, a blank reason, a quantity below 1, or a quantity beyond available stock. If the product is blocked for the shopper's capability profile, nothing is added: the tool returns needs_confirmation and only adds the item once the shopper confirms.",
    inputSchema: {
      type: "object",
      properties: {
        productId: { type: "string", description: "Catalog product id." },
        qty: { type: "number", description: "Whole number of units, at least 1." },
        reason: {
          type: "string",
          description: "Why this item is being added — recorded on the cart line.",
        },
        confirm: {
          type: "boolean",
          description:
            "Set true to add a product that is blocked for this profile after the shopper has confirmed.",
        },
      },
      required: ["productId", "qty", "reason"],
      additionalProperties: false,
    },
    execute: async (input) => {
      const { productId, qty, reason, confirm } = (input ?? {}) as AddToCartInput;

      const id = typeof productId === "string" ? productId : "";
      const product = productById(id);
      if (!product) return refused(`No product with id "${String(productId)}".`);

      const reasonText = typeof reason === "string" ? reason.trim() : "";
      if (!reasonText) {
        return refused("`reason` is required — say why this item is being added.");
      }

      const quantity = typeof qty === "number" ? qty : NaN;
      if (!Number.isInteger(quantity) || quantity < 1) {
        return refused("`qty` must be a whole number of at least 1.");
      }
      if (product.stock < quantity) {
        return refused(
          `Only ${product.stock} × ${product.name} in stock; you asked for ${quantity}.`,
        );
      }

      const profile = deps.getState().profile;
      const verdicts = evaluate(product, profile);
      const fit = aggregate(verdicts);

      const action = {
        type: "ADD_TO_CART" as const,
        productId: product.id,
        qty: quantity,
        reason: reasonText,
        actor: "agent" as const,
      };

      if (fit === "blocked") {
        const lead = verdicts.find(
          (v) => v.severity === "hard" && v.status === "fail",
        );
        const detail = `Add ${quantity} × ${product.name} anyway? It is blocked for ${profile.label}${
          lead ? `: ${lead.reason}` : "."
        }`;

        if (confirm !== true) {
          const { pendingId, promise } = deps.confirm.create(
            "add_to_cart",
            detail,
          );
          void promise.then((confirmed) => {
            if (confirmed) deps.dispatch(action);
          });
          return needsConfirmation(pendingId, detail);
        }

        // `{ confirm: true }` re-call: settle the pending this handshake created
        // so it can't linger as a phantom dialog and dispatch a second time.
        for (const entry of deps.confirm.list()) {
          if (entry.toolName === "add_to_cart" && entry.detail === detail) {
            deps.confirm.reject(entry.id);
          }
        }
      }

      deps.dispatch(action);
      return ok(
        `Added ${quantity} × ${product.name}. Reason: ${reasonText}.`,
        { productId: product.id, qty: quantity, fit },
      );
    },
  };

  const review_cart: ToolDef = {
    name: "review_cart",
    description:
      "Audit the current cart against the shopper's profile: every line with its fit state and top concern, the running total versus the budget ceiling, any allergen conflicts spelled out as sentences, and any product attribute a hard rule for this profile cannot verify because the data is missing. Read-only — changes nothing.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: async () => {
      const state = deps.getState();
      const rows = cartWithFit(state);
      const avoid = state.profile.preferences.avoidAllergens;

      const lines = rows.map((r) => {
        const concern = r.verdicts.find(
          (v) => v.status === "fail" || v.status === "unknown",
        );
        return {
          productId: r.product.id,
          name: r.product.name,
          qty: r.line.qty,
          fit: r.fit,
          topConcern: concern ? concern.reason : null,
        };
      });

      const allergenConflicts: string[] = [];
      const unverifiedClaims: { productId: string; attribute: string }[] = [];
      const seenClaim = new Set<string>();
      for (const r of rows) {
        const hits = r.product.allergens.filter((a) => avoid.includes(a));
        if (hits.length) {
          allergenConflicts.push(
            `${r.product.name} contains ${hits.join(", ")}, which you asked to avoid.`,
          );
        }
        for (const v of r.verdicts) {
          if (v.severity === "hard" && v.status === "unknown") {
            const attribute = RULE_ATTRIBUTE[v.ruleId] ?? v.ruleId;
            const key = `${r.product.id}|${attribute}`;
            if (seenClaim.has(key)) continue;
            seenClaim.add(key);
            unverifiedClaims.push({ productId: r.product.id, attribute });
          }
        }
      }

      const total = cartTotal(state);
      const budget = budgetStatus(state);
      const summary =
        rows.length === 0
          ? "The cart is empty."
          : `${rows.length} line${rows.length === 1 ? "" : "s"}, £${total.toFixed(2)}${
              budget.over ? ` — over the £${budget.ceiling} budget` : ""
            }. ${allergenConflicts.length} allergen conflict${
              allergenConflicts.length === 1 ? "" : "s"
            }, ${unverifiedClaims.length} unverified claim${
              unverifiedClaims.length === 1 ? "" : "s"
            }.`;

      return ok(summary, {
        lines,
        total,
        budget,
        allergenConflicts,
        unverifiedClaims,
      });
    },
  };

  return [add_to_cart, review_cart];
}
