/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { discoveryTools } from "./discovery";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

const tool = (defs: any[], n: string) => defs.find((d) => d.name === n)!;

describe("discovery tools", () => {
  it("check_product_fit orders contrast first for Sam and keeps every fail", async () => {
    const deps = makeDeps("sam");
    const jar = CATALOG.find((p) => (p.a11y.textContrastRatio.value ?? 21) < 7)!;
    const res: any = await tool(discoveryTools(deps), "check_product_fit").execute({
      productId: jar.id,
    });
    const ids = res.verdicts.map((v: any) => v.ruleId);
    expect(ids[0]).toBe("contrast");
    expect(res.verdicts.some((v: any) => v.status === "fail")).toBe(true);
  });
  it("check_product_fit refuses an unknown id", async () => {
    const res: any = await tool(discoveryTools(makeDeps("ren")), "check_product_fit").execute(
      { productId: "nope" },
    );
    expect(res.status).toBe("refused");
  });
  it("search_products marks readOnlyHint", () => {
    expect(
      tool(discoveryTools(makeDeps("ren")), "search_products").annotations?.readOnlyHint,
    ).toBe(true);
  });
  it("find_alternative returns a passing product for Ren's blocked jar", async () => {
    const deps = makeDeps("ren");
    const jar = CATALOG.find(
      (p) => p.a11y.openingMechanism.value?.requiredTorqueNm === 2.4,
    )!;
    const res: any = await tool(discoveryTools(deps), "find_alternative").execute({
      productId: jar.id,
    });
    expect(res.alternatives.length).toBeGreaterThan(0);
    expect(res.alternatives[0].nowPasses).toContain("grip-torque");
  });
  it("compare_products refuses a 1-id array", async () => {
    const res: any = await tool(
      discoveryTools(makeDeps("ren")),
      "compare_products",
    ).execute({ productIds: ["pc-shampoo"] });
    expect(res.status).toBe("refused");
  });
});
