# AccessCart — submission answers

## 1. Who is this for?

AccessCart is for people who cannot safely shop from appearance, generic labels,
or unverified accessibility claims. The demo focuses on Ren, who has limited
grip strength; Devi, who shops one-handed after a stroke; and Sam, a low-vision
screen-reader user who needs strong contrast, tactile cues, and nut avoidance.

## 2. What problem does it solve?

An ordinary storefront can recommend an item that looks convenient but is
impossible to open, too heavy to lift, too wide to grasp, or impossible to
distinguish from a similar bottle by touch. AccessCart evaluates measurable
product claims against the active shopper profile. It says “blocked” when a
hard constraint fails and “unverified” when the required product data is
missing, rather than pretending that unknown data is safe.

## 3. How does WebMCP make the experience better?

The browser agent can read the shopper profile, search and compare products,
check fit, find alternatives, describe an item without its picture, audit the
cart, and manage orders. Every tool uses the same reducer as the visible UI, so
the shopper sees the agent's changes immediately, hears a live-region summary,
and can undo reversible actions. Checkout, cancellation, returns, and blocked
adds are genuinely gated: the tool waits for a human Confirm or Cancel, and the
agent has no confirmation parameter that bypasses that decision.

## 4. How can a judge try it?

Open the hosted Sites URL in Chrome 149 or newer with
`chrome://flags/#enable-webmcp-testing` enabled. Select Sam or Ren in Profile,
then ask the browser agent to set high contrast, describe a jar, find an
accessible alternative, add it with a reason, review the cart, and check out.
The page shows each fit verdict, evidence confidence, reason, activity entry,
and human confirmation step. The local verification commands are `npm test`,
`npm run lint`, and `npm run build`.
