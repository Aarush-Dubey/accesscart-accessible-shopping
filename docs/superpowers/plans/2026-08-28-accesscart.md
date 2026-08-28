# AccessCart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build AccessCart — a WebMCP storefront where an agent shops for people with access needs, and every action carries a reason checked against that person's body, visible on screen and narrated to assistive tech.

**Architecture:** Pure-function fit engine (`engine/`) scores products against a capability profile. A single reducer store (`store/`) is the one source of truth; both the UI and the 14 WebMCP tools dispatch the same actions — tools never touch the DOM. Tools (`mcp/`) are thin adapters over engine + store. React UI (`ui/`) renders store state and narrates every change through an ARIA live region.

**Tech Stack:** Vite, React 18, TypeScript (strict), Tailwind CSS, Radix UI primitives, Vitest, Playwright + axe-core, deployed to Vercel.

**Spec:** `docs/superpowers/specs/2026-08-28-accesscart-design.md` — read it alongside this plan.

## Global Constraints

- **WebMCP registration:** `document.modelContext.registerTool()` with feature-detect fallback to `navigator.modelContext`. Pass `{ signal }` (an `AbortSignal`) in options for teardown — there is no `unregisterTool`. Never call `provideContext()` (removed from spec).
- **`execute` return:** plain JSON-serializable objects, NOT MCP content blocks (`{content:[...]}`).
- **`readOnlyHint: true`** on all 8 read tools: `get_shopper_profile`, `search_products`, `check_product_fit`, `compare_products`, `find_alternative`, `review_cart`, `list_orders`, `describe_product`.
- **SecureContext only:** WebMCP requires HTTPS. `localhost` counts for dev.
- **Target runtimes:** Chrome 149+ with `chrome://flags/#enable-webmcp-testing`, and ChatGPT's in-app browser.
- **`engine/` and `store/` must not import from `ui/` or `mcp/`.** Enforced by an ESLint `no-restricted-imports` rule (Task 1).
- **WCAG 2.2 AA.** Fit badges always carry icon + text, never colour alone. `aria-live="polite"` for narration, `assertive` only for blocking confirmations.
- **License:** MIT, `LICENSE` at repo root.
- **All user-facing copy in English.**
- **Adaptive output constraint:** emphasis reorders/selects output fields; it must never omit a `fail` verdict or change a computed `FitState`.
- **Gated tools are human-only (ruling C6, 2026-08-28):** `checkout`, `cancel_order`, `request_return`, and `add_to_cart` on a hard-constraint violation have **no `confirm` input parameter**. `execute` registers a pending confirmation via `deps.confirm.create(...)`, `await`s the returned promise, and only then dispatches (on `true`) or returns `refused("Cancelled by the shopper.")` (on `false` / `clearAll`). The agent cannot self-confirm. This supersedes the `{ confirm: true }` re-call path described in the Task 10 / Task 16 text below.
- **Commit after every task.** Conventional Commits style. End commit messages with `Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>`.

---

## File Structure

```
LICENSE                         MIT
README.md                       setup + WebMCP testing instructions
index.html                      Vite entry
vite.config.ts                  Vite + Vitest config
tsconfig.json                   strict
tailwind.config.ts
.eslintrc.cjs                   includes no-restricted-imports for engine/store
playwright.config.ts
vercel.json                     SPA rewrite

src/
  types.ts                      ALL shared types — the vocabulary of the app
  main.tsx                      React mount + tool registration lifecycle
  App.tsx                       shell: landmarks, skip link, routing, live region

  data/
    catalog.ts                  ~70 typed Product records (24 in Task 2, rest in Task 17)
    personas.ts                 Ren, Devi, Sam
    seed-orders.ts              one delivered, one shipped, one preparing

  engine/                       PURE. no I/O, no React, no store, no mcp imports.
    rules.ts                    one predicate fn per rule + tremorRank
    evaluate.ts                 (Product, Profile) -> Verdict[]
    aggregate.ts                Verdict[] -> FitState  (precedence)
    emphasis.ts                 emphasisOrder(profile) -> RuleId[]
    neighbours.ts               confusable neighbours + feature diff
    alternatives.ts             candidates passing the rules a product failed

  store/
    actions.ts                  Action union + creators
    reducer.ts                  (State, Action) -> State  (pure)
    selectors.ts                derived views (catalog+fit, cart+fit, budget)
    persist.ts                  versioned localStorage load/save/reset
    StoreProvider.tsx           React context, useStore/useDispatch, undo history

  mcp/
    register.ts                 registerTools(store): feature-detect + AbortController
    confirm.ts                  pending-confirmation registry
    respond.ts                  shared response shapers (ok / needsConfirmation / refused)
    tools/
      profile.ts               get_shopper_profile, update_shopper_profile
      discovery.ts             search_products, check_product_fit, compare_products, find_alternative
      cart.ts                  add_to_cart, review_cart
      orders.ts                checkout, list_orders, cancel_order, request_return
      describe.ts              describe_product
      display.ts               set_display_mode

  ui/
    LiveRegion.tsx             polite + assertive announcer, subscribes to store
    displayMode.ts             applyDisplayMode(mode): sets data-* on <html>
    theme.css                  CSS custom properties keyed off data-* attributes
    components/
      FitBadge.tsx             icon + label + colour, never colour alone
      VerdictTable.tsx         per-rule verdicts, ordered by emphasis
      ProductCard.tsx
      DescribePanel.tsx        non-visual description + neighbour diffs
      ConfirmDialog.tsx        focus-trapped, keyboard-reachable
      ActivityLog.tsx          chronological entries + undo buttons
    views/
      CatalogView.tsx
      ProductView.tsx
      CartView.tsx
      OrdersView.tsx
      ProfileView.tsx

tests/
  e2e/
    axe.spec.ts                zero violations on all 6 surfaces
    keyboard-purchase.spec.ts  full flow, no mouse

docs/
  submission.md                the 4 required written answers
```

---

## Phase 1 — Foundation

### Task 1: Project scaffold, types, license

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `.eslintrc.cjs`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/ui/theme.css`, `LICENSE`, `README.md`, `.gitignore`, `vercel.json`
- Create: `src/types.ts`
- Test: `src/types.test.ts`

**Interfaces:**
- Produces — the complete type vocabulary. Every later task imports from `src/types.ts`:

```ts
// ---- claims ----
export type EvidenceSource = "manufacturer" | "lab-tested" | "user-reported" | "inferred";
export interface Evidence {
  source: EvidenceSource;
  detail: string;
  verifiedAt: string;          // ISO date
  sampleSize?: number;
}
export interface Claim<T> {
  value: T | null;             // null == genuinely unknown
  evidence: Evidence;
  confidence: number;          // 0..1
}

// ---- product ----
export type Category = "kitchen" | "household" | "personal-care" | "pantry";
export type OpeningType =
  | "twist-cap" | "pull-tab" | "flip-top" | "screw-lid" | "vacuum-seal" | "none";
export type ControlType =
  | "physical-button" | "touchscreen" | "dial" | "voice" | "none";

export interface OpeningMechanism {
  type: OpeningType;
  capDiameterMm: number;
  requiredTorqueNm: number;
  oneHandedOperable: boolean;
}

export interface ProductA11y {
  openingMechanism: Claim<OpeningMechanism>;
  weightG: Claim<number>;
  graspSpanMm: Claim<number>;
  controlType: Claim<ControlType>;
  textContrastRatio: Claim<number>;
  tactileMarkings: Claim<boolean>;
  screenReaderTested: Claim<boolean>;
  requiresTwoHands: Claim<boolean>;
}

export type DescriptionDepth = "full" | "basic";
export interface ProductDescription {
  depth: DescriptionDepth;
  physicalForm: string;        // always present
  operation: string;           // always present
  sizeReference?: string;
  tactileLandmarks?: string;
  distinguishability?: string;
  visualAppearance?: string;
  colorContrastNote?: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price: number;
  imageAlt: string;
  stock: number;
  a11y: ProductA11y;
  description: ProductDescription;
  allergens: string[];
}

// ---- profile ----
export type TremorLevel = "none" | "mild" | "moderate" | "severe";
export interface Capabilities {
  maxGripTorqueNm: number | null;
  maxGraspSpanMm: number | null;
  oneHandedOnly: boolean;
  maxLiftWeightG: number | null;
  maxReachHeightCm: number | null;
  minTextContrastRatio: number | null;
  tremor: TremorLevel;
  usesScreenReader: boolean;
  needsTactileMarkings: boolean;
}
export interface Preferences {
  budgetCeiling: number | null;
  avoidAllergens: string[];
}
export type CapabilityKey = keyof Capabilities | "avoidAllergens" | "budgetCeiling";
export interface Profile {
  id: string;
  label: string;
  capabilities: Capabilities;
  preferences: Preferences;
  hardConstraints: CapabilityKey[];
}

// ---- display mode ----
export interface DisplayMode {
  textScale: 1 | 1.25 | 1.5 | 2;
  contrast: "standard" | "high" | "inverted";
  density: "comfortable" | "spacious";
  motion: "full" | "reduced";
  imagery: "shown" | "hidden";
}

// ---- verdicts / fit ----
export type RuleId =
  | "grip-torque" | "grasp-span" | "one-handed" | "lift-weight"
  | "contrast" | "tactile" | "screen-reader" | "tremor-controls"
  | "allergens" | "budget";
export type VerdictStatus = "pass" | "fail" | "unknown";
export type Severity = "hard" | "soft";
export interface Verdict {
  ruleId: RuleId;
  status: VerdictStatus;
  reason: string;              // human sentence
  evidence: Evidence | null;
  confidence: number;
  severity: Severity;
}
export type FitState = "good" | "caution" | "unverified" | "blocked";

// ---- orders ----
export type OrderStatus = "placed" | "preparing" | "shipped" | "delivered" | "cancelled";
export interface OrderLine {
  productId: string;
  qty: number;
  unitPrice: number;
  reason: string;
}
export type ReturnResolution = "refund" | "replacement";
export type ReturnReasonCode =
  | "could-not-operate" | "wrong-fit" | "damaged" | "changed-mind";
export interface ReturnRecord {
  id: string;
  lineProductIds: string[];
  resolution: ReturnResolution;
  reasonCode: ReturnReasonCode;
  note: string;
  refundAmount: number | null;
  replacementProductId: string | null;
  createdAt: string;
}
export interface Order {
  id: string;
  placedAt: string;
  status: OrderStatus;
  lines: OrderLine[];
  total: number;
  returns: ReturnRecord[];
}

// ---- cart ----
export interface CartLine {
  productId: string;
  qty: number;
  reason: string;
}
```

- [ ] **Step 1: Scaffold the Vite project**

Run:
```bash
npm create vite@latest . -- --template react-ts
npm install
npm install -D tailwindcss postcss autoprefixer vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom eslint-plugin-react-hooks
npm install @radix-ui/react-dialog @radix-ui/react-slider @radix-ui/react-tabs
npx tailwindcss init -p
```

- [ ] **Step 2: Configure strict TS, Vitest, ESLint boundary rule**

`tsconfig.json` — set `"strict": true`, `"noUncheckedIndexedAccess": true`.

`vite.config.ts`:
```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", setupFiles: ["./src/test-setup.ts"], globals: true },
});
```

`src/test-setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

