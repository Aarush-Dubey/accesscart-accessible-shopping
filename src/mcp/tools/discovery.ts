/**
 * Discovery tools (spec §7, rows 3-6). Thin adapters: every result is pre-scored
 * against the active profile by the fit engine, and profile emphasis
 * (`emphasisOrder`) decides ordering and which attribute each surface leads with.
 *
 * Spec §6.3 constraint: emphasis reorders and selects, it never omits a `fail`
 * or changes a fit state.
 */
import type { FitState, Product, RuleId, Verdict } from "../../types";
import { CATALOG, productById } from "../../data/catalog";
import { evaluate } from "../../engine/evaluate";
import { aggregate } from "../../engine/aggregate";
import { emphasisOrder, orderVerdicts } from "../../engine/emphasis";
import type { EmphasisTopic } from "../../engine/emphasis";
import { findAlternatives } from "../../engine/alternatives";
import { catalogWithFit } from "../../store/selectors";
import { ok, refused } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

const FIT_RANK: Record<FitState, number> = {
  good: 0,
  caution: 1,
  unverified: 2,
  blocked: 3,
};

const RULE_IDS: readonly RuleId[] = [
  "grip-torque",
  "grasp-span",
  "one-handed",
  "lift-weight",
  "contrast",
  "tactile",
  "screen-reader",
  "tremor-controls",
  "allergens",
  "budget",
];
const RULE_ID_SET: ReadonlySet<string> = new Set<string>(RULE_IDS);

function num(value: number | null | undefined, unit: string): string | undefined {
  return value == null ? undefined : `${value} ${unit}`;
}
function triBool(value: boolean | null | undefined): string | undefined {
  if (value == null) return undefined;
  return value ? "yes" : "no";
}

/** A comparable, human-readable cell value per emphasis topic, or `undefined`
 * when the product simply has no data for that dimension. */
const DIMENSION_VALUE: Record<EmphasisTopic, (p: Product) => string | undefined> = {
  "grip-torque": (p) =>
    num(p.a11y.openingMechanism.value?.requiredTorqueNm ?? null, "Nm"),
  "grasp-span": (p) => num(p.a11y.graspSpanMm.value, "mm"),
  "one-handed": (p) => triBool(p.a11y.openingMechanism.value?.oneHandedOperable ?? null),
  "lift-weight": (p) => num(p.a11y.weightG.value, "g"),
  contrast: (p) =>
    p.a11y.textContrastRatio.value == null
      ? undefined
      : `${p.a11y.textContrastRatio.value}:1`,
  tactile: (p) => triBool(p.a11y.tactileMarkings.value),
  "screen-reader": (p) =>
    p.a11y.screenReaderTested.value == null
      ? undefined
      : p.a11y.screenReaderTested.value
        ? "tested"
        : "not tested",
  "tremor-controls": (p) => p.a11y.controlType.value ?? undefined,
  allergens: (p) => (p.allergens.length ? p.allergens.join(", ") : "none"),
  budget: (p) => `$${p.price.toFixed(2)}`,
  operation: (p) => p.description.operation,
  "tactile-landmarks": (p) => p.description.tactileLandmarks,
  "visual-appearance": (p) => p.description.visualAppearance,
  size: (p) => p.description.sizeReference,
  "contrast-note": (p) => p.description.colorContrastNote,
};

/** The single most relevant one-liner for a product, per this profile's
 * emphasis: the leading applicable verdict's reason, else a key attribute. */
function headlineFor(
  product: Product,
  verdicts: Verdict[],
  order: EmphasisTopic[],
): string {
  for (const topic of order) {
    if (RULE_ID_SET.has(topic)) {
      const v = verdicts.find((x) => x.ruleId === topic);
      if (v) return v.reason;
    } else {
      const attr = DIMENSION_VALUE[topic](product);
      if (attr) return attr;
    }
  }
  return product.description.operation || product.description.physicalForm;
}

