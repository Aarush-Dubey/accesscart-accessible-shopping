/**
 * AccessCart type vocabulary.
 *
 * This module is the whole project's shared language. Every later layer
 * (`engine/`, `store/`, `mcp/`, `ui/`) imports its types from here. It contains
 * types only — no runtime values, no imports.
 */

// ---- claims ----
export type EvidenceSource =
  | "manufacturer"
  | "lab-tested"
  | "user-reported"
  | "inferred";

export interface Evidence {
  source: EvidenceSource;
  detail: string;
  verifiedAt: string; // ISO date
  sampleSize?: number;
}

export interface Claim<T> {
  value: T | null; // null == genuinely unknown
  evidence: Evidence;
  confidence: number; // 0..1
}

// ---- product ----
export type Category = "kitchen" | "household" | "personal-care" | "pantry";

export type OpeningType =
  | "twist-cap"
  | "pull-tab"
  | "flip-top"
  | "screw-lid"
  | "vacuum-seal"
  | "none";

export type ControlType =
  | "physical-button"
  | "touchscreen"
  | "dial"
  | "voice"
  | "none";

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
  physicalForm: string; // always present
  operation: string; // always present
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

export type CapabilityKey =
  | keyof Capabilities
  | "avoidAllergens"
  | "budgetCeiling";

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
  | "grip-torque"
  | "grasp-span"
  | "one-handed"
  | "lift-weight"
  | "contrast"
  | "tactile"
  | "screen-reader"
  | "tremor-controls"
  | "allergens"
  | "budget";

export type VerdictStatus = "pass" | "fail" | "unknown";

export type Severity = "hard" | "soft";

export interface Verdict {
  ruleId: RuleId;
  status: VerdictStatus;
  reason: string; // human sentence
  evidence: Evidence | null;
  confidence: number;
  severity: Severity;
}

export type FitState = "good" | "caution" | "unverified" | "blocked";

// ---- orders ----
export type OrderStatus =
  | "placed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderLine {
  productId: string;
  qty: number;
  unitPrice: number;
  reason: string;
}

export type ReturnResolution = "refund" | "replacement";

export type ReturnReasonCode =
  | "could-not-operate"
  | "wrong-fit"
  | "damaged"
  | "changed-mind";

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