`.eslintrc.cjs` — add the architecture boundary:
```js
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint", "react-hooks"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  overrides: [
    {
      files: ["src/engine/**/*.ts", "src/store/reducer.ts", "src/store/actions.ts",
              "src/store/selectors.ts", "src/store/persist.ts"],
      rules: {
        "no-restricted-imports": ["error", {
          patterns: ["**/ui/**", "**/mcp/**", "react", "react-dom"],
        }],
      },
    },
  ],
};
```

- [ ] **Step 3: Write `src/types.ts`**

Paste the full Interfaces block above.

- [ ] **Step 4: Write the failing test**

`src/types.test.ts`:
```ts
import { describe, it, expectTypeOf } from "vitest";
import type { Product, Profile, Verdict, FitState } from "./types";

describe("types", () => {
  it("Product.allergens is a string array", () => {
    expectTypeOf<Product["allergens"]>().toEqualTypeOf<string[]>();
  });
  it("FitState has exactly four members", () => {
    expectTypeOf<FitState>().toEqualTypeOf<"good" | "caution" | "unverified" | "blocked">();
  });
  it("Verdict.evidence is nullable", () => {
    expectTypeOf<Verdict["evidence"]>().toBeNullable();
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

Run: `npx vitest run src/types.test.ts`
Expected: FAIL — `src/types.ts` not found / exports missing.

- [ ] **Step 6: Make it pass**

Confirm `src/types.ts` compiles and exports resolve. Run: `npx vitest run src/types.test.ts` → PASS. Then `npx tsc --noEmit` → clean.

- [ ] **Step 7: License, README skeleton, deployment config**

`LICENSE` — full MIT text, copyright `2026 Aarush Dubey`.

`README.md` — sections: What it is (2 sentences), Live demo (placeholder URL), Local setup (`npm install && npm run dev`), **Testing with WebMCP** (Chrome 149+, enable `chrome://flags/#enable-webmcp-testing`, open the URL, open the agent panel, try "set the display mode to high contrast"), Tool list (table of 14), Architecture (1 paragraph: engine/store/mcp/ui, tools dispatch store actions), License.

`vercel.json`:
```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

`src/App.tsx` — minimal shell for now: `<a class="skip-link" href="#main">Skip to content</a>`, `<header>`, `<main id="main">AccessCart</main>`. Wire `src/ui/theme.css` import in `main.tsx`.

- [ ] **Step 8: Verify build**

Run: `npm run build`
Expected: succeeds, no type errors.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite project, core types, MIT license

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 2: Personas, seed orders, demo-path catalog

**Files:**
- Create: `src/data/personas.ts`, `src/data/seed-orders.ts`, `src/data/catalog.ts`
- Test: `src/data/catalog.test.ts`, `src/data/personas.test.ts`

**Interfaces:**
- Consumes: all types from `src/types.ts`.
- Produces:
  - `export const PERSONAS: Record<"ren" | "devi" | "sam", Profile>`
  - `export const DEFAULT_DISPLAY_MODE: DisplayMode` and `export const PERSONA_DISPLAY: Record<string, Partial<DisplayMode>>`
  - `export const CATALOG: Product[]` (24 here; grows to ~70 in Task 17)
  - `export const SEED_ORDERS: Order[]` (exactly 3: statuses `delivered`, `shipped`, `preparing`)
  - `export function productById(id: string): Product | undefined`

- [ ] **Step 1: Write personas**

`src/data/personas.ts` — three `Profile` objects. Exact capability values from spec §4:

```ts
import type { Profile, DisplayMode } from "../types";

export const PERSONAS: Record<"ren" | "devi" | "sam", Profile> = {
  ren: {
    id: "ren", label: "Ren — limited grip strength",
    capabilities: {
      maxGripTorqueNm: 1.2, maxGraspSpanMm: 70, oneHandedOnly: false,
      maxLiftWeightG: 2000, maxReachHeightCm: null, minTextContrastRatio: null,
      tremor: "none", usesScreenReader: false, needsTactileMarkings: false,
    },
    preferences: { budgetCeiling: 80, avoidAllergens: [] },
    hardConstraints: ["maxGripTorqueNm", "maxGraspSpanMm", "maxLiftWeightG"],
  },
  devi: {
    id: "devi", label: "Devi — one-handed after stroke",
    capabilities: {
      maxGripTorqueNm: null, maxGraspSpanMm: null, oneHandedOnly: true,
      maxLiftWeightG: null, maxReachHeightCm: 140, minTextContrastRatio: null,
      tremor: "moderate", usesScreenReader: false, needsTactileMarkings: false,
    },
    preferences: { budgetCeiling: null, avoidAllergens: [] },
    hardConstraints: ["oneHandedOnly"],
  },
  sam: {
    id: "sam", label: "Sam — low vision, screen reader user",
    capabilities: {
      maxGripTorqueNm: null, maxGraspSpanMm: null, oneHandedOnly: false,
      maxLiftWeightG: null, maxReachHeightCm: null, minTextContrastRatio: 7.0,
      tremor: "none", usesScreenReader: true, needsTactileMarkings: true,
    },
    preferences: { budgetCeiling: null, avoidAllergens: ["nuts"] },
    hardConstraints: ["avoidAllergens"],
  },
};

export const DEFAULT_DISPLAY_MODE: DisplayMode = {
  textScale: 1, contrast: "standard", density: "comfortable",
  motion: "full", imagery: "shown",
};

export const PERSONA_DISPLAY: Record<string, Partial<DisplayMode>> = {
  sam: { textScale: 1.5, contrast: "high" },
};
```

- [ ] **Step 2: Write the catalog helper + 24 products**

`src/data/catalog.ts`. Author 24 `Product` records — 6 per category. Requirements the tests will enforce:
- **≥ 3 products per category** carry a `blocked` trigger for at least one persona (e.g. `requiredTorqueNm: 2.4` blocks Ren).
- **≥ 3 total** have a `null` claim value somewhere in `a11y` (drives `unverified`).
- **Exactly 3** products are the near-identical-form set: `personal-care` bottles named "… Shampoo", "… Conditioner", "… Body Wash", same `physicalForm` string, `graspSpanMm` within 3mm, distinguished only by `tactileLandmarks` / `distinguishability`.
- **≥ 1 alternative per blocked product in the same category** that passes the rule the blocked one fails (so `find_alternative` never dead-ends).
- Every product on the demo path (spec §15) has `description.depth: "full"` with all 7 fields.
- The pasta-sauce pair: one twist-cap jar (`requiredTorqueNm: 2.4`, `capDiameterMm: 85`, `oneHandedOperable: false`) that blocks Ren; one pull-tab jar (`type: "pull-tab"`, `requiredTorqueNm: 0`, `oneHandedOperable: true`) that passes. One of them contains `allergens: ["nuts"]` (a pesto) to drive Sam's `review_cart` allergen beat.

```ts
import type { Product } from "../types";

const mfr = (detail: string, confidence = 0.9): import("../types").Evidence & { __brand?: never } =>
  ({ source: "manufacturer", detail, verifiedAt: "2026-08-01" });

// helper to cut boilerplate on fully-known claims
function known<T>(value: T, detail: string, confidence = 0.9) {
  return { value, evidence: { source: "manufacturer" as const, detail, verifiedAt: "2026-08-01" }, confidence };
}
function unknown<T>(detail: string) {
  return { value: null as T | null, evidence: { source: "inferred" as const, detail, verifiedAt: "2026-08-01" }, confidence: 0.2 };
}

export const CATALOG: Product[] = [
  // --- authored records; see requirements above ---
];

export function productById(id: string): Product | undefined {
  return CATALOG.find((p) => p.id === id);
}
```

Author the 24 records inline. Keep prices realistic (£1–£40). This step is data entry — take the time to satisfy every bullet above; the tests below check them mechanically.

- [ ] **Step 3: Write seed orders**

`src/data/seed-orders.ts` — exactly 3 `Order`s referencing real catalog ids:
- `ord-1001` status `delivered`, `placedAt` 10 days ago (`"2026-08-18T10:00:00Z"`), 2 lines, `returns: []`.
- `ord-1002` status `shipped`, `placedAt` 3 days ago, 1 line, `returns: []`.
- `ord-1003` status `preparing`, `placedAt` today, 2 lines, `returns: []`.
`total` = sum of `unitPrice * qty`. Every `line.reason` a plausible sentence.

- [ ] **Step 4: Write the failing tests**

`src/data/personas.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { PERSONAS } from "./personas";

describe("personas", () => {
  it("has ren, devi, sam", () => {
    expect(Object.keys(PERSONAS).sort()).toEqual(["devi", "ren", "sam"]);
  });
  it("every hardConstraint names a real capability or preference key", () => {
    const keys = new Set([
      "maxGripTorqueNm","maxGraspSpanMm","oneHandedOnly","maxLiftWeightG",
      "maxReachHeightCm","minTextContrastRatio","tremor","usesScreenReader",
      "needsTactileMarkings","avoidAllergens","budgetCeiling",
    ]);
    for (const p of Object.values(PERSONAS))
      for (const k of p.hardConstraints) expect(keys.has(k)).toBe(true);
  });
});
```

`src/data/catalog.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { CATALOG, productById } from "./catalog";
import { SEED_ORDERS } from "./seed-orders";

describe("catalog", () => {
  it("has at least 24 products across all four categories", () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(24);
    const cats = new Set(CATALOG.map((p) => p.category));
    expect([...cats].sort()).toEqual(["household", "kitchen", "pantry", "personal-care"]);
  });
  it("ids are unique", () => {
    expect(new Set(CATALOG.map((p) => p.id)).size).toBe(CATALOG.length);
  });
  it("has at least 3 products with a null claim value", () => {
    const withUnknown = CATALOG.filter((p) =>
      Object.values(p.a11y).some((c) => c.value === null));
    expect(withUnknown.length).toBeGreaterThanOrEqual(3);
  });
  it("contains the 3 near-identical personal-care bottles", () => {
    const set = CATALOG.filter((p) =>
      p.category === "personal-care" &&
      /shampoo|conditioner|body wash/i.test(p.name));
    expect(set.length).toBeGreaterThanOrEqual(3);
    const forms = new Set(set.map((p) => p.description.physicalForm));
    expect(forms.size).toBe(1); // same physical form -> genuinely confusable
  });
  it("every full-depth description has all seven fields", () => {
    for (const p of CATALOG) {
      if (p.description.depth !== "full") continue;
      for (const f of ["sizeReference","tactileLandmarks","distinguishability",
                       "visualAppearance","colorContrastNote"] as const)
        expect(p.description[f], `${p.id}.${f}`).toBeTruthy();
    }
  });
});

