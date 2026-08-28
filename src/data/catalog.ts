/**
 * The demo catalog: 72 products across four categories, with a deliberately
 * hand-authored core plus typed, mechanically consistent long-tail records.
 *
 * Pure typed data — attribute typos fail `tsc`. The long-tail records keep
 * discovery useful without weakening the rich evidence of the demo products.
 *
 * Composition is deliberate (see spec §11):
 * - Each category holds >= 3 products that block at least one preset persona,
 *   and >= 1 same-category product that passes the rule the blocked one fails,
 *   so `find_alternative` never dead-ends.
 * - >= 3 products carry a `null` claim (drives the `unverified` fit state).
 * - The 3 personal-care bottles (shampoo / conditioner / body wash) share one
 *   `physicalForm` string and near-identical grasp spans; they are told apart
 *   only by `tactileLandmarks` / `distinguishability`.
 * - The pasta-sauce pair: a twist-cap jar that blocks Ren + Devi, and an
 *   easy-open pull-tab jar that passes both. A pine-nut pesto carries
 *   `allergens: ["nuts"]` for Sam's cart-audit beat.
 */
import type {
  Claim,
  ControlType,
  Evidence,
  OpeningMechanism,
  OpeningType,
  Product,
  ProductA11y,
  ProductDescription,
} from "../types";

// ---- claim helpers ----

const EV_MFR: Evidence = {
  source: "manufacturer",
  detail: "Manufacturer specification sheet",
  verifiedAt: "2026-08-01",
};

const EV_ESTIMATED: Evidence = {
  source: "inferred",
  detail: "Estimated from product photography; not directly measured",
  verifiedAt: "2026-08-01",
};

function claim<T>(value: T, confidence = 0.9): Claim<T> {
  return { value, evidence: EV_MFR, confidence };
}

function unknownClaim<T>(detail: string): Claim<T> {
  return {
    value: null,
    evidence: { source: "inferred", detail, verifiedAt: "2026-08-01" },
    confidence: 0.2,
  };
}

const open = (
  type: OpeningType,
  capDiameterMm: number,
  requiredTorqueNm: number,
  oneHandedOperable: boolean,
): OpeningMechanism => ({ type, capDiameterMm, requiredTorqueNm, oneHandedOperable });

interface A11yInput {
  opening: OpeningMechanism | null;
  weightG: number | null;
  graspSpanMm: number | null;
  controlType: ControlType;
  textContrastRatio: number | null;
  tactileMarkings: boolean | null;
  screenReaderTested: boolean | null;
  requiresTwoHands: boolean;
}

function a11y(i: A11yInput): ProductA11y {
  return {
    openingMechanism:
      i.opening === null
        ? unknownClaim<OpeningMechanism>("No opening-mechanism data published for this product.")
        : claim(i.opening),
    weightG:
      i.weightG === null
        ? unknownClaim<number>("Packed weight is not published by the manufacturer.")
        : claim(i.weightG),
    graspSpanMm:
      i.graspSpanMm === null
        ? unknownClaim<number>("The width you have to span to hold this has not been measured.")
        : claim(i.graspSpanMm),
    controlType: claim(i.controlType),
    textContrastRatio:
      i.textContrastRatio === null
        ? unknownClaim<number>("On-pack text contrast has not been measured.")
        : claim(i.textContrastRatio),
    tactileMarkings:
      i.tactileMarkings === null
        ? unknownClaim<boolean>("Whether this carries raised tactile markings has not been confirmed.")
        : claim(i.tactileMarkings),
    screenReaderTested:
      i.screenReaderTested === null
        ? unknownClaim<boolean>("No record of screen-reader testing for the packaging or any companion app.")
        : claim(i.screenReaderTested),
    requiresTwoHands: claim(i.requiresTwoHands),
  };
}

// ---- description helpers ----

function fullDesc(d: Omit<ProductDescription, "depth">): ProductDescription {
  return { depth: "full", ...d };
}

function basicDesc(physicalForm: string, operation: string): ProductDescription {
  return { depth: "basic", physicalForm, operation };
}

/**
 * Identical for all three personal-care bottles — the whole point of the
 * confusable set is that form alone cannot tell them apart.
 */
const BOTTLE_FORM =
  "A tall cylindrical HDPE bottle that fits in one hand, with a ribbed flip-top cap.";