interface SearchInput {
  query?: unknown;
  category?: unknown;
  maxPrice?: unknown;
  fitStates?: unknown;
}
interface ProductIdInput {
  productId?: unknown;
}
interface CompareInput {
  productIds?: unknown;
}
interface AlternativeInput {
  productId?: unknown;
  excludeRules?: unknown;
}

export function discoveryTools(deps: ToolDeps): ToolDef[] {
  const search_products: ToolDef = {
    name: "search_products",
    description:
      "Search the catalog by free text (matches product name or brand), category, and/or maximum price, and optionally keep only certain fit states. Every result is pre-scored against the current shopper's profile: it carries its fit state and a one-line headline naming the single dimension that matters most to this shopper. Results are ordered best fit first, then cheapest first.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Case-insensitive substring matched against product name and brand." },
        category: {
          type: "string",
          enum: ["kitchen", "household", "personal-care", "pantry"],
          description: "Restrict to one product category.",
        },
        maxPrice: { type: "number", description: "Keep only products at or below this price." },
        fitStates: {
          type: "array",
          items: { type: "string", enum: ["good", "caution", "unverified", "blocked"] },
          description: "Keep only products whose computed fit state is in this list.",
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { query, category, maxPrice, fitStates } = (input ?? {}) as SearchInput;
      const q = typeof query === "string" ? query.trim().toLowerCase() : null;
      const cat = typeof category === "string" ? category : null;
      const cap = typeof maxPrice === "number" ? maxPrice : null;
      const keepFit =
        Array.isArray(fitStates) && fitStates.length
          ? new Set(fitStates.filter((s): s is FitState => typeof s === "string"))
          : null;

      const order = emphasisOrder(deps.getState().profile);

      const results = catalogWithFit(deps.getState())
        .filter((r) => {
          const p = r.product;
          if (q && !`${p.name} ${p.brand}`.toLowerCase().includes(q)) return false;
          if (cat && p.category !== cat) return false;
          if (cap != null && p.price > cap) return false;
          if (keepFit && !keepFit.has(r.fit)) return false;
          return true;
        })
        .map((r) => ({
          id: r.product.id,
          name: r.product.name,
          price: r.product.price,
          fit: r.fit,
          headline: headlineFor(r.product, r.verdicts, order),
        }))
        .sort((a, b) => FIT_RANK[a.fit] - FIT_RANK[b.fit] || a.price - b.price);

      return ok(
        `${results.length} product${results.length === 1 ? "" : "s"} match, scored for ${
          deps.getState().profile.label
        }.`,
        { results },
      );
    },
  };

  const check_product_fit: ToolDef = {
    name: "check_product_fit",
    description:
      "Check whether a specific product works for the current shopper's capability profile. Returns the product's fit state and a per-constraint verdict list with the human reason, cited evidence, and confidence for each rule. Failing verdicts lead; every verdict is included, even ones this profile does not emphasise.",
    inputSchema: {
      type: "object",
      properties: { productId: { type: "string", description: "Catalog product id." } },
      required: ["productId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { productId } = (input ?? {}) as ProductIdInput;
      const product =
        typeof productId === "string" ? productById(productId) : undefined;
      if (!product) {
        return refused(`No product with id "${String(productId)}".`);
      }

      const profile = deps.getState().profile;
      const raw = evaluate(product, profile);
      const fit = aggregate(raw);
      const ordered = orderVerdicts(raw, profile);
      const verdicts = [
        ...ordered.filter((v) => v.status === "fail"),
        ...ordered.filter((v) => v.status !== "fail"),
      ];
      const lead = verdicts[0];
      return ok(
        lead
          ? `${product.name} is ${fit}: ${lead.reason}`
          : `${product.name} is ${fit}: no accessibility constraints apply to this profile.`,
        { fit, verdicts },
      );
    },
  };

  const compare_products: ToolDef = {
    name: "compare_products",
    description:
      "Compare 2 to 4 products side by side, restricted to the dimensions this shopper's profile actually cares about and on which the products genuinely differ. Dimensions are ordered by profile emphasis. Returns the dimension list plus one row of stringified cells per product.",
    inputSchema: {
      type: "object",
      properties: {
        productIds: {
          type: "array",
          items: { type: "string" },
          minItems: 2,
          maxItems: 4,
          description: "Between 2 and 4 catalog product ids.",
        },
      },
      required: ["productIds"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { productIds } = (input ?? {}) as CompareInput;
      if (
        !Array.isArray(productIds) ||
        !productIds.every((id) => typeof id === "string")
      ) {
        return refused("`productIds` must be an array of product ids.");
      }
      if (productIds.length < 2 || productIds.length > 4) {
        return refused("Compare between 2 and 4 products.");
      }
      const products: Product[] = [];
      for (const id of productIds) {
        const p = productById(id);
        if (!p) return refused(`No product with id "${id}".`);
        products.push(p);
      }

      const order = emphasisOrder(deps.getState().profile);
      const dimensions: string[] = [];
      const cellsByProduct = new Map<string, Record<string, string>>(
        products.map((p) => [p.id, {}]),
      );

      for (const topic of order) {
        const values = products.map((p) => DIMENSION_VALUE[topic](p));
        const known = values.filter((v): v is string => v !== undefined);
        if (known.length === 0) continue;
        const allSame = values.every((v) => v === values[0]);
        if (allSame) continue;
        dimensions.push(topic);
        products.forEach((p, i) => {
          const rec = cellsByProduct.get(p.id);
          if (rec) rec[topic] = values[i] ?? "unknown";
        });
      }

      const rows = products.map((p) => ({
        productId: p.id,
        name: p.name,
        cells: cellsByProduct.get(p.id) ?? {},
      }));

      return ok(
        dimensions.length
          ? `Compared ${products.length} products on ${dimensions.length} dimension${
              dimensions.length === 1 ? "" : "s"
            }: ${dimensions.join(", ")}.`
          : `Compared ${products.length} products; they do not differ on any dimension this profile emphasises.`,
        { dimensions, rows },
      );
    },
  };

  const find_alternative: ToolDef = {
    name: "find_alternative",
    description:
      "Given a product that does not fit the current shopper, find same-category products that pass every rule the original currently fails, so the shopper is not sent the same trap twice. Pass excludeRules to ignore failures the shopper has chosen to accept, which widens the candidate set. Returns up to 5 alternatives, best fit first then cheapest, each listing which of the failed rules it now passes.",
    inputSchema: {
      type: "object",
      properties: {
        productId: { type: "string", description: "Catalog id of the product that does not fit." },
        excludeRules: {
          type: "array",
          items: { type: "string" },
          description: "Rule ids to disregard when matching (failures the shopper accepts).",
        },
      },
      required: ["productId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { productId, excludeRules } = (input ?? {}) as AlternativeInput;
      const product =
        typeof productId === "string" ? productById(productId) : undefined;
      if (!product) {
        return refused(`No product with id "${String(productId)}".`);
      }
      const exclude: RuleId[] = Array.isArray(excludeRules)
        ? excludeRules.filter((r): r is RuleId => typeof r === "string" && RULE_ID_SET.has(r))
        : [];

      const alternatives = findAlternatives(
        product,
        deps.getState().profile,
        CATALOG,
        exclude,
      ).map((a) => ({
        id: a.product.id,
        name: a.product.name,
        price: a.product.price,
        fit: a.fit,
        nowPasses: a.nowPasses,
      }));

      return ok(
        alternatives.length
          ? `${alternatives.length} alternative${
              alternatives.length === 1 ? "" : "s"
            } to ${product.name} pass the rules it fails.`
          : `No same-category alternative to ${product.name} passes every rule it currently fails.`,
        { alternatives },
      );
    },
  };

  return [search_products, check_product_fit, compare_products, find_alternative];
}
