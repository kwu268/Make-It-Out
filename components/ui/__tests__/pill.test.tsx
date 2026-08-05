import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Pill } from "../pill";

describe("Pill", () => {
  it("requires and renders a status word label — never color-alone", () => {
    render(<Pill tone="success" label="CONFIRMED" />);
    expect(screen.getByText("CONFIRMED")).toBeInTheDocument();
  });

  it("uses eyebrow monospace typography and a fully rounded shape", () => {
    render(<Pill tone="warning" label="PENDING" />);
    const pill = screen.getByText("PENDING");
    expect(pill.className).toContain("text-eyebrow");
    expect(pill.className).toMatch(/rounded-\[length:var\(--radius-full\)\]/);
  });

  it("colors background and text from the same status hue via color-mix, never a literal hex", () => {
    render(<Pill tone="danger" label="DISRUPTED" />);
    const pill = screen.getByText("DISRUPTED");
    expect(pill.style.backgroundColor).toContain("var(--color-danger)");
    expect(pill.style.color).toBe("var(--color-danger)");
  });

  it("supports a neutral tone for non-status tags (e.g. counts)", () => {
    render(<Pill tone="neutral" label="3/4 confirmed" />);
    const pill = screen.getByText("3/4 confirmed");
    expect(pill.style.color).toBe("var(--color-text-secondary)");
  });
});
