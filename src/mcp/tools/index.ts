/**
 * The full WebMCP tool set (spec §7).
 *
 * `allTools` concatenates every tool module in spec §7 table order — the order
 * matters only for a stable, predictable `getModelContext()` listing:
 *
 *   1  get_shopper_profile      2  update_shopper_profile
 *   3  search_products          4  check_product_fit
 *   5  compare_products         6  find_alternative
 *   7  add_to_cart              8  review_cart
 *   9  checkout                10  list_orders
 *  11  cancel_order            12  request_return
 *  13  describe_product        14  set_display_mode
 */
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";
import { profileTools } from "./profile";
import { discoveryTools } from "./discovery";
import { cartTools } from "./cart";
import { orderTools } from "./orders";
import { describeTools } from "./describe";
import { displayTools } from "./display";

export function allTools(deps: ToolDeps): ToolDef[] {
  return [
    ...profileTools(deps),
    ...discoveryTools(deps),
    ...cartTools(deps),
    ...orderTools(deps),
    ...describeTools(deps),
    ...displayTools(deps),
  ];
}
