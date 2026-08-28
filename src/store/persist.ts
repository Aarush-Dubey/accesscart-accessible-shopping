/**
 * Versioned `localStorage` persistence for the whole `State`.
 *
 * Every access is wrapped in try/catch — `localStorage` throws in private-mode
 * Safari, when storage is disabled, and is absent under SSR. A read failure or a
 * version mismatch degrades to "no saved state" rather than crashing the app.
 * This module must not import `ui/`, `mcp/`, `react`, or `react-dom`.
 */
import type { State } from "./actions";

export const PERSIST_KEY = "accesscart.v1";

const SCHEMA_VERSION = 1;

interface Envelope {
  __v: number;
  state: State;
}

export function saveState(s: State): void {
  try {
    const payload: Envelope = { __v: SCHEMA_VERSION, state: s };
    localStorage.setItem(PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // Storage unavailable (private mode / disabled / quota) — nothing to do.
  }
}

export function loadState(): State | null {
  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    if (raw == null) return null;
    const parsed = JSON.parse(raw) as Partial<Envelope>;
    if (parsed.__v !== SCHEMA_VERSION || parsed.state == null) return null;
    return parsed.state;
  } catch {
    // Absent, unparseable, or storage threw — treat as no saved state.
    return null;
  }
}

export function resetState(): void {
  try {
    localStorage.removeItem(PERSIST_KEY);
  } catch {
    // Storage unavailable — nothing to remove.
  }
}
