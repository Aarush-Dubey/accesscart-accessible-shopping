# AccessCart — Design Spec

**Date:** 2026-08-28
**Status:** Approved for planning
**Submission deadline:** 2026-09-03, 1:00pm PDT

---

## 1. Summary

AccessCart is a WebMCP-powered storefront for shoppers with physical, visual, and
cognitive access needs. The agent shops on the user's behalf, and every decision it
makes carries a **reason checked against that specific person's body** — visible on
screen, narrated to assistive technology, and reversible.

The pitch in one line:

> The agent shops for you, and every single thing it does comes with a reason
> checked against your actual body.

Three layers, one pipeline:

| Layer | What it contributes |
|---|---|
| **Fit engine** (spine) | Deterministic product↔profile scoring with evidence and confidence |
| **Non-visual description** | Authored tactile/operational product descriptions; confusable-neighbour diffing; presentation that adapts to the profile |
| **Co-presence** (skin) | Agent and human drive one shared state machine; every action narrated and undoable |
| **Cart audit** | Fit reasoning applied to a set rather than an item |

---

## 2. Goals

- Genuine, non-trivial logic behind every `execute` — no thin pass-throughs
- A storefront that is itself excellent for the target users (WCAG 2.2 AA), not merely
  agent-drivable
- Blind and low-vision shoppers get more than "the screen reader works": authored
  non-visual descriptions, help telling similar products apart, and a page that
  restructures itself on request
- A judge with zero context reaches a working session in under 60 seconds
- Every agent action produces a visible on-screen state change (required for the demo video)
- Runs on Chrome 149+ with `chrome://flags/#enable-webmcp-testing`, and in ChatGPT's in-app browser

## 3. Non-goals

- Real payments. Checkout is simulated.
- Real retail data. The catalog is hand-authored (avoids licensing exposure and, more
  importantly, real feeds carry no accessibility metadata for the engine to reason over).
- **Returns-feedback learning.** Explicitly cut. Claims are static; returns never mutate
  catalog confidence.
- Multi-user accounts, server-side persistence, real shipping.

---

## 4. Users

Three preset personas, each one click from a working session. The agent can refine any
of them at runtime via `update_shopper_profile`.

| Persona | Defining constraints |
|---|---|
| **Ren** — limited grip strength (rheumatoid arthritis) | `maxGripTorqueNm: 1.2`, `maxGraspSpanMm: 70`, `maxLiftWeightG: 2000` |
| **Devi** — one-handed after stroke | `oneHandedOnly: true`, `tremor: "moderate"`, `maxReachHeightCm: 140` |
| **Sam** — low vision, screen reader user | `minTextContrastRatio: 7.0`, `usesScreenReader: true`, `needsTactileMarkings: true`, `avoidAllergens: ["nuts"]` |

Onboarding is **both** paths: persona presets are the fast path; an agent-led interview
can build or refine a profile on top of a preset.

---

## 5. Data model

### 5.1 Claim

The atomic unit is a claim, not a bare value. This is what makes the verification layer
real rather than decorative. **Claims are immutable at runtime.**

```ts
type Claim<T> = {
  value: T | null            // null means genuinely unknown
  evidence: Evidence
  confidence: number         // 0..1
}

type Evidence = {
  source: "manufacturer" | "lab-tested" | "user-reported" | "inferred"
  detail: string
  verifiedAt: string         // ISO date
  sampleSize?: number
}
```

### 5.2 Product

Attributes are physically measurable, never vibes-based tags.

```ts
type Product = {
  id: string
  name: string
  brand: string
  category: "kitchen" | "household" | "personal-care" | "pantry"
  price: number
  imageAlt: string           // authored, meaningful alt text
  stock: number
  a11y: {
    openingMechanism: Claim<{
      type: "twist-cap" | "pull-tab" | "flip-top" | "screw-lid" | "vacuum-seal" | "none"
      capDiameterMm: number
      requiredTorqueNm: number
      oneHandedOperable: boolean
    }>
    weightG: Claim<number>
    graspSpanMm: Claim<number>
    controlType: Claim<"physical-button" | "touchscreen" | "dial" | "voice" | "none">
    textContrastRatio: Claim<number>
    tactileMarkings: Claim<boolean>
    screenReaderTested: Claim<boolean>
    requiresTwoHands: Claim<boolean>
  }
  description: ProductDescription
  allergens: string[]
}
```

