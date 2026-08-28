# AccessCart — Build Handoff

**Last updated:** 2026-08-28
**Branch:** `build/accesscart` (do NOT work on `main`)
**HEAD at handoff:** `9741987`
**Deadline:** 2026-09-03 1:00pm PDT (WebMCP Challenge submission close)

---

## What this project is

AccessCart is a WebMCP-powered accessible-shopping storefront for the DevPost WebMCP
Challenge. An AI agent shops on behalf of people with physical / visual / cognitive
access needs, and **every product decision carries a reason checked against that
person's capability profile** — visible on screen, narrated to assistive tech, and
reversible. Gated actions (checkout, cancel, return, adding a blocked item) can only be
completed by a human clicking Confirm — the agent cannot self-confirm.

- **Spec:** [docs/superpowers/specs/2026-08-28-accesscart-design.md](docs/superpowers/specs/2026-08-28-accesscart-design.md) — the binding authority.
- **Plan:** [docs/superpowers/plans/2026-08-28-accesscart.md](docs/superpowers/plans/2026-08-28-accesscart.md) — 18 tasks, argues from the spec.
- **Requirements checklist:** the user's original message in the session (deliverables the DevPost rules require).

---

## How this build is being run

**Process:** `superpowers:subagent-driven-development` — one implementer subagent per
task, a spec+quality review after each, fix loops (max 5 rounds) for Critical/Important
findings, then a whole-branch review, then `superpowers:finishing-a-development-branch`.

**The ledger is the source of truth for progress:**
`.superpowers/sdd/2026-08-28-accesscart/progress.md` (git-ignored). It records every
task's status, every commit SHA, and every ruling. **Read it first.** After any
context loss, trust the ledger + `git log` over memory.

**Helper scripts** (in the skill dir
`~/.claude/plugins/cache/claude-plugins-official/superpowers/6.3.0/skills/subagent-driven-development/scripts/`):
- `task-brief PLAN_FILE N` → extracts task N's text to a brief file, prints the path.
- `review-package PLAN_FILE BASE HEAD` → writes a diff package for a reviewer, prints the path.
- `sdd-workspace PLAN_FILE` → prints the workspace dir.

Task briefs are pre-generated for tasks 1–16 in the workspace dir (`task-N-brief.md`).
Regenerate 17–18 when you get there.

**Dispatch templates:** `implementer-prompt.md`, `task-reviewer-prompt.md`,
`re-review-prompt.md` in the skill dir.

---

## Standing decisions (do not re-litigate)

| # | Ruling |
|---|---|
| **Model policy** | User directive: **all implementers and reviewers on `sonnet` (Sonnet 5)**. Haiku was tried and explicitly rejected. Escalate a stuck task to a fresh sonnet implementer, not a weaker model. |
| **Speed mode** | User directive from Task 13 on: **lighter reviews for UI tasks** — spec-compliance + accessibility + tests-green only, skip the deep code-quality pass. Real bugs still trigger fix loops. Tasks 14+15 are to be **merged into one dispatch**. |
| **C6** | Gated tools (`checkout`, `cancel_order`, `request_return`, `add_to_cart`-when-blocked) have **NO `confirm` input param**. `execute` calls `deps.confirm.create(...)`, `await`s the promise, then dispatches on `true` or returns `refused("Cancelled by the shopper.")` on `false`. The agent cannot bypass the human. Spec §8.1 + plan Global Constraints updated. |
| **C4** | Persona **Sam**'s `hardConstraints = ["avoidAllergens", "usesScreenReader"]` (screen-reader verification is the canonical `unverified` driver per spec §5.2.1). |
| **P1** | `SELECT_PERSONA` reducer seeds `displayMode = { ...DEFAULT_DISPLAY_MODE, ...PERSONA_DISPLAY[id] }`. |
| **P2** | `UPDATE_PROFILE` uses `ProfilePatch { capabilities?, preferences?, hardConstraints? }`, not `DeepPartial`. |
| **P3** | `State.now: string` = `"2026-08-28T12:00:00Z"`, never mutated; drives the 30-day return window. |
| **P4** | `src/mcp/ConfirmContext.tsx` was created in Task 11 (`ConfirmProvider` + `useConfirmRegistry`). Task 16 only ADDS `ConfirmDialogHost` to that file. |
| **P9** | **Vercel deploy (Task 18 Step 7) is an outward publish — STOP and ask the user before running it.** Also the live URL + YouTube demo video are the user's job, not the agent's. |
| Cross-cutting | The ecosystem resolved newer than the plan assumed: **Vite 8 / React 19 / TS 6 / ESLint 10 (flat config, `eslint.config.js`) / Vitest 4 / Tailwind 4 (CSS-first, no config file)**. `tsconfig` has `strict` + `noUncheckedIndexedAccess` + `noUnusedLocals`/`noUnusedParameters`. |

