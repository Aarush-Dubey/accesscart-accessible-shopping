/**
 * Profile tools (spec §7, rows 1-2). Thin adapters over the store: read the
 * active `Profile`, or validate + dispatch an `UPDATE_PROFILE` and report which
 * catalog products changed fit state as a result.
 */
import type {
  Capabilities,
  CapabilityKey,
  FitState,
  Preferences,
  TremorLevel,
} from "../../types";
import type { ProfilePatch } from "../../store/actions";
import { catalogWithFit } from "../../store/selectors";
import { ok, refused } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

const CAPABILITY_KEYS = [
  "maxGripTorqueNm",
  "maxGraspSpanMm",
  "oneHandedOnly",
  "maxLiftWeightG",
  "maxReachHeightCm",
  "minTextContrastRatio",
  "tremor",
  "usesScreenReader",
  "needsTactileMarkings",
] as const satisfies readonly (keyof Capabilities)[];

const NUMERIC_CAP_KEYS: readonly (keyof Capabilities)[] = [
  "maxGripTorqueNm",
  "maxGraspSpanMm",
  "maxLiftWeightG",
  "maxReachHeightCm",
  "minTextContrastRatio",
];

const BOOLEAN_CAP_KEYS: readonly (keyof Capabilities)[] = [
  "oneHandedOnly",
  "usesScreenReader",
  "needsTactileMarkings",
];

const TREMOR_LEVELS: readonly TremorLevel[] = [
  "none",
  "mild",
  "moderate",
  "severe",
];

const CAPABILITY_KEY_SET: ReadonlySet<string> = new Set<string>([
  ...CAPABILITY_KEYS,
  "avoidAllergens",
  "budgetCeiling",
]);

interface UpdateInput {
  capabilities?: Record<string, unknown>;
  preferences?: Record<string, unknown>;
  hardConstraints?: unknown;
}

type ValidationResult =
  | { ok: true; patch: ProfilePatch }
  | { ok: false; reason: string };

function validate(input: UpdateInput): ValidationResult {
  const patch: ProfilePatch = {};

  if (input.capabilities !== undefined) {
    if (typeof input.capabilities !== "object" || input.capabilities === null) {
      return { ok: false, reason: "`capabilities` must be an object." };
    }
    const caps: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input.capabilities)) {
      if (!(CAPABILITY_KEYS as readonly string[]).includes(key)) {
        return {
          ok: false,
          reason: `Unknown capability key: "${key}". Valid keys are ${CAPABILITY_KEYS.join(
            ", ",
          )}.`,
        };
      }
      const k = key as keyof Capabilities;
      if (NUMERIC_CAP_KEYS.includes(k)) {
        if (value !== null && (typeof value !== "number" || Number.isNaN(value))) {
          return { ok: false, reason: `"${key}" must be a number or null.` };
        }
        if (typeof value === "number" && value < 0) {
          return { ok: false, reason: `"${key}" must be >= 0 or null.` };
        }
      } else if (BOOLEAN_CAP_KEYS.includes(k)) {
        if (typeof value !== "boolean") {
          return { ok: false, reason: `"${key}" must be a boolean.` };
        }
      } else if (!TREMOR_LEVELS.includes(value as TremorLevel)) {
        return {
          ok: false,
          reason: `"tremor" must be one of ${TREMOR_LEVELS.join(", ")}.`,
        };
      }
      caps[k] = value;
    }
    patch.capabilities = caps as Partial<Capabilities>;
  }

  if (input.preferences !== undefined) {
    if (typeof input.preferences !== "object" || input.preferences === null) {
      return { ok: false, reason: "`preferences` must be an object." };
    }
    const prefs: Partial<Preferences> = {};
    for (const [key, value] of Object.entries(input.preferences)) {
      if (key === "budgetCeiling") {
        if (value !== null && (typeof value !== "number" || Number.isNaN(value))) {
          return { ok: false, reason: "`budgetCeiling` must be a number or null." };
        }
        if (typeof value === "number" && value < 0) {
          return { ok: false, reason: "`budgetCeiling` must be >= 0 or null." };
        }
        prefs.budgetCeiling = value as number | null;
      } else if (key === "avoidAllergens") {
        if (
          !Array.isArray(value) ||
          !value.every((a) => typeof a === "string")
        ) {
          return {
            ok: false,
            reason: "`avoidAllergens` must be an array of strings.",
          };
        }
        prefs.avoidAllergens = value as string[];
      } else {
        return { ok: false, reason: `Unknown preference key: "${key}".` };
      }
    }
    patch.preferences = prefs;
  }

  if (input.hardConstraints !== undefined) {
    if (
      !Array.isArray(input.hardConstraints) ||
      !input.hardConstraints.every((k) => typeof k === "string")
    ) {
      return {
        ok: false,
        reason: "`hardConstraints` must be an array of capability keys.",
      };
    }
    for (const k of input.hardConstraints) {
      if (!CAPABILITY_KEY_SET.has(k)) {
        return {
          ok: false,
          reason: `Invalid hard-constraint key: "${k}".`,
        };
      }
    }
    patch.hardConstraints = input.hardConstraints as CapabilityKey[];
  }

  return { ok: true, patch };
}

