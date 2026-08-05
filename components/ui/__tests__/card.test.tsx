import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "../card";

describe("Card", () => {
  it("renders surface-raised background, line border, and rounded-md shape with no shadow", () => {
    render(<Card>Nav card content</Card>);
    const card = screen.getByText("Nav card content");
    expect(card.className).toContain("bg-surface-raised");
    expect(card.className).toContain("border-line");
    expect(card.className).toMatch(/rounded-\[length:var\(--radius-md\)\]/);
    expect(card.className).not.toMatch(/shadow/);
  });

  it("shifts border to success on hover/focus via the shared interactive-affordance classes", () => {
    render(<Card>Synthesis panel</Card>);
    const card = screen.getByText("Synthesis panel");
    expect(card.className).toContain("hover:border-success");
    expect(card.className).toContain("focus-visible:border-success");
  });

  it("is not focusable by default (non-interactive card, e.g. a static panel)", () => {
    render(<Card>Static</Card>);
    expect(screen.getByText("Static")).not.toHaveAttribute("tabIndex");
  });

  it("becomes keyboard-focusable when interactive, matching nav-card/poll-card usage", () => {
    render(<Card interactive>Clickable nav card</Card>);
    const card = screen.getByText("Clickable nav card");
    expect(card).toHaveAttribute("tabIndex", "0");
    expect(card).toHaveAttribute("role", "button");
  });
});