### 5.2.1 Non-visual description

Product photography carries most of the information in e-commerce, and alt text is
almost always useless. A blind shopper is rarely blocked by navigation — they are
blocked because nobody ever described what the thing physically is. This block is the
answer to that.

```ts
type ProductDescription = {
  depth: "full" | "basic"
  physicalForm: string          // always present
  operation: string             // always present
  sizeReference?: string        // full only
  tactileLandmarks?: string     // full only
  distinguishability?: string   // full only
  visualAppearance?: string     // full only
  colorContrastNote?: string    // full only
}
```

Descriptions are written in **tactile and operational terms first**, visual terms second.

`depth: "basic"` products carry only `physicalForm` and `operation`. `describe_product`
reports the depth back to the agent rather than padding thin data — the same honesty
rule the fit engine applies to `unknown` claims.

### 5.3 Profile

Deliberately mirrors the attribute space so matching is well-defined rather than fuzzy.

```ts
type Profile = {
  id: string
  label: string
  capabilities: {
    maxGripTorqueNm: number | null
    maxGraspSpanMm: number | null
    oneHandedOnly: boolean
    maxLiftWeightG: number | null
    maxReachHeightCm: number | null
    minTextContrastRatio: number | null
    tremor: "none" | "mild" | "moderate" | "severe"
    usesScreenReader: boolean
    needsTactileMarkings: boolean
  }
  preferences: {
    budgetCeiling: number | null
    avoidAllergens: string[]
  }
  hardConstraints: string[]   // capability keys treated as blocking
}
```

The **hard vs. soft** split is load-bearing — it drives the confirmation tiers in §8.

### 5.3.1 Display mode

Presentation is deliberately **separate from capabilities**. A capability describes a
body; a display mode describes a rendering. Keeping them apart means an agent can act on
"make this easier to read" without needing to understand the capability schema, and
means changing presentation never silently re-scores the catalog.

```ts
type DisplayMode = {
  textScale: 1 | 1.25 | 1.5 | 2
  contrast: "standard" | "high" | "inverted"
  density: "comfortable" | "spacious"
  motion: "full" | "reduced"
  imagery: "shown" | "hidden"    // hidden swaps images for their descriptions
}
```

Applied as root `data-*` attributes driving CSS custom properties — no per-component
branching. Persisted alongside the profile. Selecting a persona seeds a sensible default
mode (Sam starts at `textScale: 1.5`, `contrast: "high"`), which the agent or human can
then override.

Initial values respect `prefers-reduced-motion` and `prefers-contrast` on first load.

### 5.4 Orders

```ts
type OrderStatus = "placed" | "preparing" | "shipped" | "delivered" | "cancelled"

type Order = {
  id: string
  placedAt: string
  status: OrderStatus
  lines: { productId: string, qty: number, unitPrice: number, reason: string }[]
  total: number
  returns: ReturnRecord[]
}

type ReturnRecord = {
  id: string
  lineProductIds: string[]
  resolution: "refund" | "replacement"
  reasonCode: "could-not-operate" | "wrong-fit" | "damaged" | "changed-mind"
  note: string
  refundAmount: number | null
  replacementProductId: string | null
  createdAt: string
}
```

Orders seeded at session start include one `delivered`, one `shipped`, and one
`preparing` — so `cancel_order` and `request_return` have realistic targets immediately
(supports the <60s rule).

---

## 6. Fit engine

Pure functions over `(Product, Profile)`. No I/O. This is the most heavily unit-tested
module in the codebase and the primary evidence of non-trivial tool logic.

```ts
type Verdict = {
  ruleId: string
  status: "pass" | "fail" | "unknown"
  reason: string             // a human sentence, not a code
  evidence: Evidence | null
  confidence: number
  severity: "hard" | "soft"
}
```

