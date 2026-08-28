import { describe, it, expect, afterEach, vi } from "vitest";
import { applyDisplayMode, readSystemPreferences } from "./displayMode";
import { DEFAULT_DISPLAY_MODE } from "../data/personas";

describe("applyDisplayMode", () => {
  it("writes data attributes on the root", () => {
    const root = document.createElement("html");
    applyDisplayMode(
      {
        ...DEFAULT_DISPLAY_MODE,
        textScale: 1.5,
        contrast: "high",
        imagery: "hidden",
      },
      root,
    );
    expect(root.dataset.textScale).toBe("1.5");
    expect(root.dataset.contrast).toBe("high");
    expect(root.dataset.imagery).toBe("hidden");
    expect(root.dataset.density).toBe("comfortable");
    expect(root.dataset.motion).toBe("full");
  });

  it("defaults to document.documentElement", () => {
    applyDisplayMode({ ...DEFAULT_DISPLAY_MODE, density: "spacious" });
    expect(document.documentElement.dataset.density).toBe("spacious");
  });
});

describe("readSystemPreferences", () => {
  const realMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  function stub(matches: Record<string, boolean>): void {
    window.matchMedia = vi.fn((q: string) => ({
      matches: matches[q] ?? false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }

  it("returns { motion: 'reduced' } when reduce is preferred", () => {
    stub({ "(prefers-reduced-motion: reduce)": true });
    expect(readSystemPreferences()).toEqual({ motion: "reduced" });
  });

  it("returns { contrast: 'high' } when more contrast is preferred", () => {
    stub({ "(prefers-contrast: more)": true });
    expect(readSystemPreferences()).toEqual({ contrast: "high" });
  });

  it("combines both axes", () => {
    stub({
      "(prefers-reduced-motion: reduce)": true,
      "(prefers-contrast: more)": true,
    });
    expect(readSystemPreferences()).toEqual({
      motion: "reduced",
      contrast: "high",
    });
  });

  it("returns {} when nothing is preferred", () => {
    stub({});
    expect(readSystemPreferences()).toEqual({});
  });
});
