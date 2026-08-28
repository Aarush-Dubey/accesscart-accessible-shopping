import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { Verdict } from "../../types";
import { VerdictTable } from "./VerdictTable";

const passGrasp: Verdict = {
  ruleId: "grasp-span",
  status: "pass",
  reason: "This product is 60 mm across; within your 70 mm grasp span.",
  evidence: {
    source: "manufacturer",
    detail: "spec sheet",
    verifiedAt: "2026-08-01",
  },
  confidence: 0.9,
  severity: "hard",
};

const failContrast: Verdict = {
  ruleId: "contrast",
  status: "fail",
  reason: "The label text has a contrast ratio of 5; below your minimum of 7.",
  evidence: null,
  confidence: 1,
  severity: "soft",
};

describe("VerdictTable", () => {
  it("is a real table with a caption and column headers", () => {
    render(<VerdictTable verdicts={[passGrasp]} />);
    const table = screen.getByRole("table");
    expect(within(table).getByText(/how this product fits your needs/i)).toBeInTheDocument();
    expect(within(table).getAllByRole("columnheader").length).toBeGreaterThanOrEqual(4);
  });

  it("keeps a non-emphasised fail row present and last (never hidden — §6.3)", () => {
    render(<VerdictTable verdicts={[passGrasp, failContrast]} />);
    const rows = screen.getAllByRole("row").filter((r) => within(r).queryByRole("rowheader"));
    expect(rows).toHaveLength(2);
    const last = rows[1]!;
    expect(within(last).getByText("Fails")).toBeInTheDocument();
    expect(within(last).getByText(/contrast ratio of 5/)).toBeInTheDocument();
  });

  it("renders 'No evidence recorded' when a verdict has null evidence", () => {
    render(<VerdictTable verdicts={[failContrast]} />);
    expect(screen.getByText(/no evidence recorded/i)).toBeInTheDocument();
  });

  it("shows source, verifiedAt and confidence as a percent in the evidence disclosure", () => {
    render(<VerdictTable verdicts={[passGrasp]} />);
    expect(screen.getByText(/2026-08-01/)).toBeInTheDocument();
    expect(screen.getByText(/90%/)).toBeInTheDocument();
  });
});
