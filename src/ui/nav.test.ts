import { describe, it, expect, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRoute } from "./nav";

afterEach(() => {
  window.location.hash = "";
});

describe("useRoute", () => {
  it("parses #/product/<id> into route + productId", () => {
    window.location.hash = "#/product/pc-shampoo";
    const { result } = renderHook(() => useRoute());
    expect(result.current.route).toBe("product");
    expect(result.current.productId).toBe("pc-shampoo");
  });

  it("defaults unknown / empty hashes to catalog", () => {
    window.location.hash = "#/nonsense";
    const { result } = renderHook(() => useRoute());
    expect(result.current.route).toBe("catalog");
    expect(result.current.productId).toBeNull();
  });

  it("go() writes the hash and updates the route", () => {
    window.location.hash = "#/catalog";
    const { result } = renderHook(() => useRoute());
    act(() => result.current.go("cart"));
    expect(window.location.hash).toBe("#/cart");
    expect(result.current.route).toBe("cart");
  });

  it("go('product', id) builds a product hash", () => {
    const { result } = renderHook(() => useRoute());
    act(() => result.current.go("product", "kt-jar"));
    expect(window.location.hash).toBe("#/product/kt-jar");
    expect(result.current.route).toBe("product");
    expect(result.current.productId).toBe("kt-jar");
  });
});
