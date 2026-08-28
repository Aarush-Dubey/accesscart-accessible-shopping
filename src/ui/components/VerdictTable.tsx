/**
 * `VerdictTable` — the per-rule fit breakdown for the product-detail view
 * (spec §6.3, §7 row 4, §9, §10).
 *
 * A real `<table>`: `<caption>`, `<th scope="col">` column headers, one
 * `<th scope="row">` per rule. Rows are rendered **in the order given** — the
 * caller pre-sorts with `orderVerdicts(profile)`. This component never filters,
 * hides, or reorders: a `fail` the profile does not emphasise still renders,
 * just later in the list (spec §6.3 — adaptation is presentation, never
 * suppression).
 */
import type { EvidenceSource, RuleId, Verdict, VerdictStatus } from "../../types";

const RULE_LABEL: Record<RuleId, string> = {
  "grip-torque": "Opening force",
  "grasp-span": "Grip width",
  "one-handed": "One-handed use",
  "lift-weight": "Weight to lift",
  contrast: "Label contrast",
  tactile: "Tactile markings",
  "screen-reader": "Screen-reader support",
  "tremor-controls": "Controls and tremor",
  allergens: "Allergens",
  budget: "Budget",
};

const STATUS_LABEL: Record<VerdictStatus, string> = {
  pass: "Pass",
  fail: "Fails",
  unknown: "Unknown",
};

const SOURCE_LABEL: Record<EvidenceSource, string> = {
  manufacturer: "Manufacturer data",
  "lab-tested": "Lab-tested",
  "user-reported": "User-reported",
  inferred: "Inferred / estimated",
};

function pct(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}

export function VerdictTable({ verdicts }: { verdicts: Verdict[] }) {
  return (
    <table className="verdict-table">
      <caption>How this product fits your needs</caption>
      <thead>
        <tr>
          <th scope="col">Need</th>
          <th scope="col">Status</th>
          <th scope="col">Reason</th>
          <th scope="col">Evidence</th>
        </tr>
      </thead>
      <tbody>
        {verdicts.map((v, i) => (
          <tr key={`${v.ruleId}-${i}`}>
            <th scope="row">{RULE_LABEL[v.ruleId]}</th>
            <td>
              <span className="status-pill" data-status={v.status}>
                {STATUS_LABEL[v.status]}
              </span>
            </td>
            <td>{v.reason}</td>
            <td>
              {v.evidence ? (
                <details className="evidence">
                  <summary>Evidence</summary>
                  <p>
                    {SOURCE_LABEL[v.evidence.source]} &mdash; {v.evidence.detail}
                  </p>
                  <p>Verified {v.evidence.verifiedAt}</p>
                  <p>Confidence: {pct(v.confidence)}</p>
                </details>
              ) : (
                "No evidence recorded"
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