describe("seed orders", () => {
  it("has exactly three orders: delivered, shipped, preparing", () => {
    expect(SEED_ORDERS.map((o) => o.status).sort())
      .toEqual(["delivered", "preparing", "shipped"]);
  });
  it("every order line references a real product", () => {
    for (const o of SEED_ORDERS)
      for (const l of o.lines) expect(productById(l.productId), l.productId).toBeDefined();
  });
  it("order total equals sum of lines", () => {
    for (const o of SEED_ORDERS) {
      const sum = o.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
      expect(o.total).toBeCloseTo(sum, 2);
    }
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

Run: `npx vitest run src/data/`
Expected: FAIL — modules missing / requirements unmet.

- [ ] **Step 6: Fill catalog data until green**

Iterate on `catalog.ts` and `seed-orders.ts` until all data tests pass.
Run: `npx vitest run src/data/` → PASS. `npx tsc --noEmit` → clean.

- [ ] **Step 7: Commit**

```bash
git add src/data
git commit -m "feat: add personas, seed orders, and 24-product demo catalog

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Phase 2 — Fit Engine (pure, TDD)

### Task 3: Rule predicates

**Files:**
- Create: `src/engine/rules.ts`
- Test: `src/engine/rules.test.ts`

**Interfaces:**
- Consumes: `Product`, `Profile`, `Capabilities`, `TremorLevel`, `RuleId`, `Verdict`, `Evidence` from types.
- Produces:

```ts
export function tremorRank(t: TremorLevel): 0 | 1 | 2 | 3;

// Each rule: given the product + profile, decide if the rule APPLIES,
// and if so return a Verdict. Returns null when the rule does not apply.
export interface RuleContext { product: Product; profile: Profile; }
export type Rule = {
  id: RuleId;
  defaultSeverity: Severity;
  reads: CapabilityKey;               // key checked against profile.hardConstraints
  run(ctx: RuleContext): Omit<Verdict, "severity"> | null;
};
export const RULES: Rule[];           // all 10, in the order listed in spec §6.1
export const CART_RULE_IDS: ReadonlySet<RuleId>;  // {"budget"}
```

Verdict `reason` must be a complete human sentence naming the numbers, e.g.
`"Cap needs 2.4 Nm to open; your one-handed limit is 1.2 Nm."` For `unknown`:
`"No data on whether a screen reader has been tested with this product."`

- [ ] **Step 1: Write failing tests — one describe block per rule**

`src/engine/rules.test.ts`. For each of the 10 rules, cover: applies+pass, applies+fail, applies+unknown (where the claim can be null), does-not-apply. Plus `tremorRank`. Sketch:

```ts
import { describe, it, expect } from "vitest";
import { RULES, tremorRank } from "./rules";
import { PERSONAS } from "../data/personas";
import type { Product, Profile } from "../types";
import { makeProduct } from "../test/factories"; // Task 3 Step 2

const rule = (id: string) => RULES.find((r) => r.id === id)!;

describe("tremorRank", () => {
  it("orders none<mild<moderate<severe", () => {
    expect(tremorRank("none")).toBeLessThan(tremorRank("mild"));
    expect(tremorRank("moderate")).toBeLessThan(tremorRank("severe"));
  });
});

describe("grip-torque", () => {
  const r = rule("grip-torque");
  it("fails when required torque exceeds the profile limit", () => {
    const p = makeProduct({ torqueNm: 2.4 });
    const v = r.run({ product: p, profile: PERSONAS.ren });
    expect(v?.status).toBe("fail");
    expect(v?.reason).toMatch(/2\.4/);
  });
  it("passes when required torque is within the limit", () => {
    const v = r.run({ product: makeProduct({ torqueNm: 0.5 }), profile: PERSONAS.ren });
    expect(v?.status).toBe("pass");
  });
  it("unknown when the opening-mechanism claim is null", () => {
    const v = r.run({ product: makeProduct({ opening: null }), profile: PERSONAS.ren });
    expect(v?.status).toBe("unknown");
  });
  it("does not apply when the profile has no grip limit", () => {
    expect(r.run({ product: makeProduct({ torqueNm: 2.4 }), profile: PERSONAS.sam })).toBeNull();
  });
});
// ... grasp-span, one-handed, lift-weight, contrast, tactile,
//     screen-reader, tremor-controls, allergens, budget
```

`budget` rule test: it reads `cart total`, not a product — assert `r.run` returns `null` for a bare product context and that the rule id is in `CART_RULE_IDS`. The actual budget check lives in `evaluate`/selectors (Task 4/6).

- [ ] **Step 2: Write a product factory for tests**

`src/test/factories.ts`:
```ts
import type { Product, Claim, Evidence } from "../types";
const ev: Evidence = { source: "manufacturer", detail: "test", verifiedAt: "2026-08-01" };
const c = <T,>(value: T | null): Claim<T> => ({ value, evidence: ev, confidence: 0.9 });

export function makeProduct(o: {
  torqueNm?: number; capMm?: number; oneHanded?: boolean; opening?: null;
  weightG?: number | null; graspMm?: number | null; control?: any;
  contrast?: number | null; tactile?: boolean | null; srTested?: boolean | null;
  twoHands?: boolean | null; allergens?: string[]; category?: Product["category"];
} = {}): Product {
  return {
    id: "test-1", name: "Test", brand: "T", category: o.category ?? "pantry",
    price: 5, imageAlt: "a test product", stock: 10, allergens: o.allergens ?? [],
    description: { depth: "basic", physicalForm: "a small jar", operation: "twist the lid" },
    a11y: {
      openingMechanism: o.opening === null ? c<any>(null) : c({
        type: "twist-cap", capDiameterMm: o.capMm ?? 60,
        requiredTorqueNm: o.torqueNm ?? 1.0, oneHandedOperable: o.oneHanded ?? true,
      }),
      weightG: c(o.weightG === undefined ? 300 : o.weightG),
      graspSpanMm: c(o.graspMm === undefined ? 55 : o.graspMm),
      controlType: c(o.control ?? "none"),
      textContrastRatio: c(o.contrast === undefined ? 8 : o.contrast),
      tactileMarkings: c(o.tactile === undefined ? true : o.tactile),
      screenReaderTested: c(o.srTested === undefined ? true : o.srTested),
      requiresTwoHands: c(o.twoHands === undefined ? false : o.twoHands),
    },
  };
}
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/engine/rules.test.ts`
Expected: FAIL — `./rules` has no exports.

- [ ] **Step 4: Implement `rules.ts`**

Implement `tremorRank`, then each `Rule` per spec §6.1 (columns: reads-key, applies-when, fails-when, default severity). A rule returns `null` when its "applies when" is false. When the input claim's `value` is `null` and the rule would otherwise apply, return `status: "unknown"` with `evidence: claim.evidence` and `confidence: claim.confidence`. On pass/fail, carry the claim's `evidence` and `confidence` through.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/engine/rules.test.ts` → PASS.

- [ ] **Step 6: Commit**

```bash
git add src/engine/rules.ts src/engine/rules.test.ts src/test/factories.ts
git commit -m "feat(engine): fit rule predicates with pass/fail/unknown branches

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 4: Evaluate + aggregate

**Files:**
- Create: `src/engine/evaluate.ts`, `src/engine/aggregate.ts`
- Test: `src/engine/evaluate.test.ts`, `src/engine/aggregate.test.ts`

**Interfaces:**
- Consumes: `RULES`, `CART_RULE_IDS` from `rules.ts`; types.
- Produces:

```ts
// evaluate.ts
export interface EvaluateOptions { cartTotal?: number; }
export function evaluate(product: Product, profile: Profile, opts?: EvaluateOptions): Verdict[];
//   - runs every non-cart rule that applies
//   - promotes a verdict's severity to "hard" if rule.reads is in profile.hardConstraints,
//     else uses rule.defaultSeverity
//   - if opts.cartTotal is provided AND profile.preferences.budgetCeiling != null,
//     also emits the budget verdict

// aggregate.ts
export function aggregate(verdicts: Verdict[]): FitState;
//   precedence: any hard fail -> "blocked"
//               else any hard unknown -> "unverified"
//               else any soft fail OR any hard pass with confidence < 0.6 -> "caution"
//               else -> "good"
export function worstOf(a: FitState, b: FitState): FitState;
```

- [ ] **Step 1: Write failing tests for `aggregate`**

`src/engine/aggregate.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { aggregate } from "./aggregate";
import type { Verdict } from "../types";

const v = (o: Partial<Verdict>): Verdict => ({
  ruleId: "grip-torque", status: "pass", reason: "", evidence: null,
  confidence: 0.9, severity: "soft", ...o,
});

describe("aggregate precedence", () => {
  it("hard fail -> blocked (even with other unknowns)", () => {
    expect(aggregate([v({ severity: "hard", status: "fail" }),
                      v({ severity: "hard", status: "unknown" })])).toBe("blocked");
  });
  it("hard unknown, no hard fail -> unverified", () => {
    expect(aggregate([v({ severity: "hard", status: "unknown" }),
                      v({ severity: "soft", status: "fail" })])).toBe("unverified");
  });
  it("soft fail only -> caution", () => {
    expect(aggregate([v({ severity: "soft", status: "fail" })])).toBe("caution");
  });
  it("hard pass with low confidence -> caution", () => {
    expect(aggregate([v({ severity: "hard", status: "pass", confidence: 0.4 })])).toBe("caution");
  });
  it("all clean -> good", () => {
    expect(aggregate([v({ status: "pass" }), v({ severity: "hard", status: "pass" })])).toBe("good");
  });
  it("empty -> good", () => {
    expect(aggregate([])).toBe("good");
  });
});
```

- [ ] **Step 2: Write failing tests for `evaluate`**

`src/engine/evaluate.test.ts` — using real `CATALOG` + `PERSONAS`:
```ts
import { describe, it, expect } from "vitest";
import { evaluate } from "./evaluate";
import { aggregate } from "./aggregate";
import { CATALOG } from "../data/catalog";
import { PERSONAS } from "../data/personas";

describe("evaluate", () => {
  it("promotes severity to hard when the rule's key is a hard constraint", () => {
    const jar = CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;
    const vs = evaluate(jar, PERSONAS.ren);
    const grip = vs.find((x) => x.ruleId === "grip-torque")!;
    expect(grip.severity).toBe("hard");
    expect(aggregate(vs)).toBe("blocked");
  });
  it("omits the budget verdict unless cartTotal is supplied", () => {
    const vs = evaluate(CATALOG[0], PERSONAS.ren);
    expect(vs.some((x) => x.ruleId === "budget")).toBe(false);
  });
  it("emits budget verdict when cartTotal exceeds Ren's ceiling", () => {
    const vs = evaluate(CATALOG[0], PERSONAS.ren, { cartTotal: 200 });
    expect(vs.find((x) => x.ruleId === "budget")?.status).toBe("fail");
  });
  it("every persona can reach every fit state somewhere in the catalog", () => {
    for (const persona of Object.values(PERSONAS)) {
      const states = new Set(CATALOG.map((p) => aggregate(evaluate(p, persona))));
      for (const s of ["good", "caution", "unverified", "blocked"] as const)
        expect(states, `${persona.id} / ${s}`).toContain(s);
    }
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/engine/evaluate.test.ts src/engine/aggregate.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement `aggregate.ts` then `evaluate.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/engine/`
Expected: PASS. If "every persona reaches every fit state" fails, adjust catalog data in Task 2's file (this is the feedback loop that proves the catalog is balanced).

- [ ] **Step 6: Commit**

```bash
git add src/engine/evaluate.ts src/engine/aggregate.ts src/engine/*.test.ts
git commit -m "feat(engine): evaluate products and aggregate to a fit state

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 5: Emphasis, neighbours, alternatives

**Files:**
- Create: `src/engine/emphasis.ts`, `src/engine/neighbours.ts`, `src/engine/alternatives.ts`
- Test: `src/engine/emphasis.test.ts`, `src/engine/neighbours.test.ts`, `src/engine/alternatives.test.ts`

**Interfaces:**
- Produces:

```ts
// emphasis.ts
export type EmphasisTopic = RuleId | "operation" | "tactile-landmarks"
  | "visual-appearance" | "size" | "contrast-note";
export function emphasisOrder(profile: Profile): EmphasisTopic[];
//   deterministic ranking; topics not relevant to the profile still appear, at the end
export function orderVerdicts(verdicts: Verdict[], profile: Profile): Verdict[];
//   stable sort by emphasisOrder position; NON-emphasised fails still present

// neighbours.ts
export interface NeighbourDiff {
  productId: string;
  name: string;
  differences: string[];    // human sentences: "Ridged cap, not smooth."
}
export function confusableNeighbours(
  target: Product, pool: Product[], explicitIds?: string[]
): NeighbourDiff[];
//   same category; |graspSpanMm delta| <= 5 OR identical physicalForm string;
//   explicitIds always included regardless of similarity; target excluded;
//   max 4 results, closest first

// alternatives.ts
export interface Alternative { product: Product; nowPasses: RuleId[]; fit: FitState; }
export function findAlternatives(
  target: Product, profile: Profile, pool: Product[], excludeRules?: RuleId[]
): Alternative[];
//   same category, not the target; must pass every rule `target` currently fails
//   (minus excludeRules); sorted by fit (good first) then price asc; max 5
```

- [ ] **Step 1: Write failing tests**

`emphasis.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { emphasisOrder, orderVerdicts } from "./emphasis";
import { PERSONAS } from "../data/personas";

describe("emphasisOrder", () => {
  it("puts operation & tactile first for a screen-reader user", () => {
    const o = emphasisOrder(PERSONAS.sam);
    expect(o.indexOf("operation")).toBeLessThan(o.indexOf("grip-torque"));
    expect(o.indexOf("tactile-landmarks")).toBeLessThan(o.indexOf("grip-torque"));
  });
  it("puts grip topics first for Ren", () => {
    const o = emphasisOrder(PERSONAS.ren);
    expect(o.indexOf("grip-torque")).toBeLessThan(o.indexOf("contrast"));
  });
  it("is a permutation containing every topic exactly once", () => {
    const o = emphasisOrder(PERSONAS.devi);
    expect(new Set(o).size).toBe(o.length);
  });
});

describe("orderVerdicts", () => {
  it("keeps a non-emphasised fail in the list", () => {
    const verdicts = [
      { ruleId: "contrast", status: "fail", severity: "soft", reason: "", evidence: null, confidence: 1 },
      { ruleId: "grip-torque", status: "pass", severity: "hard", reason: "", evidence: null, confidence: 1 },
    ] as any;
    const out = orderVerdicts(verdicts, PERSONAS.ren);
    expect(out.some((v: any) => v.ruleId === "contrast" && v.status === "fail")).toBe(true);
  });
});
```

`neighbours.test.ts` — assert the 3 personal-care bottles are mutual neighbours and the diff sentences mention the distinguishing landmark; assert a kitchen appliance is NOT a neighbour of a pantry jar.

`alternatives.test.ts` — the torque-2.4 pasta jar for Ren yields the pull-tab jar with `nowPasses` containing `"grip-torque"`; `excludeRules: ["grip-torque"]` widens results.

- [ ] **Step 2: Run tests to verify they fail** — `npx vitest run src/engine/emphasis.test.ts src/engine/neighbours.test.ts src/engine/alternatives.test.ts` → FAIL.

- [ ] **Step 3: Implement the three modules.**

- [ ] **Step 4: Run tests to verify they pass** — `npx vitest run src/engine/` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/emphasis.ts src/engine/neighbours.ts src/engine/alternatives.ts src/engine/*.test.ts
git commit -m "feat(engine): emphasis ordering, confusable neighbours, alternatives

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Phase 3 — Store

### Task 6: Reducer, actions, selectors, persistence

**Files:**
- Create: `src/store/actions.ts`, `src/store/reducer.ts`, `src/store/selectors.ts`, `src/store/persist.ts`
- Test: `src/store/reducer.test.ts`, `src/store/selectors.test.ts`, `src/store/persist.test.ts`

**Interfaces:**
- Produces:

```ts
// actions.ts
export interface ActivityEntry {
  id: string; at: string; actor: "human" | "agent";
  kind: Action["type"]; summary: string; undoable: boolean;
}
export type Action =
  | { type: "SELECT_PERSONA"; personaId: "ren" | "devi" | "sam"; actor: Actor }
  | { type: "UPDATE_PROFILE"; patch: DeepPartial<Profile>; actor: Actor }
  | { type: "SET_DISPLAY_MODE"; patch: Partial<DisplayMode>; actor: Actor }
  | { type: "ADD_TO_CART"; productId: string; qty: number; reason: string; actor: Actor }
  | { type: "REMOVE_FROM_CART"; productId: string; actor: Actor }
  | { type: "CHECKOUT"; orderId: string; placedAt: string; actor: Actor }
  | { type: "CANCEL_ORDER"; orderId: string; productIds: string[] | null; actor: Actor }
  | { type: "REQUEST_RETURN"; orderId: string; record: ReturnRecord; actor: Actor }
  | { type: "UNDO"; entryId: string; actor: Actor };
export type Actor = "human" | "agent";
export interface State {
  profile: Profile;
  displayMode: DisplayMode;
  cart: CartLine[];
  orders: Order[];
  activity: ActivityEntry[];
}
export function initialState(): State;   // PERSONAS.ren + DEFAULT_DISPLAY_MODE + SEED_ORDERS
export const newId: (prefix: string) => string;  // prefix + counter; deterministic within a session

// reducer.ts
export function reducer(state: State, action: Action): State;   // pure, immutable
//   - every non-UNDO action appends an ActivityEntry with a generated summary
//   - UNDO reverses ADD_TO_CART / SET_DISPLAY_MODE / UPDATE_PROFILE / SELECT_PERSONA only;
//     other kinds are undoable:false and UNDO on them is a no-op
//   - CHECKOUT moves cart -> a new Order(status:"placed"), clears cart
//   - CANCEL_ORDER: productIds null = whole order -> status "cancelled";
//     partial = remove those lines, recompute total, status unchanged
//   - REQUEST_RETURN appends the record to order.returns

// selectors.ts
export function catalogWithFit(state: State): Array<{ product: Product; fit: FitState; verdicts: Verdict[] }>;
export function cartWithFit(state: State): Array<{ line: CartLine; product: Product; fit: FitState; verdicts: Verdict[] }>;
export function cartTotal(state: State): number;
export function budgetStatus(state: State): { ceiling: number | null; total: number; over: boolean };
export function orderView(state: State): Array<Order & {
  cancellable: boolean; returnEligible: boolean;
}>;
//   cancellable: status is "placed" | "preparing"
//   returnEligible: status "shipped", OR "delivered" within 30 days of placedAt vs newest order's placedAt+... 
//     (use a fixed "now" = max(placedAt in seed) is wrong; instead read state — see Step 3)

// persist.ts
export const PERSIST_KEY = "accesscart.v1";
export function loadState(): State | null;   // returns null on absent/parse error/version mismatch
export function saveState(s: State): void;
export function resetState(): void;
```

- [ ] **Step 1: Decide the "now" source for time-based eligibility**

Time-based checks (30-day return window) need a stable clock. Add `now: string` to `State`, set once in `initialState()` to `"2026-08-28T12:00:00Z"` (the demo date). Return eligibility for a `delivered` order = `state.now - order.placedAt <= 30 days`. This keeps the reducer pure and tests deterministic.

Update the `State` interface above to include `now: string`.

- [ ] **Step 2: Write failing reducer tests**

`src/store/reducer.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { reducer, initialState } from "./reducer";
import type { Action } from "./actions";

const s0 = initialState();

describe("reducer", () => {
  it("ADD_TO_CART appends a line and an activity entry", () => {
    const pid = s0.orders[0].lines[0].productId;
    const s = reducer(s0, { type: "ADD_TO_CART", productId: pid, qty: 1, reason: "restock", actor: "agent" });
    expect(s.cart).toHaveLength(1);
    expect(s.activity.at(-1)).toMatchObject({ actor: "agent", kind: "ADD_TO_CART", undoable: true });
  });
  it("UNDO of ADD_TO_CART removes the line", () => {
    const pid = s0.orders[0].lines[0].productId;
    const s1 = reducer(s0, { type: "ADD_TO_CART", productId: pid, qty: 1, reason: "x", actor: "human" });
    const entryId = s1.activity.at(-1)!.id;
    const s2 = reducer(s1, { type: "UNDO", entryId, actor: "human" });
    expect(s2.cart).toHaveLength(0);
  });
  it("CHECKOUT clears the cart and creates a placed order", () => {
    const pid = s0.orders[0].lines[0].productId;
    let s = reducer(s0, { type: "ADD_TO_CART", productId: pid, qty: 2, reason: "x", actor: "human" });
    const before = s.orders.length;
    s = reducer(s, { type: "CHECKOUT", orderId: "ord-x", placedAt: s.now, actor: "human" });
    expect(s.cart).toHaveLength(0);
    expect(s.orders).toHaveLength(before + 1);
    expect(s.orders.at(-1)).toMatchObject({ id: "ord-x", status: "placed" });
  });
  it("CANCEL_ORDER whole -> status cancelled", () => {
    const shipped = s0.orders.find((o) => o.status === "preparing")!;
    const s = reducer(s0, { type: "CANCEL_ORDER", orderId: shipped.id, productIds: null, actor: "human" });
    expect(s.orders.find((o) => o.id === shipped.id)!.status).toBe("cancelled");
  });
  it("REQUEST_RETURN appends a return record", () => {
    const del = s0.orders.find((o) => o.status === "delivered")!;
    const rec = { id: "ret-1", lineProductIds: [del.lines[0].productId], resolution: "refund",
      reasonCode: "could-not-operate", note: "", refundAmount: 5, replacementProductId: null,
      createdAt: s0.now } as const;
    const s = reducer(s0, { type: "REQUEST_RETURN", orderId: del.id, record: rec, actor: "agent" });
    expect(s.orders.find((o) => o.id === del.id)!.returns).toHaveLength(1);
  });
  it("is immutable — s0 is unchanged after dispatch", () => {
    const snap = JSON.stringify(s0);
    reducer(s0, { type: "SELECT_PERSONA", personaId: "sam", actor: "human" });
    expect(JSON.stringify(s0)).toBe(snap);
  });
});
```

- [ ] **Step 3: Write failing selector + persist tests**

`selectors.test.ts` — `catalogWithFit` length == CATALOG length; `budgetStatus` flips `over` when cart exceeds Ren's £80; `orderView` marks the `preparing` seed `cancellable:true`, the `shipped` seed `cancellable:false, returnEligible:true`.

`persist.test.ts` — `saveState` then `loadState` round-trips; `loadState` returns `null` when `localStorage` holds `"{bad json"`; returns `null` when the stored `__v` !== 1.

- [ ] **Step 4: Run tests to verify they fail** — `npx vitest run src/store/` → FAIL.

- [ ] **Step 5: Implement `actions.ts`, `reducer.ts`, `selectors.ts`, `persist.ts`.**

`newId` uses a module-level counter (`let n = 0; return \`${prefix}-${++n}\``) — deterministic per session, fine for a single-user demo. `persist.ts` wraps `localStorage` access in try/catch and stores `{ __v: 1, state }`.

- [ ] **Step 6: Run tests to verify they pass** — `npx vitest run src/store/` → PASS.

- [ ] **Step 7: Commit**

```bash
git add src/store
git commit -m "feat(store): reducer, actions, selectors, versioned persistence

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 7: React store provider + narration hook

**Files:**
- Create: `src/store/StoreProvider.tsx`
- Modify: `src/main.tsx` (wrap `<App/>`), `src/App.tsx` (consume)
- Test: `src/store/StoreProvider.test.tsx`

**Interfaces:**
- Consumes: `reducer`, `initialState`, `loadState`, `saveState` from store.
- Produces:

```ts
export function StoreProvider(props: { children: React.ReactNode }): JSX.Element;
export function useStore<T>(selector: (s: State) => T): T;
export function useDispatch(): (action: Action) => void;
export function useLatestActivity(): ActivityEntry | null;  // for LiveRegion
```

Behaviour: hydrates from `loadState()` once on mount, falls back to `initialState()`; persists to `localStorage` on every state change (debounced 200ms); exposes dispatch. `useStore` re-renders only when the selected slice changes (`useSyncExternalStore` with a ref-held store, or `use-context-selector` — simplest: a small `useSyncExternalStore` wrapper).

- [ ] **Step 1: Write the failing test**

`src/store/StoreProvider.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { StoreProvider, useStore, useDispatch } from "./StoreProvider";

function Probe() {
  const cartLen = useStore((s) => s.cart.length);
  const dispatch = useDispatch();
  return (
    <button onClick={() => dispatch({ type: "ADD_TO_CART", productId: "x", qty: 1, reason: "r", actor: "human" })}>
      cart:{cartLen}
    </button>
  );
}

describe("StoreProvider", () => {
  it("dispatch updates subscribed components", () => {
    render(<StoreProvider><Probe /></StoreProvider>);
    expect(screen.getByRole("button")).toHaveTextContent("cart:0");
    act(() => { screen.getByRole("button").click(); });
    expect(screen.getByRole("button")).toHaveTextContent("cart:1");
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `npx vitest run src/store/StoreProvider.test.tsx` → FAIL.

- [ ] **Step 3: Implement `StoreProvider.tsx`; wire `main.tsx`.**

- [ ] **Step 4: Run test to verify it passes** — PASS. `npm run build` → clean.

- [ ] **Step 5: Commit**

```bash
git add src/store/StoreProvider.tsx src/store/StoreProvider.test.tsx src/main.tsx src/App.tsx
git commit -m "feat(store): React provider with selector subscription and persistence

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Phase 4 — WebMCP Tools

### Task 8: Registration harness + confirmation registry + response shapers

**Files:**
- Create: `src/mcp/register.ts`, `src/mcp/confirm.ts`, `src/mcp/respond.ts`
- Test: `src/mcp/register.test.ts`, `src/mcp/confirm.test.ts`

**Interfaces:**
- Produces:

```ts
// respond.ts
export interface ToolOk { status: "ok"; summary: string; [k: string]: unknown; }
export interface ToolNeedsConfirmation {
  status: "needs_confirmation"; pendingId: string; detail: string; summary: string;
}
export interface ToolRefused { status: "refused"; reason: string; summary: string; }
export const ok: (summary: string, data?: Record<string, unknown>) => ToolOk;
export const refused: (reason: string) => ToolRefused;
export const needsConfirmation: (pendingId: string, detail: string) => ToolNeedsConfirmation;

// confirm.ts  — bridges a gated tool call and the human's click in the UI
export interface PendingConfirmation {
  id: string; toolName: string; detail: string; createdAt: number;
  resolve: (confirmed: boolean) => void;
}
export interface ConfirmRegistry {
  create(toolName: string, detail: string): { pendingId: string; promise: Promise<boolean> };
  confirm(pendingId: string): void;
  reject(pendingId: string): void;
  list(): PendingConfirmation[];
  subscribe(fn: () => void): () => void;
  clearAll(): void;   // called on route change
}
export function createConfirmRegistry(): ConfirmRegistry;

// register.ts
export interface McpTarget {
  registerTool(def: unknown): unknown;
}
export function getModelContext(): McpTarget | null;
//   returns document.modelContext ?? navigator.modelContext ?? null
export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;   // JSON Schema
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
  execute: (input: unknown) => Promise<unknown>;
}
export function registerTools(defs: ToolDef[]): { dispose: () => void };
//   uses one AbortController; passes { signal } in options to each registerTool call;
//   dispose() aborts -> all tools unregister. Safe no-op when getModelContext() is null.
```

- [ ] **Step 1: Write failing tests**

`src/mcp/confirm.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { createConfirmRegistry } from "./confirm";

describe("confirm registry", () => {
  it("resolves the promise true when confirm() is called", async () => {
    const r = createConfirmRegistry();
    const { pendingId, promise } = r.create("checkout", "Place order for £12?");
    r.confirm(pendingId);
    expect(await promise).toBe(true);
  });
  it("resolves false on reject() and on clearAll()", async () => {
    const r = createConfirmRegistry();
    const a = r.create("cancel_order", "x");
    r.reject(a.pendingId);
    expect(await a.promise).toBe(false);
    const b = r.create("checkout", "y");
    r.clearAll();
    expect(await b.promise).toBe(false);
  });
  it("notifies subscribers on create and resolve", () => {
    const r = createConfirmRegistry();
    const fn = vi.fn();
    r.subscribe(fn);
    const { pendingId } = r.create("checkout", "x");
    r.confirm(pendingId);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
```

`src/mcp/register.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { registerTools, getModelContext } from "./register";

describe("registerTools", () => {
  beforeEach(() => { delete (globalThis as any).document.modelContext;
                     delete (navigator as any).modelContext; });
  it("is a safe no-op when no model context is present", () => {
    expect(getModelContext()).toBeNull();
    const { dispose } = registerTools([]);
    expect(() => dispose()).not.toThrow();
  });
  it("prefers document.modelContext and passes an AbortSignal", () => {
    const registerTool = vi.fn();
    (document as any).modelContext = { registerTool };
    const { dispose } = registerTools([{
      name: "t", description: "d", inputSchema: { type: "object" },
      annotations: { readOnlyHint: true }, execute: async () => ({}),
    }]);
    expect(registerTool).toHaveBeenCalledOnce();
    const opts = registerTool.mock.calls[0][1];
    expect(opts.signal).toBeInstanceOf(AbortSignal);
    dispose();
    expect(opts.signal.aborted).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail** — `npx vitest run src/mcp/` → FAIL.

- [ ] **Step 3: Implement `respond.ts`, `confirm.ts`, `register.ts`.**

`getModelContext` guards `typeof document !== "undefined"`. `registerTools` tolerates both the `registerTool(def)` and `registerTool(def, opts)` signatures — always call with `(def, { signal })`.

- [ ] **Step 4: Run tests to verify they pass** — `npx vitest run src/mcp/` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/mcp/register.ts src/mcp/confirm.ts src/mcp/respond.ts src/mcp/*.test.ts
git commit -m "feat(mcp): registration harness, confirmation registry, response shapers

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 9: Profile + discovery tools

**Files:**
- Create: `src/mcp/tools/profile.ts`, `src/mcp/tools/discovery.ts`
- Test: `src/mcp/tools/profile.test.ts`, `src/mcp/tools/discovery.test.ts`

**Interfaces:**
- Consumes: `ToolDef` from register; `ok`/`refused` from respond; engine functions; store `reducer`/selectors; `Action` dispatch.
- Produces:

```ts
export interface ToolDeps {
  getState: () => State;
  dispatch: (a: Action) => void;
  confirm: ConfirmRegistry;
}
export function profileTools(deps: ToolDeps): ToolDef[];    // get_shopper_profile, update_shopper_profile
export function discoveryTools(deps: ToolDeps): ToolDef[];  // search_products, check_product_fit, compare_products, find_alternative
```

Tool contracts (each `execute` returns a `ToolOk` unless noted):

- **`get_shopper_profile`** `{}` → `{ profile, hardConstraints, displayMode }`.
- **`update_shopper_profile`** `{ capabilities?, preferences?, hardConstraints? }` → dispatches `UPDATE_PROFILE`; response includes `changedFitStates: Array<{ productId, from, to }>` computed by diffing `catalogWithFit` before/after. `summary` e.g. `"Grip limit set to 1.0 Nm. 4 products changed fit state."`
- **`search_products`** `{ query?, category?, maxPrice?, fitStates? }` → `{ results: Array<{ id, name, price, fit, headline }> }` where `headline` is the single most relevant verdict/attribute per `emphasisOrder`, results sorted by (fitState rank, emphasis relevance, price). `readOnlyHint: true`.
- **`check_product_fit`** `{ productId }` → `{ fit, verdicts }` with `verdicts` ordered by `orderVerdicts`. Every `fail` present. `readOnlyHint: true`. `refused` if `productId` unknown.
- **`compare_products`** `{ productIds: string[] }` (2–4) → `{ dimensions: string[], rows: Array<{ productId, name, cells: Record<string,string> }> }`; `dimensions` chosen from `emphasisOrder` ∩ dimensions where the products actually differ. `readOnlyHint: true`.
- **`find_alternative`** `{ productId, excludeRules? }` → `{ alternatives: Array<{ id, name, price, fit, nowPasses }> }` from `findAlternatives`. `readOnlyHint: true`.

- [ ] **Step 1: Write failing tests**

`profile.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { profileTools } from "./profile";
import { makeDeps } from "../../test/deps"; // Step 2

const tool = (defs: any[], n: string) => defs.find((d) => d.name === n)!;

describe("update_shopper_profile", () => {
  it("re-scores and reports products that changed fit state", async () => {
    const deps = makeDeps("sam"); // Sam has no grip limit
    const defs = profileTools(deps);
    const res: any = await tool(defs, "update_shopper_profile").execute({
      capabilities: { maxGripTorqueNm: 1.0 }, hardConstraints: ["maxGripTorqueNm"],
    });
    expect(res.status).toBe("ok");
    expect(Array.isArray(res.changedFitStates)).toBe(true);
    expect(res.changedFitStates.length).toBeGreaterThan(0);
  });
});
```

`discovery.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { discoveryTools } from "./discovery";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (defs: any[], n: string) => defs.find((d) => d.name === n)!;

describe("discovery tools", () => {
  it("check_product_fit orders contrast first for Sam and keeps every fail", async () => {
    const deps = makeDeps("sam");
    const jar = CATALOG.find((p) => (p.a11y.textContrastRatio.value ?? 21) < 7)!;
    const res: any = await tool(discoveryTools(deps), "check_product_fit").execute({ productId: jar.id });
    const ids = res.verdicts.map((v: any) => v.ruleId);
    expect(ids[0]).toBe("contrast");
    expect(res.verdicts.some((v: any) => v.status === "fail")).toBe(true);
  });
  it("check_product_fit refuses an unknown id", async () => {
    const res: any = await tool(discoveryTools(makeDeps("ren")), "check_product_fit")
      .execute({ productId: "nope" });
    expect(res.status).toBe("refused");
  });
  it("search_products marks readOnlyHint", () => {
    expect(tool(discoveryTools(makeDeps("ren")), "search_products").annotations?.readOnlyHint).toBe(true);
  });
  it("find_alternative returns a passing product for Ren's blocked jar", async () => {
    const deps = makeDeps("ren");
    const jar = CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;
    const res: any = await tool(discoveryTools(deps), "find_alternative").execute({ productId: jar.id });
    expect(res.alternatives.length).toBeGreaterThan(0);
    expect(res.alternatives[0].nowPasses).toContain("grip-torque");
  });
});
```

- [ ] **Step 2: Write the deps factory for tool tests**

`src/test/deps.ts`:
```ts
import { reducer, initialState } from "../store/reducer";
import { createConfirmRegistry } from "../mcp/confirm";
import { PERSONAS } from "../data/personas";
import type { State } from "../store/actions";
import type { Action } from "../store/actions";

export function makeDeps(personaId: "ren" | "devi" | "sam" = "ren") {
  let state: State = reducer(initialState(),
    { type: "SELECT_PERSONA", personaId, actor: "human" });
  return {
    getState: () => state,
    dispatch: (a: Action) => { state = reducer(state, a); },
    confirm: createConfirmRegistry(),
  };
}
```

- [ ] **Step 3: Run tests to verify they fail** — `npx vitest run src/mcp/tools/profile.test.ts src/mcp/tools/discovery.test.ts` → FAIL.

- [ ] **Step 4: Implement `profile.ts` and `discovery.ts`.**

Each tool builds its `inputSchema` as a literal JSON Schema object. Keep `description` strings concrete and task-oriented (the agent reads them).

- [ ] **Step 5: Run tests to verify they pass** — PASS.

- [ ] **Step 6: Commit**

```bash
git add src/mcp/tools/profile.ts src/mcp/tools/discovery.ts src/mcp/tools/*.test.ts src/test/deps.ts
git commit -m "feat(mcp): profile and discovery tools

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 10: Cart + order tools

**Files:**
- Create: `src/mcp/tools/cart.ts`, `src/mcp/tools/orders.ts`
- Test: `src/mcp/tools/cart.test.ts`, `src/mcp/tools/orders.test.ts`

**Interfaces:**
- Produces:

```ts
export function cartTools(deps: ToolDeps): ToolDef[];    // add_to_cart, review_cart
export function orderTools(deps: ToolDeps): ToolDef[];   // checkout, list_orders, cancel_order, request_return
```

Tool contracts:

- **`add_to_cart`** `{ productId, qty, reason }` — `refused` if id unknown or `reason` empty/whitespace or `stock < qty`. If the product's fit for the active profile is `blocked`, do NOT dispatch: call `deps.confirm.create("add_to_cart", detail)` and return `needsConfirmation`. When re-called with `{ confirm: true }` (or after the promise resolves true — see impl note), dispatch `ADD_TO_CART`. Otherwise dispatch immediately. `summary`: `"Added 2 × Pull-tab tomato sauce. Reason: weekly restock."`
- **`review_cart`** `{}` `readOnlyHint` → `{ lines: [{ productId, name, qty, fit, topConcern }], total, budget: budgetStatus, allergenConflicts: string[], unverifiedClaims: [{ productId, attribute }] }`.
- **`checkout`** `{ confirm? }` — gated. First call → `needsConfirmation` with detail `"Place order for £X (N items)?"`. Confirmed → dispatch `CHECKOUT` with `newId("ord")`, return `{ orderId, total }`. `refused` if cart empty.
- **`list_orders`** `{ status? }` `readOnlyHint` → `{ orders: orderView(state) with lines + cancellable + returnEligible }`.
- **`cancel_order`** `{ orderId, productIds?, confirm? }` — gated. `refused` if order not found, or `status` is `"shipped" | "delivered" | "cancelled"` — refusal message for `shipped`/`delivered` says *"This order has already shipped. Try request_return instead."* Otherwise `needsConfirmation` then dispatch `CANCEL_ORDER`; response reports `refundAmount`.
- **`request_return`** `{ orderId, productIds, resolution, reasonCode, note?, confirm? }` — gated. `refused` if order not found or not return-eligible. Build a `ReturnRecord`: `resolution:"refund"` → `refundAmount` = sum of matching line `unitPrice*qty`, `replacementProductId: null`. `resolution:"replacement"` → `refundAmount: null`, `replacementProductId` = first result of `findAlternatives(firstReturnedProduct, profile, CATALOG, [])` — if none, `refused` with *"No accessible replacement in stock; a refund is available."* `needsConfirmation` then dispatch `REQUEST_RETURN`.

**Impl note on gating:** each gated tool follows one shape:
```ts
async execute(input) {
  const parsed = parse(input);              // -> refused on bad input
  if (blockingConditionUnmet) return refused(...);
  if (!parsed.confirm) {
    const { pendingId, promise } = deps.confirm.create(name, detail);
    // fire-and-forget: when the human confirms in the UI, resolve and apply
    promise.then((okd) => { if (okd) deps.dispatch(action); });
    return needsConfirmation(pendingId, detail);
  }
  deps.dispatch(action);
  return ok(summary, data);
}
```

- [ ] **Step 1: Write failing tests**

`cart.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { cartTools } from "./cart";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("add_to_cart", () => {
  it("refuses an empty reason", async () => {
    const res: any = await tool(cartTools(makeDeps("ren")), "add_to_cart")
      .execute({ productId: CATALOG[0].id, qty: 1, reason: "  " });
    expect(res.status).toBe("refused");
  });
  it("needs confirmation for a blocked product", async () => {
    const deps = makeDeps("ren");
    const jar = CATALOG.find((p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4)!;
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: jar.id, qty: 1, reason: "want it anyway" });
    expect(res.status).toBe("needs_confirmation");
    expect(deps.getState().cart).toHaveLength(0);
  });
  it("adds a good-fit product immediately", async () => {
    const deps = makeDeps("ren");
    const ok = CATALOG.find((p) => p.a11y.openingMechanism.value?.type === "pull-tab")!;
    const res: any = await tool(cartTools(deps), "add_to_cart")
      .execute({ productId: ok.id, qty: 1, reason: "restock" });
    expect(res.status).toBe("ok");
    expect(deps.getState().cart).toHaveLength(1);
  });
});

describe("review_cart", () => {
  it("flags an allergen conflict for Sam", async () => {
    const deps = makeDeps("sam");
    const pesto = CATALOG.find((p) => p.allergens.includes("nuts"))!;
    deps.dispatch({ type: "ADD_TO_CART", productId: pesto.id, qty: 1, reason: "x", actor: "agent" });
    const res: any = await tool(cartTools(deps), "review_cart").execute({});
    expect(res.allergenConflicts.length).toBeGreaterThan(0);
  });
});
```

`orders.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { orderTools } from "./orders";
import { makeDeps } from "../../test/deps";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("cancel_order", () => {
  it("refuses a shipped order and points to request_return", async () => {
    const deps = makeDeps("ren");
    const shipped = deps.getState().orders.find((o) => o.status === "shipped")!;
    const res: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: shipped.id, confirm: true });
    expect(res.status).toBe("refused");
    expect(res.reason).toMatch(/request_return/);
  });
  it("cancels a preparing order after confirmation", async () => {
    const deps = makeDeps("ren");
    const prep = deps.getState().orders.find((o) => o.status === "preparing")!;
    const first: any = await tool(orderTools(deps), "cancel_order").execute({ orderId: prep.id });
    expect(first.status).toBe("needs_confirmation");
    const second: any = await tool(orderTools(deps), "cancel_order")
      .execute({ orderId: prep.id, confirm: true });
    expect(second.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === prep.id)!.status).toBe("cancelled");
  });
});

describe("request_return", () => {
  it("replacement proposes an accessible alternative", async () => {
    const deps = makeDeps("ren");
    const delivered = deps.getState().orders.find((o) => o.status === "delivered")!;
    const pid = delivered.lines[0].productId;
    const res: any = await tool(orderTools(deps), "request_return").execute({
      orderId: delivered.id, productIds: [pid], resolution: "replacement",
      reasonCode: "could-not-operate", confirm: true,
    });
    expect(res.status).toBe("ok");
    expect(deps.getState().orders.find((o) => o.id === delivered.id)!.returns).toHaveLength(1);
  });
});
```

Note: the "cancels after confirmation" test needs the `{confirm:true}` re-call path to dispatch synchronously. Ensure the impl applies on either (a) `confirm:true` in input, or (b) the confirm-registry promise resolving.

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement `cart.ts` and `orders.ts`.**

- [ ] **Step 4: Run tests to verify they pass** — PASS.

- [ ] **Step 5: Commit**

```bash
git add src/mcp/tools/cart.ts src/mcp/tools/orders.ts src/mcp/tools/*.test.ts
git commit -m "feat(mcp): cart and order tools with gated confirmations and refusals

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 11: describe_product + set_display_mode tools, and full registration wiring

**Files:**
- Create: `src/mcp/tools/describe.ts`, `src/mcp/tools/display.ts`, `src/mcp/tools/index.ts`, `src/mcp/McpBridge.tsx`
- Modify: `src/App.tsx` (mount `<McpBridge/>`)
- Test: `src/mcp/tools/describe.test.ts`, `src/mcp/tools/display.test.ts`, `src/mcp/McpBridge.test.tsx`

**Interfaces:**
- Produces:

```ts
export function describeTools(deps: ToolDeps): ToolDef[];  // describe_product
export function displayTools(deps: ToolDeps): ToolDef[];   // set_display_mode
export function allTools(deps: ToolDeps): ToolDef[];       // concat of all 14, in spec §7 order
export function McpBridge(): null;                          // registers on mount, disposes on unmount
```

Tool contracts:

- **`describe_product`** `{ productId, compareTo? }` `readOnlyHint` → `refused` on unknown id, else:
  ```ts
  {
    descriptionDepth: "full" | "basic",
    described: string[],          // ordered description sentences per emphasisOrder(profile)
    neighbours: NeighbourDiff[],  // confusableNeighbours(product, CATALOG, compareTo)
    note?: string,               // present when depth==="basic": "Only basic description data is available for this product."
  }
  ```
- **`set_display_mode`** `{ textScale?, contrast?, density?, motion?, imagery? }` → validates enums (`refused` on a bad value), dispatches `SET_DISPLAY_MODE`, returns `{ mode: DisplayMode, changed: string[] }` where `changed` lists axes that actually moved. `summary`: `"Display mode: text 150%, high contrast, images hidden."`

- [ ] **Step 1: Write failing tests**

`describe.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { describeTools } from "./describe";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("describe_product", () => {
  it("returns basic depth with a note for a basic-description product", async () => {
    const basic = CATALOG.find((p) => p.description.depth === "basic")!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: basic.id });
    expect(res.descriptionDepth).toBe("basic");
    expect(res.note).toBeTruthy();
  });
  it("diffs the shampoo/conditioner/body-wash trio", async () => {
    const shampoo = CATALOG.find((p) => /shampoo/i.test(p.name))!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: shampoo.id });
    const names = res.neighbours.map((n: any) => n.name.toLowerCase()).join(" ");
    expect(names).toMatch(/conditioner|body wash/);
    expect(res.neighbours[0].differences.length).toBeGreaterThan(0);
  });
  it("leads with operation for a screen-reader user", async () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: full.id });
    expect(res.described[0]).toBe(full.description.operation);
  });
});
```

`display.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { displayTools } from "./display";
import { makeDeps } from "../../test/deps";

const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("set_display_mode", () => {
  it("refuses an invalid enum", async () => {
    const res: any = await tool(displayTools(makeDeps("ren")), "set_display_mode")
      .execute({ contrast: "neon" });
    expect(res.status).toBe("refused");
  });
  it("applies and reports which axes changed", async () => {
    const deps = makeDeps("ren");
    const res: any = await tool(displayTools(deps), "set_display_mode")
      .execute({ textScale: 2, imagery: "hidden" });
    expect(res.status).toBe("ok");
    expect(res.changed.sort()).toEqual(["imagery", "textScale"]);
    expect(deps.getState().displayMode.textScale).toBe(2);
  });
});
```

`McpBridge.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { StoreProvider } from "../store/StoreProvider";
import { McpBridge } from "./McpBridge";

describe("McpBridge", () => {
  beforeEach(() => { delete (document as any).modelContext; });
  it("registers all 14 tools on mount and disposes on unmount", () => {
    const registerTool = vi.fn();
    (document as any).modelContext = { registerTool };
    const { unmount } = render(<StoreProvider><McpBridge /></StoreProvider>);
    expect(registerTool).toHaveBeenCalledTimes(14);
    const signal = registerTool.mock.calls[0][1].signal;
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement `describe.ts`, `display.ts`, `tools/index.ts` (`allTools`), `McpBridge.tsx`.**

`McpBridge` reads the store via `useStore`/`useDispatch`, builds `deps` (with the app-wide `ConfirmRegistry` from a context added here), calls `registerTools(allTools(deps))` in a `useEffect` with `[]` deps, returns `dispose` as cleanup. `getState` must read live store state — capture a ref, not a snapshot.

- [ ] **Step 4: Run tests to verify they pass** — PASS. Confirm `allTools` length is 14 and names/order match spec §7.

- [ ] **Step 5: Commit**

```bash
git add src/mcp
git commit -m "feat(mcp): describe_product, set_display_mode, and mount-time registration of all 14 tools

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Phase 5 — UI

### Task 12: App shell, routing, live region, display-mode application

**Files:**
- Create: `src/ui/LiveRegion.tsx`, `src/ui/displayMode.ts`, `src/ui/nav.tsx`
- Modify: `src/App.tsx`, `src/ui/theme.css`
- Test: `src/ui/displayMode.test.ts`, `src/ui/LiveRegion.test.tsx`

**Interfaces:**
- Produces:

```ts
// displayMode.ts
export function applyDisplayMode(mode: DisplayMode, root?: HTMLElement): void;
//   sets data-text-scale / data-contrast / data-density / data-motion / data-imagery on <html>
export function readSystemPreferences(): Partial<DisplayMode>;
//   prefers-reduced-motion -> motion:"reduced"; prefers-contrast:more -> contrast:"high"

// nav.tsx
export type Route = "catalog" | "product" | "cart" | "orders" | "profile";
export function useRoute(): { route: Route; productId: string | null; go: (r: Route, id?: string) => void };
//   hash-based (#/catalog, #/product/<id>, ...) — no router dependency
```

`theme.css` defines every colour/spacing/size as a CSS custom property on `:root`, then overrides under `:root[data-contrast="high"]`, `[data-contrast="inverted"]`, `[data-text-scale="1.5"]`, `[data-density="spacious"]`, `[data-motion="reduced"] *`. `[data-imagery="hidden"] img.product-photo { display: none }` and the sibling `.product-photo-fallback { display: block }`.

- [ ] **Step 1: Write failing tests**

`displayMode.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { applyDisplayMode } from "./displayMode";
import { DEFAULT_DISPLAY_MODE } from "../data/personas";

describe("applyDisplayMode", () => {
  it("writes data attributes on the root", () => {
    const root = document.createElement("html");
    applyDisplayMode({ ...DEFAULT_DISPLAY_MODE, textScale: 1.5, contrast: "high", imagery: "hidden" }, root);
    expect(root.dataset.textScale).toBe("1.5");
    expect(root.dataset.contrast).toBe("high");
    expect(root.dataset.imagery).toBe("hidden");
  });
});
```

`LiveRegion.test.tsx` — renders `<LiveRegion/>` inside `StoreProvider`, dispatches an `ADD_TO_CART`, asserts the polite region's text content becomes the latest activity summary; dispatches nothing destructive so assertive stays empty.

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement. Build `src/App.tsx`:**
  - `<a href="#main" class="skip-link">`, `<header>` with `<nav>` (links via `useRoute().go`), `<main id="main">`, `<aside aria-label="Activity">` placeholder (filled in Task 16).
  - One `<LiveRegion/>` near root.
  - A top-level `useEffect` subscribing to `store.displayMode` → `applyDisplayMode`.
  - On first mount, seed display mode from `readSystemPreferences()` merged over persisted/initial.

- [ ] **Step 4: Run tests to verify they pass** — PASS. `npm run build` clean.

- [ ] **Step 5: Commit**

```bash
git add src/ui/LiveRegion.tsx src/ui/displayMode.ts src/ui/nav.tsx src/App.tsx src/ui/theme.css src/ui/*.test.*
git commit -m "feat(ui): app shell, hash routing, live region, display-mode application

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 13: Catalog + product detail views

**Files:**
- Create: `src/ui/components/FitBadge.tsx`, `src/ui/components/ProductCard.tsx`, `src/ui/components/VerdictTable.tsx`, `src/ui/components/DescribePanel.tsx`, `src/ui/views/CatalogView.tsx`, `src/ui/views/ProductView.tsx`
- Test: `src/ui/components/FitBadge.test.tsx`, `src/ui/views/CatalogView.test.tsx`, `src/ui/views/ProductView.test.tsx`

**Interfaces:**
- Consumes: `catalogWithFit`, `evaluate`, `orderVerdicts`, `confusableNeighbours`, `useRoute`.
- Produces: view components mounted by `App.tsx` per route. `FitBadge` props: `{ fit: FitState }` → renders an icon (`✓ ⚠ ? ✕`), a text label (`"Good fit" | "Caution" | "Unverified" | "Blocked"`), and a `data-fit` attribute for CSS colour. Never colour alone.

- [ ] **Step 1: Write failing tests**

`FitBadge.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FitBadge } from "./FitBadge";

describe("FitBadge", () => {
  it("shows a text label alongside colour for every state", () => {
    for (const [fit, label] of [["good","Good fit"],["caution","Caution"],
        ["unverified","Unverified"],["blocked","Blocked"]] as const) {
      const { unmount } = render(<FitBadge fit={fit} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    }
  });
});
```

`CatalogView.test.tsx` — renders inside `StoreProvider`, asserts one card per catalog product, each with a `FitBadge`; switching persona (dispatch `SELECT_PERSONA`) changes at least one badge.

`ProductView.test.tsx` — for a blocked jar + Ren, the verdict table shows a row with "Blocked"/"fail" and the failing numbers; the Describe panel button reveals neighbour diffs.

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement components + views.**
  - `CatalogView`: category filter (`<fieldset>` of checkboxes), grid of `ProductCard`. Card = photo (`img.product-photo` + `.product-photo-fallback` holding `description.physicalForm`), name, price, `FitBadge`, "View details" link.
  - `ProductView`: header, photo/fallback, `VerdictTable` (rows ordered by `orderVerdicts`, each row: rule label, status pill, reason sentence, evidence `<details>` with source + verifiedAt + confidence), `DescribePanel` (collapsed `<details>` or a toggle button; on open, renders `described[]` list + `neighbours[]` each as "Tell it apart from X: …").
  - Both consume live profile from the store so they reflect agent-driven profile changes.

- [ ] **Step 4: Run tests to verify they pass** — PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/components src/ui/views/CatalogView.tsx src/ui/views/ProductView.tsx src/ui/**/*.test.tsx
git commit -m "feat(ui): catalog grid and product detail with verdict table and describe panel

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 14: Cart + orders views

**Files:**
- Create: `src/ui/views/CartView.tsx`, `src/ui/views/OrdersView.tsx`
- Test: `src/ui/views/CartView.test.tsx`, `src/ui/views/OrdersView.test.tsx`

**Interfaces:**
- Consumes: `cartWithFit`, `cartTotal`, `budgetStatus`, `orderView`, `useDispatch`.
- Produces: the two route views.

- [ ] **Step 1: Write failing tests**

`CartView.test.tsx` — with two lines dispatched, shows both, shows total, shows the "why added" reason text per line, and a budget warning when over Ren's ceiling. Remove button dispatches `REMOVE_FROM_CART`.

`OrdersView.test.tsx` — renders the 3 seed orders; the `preparing` one shows an enabled "Cancel" control, the `shipped` one shows "Return / replace" not "Cancel", the `delivered` one (within 30d) shows "Return / replace".

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement both views.**
  - `CartView`: `<ul>` of lines (name, qty stepper, unit price, line reason, `FitBadge`, remove), summary block (subtotal, budget status with `role="status"` when over), "Proceed to checkout" button that opens `ConfirmDialog` (Task 16) — for now wire it to a stub that dispatches `CHECKOUT` directly; Task 16 replaces the stub.
  - `OrdersView`: `<ol>` newest first; per order: id, date, status pill, lines, a `returns` list if any, and the correct action control per `cancellable` / `returnEligible`. Action controls open dialogs in Task 16; stub for now.

- [ ] **Step 4: Run tests to verify they pass** — PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/views/CartView.tsx src/ui/views/OrdersView.tsx src/ui/views/*.test.tsx
git commit -m "feat(ui): cart and orders views

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 15: Profile view

**Files:**
- Create: `src/ui/views/ProfileView.tsx`, `src/ui/components/PersonaPicker.tsx`, `src/ui/components/DisplayControls.tsx`, `src/ui/components/CapabilitySliders.tsx`
- Test: `src/ui/views/ProfileView.test.tsx`

**Interfaces:**
- Consumes: `PERSONAS`, `useStore`, `useDispatch`.
- Produces: the profile route view. `DisplayControls` mirrors `set_display_mode` exactly (same five axes) so human and agent share the surface.

- [ ] **Step 1: Write the failing test**

`ProfileView.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { StoreProvider, useStore } from "../../store/StoreProvider";
import { ProfileView } from "./ProfileView";

function Peek() { return <>{useStore((s) => s.displayMode.contrast)}</>; }

describe("ProfileView", () => {
  it("changing the contrast control updates the store", () => {
    render(<StoreProvider><ProfileView /><Peek /></StoreProvider>);
    act(() => { screen.getByLabelText(/high contrast/i).click(); });
    expect(screen.getByText("high")).toBeInTheDocument();
  });
  it("selecting a persona swaps the capability values shown", () => {
    render(<StoreProvider><ProfileView /></StoreProvider>);
    act(() => { screen.getByRole("radio", { name: /Sam/ }).click(); });
    expect(screen.getByText(/screen reader/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — FAIL.

- [ ] **Step 3: Implement.**
  - `PersonaPicker`: `role="radiogroup"`, one radio per persona, dispatches `SELECT_PERSONA`.
  - `CapabilitySliders`: Radix `Slider` per numeric capability + toggles for booleans + a select for `tremor`; each change dispatches `UPDATE_PROFILE`. Show which constraints are `hard` with a labelled toggle.
  - `DisplayControls`: five labelled controls (`textScale` select, `contrast` radios, `density` radios, `motion` toggle, `imagery` toggle) dispatching `SET_DISPLAY_MODE`.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/views/ProfileView.tsx src/ui/components/PersonaPicker.tsx src/ui/components/DisplayControls.tsx src/ui/components/CapabilitySliders.tsx src/ui/views/ProfileView.test.tsx
git commit -m "feat(ui): profile view with persona picker, capability sliders, display controls

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 16: Activity panel, undo, confirmation dialog

**Files:**
- Create: `src/ui/components/ActivityLog.tsx`, `src/ui/components/ConfirmDialog.tsx`, `src/mcp/ConfirmContext.tsx`
- Modify: `src/App.tsx` (real `<aside>` + dialog host), `src/ui/views/CartView.tsx` + `src/ui/views/OrdersView.tsx` (replace stubs with real confirm flow), `src/mcp/McpBridge.tsx` (use shared `ConfirmContext`)
- Test: `src/ui/components/ActivityLog.test.tsx`, `src/ui/components/ConfirmDialog.test.tsx`

**Interfaces:**
- Produces:

```ts
export function ConfirmProvider(props:{children:React.ReactNode}): JSX.Element;
export function useConfirmRegistry(): ConfirmRegistry;
export function ActivityLog(): JSX.Element;   // reads state.activity, newest first, undo buttons
export function ConfirmDialogHost(): JSX.Element;  // renders one Radix Dialog per pending confirmation
```

- [ ] **Step 1: Write failing tests**

`ActivityLog.test.tsx` — dispatch `ADD_TO_CART` (agent) then assert an entry with actor "agent" and the summary text; click its "Undo" and assert the cart empties and a follow-up entry is NOT undoable.

`ConfirmDialog.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { ConfirmProvider, useConfirmRegistry, ConfirmDialogHost } from "../../mcp/ConfirmContext";

function Trigger() {
  const r = useConfirmRegistry();
  return <button onClick={() => r.create("checkout", "Place order for £12?")}>go</button>;
}

describe("ConfirmDialogHost", () => {
  it("shows a focus-trapped dialog and resolves on confirm", async () => {
    render(<ConfirmProvider><Trigger /><ConfirmDialogHost /></ConfirmProvider>);
    act(() => { screen.getByText("go").click(); });
    expect(screen.getByRole("dialog")).toHaveTextContent("Place order for £12?");
    expect(screen.getByRole("alertdialog") ?? screen.getByRole("dialog")).toBeInTheDocument();
    act(() => { screen.getByRole("button", { name: /confirm/i }).click(); });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement.**
  - `ConfirmContext`: holds one `createConfirmRegistry()` for the app; `McpBridge` and the UI both use it.
  - `ConfirmDialogHost`: subscribes to `registry.list()`, renders the newest pending as a Radix `AlertDialog` (`role="alertdialog"`, `aria-live="assertive"` context), Confirm → `registry.confirm(id)`, Cancel/Escape → `registry.reject(id)`. Route changes call `registry.clearAll()`.
  - `ActivityLog`: `<ol>` newest-first; each entry: actor chip, summary, timestamp, and an "Undo" `<button>` when `entry.undoable` — dispatches `UNDO`.
  - `CartView` checkout button and `OrdersView` cancel/return buttons now call the matching **tool** `execute` via a small `useTool()` helper (or dispatch through the same path the tools use) so the human flow and agent flow share the confirm dialog.

- [ ] **Step 4: Run tests to verify they pass** — PASS. `npm run build` clean. Full unit run: `npx vitest run` → all green.

- [ ] **Step 5: Commit**

```bash
git add src/ui/components/ActivityLog.tsx src/ui/components/ConfirmDialog.tsx src/mcp/ConfirmContext.tsx src/App.tsx src/ui/views/CartView.tsx src/ui/views/OrdersView.tsx src/mcp/McpBridge.tsx src/ui/components/*.test.tsx
git commit -m "feat(ui): activity panel with undo and shared confirmation dialog

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Phase 6 — Verification & Ship

### Task 17: Expand catalog to ~70 products

**Files:**
- Modify: `src/data/catalog.ts`
- Test: `src/data/catalog.test.ts` (tighten thresholds)

- [ ] **Step 1: Raise the test thresholds**

Change `toBeGreaterThanOrEqual(24)` → `70`; `null`-claim count `>= 3` → `>= 8`; add: each category has ≥ 2 `blocked`-for-some-persona products AND ≥ 2 alternatives; `full`-depth count between 22 and 30.

- [ ] **Step 2: Run tests to verify they fail** — FAIL (count).

- [ ] **Step 3: Author the remaining ~46 products** (mostly `description.depth: "basic"`), keeping category balance. Re-run the engine balance test from Task 4 (`every persona reaches every fit state`).

- [ ] **Step 4: Run the full suite** — `npx vitest run` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/catalog.ts src/data/catalog.test.ts
git commit -m "feat(data): expand catalog to ~70 products

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 18: E2E accessibility + keyboard, deploy, submission docs

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/axe.spec.ts`, `tests/e2e/keyboard-purchase.spec.ts`, `docs/submission.md`
- Modify: `README.md`, `package.json` (scripts)

**Interfaces:**
- Consumes: the running dev server.

- [ ] **Step 1: Install + configure Playwright**

Run:
```bash
npm install -D @playwright/test @axe-core/playwright
npx playwright install chromium
```

`playwright.config.ts`: `webServer: { command: "npm run dev", port: 5173, reuseExistingServer: true }`, `use: { baseURL: "http://localhost:5173" }`.

`package.json` scripts: `"test:e2e": "playwright test"`, `"test:all": "vitest run && playwright test"`.

- [ ] **Step 2: Write `tests/e2e/axe.spec.ts`**

```ts
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = ["#/catalog", "#/cart", "#/orders", "#/profile"];

for (const r of routes) {
  test(`no axe violations on ${r}`, async ({ page }) => {
    await page.goto("/" + r);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("no axe violations on a product page", async ({ page }) => {
  await page.goto("/#/catalog");
  await page.getByRole("link", { name: /view details/i }).first().click();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
});

test("no axe violations at text-scale 2 + inverted contrast", async ({ page }) => {
  await page.goto("/#/profile");
  await page.getByLabel(/text size/i).selectOption("2");
  await page.getByLabel(/inverted/i).click();
  await page.goto("/#/catalog");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
});
```

- [ ] **Step 3: Write `tests/e2e/keyboard-purchase.spec.ts`**

Tab-only flow: load `#/profile`, keyboard-select persona Ren, Tab to catalog nav, open a good-fit product, activate "Add to cart" (fill reason via keyboard), go to cart, checkout, confirm in the dialog with `Enter`, assert an order appears in `#/orders`. Use `page.keyboard.press("Tab")` / `"Enter"` — assert `page.locator(":focus")` is meaningful at each stop.

- [ ] **Step 4: Run E2E**

Run: `npm run test:e2e`
Expected: PASS. Fix real a11y violations in components until green (do not relax the assertion).

- [ ] **Step 5: Write `docs/submission.md`** — the four required answers (spec §4), each a short paragraph:
  1. Why accessible shopping fits WebMCP
  2. How it makes a better UX
  3. What people + agents can now do together (profile-checked reasoning, shared reversible session, narrated actions)
  4. How WebMCP was implemented (`document.modelContext.registerTool`, 14 tools, tools dispatch store actions, engine behind `execute`, `AbortSignal` teardown)

Plus a **Testing instructions** section: URL, "no login required", pick a persona, sample prompts.

- [ ] **Step 6: Finalize README** — real live URL, the 14-tool table, the `registerTool` code snippet (copy from `src/mcp/register.ts`), architecture paragraph, screenshot.

- [ ] **Step 7: Deploy to Vercel**

Run:
```bash
npm install -g vercel
vercel --prod
```
Set the build command `npm run build`, output `dist`. Paste the resulting URL into `README.md` and `docs/submission.md`. Verify the live URL loads over HTTPS.

- [ ] **Step 8: Manual WebMCP smoke test**

In Chrome 149+ with `chrome://flags/#enable-webmcp-testing` enabled: open the live URL, open the agent panel, run the spec §15 arc end to end. Confirm every tool call produces a visible on-screen change and a live-region announcement. Note any gaps as follow-up issues.

- [ ] **Step 9: Commit**

```bash
git add tests/e2e playwright.config.ts docs/submission.md README.md package.json vercel.json
git commit -m "test(e2e): axe + keyboard coverage; add deploy config and submission docs

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**

| Spec section | Task(s) |
|---|---|
| §4 personas + both onboarding paths | 2 (personas), 9 (`update_shopper_profile` = agent-led), 15 (persona picker = fast path) |
| §5.1 Claim / Evidence | 1 |
| §5.2 Product + §5.2.1 description | 1 (types), 2 + 17 (data) |
| §5.3 Profile + hard/soft | 1, 2 |
| §5.3.1 DisplayMode + system prefs | 1 (type), 11 (tool), 12 (application + `readSystemPreferences`), 15 (controls) |
| §5.4 Orders / ReturnRecord | 1, 2, 6 (reducer transitions) |
| §6.1 rules (incl. tremorRank, cart-level budget) | 3 |
| §6.2 aggregation precedence | 4 |
| §6.3 adaptive output (emphasis, never omit fail) | 5 (`emphasis.ts`), 9 (discovery uses it), 13 (VerdictTable order) |
| §7 all 14 tools | 9, 10, 11 |
| §7.0 describe_product detail | 11 |
| §7.1 cancellation refusal | 10 |
| §7.2 return eligibility + replacement excludes failed rule | 10 |
| §8 tools never touch DOM / one dispatch path | 6, 7, 11 (McpBridge builds deps from store) |
| §8.1 confirmation tiers | 8 (registry), 10 (gated tools), 16 (dialog) |
| §9 six UI surfaces + activity panel | 12–16 |
| §10 accessibility requirements | 12 (shell), 13–16 (components), 18 (axe + keyboard E2E) |
| §11 catalog composition | 2, 17 |
| §11.1 description authoring scope + honesty fallback | 2, 11 (`note` on basic), 17 |
| §12 stack, module layout, import boundary | 1 (ESLint rule) |
| §12.1 engine/store purity | 1, enforced throughout |
| §13 testing layers | every task (unit), 18 (E2E) |
| §14 deliverables mapping | 1 (license), 18 (README, submission, deploy) |
| §15 demo arc | validated manually in 18 Step 8 |
| §16 out of scope | respected — no returns-feedback learning, no real payments |

No gaps.

**Placeholder scan:** No "TBD/TODO". Task 2 Step 2 and Task 17 Step 3 are described as data-entry work with mechanical acceptance tests rather than transcribed records — acceptable because the 70 product objects are volume, not logic, and every constraint on them is a test assertion. All code steps carry real code.

**Type consistency:** `ToolDeps` (getState/dispatch/confirm) is defined in Task 9 and reused verbatim in Tasks 10–11. `State` gains `now: string` in Task 6 Step 1 — the `initialState()` interface in Task 6 reflects it. `ConfirmRegistry` defined in Task 8, consumed in 9/10/11/16. `ToolDef` defined in Task 8, used everywhere after. `Action` union defined in Task 6, dispatched by tools in 9–11 and UI in 13–16. Response shapers (`ok`/`refused`/`needsConfirmation`) defined Task 8, used 9–11. Names are consistent across tasks.

---

## Execution Notes

- The catalog is the one place where a subagent could stall — Tasks 2 and 17 need patient, spec-driven data authoring. Budget extra time there.
- Tasks 3–5 (engine) are the core of the "WebMCP Leverage" judging score. Do not rush the rule reasons — they are what the agent surfaces to the user and what a judge reads.
- If time runs short, Task 17 (70 products) can ship at 40 and Task 18 Step 8 is the only truly non-negotiable manual gate.
