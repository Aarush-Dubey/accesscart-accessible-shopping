import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FitBadge } from "./FitBadge";

describe("FitBadge", () => {
  it("shows a text label alongside colour for every state", () => {
    for (const [fit, label] of [["good","Good fit"],["caution","Caution"],
        ["unverified","Unverified"],["blocked","Blocked"]] as const) {
      const { unmount } = render(<FitBadge fit={fit} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    }
  });

  it("puts data-fit on the root and hides the icon glyph from AT", () => {
    const { container } = render(<FitBadge fit="blocked" />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute("data-fit", "blocked");
    const icon = container.querySelector("[aria-hidden='true']");
    expect(icon).not.toBeNull();
    expect(icon!.textContent).toBe("✕");
  });
});
