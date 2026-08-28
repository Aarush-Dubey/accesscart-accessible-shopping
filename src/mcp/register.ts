export interface McpTarget {
  registerTool(def: unknown, options?: unknown): unknown;
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
  execute: (input: unknown) => Promise<unknown>;
}

// WebMCP: non-standard property, feature-detected
type McpHost = { modelContext?: McpTarget };

export function getModelContext(): McpTarget | null {
  if (typeof document !== "undefined") {
    const fromDocument = (document as unknown as McpHost).modelContext;
    if (fromDocument) return fromDocument;
  }
  if (typeof navigator !== "undefined") {
    const fromNavigator = (navigator as unknown as McpHost).modelContext;
    if (fromNavigator) return fromNavigator;
  }
  return null;
}

export function registerTools(defs: ToolDef[]): { dispose: () => void } {
  const controller = new AbortController();
  const target = getModelContext();
  if (!target) {
    return { dispose() {} };
  }
  for (const def of defs) {
    try {
      target.registerTool(def, { signal: controller.signal });
    } catch (e) {
      console.warn(`registerTool failed for ${def.name}`, e);
    }
  }
  return {
    dispose() {
      controller.abort();
    },
  };
}
