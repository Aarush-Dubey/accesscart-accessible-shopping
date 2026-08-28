import { useDispatch, useStore } from "../../store/StoreProvider";

export function ActivityLog() {
  const entries = useStore((s) => [...s.activity].reverse());
  const dispatch = useDispatch();

  return (
    <div className="activity-log">
      {entries.length === 0 ? (
        <p className="muted">Actions from you and your shopping assistant will appear here.</p>
      ) : (
        <ol className="activity-list">
          {entries.map((entry) => (
            <li key={entry.id} className="activity-entry">
              <div>
                <p className="activity-summary">{entry.summary}</p>
                <p className="activity-meta">
                  {entry.actor === "agent" ? "Assistant" : "You"} · {entry.kind.toLowerCase().replaceAll("_", " ")}
                </p>
              </div>
              {entry.undoable && (
                <button
                  type="button"
                  className="button button-subtle"
                  onClick={() => dispatch({ type: "UNDO", entryId: entry.id, actor: "human" })}
                >
                  Undo
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