Full ruling history (C1–C6, P0–P9, per-task minors deferred) is in the ledger.

---

## Progress: 12.5 of 18 tasks

| # | Task | State |
|---|---|---|
| 1 | Scaffold, types, MIT license | ✅ complete |
| 2 | Personas, seed orders, 24-product catalog | ✅ complete |
| 3 | Fit rule predicates (10 rules) | ✅ complete |
| 4 | evaluate + aggregate | ✅ complete |
| 5 | emphasis, neighbours, alternatives | ✅ complete |
| 6 | Store: reducer, actions, selectors, persist | ✅ complete |
| 7 | React StoreProvider + hooks | ✅ complete |
| 8 | MCP harness: register, confirm registry, respond | ✅ complete |
| 9 | Profile + discovery tools (6) | ✅ complete |
| 10 | Cart + order tools (6, all gated ones) | ✅ complete (C6 restructure done) |
| 11 | describe_product, set_display_mode, allTools, McpBridge | ✅ complete — **all 14 tools registered** |
| 12 | App shell, hash routing, LiveRegion, displayMode application | ✅ complete |
| 13 | Catalog + product views, FitBadge, VerdictTable, DescribePanel | ⏳ **fix round 1 committed (`9741987`), re-review NOT yet run** |
| 14 | Cart + orders views | ⬜ not started — **merge with 15** |
| 15 | Profile view (PersonaPicker, CapabilitySliders, DisplayControls) | ⬜ not started — **merge with 14** |
| 16 | Activity panel + undo + ConfirmDialogHost; wire CartView/OrdersView real confirm flow | ⬜ not started |
| 17 | Expand catalog to ~70 products | ⬜ not started |
| 18 | Playwright + axe E2E, keyboard test, README, submission.md, deploy | ⬜ not started |

Then: whole-branch review → `superpowers:finishing-a-development-branch`.

**Test suite at HEAD:** 224 passing (`npx vitest run`), `tsc --noEmit` clean, `eslint src`
clean, `npm run build` clean.

---

## RESUME HERE

1. **Re-review Task 13 fix round 1.** Package: `review-package docs/superpowers/plans/2026-08-28-accesscart.md d20982a 9741987`. Dispatch `re-review-prompt.md` on sonnet. The two findings to verify:
   - CRITICAL: CatalogView heading skip (h1→h3) — fixed by an `sr-only` `<h2>Products</h2>` before the grid. Confirm no heading level jumps by >1 and the new test checks it.
   - IMPORTANT: `describedSentences` was duplicated between `src/mcp/tools/describe.ts` and `src/ui/components/DescribePanel.tsx` — fixed by extracting to `src/engine/describe.ts`, imported by both. Confirm inline copies are gone and `src/engine/describe.test.ts` has real assertions.
   If clean → ledger `Task 13: complete`. If not → fix loop (resume implementer `ada5882c31287ec3c` — but a fresh sonnet implementer with the brief + report paths works too).

2. **Tasks 14 + 15 — ONE merged dispatch** (user directive). Build `CartView`, `OrdersView`, `ProfileView` + `PersonaPicker` / `CapabilitySliders` / `DisplayControls`. All consume Task 13's `FitBadge` and the store selectors (`cartWithFit`, `cartTotal`, `budgetStatus`, `orderView`). Wire the `cart` / `orders` / `profile` routes in `App.tsx` (currently placeholders). Briefs: `task-14-brief.md`, `task-15-brief.md`. Checkout/cancel/return buttons: **stub** them (dispatch nothing or a TODO) — Task 16 wires the real confirm flow. `DisplayControls` mirrors the 5 `set_display_mode` axes so human + agent share the surface.