### 6.1 Rules

Severity is a property of the rule, but a rule is promoted to `hard` whenever the
capability key it reads appears in `profile.hardConstraints`. The column below is the
default when the key is *not* listed as hard.

| Rule id | Reads capability key | Applies when | Fails when | Default severity |
|---|---|---|---|---|
| `grip-torque` | `maxGripTorqueNm` | product has `openingMechanism` | `requiredTorqueNm > maxGripTorqueNm` | hard |
| `grasp-span` | `maxGraspSpanMm` | product has `graspSpanMm` | `graspSpanMm > maxGraspSpanMm` | hard |
| `one-handed` | `oneHandedOnly` | `profile.oneHandedOnly` | `!oneHandedOperable` or `requiresTwoHands` | hard |
| `lift-weight` | `maxLiftWeightG` | product has `weightG` | `weightG > maxLiftWeightG` | hard |
| `contrast` | `minTextContrastRatio` | product has `textContrastRatio` | `textContrastRatio < minTextContrastRatio` | soft |
| `tactile` | `needsTactileMarkings` | `profile.needsTactileMarkings` | `tactileMarkings === false` | soft |
| `screen-reader` | `usesScreenReader` | `profile.usesScreenReader` | `screenReaderTested === false` | soft |
| `tremor-controls` | `tremor` | `tremorRank(tremor) >= tremorRank("moderate")` | `controlType === "touchscreen"` | soft |
| `allergens` | `avoidAllergens` | `avoidAllergens` non-empty | intersection non-empty | hard |
| `budget` | `budgetCeiling` | `budgetCeiling` set | cart total exceeds ceiling | soft |

`tremorRank` maps `none → 0, mild → 1, moderate → 2, severe → 3`; the comparison is on
that rank, never on the string.

`budget` is the one **cart-level** rule. It is skipped by `check_product_fit` and
evaluated only by `review_cart` and `checkout`.

A rule whose input `Claim.value` is `null` returns `status: "unknown"` — never a silent pass.

### 6.2 Aggregation

`unknown` is a **first-class outcome**. Most demos would quietly hide missing data;
stating "we don't know whether this works for you, and here's why we can't tell" is both
honest and exactly what real accessibility shopping feels like.

| Fit state | Condition |
|---|---|
| `blocked` | any `hard` rule returns `fail` |
| `unverified` | any `hard` rule returns `unknown` |
| `caution` | any `soft` rule fails, or a hard rule passes with `confidence < 0.6` |
| `good` | otherwise |

Precedence is top-down: `blocked` > `unverified` > `caution` > `good`.

### 6.3 Adaptive output

Profile shapes the output of **every** read tool, not just `describe_product`. The
system speaks to your profile as a property of the whole design, rather than as a
one-off feature.

A single `emphasisOrder(profile) → ruleId[]` function ranks which dimensions lead:

| Profile signal | Leads with |
|---|---|
| `usesScreenReader` | operation, tactile landmarks, `screen-reader` and `tactile` verdicts |
| `minTextContrastRatio` set | `contrast` verdict, `colorContrastNote`, visual appearance |
| `oneHandedOnly` / low `maxGripTorqueNm` | `one-handed`, `grip-torque`, `grasp-span` verdicts |
| `tremor >= moderate` | `tremor-controls` verdict, control type |

Consumed by `search_products` (result ordering within a fit state, and which attribute
is summarised on each card), `check_product_fit` (verdict ordering), `compare_products`
(column selection), and `describe_product` (field ordering).

**Constraint: emphasis reorders and selects, it never omits a `fail` or changes a fit
state.** Adaptation is presentation, never suppression — a blocked item is blocked for
everyone who sees it.

---

## 7. Tool surface — 14 tools

Registered via `document.modelContext.registerTool()`, with a feature-detect fallback to
the deprecated `navigator.modelContext`. Registration passes an `AbortSignal` for
teardown (the spec has no `unregisterTool`). `execute` returns plain JSON-serializable
objects — **not** MCP content blocks. `provideContext()` is removed from the spec and
must not be used.

