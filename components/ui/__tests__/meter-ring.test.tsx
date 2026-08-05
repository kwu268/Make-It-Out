import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MeterRing } from "../meter-ring";

describe("MeterRing", () => {
  it("announces the fraction via an accessible label, never color/shape alone", () => {
    render(<MeterRing value={3} max={5} ariaLabel="3 of 5 confirmations" />);
    expect(screen.getByRole("img", { name: "3 of 5 confirmations" })).toBeInTheDocument();
  });

  it("renders the center label in data-lg typography", () => {
    render(<MeterRing value={3} max={5} ariaLabel="3 of 5 confirmations" />);
    const label = screen.getByText("3/5");
    expect(label.getAttribute("class")).toContain("text-data-lg");
  });

  it("draws track at reduced opacity and fill at full opacity, same status hue, with a rounded stroke cap", () => {
    const { container } = render(
      <MeterRing value={3} max={5} ariaLabel="3 of 5 confirmations" tone="success" />
    );
    const [track, fill] = container.querySelectorAll("circle");
    expect(track).toHaveAttribute("stroke", "var(--color-success)");
    expect(track).toHaveAttribute("stroke-opacity", "0.18");
    expect(fill).toHaveAttribute("stroke", "var(--color-success)");
    expect(fill).toHaveAttribute("stroke-linecap", "round");
  });
});
