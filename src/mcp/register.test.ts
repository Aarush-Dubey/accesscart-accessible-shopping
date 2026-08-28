/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { registerTools, getModelContext } from "./register";

describe("registerTools", () => {
  beforeEach(() => {
    delete (globalThis as any).document.modelContext;
    delete (navigator as any).modelContext;
  });
  it("is a safe no-op when no model context is present", () => {
    expect(getModelContext()).toBeNull();
    const { dispose } = registerTools([]);
    expect(() => dispose()).not.toThrow();
  });
  it("prefers document.modelContext and passes an AbortSignal", () => {
    const registerTool = vi.fn();
    (document as any).modelContext = { registerTool };
    const { dispose } = registerTools([
      {
        name: "t",
        description: "d",
        inputSchema: { type: "object" },
        annotations: { readOnlyHint: true },
        execute: async () => ({}),
      },
    ]);
    expect(registerTool).toHaveBeenCalledOnce();
    const opts = registerTool.mock.calls[0]![1];
    expect(opts.signal).toBeInstanceOf(AbortSignal);
    dispose();
    expect(opts.signal.aborted).toBe(true);
  });
});
