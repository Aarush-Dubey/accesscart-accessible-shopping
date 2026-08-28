import { describe, it, expectTypeOf } from "vitest";
import type { Product, Profile, Verdict, FitState } from "./types";

describe("types", () => {
  it("Product.allergens is a string array", () => {
    expectTypeOf<Product["allergens"]>().toEqualTypeOf<string[]>();
  });
  it("FitState has exactly four members", () => {
    expectTypeOf<FitState>().toEqualTypeOf<
      "good" | "caution" | "unverified" | "blocked"
    >();
  });
  it("Verdict.evidence is nullable", () => {
    expectTypeOf<Verdict["evidence"]>().toBeNullable();
  });
  it("Profile carries hard constraints", () => {
    expectTypeOf<Profile["hardConstraints"]>().toBeArray();
  });
});
