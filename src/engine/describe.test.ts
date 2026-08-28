import { describe, it, expect } from "vitest";
import { describedSentences } from "./describe";
import { CATALOG } from "../data/catalog";
import { PERSONAS } from "../data/personas";

describe("describedSentences", () => {
  it("leads with `operation` for a screen-reader user on a full-depth product", () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const out = describedSentences(full, PERSONAS.sam);
    expect(out[0]).toBe(full.description.operation);
    expect(out).toContain(full.description.physicalForm);
  });

  it("returns just physicalForm + operation for a basic-depth product", () => {
    const basic = CATALOG.find((p) => p.description.depth === "basic")!;
    const out = describedSentences(basic, PERSONAS.sam);
    expect(new Set(out)).toEqual(
      new Set([basic.description.physicalForm, basic.description.operation]),
    );
  });

  it("keeps physicalForm just behind the leading sentence", () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const out = describedSentences(full, PERSONAS.sam);
    expect(out[1]).toBe(full.description.physicalForm);
  });

  it("de-duplicates repeated sentences", () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const out = describedSentences(full, PERSONAS.ren);
    expect(out.length).toBe(new Set(out).size);
  });
});