Every write tool's return value includes a `summary` string so the agent has a
human-readable account of what changed.

| # | Tool | `readOnlyHint` | Input (abbreviated) | `execute` does |
|---|---|---|---|---|
| 1 | `get_shopper_profile` | ✅ | — | Returns active profile + which constraints are hard |
| 2 | `update_shopper_profile` | | `{ capabilities?, preferences?, hardConstraints? }` | Merges, validates ranges, re-scores catalog + cart, reports items whose fit state changed |
| 3 | `search_products` | ✅ | `{ query?, category?, maxPrice?, fitStates? }` | Text + facet search, **each result pre-scored** against active profile |
| 4 | `check_product_fit` | ✅ | `{ productId }` | Full per-rule verdict list with evidence citations and confidence |
| 5 | `compare_products` | ✅ | `{ productIds[] }` | N-way comparison restricted to dimensions this profile actually cares about |
| 6 | `find_alternative` | ✅ | `{ productId, excludeRules?[] }` | Same-category candidates that pass the rules the original failed |
| 7 | `add_to_cart` | | `{ productId, qty, reason }` | Requires a reason; on a hard-constraint violation the tool awaits a human confirmation before adding (no self-confirm) |
| 8 | `review_cart` | ✅ | — | Audit: per-line fit, total vs. budget, allergen conflicts, unverified claims |
| 9 | `checkout` | | `{ confirm }` | Gated. Creates order, clears cart, emits accessible order summary |
| 10 | `list_orders` | ✅ | `{ status? }` | Orders with per-line cancellability and return eligibility |
| 11 | `cancel_order` | | `{ orderId, productIds?, confirm }` | Gated. Validates window, whole-or-partial, recomputes refund |
| 12 | `request_return` | | `{ orderId, productIds[], resolution, reasonCode, note?, confirm }` | Gated. Checks eligibility; `refund` computes amount; `replacement` runs the fit engine to propose an item that actually works |
| 13 | `describe_product` | ✅ | `{ productId, compareTo?[] }` | Non-visual description ordered by `emphasisOrder`; computes confusable neighbours and diffs them; reports `descriptionDepth` |
| 14 | `set_display_mode` | | `{ textScale?, contrast?, density?, motion?, imagery? }` | Applies presentation change; returns the resulting mode and what visibly changed |

### 7.0 `describe_product` detail

Not a lookup. `execute` does three things:

1. Selects and orders description fields via `emphasisOrder(profile)` — a screen-reader
   user gets operation and tactile landmarks first, colour prose dropped; a low-vision
   user gets appearance, size, and the contrast note first
2. Computes **confusable neighbours**: catalog or cart items in the same category whose
   `physicalForm` and `graspSpanMm` fall within a similarity threshold. Explicit
   `compareTo` ids are always included.
3. Diffs those neighbours on discriminating features and returns the differences

Step 3 is the point. *"How will I tell this apart from the conditioner once it's in my
bathroom?"* is a genuine daily problem, and answering it requires actually comparing
products rather than returning a stored string. Neighbour diffing works catalog-wide
because `physicalForm` is present on every product regardless of `depth`.

Returns `descriptionDepth: "full" | "basic"` so the agent can say honestly when the data
is thin rather than inventing detail.

### 7.1 Cancellation rules

Cancellable while `placed` or `preparing`. Once `shipped`, `cancel_order` **refuses** with
an explanation and points at `request_return` instead. A tool that correctly declines is
stronger evidence of real logic than any happy path — this refusal is a scripted beat in
the demo video.

### 7.2 Return rules

Eligible while `delivered` (within a 30-day window) or `shipped`. `resolution:
"replacement"` excludes the original product and any candidate failing the same rule,
so the shopper is not sent the same trap twice.

---

## 8. State & co-presence architecture

**The key architectural rule: tools never touch the DOM.** Tools dispatch the *same
actions the UI dispatches*. One state machine, two drivers.

