import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "../avatar";

describe("Avatar", () => {
  it("renders circular, surface-2 background, line border, initials in data typography", () => {
    render(<Avatar initials="KW" />);
    const avatar = screen.getByText("KW");
    expect(avatar.className).toContain("bg-surface-2");
    expect(avatar.className).toContain("border-line");
    expect(avatar.className).toContain("rounded-full");
    expect(avatar.className).toContain("text-data");
  });

  it("swaps to a success-tinted fill with no border for the ai variant", () => {
    render(<Avatar initials="AI" variant="ai" />);
    const avatar = screen.getByText("AI");
    expect(avatar.className).not.toContain("border-line");
    expect(avatar.style.backgroundColor).toContain("var(--color-success)");
  });
});
