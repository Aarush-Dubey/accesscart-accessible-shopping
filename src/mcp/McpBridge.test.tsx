import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { StoreProvider } from "../store/StoreProvider";
import { McpBridge } from "./McpBridge";

/* eslint-disable @typescript-eslint/no-explicit-any */

describe("McpBridge", () => {
  beforeEach(() => {
    delete (document as unknown as { modelContext?: unknown }).modelContext;
  });
  it("registers all 14 tools on mount and disposes on unmount", () => {
    const registerTool = vi.fn();
    (document as unknown as { modelContext?: unknown }).modelContext = { registerTool };
    const { unmount } = render(
      <StoreProvider>
        <McpBridge />
      </StoreProvider>,
    );
    expect(registerTool).toHaveBeenCalledTimes(14);
    const signal = (registerTool.mock.calls[0] as any)[1].signal as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("wires live store state into tool execute", async () => {
    const calls: any[] = [];
    (document as any).modelContext = {
      registerTool: (def: any) => calls.push(def),
    };
    render(
      <StoreProvider>
        <McpBridge />
      </StoreProvider>,
    );
    const setMode = calls.find((d) => d.name === "set_display_mode")!;
    const res: any = await setMode.execute({ textScale: 2 });
    expect(res.status).toBe("ok");
    // reads back the CHANGED state within the same execute, not a stale snapshot
    expect(res.mode.textScale).toBe(2);
    expect(res.changed).toContain("textScale");
  });
});
