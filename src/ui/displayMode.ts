/**
 * Display-mode application layer (spec §5.3.1).
 *
 * `DisplayMode` is a *rendering*, never a capability. This module is the one
 * place that turns a `DisplayMode` object into root `data-*` attributes; every
 * visible consequence lives in `theme.css`, which branches on those attributes.
 * Components never read `DisplayMode` directly.
 */
import type { DisplayMode } from "../types";

/**
 * Write the five presentation axes onto `root` (default: `<html>`) as
 * `data-*` attributes. Values are the raw enum strings — `textScale` becomes
 * `"1" | "1.25" | "1.5" | "2"`.
 */
export function applyDisplayMode(mode: DisplayMode, root?: HTMLElement): void {
  const el = root ?? document.documentElement;
  el.dataset.textScale = String(mode.textScale);
  el.dataset.contrast = mode.contrast;
  el.dataset.density = mode.density;
  el.dataset.motion = mode.motion;
  el.dataset.imagery = mode.imagery;
}

/**
 * Read the OS-level accessibility preferences that seed `DisplayMode` on first
 * load (spec §10). Only the axes the platform actually reports are returned;
 * everything else is left for the persisted / persona default to fill.
 *
 * - `prefers-reduced-motion: reduce` → `{ motion: "reduced" }`
 * - `prefers-contrast: more`         → `{ contrast: "high" }`
 */
export function readSystemPreferences(): Partial<DisplayMode> {
  if (typeof window === "undefined" || !window.matchMedia) return {};
  const patch: Partial<DisplayMode> = {};
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    patch.motion = "reduced";
  }
  if (window.matchMedia("(prefers-contrast: more)").matches) {
    patch.contrast = "high";
  }
  return patch;
}
