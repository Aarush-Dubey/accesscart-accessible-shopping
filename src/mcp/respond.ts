export interface ToolOk {
  status: "ok";
  summary: string;
  [k: string]: unknown;
}
export interface ToolNeedsConfirmation {
  status: "needs_confirmation";
  pendingId: string;
  detail: string;
  summary: string;
}
export interface ToolRefused {
  status: "refused";
  reason: string;
  summary: string;
}
export type ToolResponse = ToolOk | ToolNeedsConfirmation | ToolRefused;

export const ok = (summary: string, data?: Record<string, unknown>): ToolOk => ({
  status: "ok",
  summary,
  ...(data ?? {}),
});

export const refused = (reason: string): ToolRefused => ({
  status: "refused",
  reason,
  summary: reason,
});

export const needsConfirmation = (
  pendingId: string,
  detail: string,
): ToolNeedsConfirmation => ({
  status: "needs_confirmation",
  pendingId,
  detail,
  summary: `Waiting for confirmation: ${detail}`,
});
