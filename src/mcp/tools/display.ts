/**
 * Display-mode tool (spec §7, row 14; §5.3.1).
 *
 * `set_display_mode` is the one WebMCP write that is a plain reversible
 * preference change — no fit reasoning, no confirmation gate. It validates each
 * axis against its `DisplayMode` enum, dispatches a single `SET_DISPLAY_MODE`
 * patch (spec §8 — tools drive state only through store actions), and reports
 * which axes actually moved.
 */
import type { DisplayMode } from "../../types";
import { ok, refused } from "../respond";
import type { ToolDef } from "../register";
import type { ToolDeps } from "./types";

const TEXT_SCALES: readonly DisplayMode["textScale"][] = [1, 1.25, 1.5, 2];
const CONTRASTS: readonly DisplayMode["contrast"][] = [
  "standard",
  "high",
  "inverted",
];
const DENSITIES: readonly DisplayMode["density"][] = ["comfortable", "spacious"];
const MOTIONS: readonly DisplayMode["motion"][] = ["full", "reduced"];
const IMAGERIES: readonly DisplayMode["imagery"][] = ["shown", "hidden"];

interface DisplayInput {
  textScale?: unknown;
  contrast?: unknown;
  density?: unknown;
  motion?: unknown;
  imagery?: unknown;
}

/** Human sentence describing a resolved display mode, neutral axes omitted. */
function describeMode(mode: DisplayMode): string {
  const parts: string[] = [];
  if (mode.textScale !== 1) parts.push(`text ${Math.round(mode.textScale * 100)}%`);
  if (mode.contrast !== "standard") parts.push(`${mode.contrast} contrast`);
  if (mode.density !== "comfortable") parts.push(`${mode.density} density`);
  if (mode.motion !== "full") parts.push("reduced motion");
  if (mode.imagery !== "shown") parts.push("images hidden");
  return `Display mode: ${parts.length ? parts.join(", ") : "all defaults"}.`;
}

export function displayTools(deps: ToolDeps): ToolDef[] {
  const set_display_mode: ToolDef = {
    name: "set_display_mode",
    description:
      "Set one or more display-mode axes for the shopper: text scale (1, 1.25, 1.5, or 2), contrast (standard | high | inverted), density (comfortable | spacious), motion (full | reduced), and imagery (shown | hidden). Only the axes you pass are touched; a bad value is refused and nothing changes. Returns the resulting mode and the list of axes that actually moved. This is a reversible preference change.",
    inputSchema: {
      type: "object",
      properties: {
        textScale: {
          type: "number",
          enum: [1, 1.25, 1.5, 2],
          description: "Body text scale multiplier.",
        },
        contrast: {
          type: "string",
          enum: ["standard", "high", "inverted"],
          description: "Colour-contrast treatment.",
        },
        density: {
          type: "string",
          enum: ["comfortable", "spacious"],
          description: "Vertical spacing of the layout.",
        },
        motion: {
          type: "string",
          enum: ["full", "reduced"],
          description: "Whether non-essential animation plays.",
        },
        imagery: {
          type: "string",
          enum: ["shown", "hidden"],
          description: "Whether product photography is rendered.",
        },
      },
      additionalProperties: false,
    },
    execute: async (input) => {
      const { textScale, contrast, density, motion, imagery } = (input ??
        {}) as DisplayInput;

      const patch: Partial<DisplayMode> = {};

      if (textScale !== undefined) {
        if (
          typeof textScale !== "number" ||
          !TEXT_SCALES.includes(textScale as DisplayMode["textScale"])
        ) {
          return refused("`textScale` must be one of 1, 1.25, 1.5, 2.");
        }
        patch.textScale = textScale as DisplayMode["textScale"];
      }
      if (contrast !== undefined) {
        if (!CONTRASTS.includes(contrast as DisplayMode["contrast"])) {
          return refused("`contrast` must be one of standard, high, inverted.");
        }
        patch.contrast = contrast as DisplayMode["contrast"];
      }
      if (density !== undefined) {
        if (!DENSITIES.includes(density as DisplayMode["density"])) {
          return refused("`density` must be one of comfortable, spacious.");
        }
        patch.density = density as DisplayMode["density"];
      }
      if (motion !== undefined) {
        if (!MOTIONS.includes(motion as DisplayMode["motion"])) {
          return refused("`motion` must be one of full, reduced.");
        }
        patch.motion = motion as DisplayMode["motion"];
      }
      if (imagery !== undefined) {
        if (!IMAGERIES.includes(imagery as DisplayMode["imagery"])) {
          return refused("`imagery` must be one of shown, hidden.");
        }
        patch.imagery = imagery as DisplayMode["imagery"];
      }

      const before = deps.getState().displayMode;
      const changed = (Object.keys(patch) as (keyof DisplayMode)[]).filter(
        (axis) => patch[axis] !== before[axis],
      );

      deps.dispatch({ type: "SET_DISPLAY_MODE", patch, actor: "agent" });

      const mode = deps.getState().displayMode;
      return ok(describeMode(mode), { mode, changed });
    },
  };

  return [set_display_mode];
}
