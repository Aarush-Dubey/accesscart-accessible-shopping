import { describe, it, expect, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { StoreProvider } from "./store/StoreProvider";
import App from "./App";

afterEach(() => {
  window.location.hash = "";
});

function renderApp() {
  return render(
    <StoreProvider>
      <App />
    </StoreProvider>,
  );
}

describe("App shell", () => {
  it("has exactly one main landmark and a skip link", () => {
    const { container } = renderApp();
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(container.querySelectorAll("header")).toHaveLength(1);
    expect(container.querySelectorAll("aside")).toHaveLength(1);
    const skip = screen.getByRole("link", { name: /skip to content/i });
    expect(skip).toHaveAttribute("href", "#main");
    // The skip link must be able to move focus into <main>.
    expect(container.querySelector("main")).toHaveAttribute("tabindex", "-1");
  });

  it("navigates when a nav control is activated", () => {
    renderApp();
    act(() => {
      screen.getByRole("button", { name: "Cart" }).click();
    });
    expect(window.location.hash).toBe("#/cart");
    expect(screen.getByRole("button", { name: "Cart" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("applies the display mode to the document element", () => {
    renderApp();
    expect(document.documentElement.dataset.contrast).toBe("standard");
    expect(document.documentElement.dataset.textScale).toBe("1");
    expect(document.documentElement.dataset.motion).toBe("full");
  });
});
