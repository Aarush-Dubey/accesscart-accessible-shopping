/**
 * `FitBadge` — the single visual vocabulary for a product's aggregated
 * `FitState` (spec §6.2, §9, §10).
 *
 * Non-negotiable accessibility rule: **never colour alone**. Every badge carries
 * an icon glyph (`aria-hidden`, decorative) *and* a visible text label. `data-fit`
 * on the root drives the colour in `theme.css`, where each state also gets a
 * border + icon treatment so it survives `[data-contrast="high"]` and
 * `[data-contrast="inverted"]`.
 */
import type { FitState } from "../../types";

const META: Record<FitState, { icon: string; label: string }> = {
  good: { icon: "✓", label: "Good fit" },
  caution: { icon: "⚠", label: "Caution" },
  unverified: { icon: "?", label: "Unverified" },
  blocked: { icon: "✕", label: "Blocked" },
};

export function FitBadge({ fit }: { fit: FitState }) {
  const { icon, label } = META[fit];
  return (
    <span className="fit-badge" data-fit={fit}>
      <span className="fit-badge-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="fit-badge-label">{label}</span>
    </span>
  );
}
