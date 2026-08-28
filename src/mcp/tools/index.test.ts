import { describe, it, expect } from "vitest";
import { allTools } from "./index";
import { makeDeps } from "../../test/deps";

describe("allTools", () => {
  it("returns exactly 14 tool defs in spec §7 order", () => {
    const names = allTools(makeDeps("ren")).map((d) => d.name);
    expect(names).toEqual([
      "get_shopper_profile",
      "update_shopper_profile",
      "search_products",
      "check_product_fit",
      "compare_products",
      "find_alternative",
      "add_to_cart",
      "review_cart",
      "checkout",
      "list_orders",
      "cancel_order",
      "request_return",
      "describe_product",
      "set_display_mode",
    ]);
  });
});
