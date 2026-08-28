/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { profileTools } from "./profile";
import { makeDeps } from "../../test/deps";

const tool = (defs: any[], n: string) => defs.find((d) => d.name === n)!;

describe("update_shopper_profile", () => {
  it("re-scores and reports products that changed fit state", async () => {
    const deps = makeDeps("sam"); // Sam has no grip limit
    const defs = profileTools(deps);
    const res: any = await tool(defs, "update_shopper_profile").execute({
      capabilities: { maxGripTorqueNm: 1.0 },
      hardConstraints: ["maxGripTorqueNm"],
    });
    expect(res.status).toBe("ok");
    expect(Array.isArray(res.changedFitStates)).toBe(true);
    expect(res.changedFitStates.length).toBeGreaterThan(0);
  });

  it("refuses an unknown capability key", async () => {
    const deps = makeDeps("sam");
    const res: any = await tool(profileTools(deps), "update_shopper_profile").execute({
      capabilities: { notARealKey: 3 },
    });
    expect(res.status).toBe("refused");
  });
});

describe("get_shopper_profile", () => {
  it("returns the active persona's label", async () => {
    const res: any = await tool(
      profileTools(makeDeps("devi")),
      "get_shopper_profile",
    ).execute({});
    expect(res.status).toBe("ok");
    expect(res.profile.label).toContain("Devi");
  });
});
