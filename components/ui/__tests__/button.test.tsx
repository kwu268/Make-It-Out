import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../button";

describe("Button", () => {
  it("renders as a native button with type=button by default", () => {
    render(<Button>Create Trip</Button>);
    const btn = screen.getByRole("button", { name: "Create Trip" });
    expect(btn.tagName).toBe("BUTTON");
    expect(btn).toHaveAttribute("type", "button");
  });

  it("defaults to the primary variant with accent fill and rounded-full shape", () => {
    render(<Button>Send</Button>);
    const btn = screen.getByRole("button", { name: "Send" });
    expect(btn.className).toContain("bg-accent");
    expect(btn.className).toContain("text-surface-base");
    expect(btn.className).toMatch(/rounded-\[length:var\(--radius-full\)\]/);
  });

  it("renders the secondary variant as bordered/ghost, not solid accent", () => {
    render(<Button variant="secondary">Option A</Button>);
    const btn = screen.getByRole("button", { name: "Option A" });
    expect(btn.className).not.toContain("bg-accent");
    expect(btn.className).toContain("border-line");
    expect(btn.className).toContain("text-text-primary");
  });

  it("switches the secondary border to success when selected, and never combines with the unselected line border class", () => {
    render(
      <Button variant="secondary" selected>
        Confirmed
      </Button>
    );
    const btn = screen.getByRole("button", { name: "Confirmed" });
    expect(btn.className).toContain("border-success");
    expect(btn.className).not.toContain("border-line");
    expect(btn).toHaveAttribute("data-selected", "true");
  });

  it("forwards click handlers and standard button props", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    screen.getByRole("button", { name: "Go" }).click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports disabled state", () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeDisabled();
  });
});
