import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { StoreProvider } from "../store/StoreProvider";
import { McpBridge } from "./McpBridge";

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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const signal = (registerTool.mock.calls[0] as any)[1].signal as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
