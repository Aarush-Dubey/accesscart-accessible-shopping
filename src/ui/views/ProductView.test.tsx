import { describe, it, expect, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { StoreProvider } from "../../store/StoreProvider";
import { ProductView } from "./ProductView";

afterEach(() => {
  window.location.hash = "";
});

function renderProduct(productId: string) {
  return render(
    <StoreProvider>
      <ProductView productId={productId} />
    </StoreProvider>,
  );
}

describe("ProductView", () => {
  it("shows a blocked verdict row with the failing numbers for the twist-cap jar and Ren", () => {
    renderProduct("pan-pasta-sauce-jar");
    // Ren is the default persona; the twist-cap jar blocks on grip torque.
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getAllByText("Fails").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(
        /needs 2\.4 Nm of torque; your grip limit is 1\.2 Nm/i,
      ),
    ).toBeInTheDocument();
  });

  it("reveals neighbour diffs when the Describe panel is opened", () => {
    renderProduct("pan-pasta-sauce-jar");
    const toggle = screen.getByRole("button", {
      name: /describe this product without the picture/i,
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    act(() => {
      toggle.click();
    });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/tell it apart from .*easy-open/i)).toBeInTheDocument();
  });

  it("renders a not-found message for an unknown product id", () => {
    renderProduct("does-not-exist");
    expect(screen.getByText(/product not found/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /back to catalog/i }),
    ).toBeInTheDocument();
  });
});