function describeChange(patch: ProfilePatch): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(patch.capabilities ?? {})) {
    parts.push(`${key} set to ${value === null ? "none" : String(value)}`);
  }
  for (const [key, value] of Object.entries(patch.preferences ?? {})) {
    const shown = Array.isArray(value)
      ? value.length
        ? value.join(", ")
        : "none"
      : value === null
        ? "none"
        : String(value);
    parts.push(`${key} set to ${shown}`);
  }
  if (patch.hardConstraints) {
    parts.push(
      patch.hardConstraints.length
        ? `hard constraints now ${patch.hardConstraints.join(", ")}`
        : "hard constraints cleared",
    );
  }
  return parts.length ? parts.join("; ") : "Profile unchanged";
}

export function profileTools(deps: ToolDeps): ToolDef[] {
  const getProfile = () => deps.getState().profile;

  const get_shopper_profile: ToolDef = {
    name: "get_shopper_profile",
    description:
      "Read the current shopper's capability profile: physical/sensory capabilities, shopping preferences, which capability keys are treated as hard (blocking) constraints, and the active display mode. Call this before scoring or recommending products so the advice matches the shopper.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: async () => {
      const state = deps.getState();
      const profile = state.profile;
      return ok(
        `Active profile: ${profile.label}. ${profile.hardConstraints.length} hard constraint(s).`,
        {
          profile,
          hardConstraints: profile.hardConstraints,
          displayMode: state.displayMode,
        },
      );
    },
  };

  const update_shopper_profile: ToolDef = {
    name: "update_shopper_profile",
    description:
      "Merge changes into the shopper's capability profile (capabilities, preferences, and/or the hard-constraint list), then re-score the whole catalog. Validates that keys are known and numeric limits are non-negative. Returns the updated profile plus every product whose fit state changed as a result, so you can tell the shopper what the change affected.",
    inputSchema: {
      type: "object",
      properties: {
        capabilities: {
          type: "object",
          description:
            "Partial capability set to shallow-merge. Numeric limits accept a number >= 0 or null (null = no limit).",
        },
        preferences: {
          type: "object",
          description:
            "Partial preferences to shallow-merge: budgetCeiling (number >= 0 or null) and avoidAllergens (string[]).",
        },
        hardConstraints: {
          type: "array",
          items: { type: "string" },
          description:
            "Replacement list of capability keys to treat as blocking. Replaces the existing list wholesale when present.",
        },
      },
      additionalProperties: false,
    },
    execute: async (input) => {
      const parsed = (input ?? {}) as UpdateInput;
      const result = validate(parsed);
      if (!result.ok) return refused(result.reason);

      const before = new Map<string, FitState>(
        catalogWithFit(deps.getState()).map((r) => [r.product.id, r.fit]),
      );

      deps.dispatch({
        type: "UPDATE_PROFILE",
        patch: result.patch,
        actor: "agent",
      });

      const after = catalogWithFit(deps.getState());
      const changedFitStates = after
        .filter((r) => before.get(r.product.id) !== r.fit)
        .map((r) => ({
          productId: r.product.id,
          from: before.get(r.product.id) as FitState,
          to: r.fit,
        }));

      const n = changedFitStates.length;
      return ok(
        `${describeChange(result.patch)}. ${n} product${
          n === 1 ? "" : "s"
        } changed fit state.`,
        { profile: getProfile(), changedFitStates },
      );
    },
  };

  return [get_shopper_profile, update_shopper_profile];
}
