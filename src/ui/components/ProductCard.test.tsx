import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StoreProvider } from "../../store/StoreProvider";
import { CATALOG } from "../../data/catalog";
import { ProductCard } from "./ProductCard";

const product = CATALOG.find((p) => p.id === "pan-pasta-sauce-jar")!;

describe("ProductCard", () => {
  it("renders the product's real imageAlt on the <img>", () => {
    render(
      <StoreProvider>
        <ul>
          <ProductCard product={product} fit="blocked" />
        </ul>
      </StoreProvider>,
    );
    const img = screen.getByRole("img", { name: product.imageAlt });
    expect(img).toHaveClass("product-photo");
  });

  it("is a list item with a heading, price, fit badge and a details control", () => {
    const { container } = render(
      <StoreProvider>
        <ul>
          <ProductCard product={product} fit="blocked" />
        </ul>
      </StoreProvider>,
    );
    expect(container.querySelector("li")).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: product.name, level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByText("£2.80")).toBeInTheDocument();
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /view details/i }),
    ).toBeInTheDocument();
    expect(
      container.querySelector(".product-photo-fallback"),
    ).toHaveTextContent(product.description.physicalForm);
  });
});
