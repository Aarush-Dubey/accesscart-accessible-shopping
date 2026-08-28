import { describe, it, expect } from "vitest";
import { displayTools } from "./display";
import { makeDeps } from "../../test/deps";

/* eslint-disable @typescript-eslint/no-explicit-any */
const tool = (d: any[], n: string) => d.find((x) => x.name === n)!;

describe("set_display_mode", () => {
  it("refuses an invalid enum", async () => {
    const res: any = await tool(displayTools(makeDeps("ren")), "set_display_mode")
      .execute({ contrast: "neon" });
    expect(res.status).toBe("refused");
  });
  it("applies and reports which axes changed", async () => {
    const deps = makeDeps("ren");
    const res: any = await tool(displayTools(deps), "set_display_mode")
      .execute({ textScale: 2, imagery: "hidden" });
    expect(res.status).toBe("ok");
    expect(res.changed.sort()).toEqual(["imagery", "textScale"]);
    expect(deps.getState().displayMode.textScale).toBe(2);
  });
  it("reports no change when the patch matches the current mode", async () => {
    const deps = makeDeps("ren");
    const current = deps.getState().displayMode;
    const res: any = await tool(displayTools(deps), "set_display_mode")
      .execute({ textScale: current.textScale, contrast: current.contrast });
    expect(res.status).toBe("ok");
    expect(res.changed).toEqual([]);
  });
  it("refuses an invalid textScale number", async () => {
    const res: any = await tool(displayTools(makeDeps("ren")), "set_display_mode")
      .execute({ textScale: 3 });
    expect(res.status).toBe("refused");
  });
});