```
   Human clicks  ──┐
                   ├──►  dispatch(action) ──► store ──┬──► UI re-renders
   Agent tool call ─┘                                 ├──► ARIA live-region announcement
                                                      └──► activity log entry (undoable)
```

This buys three properties for free:

1. UI can never drift from agent state
2. Every agent action is narrated to assistive technology
3. Agent actions are undoable through the same history stack as human actions

### 8.1 Confirmation tiers

| Tier | Tools | Behavior |
|---|---|---|
| Read-only | 1, 3, 4, 5, 6, 8, 10, 13 | `readOnlyHint: true`, run freely |
| Reversible write | 2, 7, 14 | Execute, announce, offer undo |
| **Gated** | 9, 11, 12, and 7 when a hard constraint is violated | The tool **cannot self-confirm**. `execute` registers a pending confirmation, does **not** mutate, and **awaits the human's decision** in the UI. A human Confirm resolves it → the tool then dispatches and returns `{ status: "ok", ... }`. A human Cancel (or navigating away) resolves it negatively → the tool returns `{ status: "refused", reason: "Cancelled by the shopper." }` and never mutates. There is no `confirm` input parameter — the agent has no way to bypass the human. |

A pending confirmation renders as a focused, keyboard-reachable dialog in the activity
panel. The agent's tool call is genuinely blocked on the person: this is what makes a
gated action a shared decision rather than an agent action the human merely witnesses.
Pending confirmations resolve negatively on navigation away.

---

## 9. UI surfaces

| View | Contents |
|---|---|
| Catalog | Grid with fit badge per card (`good` / `caution` / `unverified` / `blocked`) |
| Product detail | Per-rule verdict table with evidence citations and confidence; **"Describe this"** panel rendering the non-visual description and neighbour diffs |
| Cart | Lines with the reason each item was added; audit summary |
| Orders | History with status, cancellability, return eligibility |
| Profile | Persona picker + editable capability sliders + display mode controls (mirroring `set_display_mode`, so human and agent share one surface) |
| **Activity panel** | Persistent. Chronological log of agent + human actions, undo buttons, pending confirmations |

The activity panel is the co-presence surface and the visual proof for the demo video.

---

## 10. Accessibility requirements

Non-negotiable — the product's own credibility depends on it.

- WCAG 2.2 AA, verified with `axe-core` in CI
- Full keyboard operability; visible focus rings; logical tab order; skip link
- Semantic landmarks and headings; no div-soup interactive elements
- `aria-live="polite"` for agent narration; `assertive` only for blocking confirmations
- Respects `prefers-reduced-motion`, `prefers-contrast`, and `prefers-color-scheme` on
  first load (they seed `DisplayMode`; explicit changes thereafter win)
- Usable at 200% zoom and at 320px width
- Fit badges never rely on color alone — icon + text label always present
- All five `DisplayMode` axes verified: `axe-core` passes and layout holds at
  `textScale: 2` + `contrast: "inverted"` + `density: "spacious"`
- `imagery: "hidden"` renders the description block in place of the image, not an empty box

---

## 11. Catalog

~70 hand-authored products across kitchen, household, personal care, and pantry.
Authored as typed TypeScript modules so attribute typos fail at build time.

Deliberate composition:
- Every fit state is reachable for every persona
- At least 8 products carry `null` claims (drives `unverified`)
- Each category holds a viable alternative for its blocked items (so `find_alternative`
  and replacement returns always have something real to offer)

### 11.1 Description authoring scope

| Depth | Count | Fields |
|---|---|---|
| `full` | ~25 — everything on the demo path, plus every product reachable as an alternative or replacement from it | All 7 |
| `basic` | ~45 | `physicalForm`, `operation` |

Chosen to keep authoring tractable. The exposure is that a judge wandering off the
scripted path meets a thin description — handled by returning `descriptionDepth: "basic"`
so the agent states the limitation rather than confabulating. Confusable-neighbour
diffing is unaffected, since it keys on `physicalForm` and `graspSpanMm`, both universal.

