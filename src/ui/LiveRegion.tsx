/**
 * ARIA live-region narration (spec §8, §10).
 *
 * One state machine, two drivers: every agent *and* human action lands in the
 * store's activity log, and the newest entry's `summary` is mirrored here so
 * assistive technology hears it — without stealing focus.
 *
 *   polite     → the latest activity summary (non-blocking narration)
 *   assertive  → a pending *blocking* confirmation message only
 *
 * The assertive channel is intentionally inert for now. Its text originates in
 * the confirmation registry, which lives under `src/mcp/**` — and `src/ui/**`
 * may not import `src/mcp/**` (lint-enforced boundary). Task 16 owns the
 * confirmation dialog host on the UI side; it will feed the message in through
 * the `assertiveMessage` prop (or a UI-side context it introduces).
 */
import { useLatestActivity } from "../store/StoreProvider";

export function LiveRegion({
  assertiveMessage = "",
}: {
  // Task 16: assertive confirmation text — pass the pending blocking
  // confirmation's message here from the UI-side dialog host.
  assertiveMessage?: string;
}): React.JSX.Element {
  const latest = useLatestActivity();
  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latest?.summary ?? ""}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {assertiveMessage}
      </div>
    </>
  );
}
