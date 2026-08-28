import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { StoreProvider, useDispatch } from "../store/StoreProvider";
import { LiveRegion } from "./LiveRegion";

function Harness({ assertiveMessage }: { assertiveMessage?: string }) {
  const dispatch = useDispatch();
  return (
    <>
      <LiveRegion assertiveMessage={assertiveMessage} />
      <button
        onClick={() =>
          dispatch({
            type: "ADD_TO_CART",
            productId: "pc-shampoo",
            qty: 1,
            reason: "test",
            actor: "agent",
          })
        }
      >
        add
      </button>
    </>
  );
}

describe("LiveRegion", () => {
  it("mirrors the latest activity summary into the polite region", () => {
    const { container } = render(
      <StoreProvider>
        <Harness />
      </StoreProvider>,
    );
    const polite = container.querySelector('[aria-live="polite"]')!;
    const assertive = container.querySelector('[aria-live="assertive"]')!;
    expect(polite.textContent).toBe("");
    expect(assertive.textContent).toBe("");

    act(() => {
      screen.getByRole("button", { name: "add" }).click();
    });

    expect(polite.textContent).toMatch(/added 1 .* to the cart/i);
    expect(assertive.textContent).toBe("");
  });

  it("renders the assertive message when provided (Task 16 wiring)", () => {
    const { container } = render(
      <StoreProvider>
        <Harness assertiveMessage="Confirm needed" />
      </StoreProvider>,
    );
    expect(
      container.querySelector('[aria-live="assertive"]')!.textContent,
    ).toBe("Confirm needed");
  });
});