At least three `full` products must be near-identical in form (e.g. shampoo /
conditioner / body wash in the same bottle) so neighbour diffing has a genuinely hard
case to solve on camera.

---

## 12. Tech stack & deployment

| Concern | Choice |
|---|---|
| Build | Vite + React + TypeScript |
| State | Single reducer store, one dispatch path shared by UI and tools |
| Styling | Tailwind + Radix primitives (real accessible components, not reimplemented) |
| Persistence | `localStorage`, versioned key, safe reset |
| Hosting | Vercel — HTTPS required, WebMCP is `SecureContext`-only |
| License | MIT, at repo root, with repo metadata set so it shows in "About" |

### 12.1 Module layout

```
src/
  data/        catalog.ts, personas.ts, seed-orders.ts
  engine/      rules.ts, evaluate.ts, aggregate.ts, alternatives.ts,
               emphasis.ts, neighbours.ts                             ← pure, no I/O
  store/       reducer.ts, actions.ts, selectors.ts, persist.ts
  mcp/         register.ts, tools/*.ts, confirm.ts
  ui/          views, components, live-region.tsx
```

`engine/` and `store/` must not import from `ui/` or `mcp/`. Tools in `mcp/tools/` are
thin adapters: parse input → call engine/store → shape a JSON response. The reasoning
lives in `engine/`, which is why it is testable in isolation.

---

## 13. Testing

| Layer | Tool | Coverage target |
|---|---|---|
| Fit engine | Vitest | Every rule: pass, fail, and `unknown` branch |
| Aggregation | Vitest | Precedence order across all four states |
| Emphasis / neighbours | Vitest | Ordering per persona; neighbour selection threshold; the near-identical-form hard case |
| Tool adapters | Vitest | Schema validation, gating, refusal paths, `descriptionDepth` reporting |
| Accessibility | Playwright + `axe-core` | Zero violations on all six views |
| Keyboard | Playwright | Full purchase flow without a mouse |

TDD applies to `engine/` — rules are written test-first.

---

## 14. Deliverables mapping

| Requirement | Where satisfied |
|---|---|
| Real `registerTool` code visible in repo | `src/mcp/tools/*.ts` |
| Open source license in About | Root `LICENSE` (MIT) + repo metadata |
| Setup instructions | `README.md` |
| Live URL, free, through 2026-09-21 | Vercel |
| Demo video < 3 min, audio narration | Arc in §15 |
| Text description (4 required answers) | `docs/submission.md` |

## 15. Demo video arc (< 3 min)

1. Pick persona **Sam** (low vision, screen reader) — one click, session live
2. `set_display_mode` → whole page visibly transforms (large text, high contrast, images
   swapped for descriptions). The clearest possible proof a tool call did something real.
3. `search_products "pasta sauce"` — cards render with fit badges and contrast-first
   summaries; one `blocked`
4. `describe_product` on a jar → non-visual description, then the shampoo/conditioner/
   body-wash confusable case: *"here's how you'll tell them apart by touch"*
5. `check_product_fit` on the blocked jar — verdicts, contrast reason leads for Sam
6. `find_alternative` → a product that passes
7. `add_to_cart` with reason → activity panel narrates it
8. Attempt `add_to_cart` on a hard-blocked item → **confirmation gate fires**
9. `review_cart` → audit surfaces an allergen conflict
10. `checkout` → gated, confirmed, order created
11. `cancel_order` on a **shipped** order → **tool correctly refuses**, redirects to returns
12. `request_return` with `replacement` → engine proposes an item that actually fits

Closing image: the activity panel showing the full reasoned trail.

At 12 steps this is tight for 3 minutes — steps 6–9 compress to a brisk montage; the
narration budget goes to steps 2, 4, and 11.

---

## 16. Out of scope

Real payments · real retail data · returns-feedback learning · multi-user accounts ·
server-side persistence · shipping logistics · i18n beyond English · AI-generated image
descriptions (all descriptions are hand-authored) · full-depth descriptions for the
whole catalog (§11.1).
