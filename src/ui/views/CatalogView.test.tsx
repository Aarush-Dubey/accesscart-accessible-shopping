import { describe, it, expect, afterEach } from "vitest";
import { render, screen, act, within } from "@testing-library/react";
import { StoreProvider, useDispatch } from "../../store/StoreProvider";
import { CATALOG } from "../../data/catalog";
import { CatalogView } from "./CatalogView";

afterEach(() => {
  window.location.hash = "";
});

function Harness() {
  const dispatch = useDispatch();
  return (
    <>
      <button
        onClick={() =>
          dispatch({ type: "SELECT_PERSONA", personaId: "sam", actor: "human" })
        }
      >
        become-sam
      </button>
      <CatalogView />
    </>
  );
}

function renderCatalog() {
  return render(
    <StoreProvider>
      <Harness />
    </StoreProvider>,
  );
}

function fitStates(container: HTMLElement): string[] {
  return [...container.querySelectorAll(".product-grid [data-fit]")].map(
    (el) => el.getAttribute("data-fit") ?? "",
  );
}

describe("CatalogView", () => {
  it("renders one card per catalog product, each with a fit badge", () => {
    const { container } = renderCatalog();
    const grid = container.querySelector(".product-grid")!;
    expect(within(grid as HTMLElement).getAllByRole("listitem")).toHaveLength(
      CATALOG.length,
    );
    expect(fitStates(container)).toHaveLength(CATALOG.length);
  });

  it("re-scores badges when the persona changes", () => {
    const { container } = renderCatalog();
    const before = fitStates(container);
    act(() => {
      screen.getByRole("button", { name: "become-sam" }).click();
    });
    const after = fitStates(container);
    expect(after).not.toEqual(before);
  });

  it("nests headings without skipping a level (h1 → h2 → h3)", () => {
    renderCatalog();
    const levels = screen
      .getAllByRole("heading")
      .map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i]! - levels[i - 1]!).toBeLessThanOrEqual(1);
    }
    expect(levels).toContain(2);
    expect(levels).toContain(3);
  });

  it("removes pantry cards when the pantry category is unchecked", () => {
    const { container } = renderCatalog();
    const pantryCount = CATALOG.filter((p) => p.category === "pantry").length;
    const box = screen.getByRole("checkbox", { name: /pantry/i });
    act(() => {
      box.click();
    });
    expect(
      within(container.querySelector(".product-grid") as HTMLElement).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(CATALOG.length - pantryCount);
    expect(
      screen.queryByText("Golden Field Penne Pasta 500g"),
    ).not.toBeInTheDocument();
  });
});
