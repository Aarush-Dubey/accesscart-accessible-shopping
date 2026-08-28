/**
 * Test-only builders.
 *
 * `makeProduct` is a typed product builder so rule tests can construct a product
 * with exactly the attribute values under test and leave everything else at a
 * sane default. Not imported by production code.
 */
import type {
  Claim,
  ControlType,
  Evidence,
  OpeningMechanism,
  Product,
} from "../types";

export const TEST_EVIDENCE: Evidence = {
  source: "manufacturer",
  detail: "test",
  verifiedAt: "2026-08-01",
};

export const TEST_CONFIDENCE = 0.9;

const claim = <T>(value: T | null): Claim<T> => ({
  value,
  evidence: TEST_EVIDENCE,
  confidence: TEST_CONFIDENCE,
});

export interface MakeProductOptions {
  torqueNm?: number;
  capMm?: number;
  oneHanded?: boolean;
  /** Pass `null` to make the opening-mechanism claim unknown. */
  opening?: null;
  weightG?: number | null;
  graspMm?: number | null;
  control?: ControlType | null;
  contrast?: number | null;
  tactile?: boolean | null;
  srTested?: boolean | null;
  twoHands?: boolean | null;
  allergens?: string[];
  category?: Product["category"];
}

export function makeProduct(o: MakeProductOptions = {}): Product {
  const openingMechanism: Claim<OpeningMechanism> =
    o.opening === null
      ? claim<OpeningMechanism>(null)
      : claim<OpeningMechanism>({
          type: "twist-cap",
          capDiameterMm: o.capMm ?? 60,
          requiredTorqueNm: o.torqueNm ?? 1.0,
          oneHandedOperable: o.oneHanded ?? true,
        });

  return {
    id: "test-1",
    name: "Test",
    brand: "T",
    category: o.category ?? "pantry",
    price: 5,
    imageAlt: "a test product",
    stock: 10,
    allergens: o.allergens ?? [],
    description: {
      depth: "basic",
      physicalForm: "a small jar",
      operation: "twist the lid",
    },
    a11y: {
      openingMechanism,
      weightG: claim(o.weightG === undefined ? 300 : o.weightG),
      graspSpanMm: claim(o.graspMm === undefined ? 55 : o.graspMm),
      controlType: claim<ControlType>(
        o.control === undefined ? "none" : o.control,
      ),
      textContrastRatio: claim(o.contrast === undefined ? 8 : o.contrast),
      tactileMarkings: claim(o.tactile === undefined ? true : o.tactile),
      screenReaderTested: claim(o.srTested === undefined ? true : o.srTested),
      requiresTwoHands: claim(o.twoHands === undefined ? false : o.twoHands),
    },
  };
}
