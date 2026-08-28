import { reducer, initialState } from "../store/reducer";
import { createConfirmRegistry } from "../mcp/confirm";
import type { State } from "../store/actions";
import type { Action } from "../store/actions";
import type { ToolDeps } from "../mcp/tools/types";

export type { ToolDeps };

export function makeDeps(
  personaId: "ren" | "devi" | "sam" = "ren",
): ToolDeps {
  let state: State = reducer(initialState(), {
    type: "SELECT_PERSONA",
    personaId,
    actor: "human",
  });
  return {
    getState: () => state,
    dispatch: (a: Action) => {
      state = reducer(state, a);
    },
    confirm: createConfirmRegistry(),
  };
}
