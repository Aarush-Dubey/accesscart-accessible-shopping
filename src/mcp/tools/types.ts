/**
 * Shared shape for the WebMCP tool adapters.
 *
 * A tool module is a thin adapter: it takes `ToolDeps`, returns `ToolDef[]`, and
 * each `execute` parses its input, calls the engine / reads a selector /
 * dispatches an action, and shapes a JSON response. All reasoning lives in
 * `../../engine/*` and `../../store/*`; the adapters never re-implement it.
 *
 * `src/mcp/**` may import `../store/*`, `../engine/*`, `../data/*`, `../types`.
 * It must NOT import `../ui/*`.
 */
import type { Action, State } from "../../store/actions";
import type { ConfirmRegistry } from "../confirm";

export interface ToolDeps {
  getState: () => State;
  dispatch: (a: Action) => void;
  confirm: ConfirmRegistry;
}
