import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Sparkline } from "../sparkline";

describe("Sparkline", () => {
  it("renders a signed delta callout in data typography", () => {
    render(<Sparkline history={[120, 115, 108]} current={96} state="fresh" />);
    const delta = screen.getByText("↓ $12");
    expect(delta.className).toContain("text-data");
  });

  it("colors the delta favorable (success) vs unfavorable (danger) by direction", () => {
    const { rerender } = render(
      <Sparkline history={[100]} current={88} state="fresh" />
    );
    expect(screen.getByText("↓ $12").className).toContain("text-success");

    rerender(<Sparkline history={[88]} current={100} state="fresh" />);
    expect(screen.getByText("↑ $12").className).toContain("text-danger");
  });

  it("accepts a fresh/stale/unavailable state prop up front", () => {
    render(<Sparkline history={[100]} current={88} state="unavailable" />);
    expect(screen.getByText(/unable to refresh/i)).toBeInTheDocument();
  });

  it("draws the current segment in success with a filled endpoint dot, history in faint text", () => {
    const { container } = render(
      <Sparkline history={[120, 115, 108]} current={96} state="fresh" />
    );
    const historyLine = container.querySelector("[data-sparkline-history]");
    const currentLine = container.querySelector("[data-sparkline-current]");
    const dot = container.querySelector("[data-sparkline-dot]");
    expect(historyLine).toHaveAttribute("stroke", "var(--color-text-faint)");
    expect(currentLine).toHaveAttribute("stroke", "var(--color-success)");
    expect(dot).toHaveAttribute("fill", "var(--color-success)");
  });
});