3. **Task 16** — `ActivityLog` (reads `state.activity`, newest-first, undo buttons for undoable entries), `ConfirmDialogHost` (added to `src/mcp/ConfirmContext.tsx` per P4 — a focus-trapped Radix `AlertDialog`, `role="alertdialog"`; Confirm → `registry.confirm(id)`, Cancel/Esc/route-change → `registry.reject(id)` / `registry.clearAll()`). **Critical wiring from Task 10's note:** gated tool `execute` blocks forever until the registry settles — the dialog host MUST call `deps.confirm.clearAll()` on route change / unmount, and the human must always be able to reach Cancel. Replace the CartView/OrdersView stubs with calls that go through the same confirm path the agent uses. Install `@radix-ui/react-alert-dialog` (P8). Also wire `LiveRegion`'s `assertiveMessage` prop (Task 12 left it as a prop specifically for this) to the pending-confirmation text.
   - Optional (ruling C5): a successful `UNDO` currently appends no activity entry — Task 16 may add a non-undoable `kind:"UNDO"` entry in the reducer so the panel shows reverts.

4. **Task 17** — expand `src/data/catalog.ts` to ~70 products. Tighten `catalog.test.ts` thresholds (70+, ≥8 null-claim, full-depth 22–30). Keep the Task 4 balance test green (every persona reaches every fit state). Also hoist `useRoute()` out of `ProductCard` (deferred Task 13 minor) since 70 cards.

5. **Task 18** — Playwright + `@axe-core/playwright` zero-violations on all 6 views (incl. at `textScale:2` + inverted contrast), a keyboard-only purchase-flow test, finalize `README.md`, write `docs/submission.md` (the 4 required answers from spec §4 + testing instructions). **Then STOP and ask the user before `vercel --prod` (P9).** Manual WebMCP smoke test in Chrome 149+ with `chrome://flags/#enable-webmcp-testing` — run the demo arc (spec §15), confirm every tool call produces a visible on-screen change. Watch for the **StrictMode double-registration** concern (deferred from Task 11): in dev, React registers→disposes→re-registers; verify real Chrome doesn't throw on duplicate tool names.

6. **Whole-branch review** on the most capable model, pointed at the ledger's deferred-minor list. One fix wave max. Then `superpowers:finishing-a-development-branch`.

---

## Architecture (for a fresh agent)

```
src/
  types.ts          all shared types — the vocabulary
  engine/           PURE (no I/O, no React, no store, no mcp). rules, evaluate,
                    aggregate, emphasis, neighbours, alternatives, describe
  store/            reducer (pure) + actions + selectors + persist + StoreProvider (React)
  mcp/              register / confirm / respond; tools/*.ts (14 tools, thin adapters);
                    McpBridge.tsx (registers all 14 on mount); ConfirmContext.tsx
  ui/               nav, displayMode, theme.css, LiveRegion; components/; views/
  App.tsx           composition root: <ConfirmProvider><McpBridge/><Shell/></ConfirmProvider>
```

**The one rule:** tools never touch the DOM. Both the UI and the 14 tools dispatch the
same store actions. `engine/` and `store/{reducer,actions,selectors,persist}` are
lint-blocked from importing `ui`/`mcp`/`react`. `src/ui/**` is lint-blocked from
importing `mcp` (App.tsx exempt — it's the root). `src/mcp/**` is lint-blocked from
importing `ui`.

**Key interfaces:**
- `ToolDeps { getState: () => State; dispatch: (a: Action) => void; confirm: ConfirmRegistry }` — in `src/mcp/tools/types.ts`. `makeDeps(personaId)` test helper in `src/test/deps.ts`.
- `useStoreApi()` (in `StoreProvider.tsx`) returns the raw store with a **synchronous** `getSnapshot()` — McpBridge uses this so tools see post-dispatch state immediately.
- Gated-tool shape (C6): `create` pending → `await promise` → dispatch or `refused`.

## Commands

```bash
npm install
npx vitest run                              # full unit suite
npx tsc --noEmit && npx eslint src          # type + lint gates
npm run build                               # production build gate
npm run dev                                 # local dev server (localhost is a SecureContext, WebMCP works)
```

Commit style: Conventional Commits, message ends with
`Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>`. Repo-local git identity is
set to `Aarush Dubey <iotlabbits@gmail.com>`.
