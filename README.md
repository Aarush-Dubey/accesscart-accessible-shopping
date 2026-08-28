# AccessCart

AccessCart is an accessible grocery storefront where every product is scored against
a shopper's real physical and sensory capabilities before it reaches the cart. It
exposes a [WebMCP](https://github.com/webmachinelearning/webmcp) tool surface so an
in-browser agent can shop, compare fit, and manage orders on the shopper's behalf.

## Hosted demo

Public production URL: https://accesscart-accessible-shopping.iotlabprojects2026.chatgpt.site

## Local setup

```bash
npm install
npm run dev
```

Then open the printed URL (default <http://localhost:5173>).

Other scripts: `npm test` (Vitest), `npm run build` (type-check + production build),
`npm run preview` (serve the build), `npm run lint` (ESLint).

## Testing with WebMCP

1. Use Chrome 149 or newer.
2. Enable the flag at `chrome://flags/#enable-webmcp-testing` and restart Chrome.
3. Open the app URL (local dev or the live demo).
4. Open the browser agent panel.
5. Try a prompt such as **"set the display mode to high contrast"** and watch the
   whole page transform.
6. Try **"find an easy-open pasta sauce for Ren"**, then **"add it to the cart
   because the pull tab needs no grip torque"**. Checkout pauses until a human
   clicks Confirm in the dialog.

## Product imagery

The storefront uses lightweight category photography from [Unsplash](https://unsplash.com/photos/kitchen-filled-with-cooking-pans-and-kitchen-utensils-9gtiGV76NnM) and [Pexels](https://www.pexels.com/photo/bottles-of-chemical-products-for-cleaning-5217901/). Product-specific names, alternative text, physical descriptions, and accessibility fit data remain authored in the catalog.

## Tools

Fourteen tools are registered via `document.modelContext.registerTool()` (with a
fallback to `navigator.modelContext`). Read tools set `readOnlyHint`; write tools
return a human-readable `summary`; irreversible tools are gated behind a confirmation.

| # | Tool | Read-only | Purpose |
|---|---|---|---|
| 1 | `get_shopper_profile` | yes | Returns the active profile and which constraints are hard. |
| 2 | `update_shopper_profile` | | Merges capability/preference changes, validates ranges, re-scores catalog and cart, reports items whose fit state changed. |
| 3 | `search_products` | yes | Text and facet search; every result pre-scored against the active profile. |
| 4 | `check_product_fit` | yes | Full per-rule verdict list with evidence citations and confidence. |
| 5 | `compare_products` | yes | N-way comparison restricted to the dimensions this profile cares about. |
| 6 | `find_alternative` | yes | Same-category candidates that pass the rules the original failed. |
| 7 | `add_to_cart` | | Requires a reason; a hard-constraint violation waits for human confirmation without mutating. |
| 8 | `review_cart` | yes | Audit: per-line fit, total vs. budget, allergen conflicts, unverified claims. |
| 9 | `checkout` | | Gated. Creates an order, clears the cart, emits an accessible order summary. |
| 10 | `list_orders` | yes | Orders with per-line cancellability and return eligibility. |
| 11 | `cancel_order` | | Gated. Validates the window, whole-or-partial, recomputes the refund. |
| 12 | `request_return` | | Gated. Checks eligibility; `refund` computes an amount, `replacement` runs the fit engine to propose an item that works. |
| 13 | `describe_product` | yes | Non-visual description ordered by emphasis; computes confusable neighbours and diffs them; reports description depth. |
| 14 | `set_display_mode` | | Applies a presentation change and returns the resulting mode plus what visibly changed. |

## Architecture

Four layers with a strict one-way dependency flow. `engine/` is a pure fit engine —
pure functions over `(Product, Profile)` producing per-rule `Verdict`s, no I/O.
`store/` is a reducer plus selectors and `localStorage` persistence holding all
application state. `mcp/` registers the 14 WebMCP tools, each of which reads
selectors and dispatches store actions. `ui/` is the React storefront, which
renders from the same store and mirrors the agent-facing controls. `engine/` and
`store/` never import from `ui/`, `mcp/`, or React (enforced by ESLint).

## License

MIT — see [LICENSE](./LICENSE).
