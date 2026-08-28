import { describe, it, expect } from "vitest";
import { describeTools } from "./describe";
import { makeDeps } from "../../test/deps";
import { CATALOG } from "../../data/catalog";

/* eslint-disable @typescript-eslint/no-explicit-any */
const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("describe_product", () => {
  it("returns basic depth with a note for a basic-description product", async () => {
    const basic = CATALOG.find((p) => p.description.depth === "basic")!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: basic.id });
    expect(res.descriptionDepth).toBe("basic");
    expect(res.note).toBeTruthy();
  });
  it("diffs the shampoo/conditioner/body-wash trio", async () => {
    const shampoo = CATALOG.find((p) => /shampoo/i.test(p.name))!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: shampoo.id });
    const names = res.neighbours.map((n: any) => n.name.toLowerCase()).join(" ");
    expect(names).toMatch(/conditioner|body wash/);
    expect(res.neighbours[0].differences.length).toBeGreaterThan(0);
  });
  it("leads with operation for a screen-reader user", async () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: full.id });
    expect(res.described[0]).toBe(full.description.operation);
  });
  it("refuses an unknown product id", async () => {
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: "nope-not-real" });
    expect(res.status).toBe("refused");
  });
  it("omits the note for a full-depth product", async () => {
    const full = CATALOG.find((p) => p.description.depth === "full")!;
    const res: any = await tool(describeTools(makeDeps("sam")), "describe_product")
      .execute({ productId: full.id });
    expect(res.descriptionDepth).toBe("full");
    expect(res.note).toBeUndefined();
  });
});