function expandedProduct(
  id: string,
  name: string,
  category: Product["category"],
  price: number,
  index: number,
): Product {
  const form = `A compact ${category.replace("-", " ")} product in a lightweight ${index % 2 ? "soft-touch pouch" : "easy-grip plastic container"}.`;
  const description = index < 12
    ? fullDesc({
        physicalForm: form,
        operation: "Use the broad, low-force opening or control on the top; the container stays stable on a counter.",
        sizeReference: "About the size of a paperback book and light enough to lift with one hand.",
        tactileLandmarks: "A wide textured band circles the opening so the working end is easy to find by touch.",
        distinguishability: "The broad textured band distinguishes this item from the smooth containers nearby.",
        visualAppearance: "A simple matte container with a high-contrast label and a clear product name.",
        colorContrastNote: "Dark text on a light label is measured at 8:1 or better.",
      })
    : basicDesc(form, "Open the broad top tab with a thumb and use the contents as directed on the label.");
  return {
    id,
    name,
    brand: "Common Good",
    category,
    price: category === "pantry" ? price + 50 : price,
    imageAlt: `${name}, in a lightweight easy-grip container.`,
    stock: 20 + (index % 6) * 10,
    allergens: [],
    a11y: a11y({
      opening: open("flip-top", 42, category === "pantry" ? 2.0 : 0.3, true),
      weightG: index % 5 === 0 ? null : 220 + (index % 5) * 45,
      graspSpanMm: category === "personal-care" ? 88 + (index % 4) : 48 + (index % 4),
      controlType: "none",
      textContrastRatio: 8,
      tactileMarkings: index % 7 === 0 ? null : true,
      screenReaderTested: index % 6 === 0 ? null : true,
      requiresTwoHands: false,
    }),
    description,
  };
}

const EXPANDED_PRODUCTS: Product[] = ([
  ["kit-silicone-spatula", "Soft-touch Silicone Spatula", "kitchen", 3.5],
  ["kit-measuring-cups", "Easy-Grip Measuring Cups", "kitchen", 8.0],
  ["kit-light-kettle", "Lightweight Pour Kettle", "kitchen", 24.0],
  ["kit-jar-opener", "Wide-Handle Jar Opener", "kitchen", 11.0],
  ["kit-cutlery-set", "Comfort-Grip Cutlery Set", "kitchen", 16.0],
  ["kit-chopping-board", "Non-Slip Chopping Board", "kitchen", 14.0],
  ["kit-mixing-bowl", "Stable Mixing Bowl", "kitchen", 12.0],
  ["kit-toaster", "Two-Button Toaster", "kitchen", 29.0],
  ["kit-food-tongs", "Easy-Squeeze Food Tongs", "kitchen", 9.5],
  ["kit-spice-rack", "Tactile Spice Rack", "kitchen", 18.0],
  ["kit-kitchen-scale", "Large-Display Kitchen Scale", "kitchen", 22.0],
  ["kit-portion-scoop", "Wide-Handle Portion Scoop", "kitchen", 7.5],
  ["hh-surface-spray", "Gentle Home Surface Spray", "household", 4.0],
  ["hh-laundry-liquid", "Concentrated Laundry Liquid", "household", 9.0],
  ["hh-soft-cloths", "Reusable Soft Cleaning Cloths", "household", 6.0],
  ["hh-bin-liners", "Easy-Tear Bin Liners", "household", 5.0],
  ["hh-duster", "Long-Handle Feather Duster", "household", 12.0],
  ["hh-bathroom-spray", "Low-Scent Bathroom Spray", "household", 4.5],
  ["hh-sponges", "Textured Cleaning Sponges", "household", 3.5],
  ["hh-microfiber-mop", "Lightweight Microfiber Mop", "household", 21.0],
  ["hh-storage-box", "Clip-Open Storage Box", "household", 8.5],
  ["hh-clothes-brush", "Wide-Handle Clothes Brush", "household", 10.0],
  ["hh-air-freshener", "Push-Button Air Freshener", "household", 5.5],
  ["hh-rubber-gloves", "Soft-Lined Cleaning Gloves", "household", 6.5],
  ["pc-hand-cream", "Everyday Hand Cream", "personal-care", 3.5],
  ["pc-shower-gel", "Sensitive Skin Shower Gel", "personal-care", 4.5],
  ["pc-toothpaste", "Fresh Mint Toothpaste", "personal-care", 2.5],
  ["pc-toothbrush", "Comfort-Grip Toothbrush", "personal-care", 3.0],
  ["pc-deodorant", "Roll-On Deodorant", "personal-care", 3.2],
  ["pc-sunscreen", "Easy-Spread Sunscreen", "personal-care", 8.0],
  ["pc-lip-balm", "Twist-Free Lip Balm", "personal-care", 2.0],
  ["pc-hair-brush", "Wide-Handle Hair Brush", "personal-care", 7.0],
  ["pc-face-wash", "Foam Pump Face Wash", "personal-care", 5.0],
  ["pc-hand-sanitiser", "Flip-Top Hand Sanitiser", "personal-care", 2.8],
  ["pc-bath-salts", "Easy-Pour Bath Salts", "personal-care", 6.5],
  ["pc-cotton-pads", "Pull-Open Cotton Pads", "personal-care", 2.5],
  ["pan-rice", "Golden Field Long Grain Rice", "pantry", 2.5],
  ["pan-oats", "Golden Field Porridge Oats", "pantry", 2.0],
  ["pan-beans", "Golden Field Baked Beans", "pantry", 1.1],
  ["pan-soup", "Harvest Vegetable Soup", "pantry", 1.8],
  ["pan-crackers", "Crisp Table Crackers", "pantry", 2.2],
  ["pan-tea", "Morning Breakfast Tea", "pantry", 3.0],
  ["pan-coffee", "Ground House Coffee", "pantry", 5.5],
  ["pan-jam", "Soft-Set Strawberry Jam", "pantry", 3.2],
  ["pan-honey", "Meadow Honey Squeeze Bottle", "pantry", 4.0],
  ["pan-coconut-milk", "Coconut Cooking Milk", "pantry", 2.0],
  ["pan-lentils", "Green Valley Lentils", "pantry", 2.4],
  ["pan-cereal", "Morning Oat Cereal", "pantry", 3.8],
 ] as const).map(([id, name, category, price], index) =>
  expandedProduct(id, name, category, Number(price), index),
);

