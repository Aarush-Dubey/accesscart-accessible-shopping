/**
 * Description tool (spec §7, row 13 + §7.0).
 *
 * `describe_product` answers the two questions a stored description string
 * cannot: *"in the order that matters to me, what is this thing?"* and *"once
 * it is on my shelf, how do I tell it apart from its neighbours?"*
 *
 * - The sentence order comes from the shared `describedSentences` helper
 *   (`src/engine/describe.ts`), driven by `emphasisOrder(profile)` — the same
 *   adaptive ranking every other read tool uses (spec §6.3). `physicalForm` is
 *   always included, right behind the leading sentence. `DescribePanel` in the
 *   UI calls the same helper.
 * - The neighbour diff is computed live by `confusableNeighbours` against the
 *   whole catalog, plus any ids the caller named in `compareTo`.
 *
 * Read-only: it changes nothing.
 */
import { CATALOG, productById } from "../../data/catalog";
import { describedSentences } from "../../engine/describe";
import { confusableNeighbours } from "../../engine/neighbours";
import { ok, refused } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

const BASIC_NOTE = "Only basic description data is available for this product.";

interface DescribeInput {
  productId?: unknown;
  compareTo?: unknown;
}

export function describeTools(deps: ToolDeps): ToolDef[] {
  const describe_product: ToolDef = {
    name: "describe_product",
    description:
      "Describe a product in words, ordered for the current shopper: the description sentences are sequenced by the same profile emphasis every other tool uses, with the product's physical form kept near the front. Also returns a live diff against the same-category products most easily confused with this one (pass `compareTo` to force specific ids into that list) and flags when only basic description data exists. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        productId: { type: "string", description: "Catalog product id." },
        compareTo: {
          type: "array",
          items: { type: "string" },
          description:
            "Product ids to always include in the neighbour diff, ahead of the similarity-matched ones.",
        },
      },
      required: ["productId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const { productId, compareTo } = (input ?? {}) as DescribeInput;
      const product =
        typeof productId === "string" ? productById(productId) : undefined;
      if (!product) {
        return refused(`No product with id "${String(productId)}".`);
      }

      const explicitIds = Array.isArray(compareTo)
        ? compareTo.filter((id): id is string => typeof id === "string")
        : [];

      const described = describedSentences(product, deps.getState().profile);

      const neighbours = confusableNeighbours(product, CATALOG, explicitIds);
      const descriptionDepth = product.description.depth;
      const note = descriptionDepth === "basic" ? BASIC_NOTE : undefined;

      const summary = `${product.name}: ${described.length} description point${
        described.length === 1 ? "" : "s"
      }, ${neighbours.length} confusable neighbour${
        neighbours.length === 1 ? "" : "s"
      }${note ? " (basic data only)" : ""}.`;

      return ok(summary, {
        descriptionDepth,
        described,
        neighbours,
        ...(note ? { note } : {}),
      });
    },
  };

  return [describe_product];
}
