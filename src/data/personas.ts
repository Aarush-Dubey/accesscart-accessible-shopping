/**
 * Preset shopper personas and display-mode defaults.
 *
 * Pure data. The fit engine (Task 3+) and the store reducer (Task 6) consume
 * these; `PERSONA_DISPLAY` is merged over `DEFAULT_DISPLAY_MODE` when a persona
 * is selected.
 */
import type { DisplayMode, Profile } from "../types";

export const PERSONAS: Record<"ren" | "devi" | "sam", Profile> = {
  ren: {
    id: "ren",
    label: "Ren — limited grip strength",
    capabilities: {
      maxGripTorqueNm: 1.2,
      maxGraspSpanMm: 70,
      oneHandedOnly: false,
      maxLiftWeightG: 2000,
      maxReachHeightCm: null,
      minTextContrastRatio: null,
      tremor: "none",
      usesScreenReader: false,
      needsTactileMarkings: false,
    },
    preferences: { budgetCeiling: 80, avoidAllergens: [] },
    hardConstraints: ["maxGripTorqueNm", "maxGraspSpanMm", "maxLiftWeightG"],
  },
  devi: {
    id: "devi",
    label: "Devi — one-handed after stroke",
    capabilities: {
      maxGripTorqueNm: null,
      maxGraspSpanMm: null,
      oneHandedOnly: true,
      maxLiftWeightG: null,
      maxReachHeightCm: 140,
      minTextContrastRatio: null,
      tremor: "moderate",
      usesScreenReader: false,
      needsTactileMarkings: false,
    },
    preferences: { budgetCeiling: null, avoidAllergens: [] },
    hardConstraints: ["oneHandedOnly"],
  },
  sam: {
    id: "sam",
    label: "Sam — low vision, screen reader user",
    capabilities: {
      maxGripTorqueNm: null,
      maxGraspSpanMm: null,
      oneHandedOnly: false,
      maxLiftWeightG: null,
      maxReachHeightCm: null,
      minTextContrastRatio: 7.0,
      tremor: "none",
      usesScreenReader: true,
      needsTactileMarkings: true,
    },
    preferences: { budgetCeiling: null, avoidAllergens: ["nuts"] },
    // `usesScreenReader` is hard: a product whose screen-reader compatibility is
    // untested (`screenReaderTested` false) or simply undocumented (`null`) is
    // blocking / unverifiable for a screen-reader user, not a soft caution.
    // Spec §5.2.1 makes an unknown `screenReaderTested` the canonical
    // `unverified` driver, which only holds if `screen-reader` is hard for Sam;
    // it is also what lets Sam reach every fit state (spec §6.2, §11) —
    // `allergens`, her only other hard rule, has no `unknown` branch. Tactile
    // markings stay soft.
    hardConstraints: ["avoidAllergens", "usesScreenReader"],
  },
};

export const DEFAULT_DISPLAY_MODE: DisplayMode = {
  textScale: 1,
  contrast: "standard",
  density: "comfortable",
  motion: "full",
  imagery: "shown",
};

export const PERSONA_DISPLAY: Record<string, Partial<DisplayMode>> = {
  sam: { textScale: 1.5, contrast: "high" },
};