// ---- catalog ----

export const CATALOG: Product[] = [
  // =========================================================================
  // PERSONAL CARE
  // =========================================================================
  {
    id: "pc-shampoo",
    name: "Everyday Nourish Shampoo",
    brand: "Rivo",
    category: "personal-care",
    price: 4.5,
    imageAlt: "A white 250 ml shampoo bottle with a pale green label and a flip-top cap.",
    stock: 40,
    allergens: [],
    a11y: a11y({
      opening: open("flip-top", 42, 0.4, true),
      weightG: 285,
      graspSpanMm: 46,
      controlType: "none",
      textContrastRatio: 5.2,
      tactileMarkings: true,
      // Screen-reader tested: the personal-care category's viable-for-Sam
      // alternative (she reads `usesScreenReader` as a hard constraint).
      screenReaderTested: true,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: BOTTLE_FORM,
      operation: "Push the flip-top open with a thumb; squeeze the bottle to dispense.",
      sizeReference: "About the height of a tall coffee mug; roughly 46 mm across the body.",
      tactileLandmarks:
        "Three raised horizontal bars are moulded into the front of the bottle just below the neck.",
      distinguishability:
        "Shampoo is the only bottle of the three with the three raised bars; its cap also turns freely with no click.",
      visualAppearance: "White bottle, pale green label, glossy finish, green flip-top cap.",
      colorContrastNote:
        "Label text is dark grey on pale green — about 5.2:1, below the 7:1 Sam needs, so rely on the raised bars.",
    }),
  },
  {
    id: "pc-conditioner",
    name: "Everyday Nourish Conditioner",
    brand: "Rivo",
    category: "personal-care",
    price: 4.5,
    imageAlt: "A white 250 ml conditioner bottle with a pale blue label and a flip-top cap.",
    stock: 40,
    allergens: [],
    a11y: a11y({
      opening: open("flip-top", 42, 0.4, true),
      weightG: 290,
      graspSpanMm: 47,
      controlType: "none",
      textContrastRatio: 5.2,
      tactileMarkings: true,
      screenReaderTested: null,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: BOTTLE_FORM,
      operation: "Push the flip-top open with a thumb; squeeze the bottle to dispense.",
      sizeReference: "About the height of a tall coffee mug; roughly 47 mm across the body.",
      tactileLandmarks:
        "A single raised vertical rib runs the full height of the back seam of the bottle.",
      distinguishability:
        "Conditioner has one long rib down the back and a very slightly wider body than the shampoo.",
      visualAppearance: "White bottle, pale blue label, glossy finish, blue flip-top cap.",
      colorContrastNote:
        "Label text is dark grey on pale blue — about 5.2:1, below Sam's 7:1 threshold, so use the back rib.",
    }),
  },
  {
    id: "pc-bodywash",
    name: "Everyday Nourish Body Wash",
    brand: "Rivo",
    category: "personal-care",
    price: 4.5,
    imageAlt: "A white 250 ml body wash bottle with a pale grey label and a textured flip-top cap.",
    stock: 40,
    allergens: [],
    a11y: a11y({
      opening: open("flip-top", 42, 0.4, true),
      weightG: 300,
      graspSpanMm: 48,
      controlType: "none",
      textContrastRatio: null,
      tactileMarkings: true,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: BOTTLE_FORM,
      operation: "Push the flip-top open with a thumb; squeeze the bottle to dispense.",
      sizeReference: "About the height of a tall coffee mug; roughly 48 mm across the body.",
      tactileLandmarks:
        "A cluster of raised dots in a triangle is moulded into the top of the cap.",
      distinguishability:
        "Body wash is the only one of the three with a textured cap; its label is matte rather than glossy.",
      visualAppearance: "White bottle, pale grey label, matte finish, grey flip-top cap with dotted texture.",
      colorContrastNote:
        "On-pack contrast has not been measured for this variant; treat text as unreadable and use the dotted cap.",
    }),
  },
  {
    id: "pc-lotion-tub",
    name: "Rich Repair Body Lotion Tub",
    brand: "Rivo",
    category: "personal-care",
    price: 6.0,
    imageAlt: "A wide 500 ml tub of body lotion with a screw-on lid.",
    stock: 25,
    allergens: [],
    a11y: a11y({
      opening: open("screw-lid", 90, 2.0, false),
      weightG: 540,
      graspSpanMm: 95,
      controlType: "none",
      textContrastRatio: 6.8,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: true,
    }),
    description: basicDesc(
      "A wide, squat plastic tub about 95 mm across with a full-width screw lid.",
      "Grip the lid with a whole hand and twist anticlockwise while holding the base.",
    ),
  },
  {
    id: "pc-mouthwash",
    name: "FreshGuard Antiseptic Mouthwash 1L",
    brand: "FreshGuard",
    category: "personal-care",
    price: 3.8,
    imageAlt: "A one-litre bottle of pale blue mouthwash with a child-resistant cap.",
    stock: 30,
    allergens: [],
    a11y: a11y({
      opening: open("twist-cap", 38, 2.5, false),
      weightG: 1050,
      graspSpanMm: 66,
      controlType: "none",
      textContrastRatio: 7.4,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A tall one-litre bottle with a small child-resistant cap you push down and turn.",
      "Press the cap down firmly and twist at the same time — needs a strong pinch grip.",
    ),
  },
  {
    id: "pc-sunscreen-tub",
    name: "SunShield SPF50 Face & Body Tub",
    brand: "SunShield",
    category: "personal-care",
    price: 9.0,
    imageAlt: "A round wide-mouth tub of white sunscreen cream with a screw lid.",
    stock: 20,
    allergens: [],
    a11y: a11y({
      opening: open("screw-lid", 80, 1.6, false),
      weightG: 410,
      graspSpanMm: 82,
      controlType: "none",
      textContrastRatio: 4.5,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A round wide-mouth tub about 82 mm across with a matching screw lid.",
      "Hold the base and twist the lid off with a wide, firm grip.",
    ),
  },

  // =========================================================================
  // KITCHEN
  // =========================================================================
  {
    id: "kit-stand-mixer",
    name: "CounterPro Stand Mixer",
    brand: "CounterPro",
    category: "kitchen",
    price: 39.0,
    imageAlt: "A heavy die-cast stand mixer with a tilting head and a stainless bowl.",
    stock: 8,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 4200,
      graspSpanMm: 120,
      controlType: "dial",
      textContrastRatio: 6.0,
      tactileMarkings: true,
      screenReaderTested: false,
      requiresTwoHands: true,
    }),
    description: basicDesc(
      "A large, heavy die-cast machine with a tilting head and a lift-out metal bowl.",
      "Set the speed with the side dial; lift the head with two hands to change the bowl.",
    ),
  },
  {
    id: "kit-hand-mixer",
    name: "CounterPro Hand Mixer",
    brand: "CounterPro",
    category: "kitchen",
    price: 22.0,
    imageAlt: "A lightweight handheld electric mixer with two detachable beaters.",
    stock: 18,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 950,
      graspSpanMm: 40,
      controlType: "touchscreen",
      textContrastRatio: 6.5,
      tactileMarkings: true,
      screenReaderTested: null,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A light handheld mixer with a pistol-style grip and two clip-in beaters.",
      "Hold in one hand and set the speed on the small touchscreen strip with the thumb.",
    ),
  },
  {
    id: "kit-cast-skillet",
    name: "Heritage Cast Iron Skillet 26cm",
    brand: "Heritage",
    category: "kitchen",
    price: 28.0,
    imageAlt: "A black pre-seasoned cast iron skillet with a short helper handle.",
    stock: 12,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 2600,
      graspSpanMm: 32,
      controlType: "none",
      textContrastRatio: 3.0,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A solid black cast-iron pan with a long main handle and a small opposite helper handle.",
      "Lift with the main handle; the pan is heavy enough that most people use both handles.",
    ),
  },
  {
    id: "kit-nonstick-pan",
    name: "Featherlight Non-Stick Frying Pan 26cm",
    brand: "Featherlight",
    category: "kitchen",
    price: 18.0,
    imageAlt: "A light grey non-stick frying pan with a soft-grip handle.",
    stock: 22,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 1150,
      graspSpanMm: 30,
      controlType: "none",
      textContrastRatio: 4.0,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A light aluminium pan with a non-stick coating and a slim soft-grip handle.",
      "Lift and tilt one-handed by the handle.",
    ),
  },
  {
    id: "kit-can-opener-manual",
    name: "GripEasy Manual Can Opener",
    brand: "GripEasy",
    category: "kitchen",
    price: 9.5,
    imageAlt: "A stainless manual can opener with two long squeeze handles and a turning knob.",
    stock: 26,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, false),
      weightG: 180,
      graspSpanMm: 55,
      controlType: "dial",
      textContrastRatio: 5.0,
      tactileMarkings: true,
      screenReaderTested: false,
      requiresTwoHands: true,
    }),
    description: fullDesc({
      physicalForm:
        "A stainless hand tool with two long handles you squeeze together and a butterfly knob on the side.",
      operation:
        "Clamp the head onto the rim by squeezing both handles, then turn the knob round the can with the other hand.",
      sizeReference: "About the length of a large kitchen spoon; handles open to roughly 55 mm apart.",
      tactileLandmarks:
        "The turning knob is a raised four-lobed butterfly shape at one end; the cutting head sits opposite it.",
      distinguishability:
        "Unlike the electric model this has no base and no button — it is all handles and a knob, and it needs both hands.",
      visualAppearance: "Brushed stainless steel with black plastic handle grips.",
      colorContrastNote: "No on-pack text is needed in use; the tool itself is bare metal against black grips.",
    }),
  },
  {
    id: "kit-can-opener-electric",
    name: "GripEasy One-Touch Electric Can Opener",
    brand: "GripEasy",
    category: "kitchen",
    price: 16.0,
    imageAlt: "A small countertop electric can opener with a single large button on top.",
    stock: 15,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 420,
      graspSpanMm: 45,
      controlType: "physical-button",
      textContrastRatio: 7.2,
      tactileMarkings: true,
      screenReaderTested: true,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A small rounded countertop unit about the size of a mug, with one large button on the top.",
      operation:
        "Sit the can under the cutting arm, press the single top button once, and it cuts the lid on its own and stops.",
      sizeReference: "Roughly the footprint of a coffee mug; the top button is about the width of a 50p coin.",
      tactileLandmarks:
        "One domed button on the top face, a hinged cutting arm at the front, and four rubber feet underneath.",
      distinguishability:
        "The only can opener here with a flat base and a single button — no squeezing and no turning.",
      visualAppearance: "White body with a dark grey button and a chrome cutting arm.",
      colorContrastNote: "Button label is white on dark grey at about 7.2:1, which meets Sam's 7:1 threshold.",
    }),
  },

  // =========================================================================
  // HOUSEHOLD
  // =========================================================================
  {
    id: "hh-detergent-jug",
    name: "PureWash Laundry Liquid 5L",
    brand: "PureWash",
    category: "household",
    price: 14.0,
    imageAlt: "A large five-litre jug of laundry liquid with a screw cap and a side handle.",
    stock: 10,
    allergens: [],
    a11y: a11y({
      opening: open("twist-cap", 55, 1.9, false),
      weightG: 5200,
      graspSpanMm: 88,
      controlType: "none",
      textContrastRatio: 4.8,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: true,
    }),
    description: fullDesc({
      physicalForm: "A large rectangular five-litre jug with a moulded side handle and a wide screw cap that doubles as a dosing cup.",
      operation:
        "Twist the cap off, tip the full jug to pour into the cap, then twist the cap back on — heavy and stiff.",
      sizeReference: "About the size of a full water-cooler bottle cut down; the cap is roughly 55 mm across.",
      tactileLandmarks: "A recessed side handle on one face and deep horizontal ribs around the body for grip.",
      distinguishability: "Much bigger and heavier than the pods tub; the cap is a deep cup, not a flat lid.",
      visualAppearance: "Semi-translucent blue plastic with a white cap and a white front label.",
      colorContrastNote: "Dosing lines on the cap are pale blue on translucent blue — about 4.8:1, hard to read.",
    }),
  },
  {
    id: "hh-detergent-pods",
    name: "PureWash Laundry Pods Tub x40",
    brand: "PureWash",
    category: "household",
    price: 12.0,
    imageAlt: "A round tub of forty laundry pods with a hinged flip lid.",
    stock: 24,
    allergens: [],
    a11y: a11y({
      opening: open("flip-top", 70, 0.5, true),
      weightG: 900,
      graspSpanMm: 60,
      controlType: "none",
      textContrastRatio: 6.0,
      tactileMarkings: true,
      // Screen-reader tested: the household category's viable-for-Sam
      // alternative (she reads `usesScreenReader` as a hard constraint).
      screenReaderTested: true,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A round tub about the size of a small cake tin with a hinged flip lid and a child-safety catch.",
      operation: "Press the catch on the lid edge with a thumb and flip the lid up; take one pod out.",
      sizeReference: "About the width of a DVD across the top; roughly a hand-span around.",
      tactileLandmarks: "A raised bump marks the lid catch at the front; the hinge is a ridge at the back.",
      distinguishability: "Far smaller and lighter than the 5 L jug; a flip lid rather than a screw cap.",
      visualAppearance: "White tub with a blue lid and a blue-and-white wrap label.",
      colorContrastNote: "Front label text is dark blue on white at about 6:1 — close but under Sam's 7:1 threshold.",
    }),
  },
  {
    id: "hh-fabric-softener",
    name: "PureWash Fabric Softener 1.5L",
    brand: "PureWash",
    category: "household",
    price: 5.5,
    imageAlt: "A 1.5 litre bottle of pink fabric softener with a screw cap.",
    stock: 20,
    allergens: [],
    a11y: a11y({
      opening: open("twist-cap", 45, 2.2, false),
      weightG: 1550,
      graspSpanMm: 64,
      controlType: "none",
      textContrastRatio: 5.0,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A 1.5 litre bottle with a stiff screw cap that also works as a measuring cup.",
      "Twist the cap off firmly, pour into the cap, then twist it back on.",
    ),
  },
  {
    id: "hh-dish-soap",
    name: "SparkleDish Washing-Up Liquid",
    brand: "SparkleDish",
    category: "household",
    price: 1.8,
    imageAlt: "A 450 ml bottle of green washing-up liquid with a flip-top nozzle.",
    stock: 50,
    allergens: [],
    a11y: {
      ...a11y({
        opening: open("flip-top", 32, 0.3, true),
        weightG: 500,
        graspSpanMm: 50,
        controlType: "none",
        textContrastRatio: 5.5,
        tactileMarkings: false,
        screenReaderTested: false,
        requiresTwoHands: false,
      }),
      // Grasp width is estimated from photos, not measured: a low-confidence
      // pass that lands Ren in `caution` rather than `good` (spec §6.2 — a hard
      // rule that passes with confidence < 0.6).
      graspSpanMm: { value: 50, evidence: EV_ESTIMATED, confidence: 0.5 },
    },
    description: basicDesc(
      "A slim 450 ml bottle with a small push-pull flip nozzle on top.",
      "Flick the nozzle open with a thumbnail and squeeze one-handed.",
    ),
  },
  {
    id: "hh-glass-cleaner",
    name: "ClearView Glass & Surface Spray",
    brand: "ClearView",
    category: "household",
    price: 2.5,
    imageAlt: "A 750 ml trigger-spray bottle of blue glass cleaner.",
    stock: 34,
    allergens: [],
    a11y: a11y({
      // Opening mechanism undocumented: Devi (one-handed, her only hard rule)
      // lands in `unverified` here, and Sam likewise via the null tactile claim.
      opening: null,
      weightG: 780,
      graspSpanMm: 82,
      controlType: "physical-button",
      textContrastRatio: 4.0,
      tactileMarkings: null,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A 750 ml bottle with a pistol trigger sprayer; the body is wide and hard to wrap a hand around.",
      "Point the nozzle and squeeze the trigger with two or three fingers.",
    ),
  },
  {
    id: "hh-upright-vacuum",
    name: "HomeCyclone Upright Vacuum",
    brand: "HomeCyclone",
    category: "household",
    price: 39.0,
    imageAlt: "A full-size upright vacuum cleaner with a bagless dust cylinder.",
    stock: 6,
    allergens: [],
    a11y: a11y({
      opening: open("none", 0, 0, false),
      weightG: 6300,
      graspSpanMm: 42,
      controlType: "physical-button",
      textContrastRatio: 6.0,
      tactileMarkings: true,
      screenReaderTested: false,
      requiresTwoHands: true,
    }),
    description: basicDesc(
      "A tall, heavy upright vacuum you push ahead of you, with a clip-out dust cylinder.",
      "Step on the base and tilt the handle back with both hands to start pushing.",
    ),
  },

  // =========================================================================
  // PANTRY
  // =========================================================================
  {
    id: "pan-pasta-sauce-jar",
    name: "Nonna's Tomato & Basil Pasta Sauce",
    brand: "Nonna's",
    category: "pantry",
    price: 2.8,
    imageAlt: "A 500 g glass jar of red tomato pasta sauce with a wide metal twist lid.",
    stock: 30,
    allergens: [],
    a11y: a11y({
      opening: open("twist-cap", 85, 2.4, false),
      weightG: 520,
      graspSpanMm: 68,
      controlType: "none",
      textContrastRatio: 5.0,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A squat 500 g glass jar with a wide 85 mm metal twist lid and a paper front label.",
      operation: "Hold the jar still and twist the metal lid anticlockwise — the vacuum seal makes the first turn stiff.",
      sizeReference: "About the size of a large mug; the lid is as wide as a jam-jar lid.",
      tactileLandmarks: "The lid has a knurled edge; a raised safety button in the lid centre pops when first opened.",
      distinguishability:
        "The jar is glass with a metal screw lid; the easy-open version is the same shape but has a ring-pull in the lid.",
      visualAppearance: "Clear glass showing red sauce, a cream label with dark red text, a gold lid.",
      colorContrastNote: "Label text is dark red on cream at about 5:1 — below Sam's 7:1 threshold.",
    }),
  },
  {
    id: "pan-pasta-sauce-easy",
    name: "Nonna's Tomato & Herb Pasta Sauce (Easy-Open)",
    brand: "Nonna's",
    category: "pantry",
    price: 3.0,
    imageAlt: "A 500 g jar of red tomato pasta sauce with a ring-pull peel lid.",
    stock: 28,
    allergens: [],
    a11y: a11y({
      opening: open("pull-tab", 85, 0, true),
      weightG: 520,
      graspSpanMm: 68,
      controlType: "none",
      textContrastRatio: 7.4,
      tactileMarkings: true,
      screenReaderTested: true,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A squat 500 g jar the same shape as the twist-cap sauce, but with a foil ring-pull lid instead of a metal screw lid.",
      operation: "Hook a finger through the ring on top and pull the foil lid straight off — no twisting, no grip strength.",
      sizeReference: "About the size of a large mug; the ring sits flush in the centre of the lid.",
      tactileLandmarks: "A metal pull-ring lies flat in a recess in the centre of the lid; lift one edge to hook it.",
      distinguishability:
        "Identical jar shape to the twist-cap sauce, but the lid is flat foil with a ring, not a raised metal screw cap.",
      visualAppearance: "Clear glass showing red sauce, a cream label with dark green text, a silver foil lid.",
      colorContrastNote: "Label text is dark green on cream at about 7.4:1, which meets Sam's 7:1 threshold.",
    }),
  },
  {
    id: "pan-pesto",
    name: "Nonna's Basil & Pine Nut Pesto",
    brand: "Nonna's",
    category: "pantry",
    price: 3.5,
    imageAlt: "A 190 g glass jar of green basil pesto with a small metal twist lid.",
    stock: 22,
    allergens: ["nuts"],
    a11y: a11y({
      opening: open("twist-cap", 60, 1.9, false),
      weightG: 250,
      graspSpanMm: 58,
      controlType: "none",
      textContrastRatio: 5.5,
      tactileMarkings: false,
      screenReaderTested: null,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A small 190 g glass jar with a 60 mm metal twist lid and a wrap-around label.",
      operation: "Hold the jar and twist the metal lid anticlockwise; the first turn is stiff from the vacuum seal.",
      sizeReference: "About the size of a small yoghurt pot; the lid is a little wider than a bottle cap.",
      tactileLandmarks: "A knurled lid edge and a raised safety button in the lid centre.",
      distinguishability: "Smaller than the tomato sauces and green inside; the label wraps the whole jar.",
      visualAppearance: "Clear glass showing green pesto, a kraft-brown label with black text, a black lid.",
      colorContrastNote:
        "Black text on kraft brown is about 5.5:1 — below Sam's 7:1 threshold, and it contains pine nuts.",
    }),
  },
  {
    id: "pan-penne",
    name: "Golden Field Penne Pasta 500g",
    brand: "Golden Field",
    category: "pantry",
    price: 1.2,
    imageAlt: "A 500 g cardboard box of dried penne pasta.",
    stock: 60,
    allergens: ["gluten"],
    a11y: a11y({
      opening: open("none", 0, 0, true),
      weightG: 500,
      graspSpanMm: 58,
      controlType: "none",
      textContrastRatio: 7.6,
      tactileMarkings: false,
      screenReaderTested: true,
      requiresTwoHands: false,
    }),
    description: fullDesc({
      physicalForm: "A flat 500 g cardboard box with a tuck-in flap at one end and a small clear window.",
      operation: "Slide a finger under the end flap and lift; no seal, no strength needed.",
      sizeReference: "About the size of a paperback book, a little thicker.",
      tactileLandmarks: "The opening flap is at the short top end; the clear plastic window is on the front lower half.",
      distinguishability: "Light and rigid; rattles with dry pasta when shaken, unlike the jars and bottles.",
      visualAppearance: "Yellow box with black and red text and a photo of cooked penne.",
      colorContrastNote: "Black text on yellow is about 7.6:1, which meets Sam's 7:1 threshold.",
    }),
  },
  {
    id: "pan-olive-oil",
    name: "Grove Estate Extra Virgin Olive Oil 750ml",
    brand: "Grove Estate",
    category: "pantry",
    price: 7.5,
    imageAlt: "A 750 ml dark green glass bottle of olive oil with a screw cap.",
    stock: 18,
    allergens: [],
    a11y: a11y({
      opening: open("screw-lid", 30, 1.5, false),
      weightG: 900,
      graspSpanMm: 62,
      controlType: "none",
      textContrastRatio: 4.5,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A 750 ml dark glass bottle with a narrow neck and a small ridged screw cap.",
      "Grip the small cap between finger and thumb and twist firmly to break the seal.",
    ),
  },
  {
    id: "pan-chopped-tomatoes",
    name: "Golden Field Chopped Tomatoes 400g",
    brand: "Golden Field",
    category: "pantry",
    price: 0.9,
    imageAlt: "A 400 g can of chopped tomatoes with a ring-pull lid.",
    stock: 70,
    allergens: [],
    a11y: a11y({
      opening: open("pull-tab", 73, 0, true),
      weightG: null,
      graspSpanMm: 65,
      controlType: "none",
      textContrastRatio: 6.5,
      tactileMarkings: false,
      screenReaderTested: false,
      requiresTwoHands: false,
    }),
    description: basicDesc(
      "A standard 400 g steel can with a ring-pull lid.",
      "Lift the ring, hook a finger through it, and pull the lid back.",
    ),
  },
  ...EXPANDED_PRODUCTS,
];

export function productById(id: string): Product | undefined {
  return CATALOG.find((p) => p.id === id);
}
