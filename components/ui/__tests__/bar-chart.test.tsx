import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarChart } from "../bar-chart";

const data = [
  { label: "Lodging", value: 420 },
  { label: "Flights", value: 890 },
  { label: "Food", value: 210 },
];

describe("BarChart", () => {
  it("sorts bars descending by value regardless of input order", () => {
    const { container } = render(<BarChart data={data} />);
    const labels = Array.from(container.querySelectorAll("[data-bar-label]")).map(
      (el) => el.textContent
    );
    expect(labels).toEqual(["Flights", "Lodging", "Food"]);
  });

  it("renders a single accent hue for every bar, never a per-category color", () => {
    const { container } = render(<BarChart data={data} />);
    const bars = container.querySelectorAll("[data-bar-fill]");
    expect(bars.length).toBe(3);
    bars.forEach((bar) => {
      expect((bar as HTMLElement).style.backgroundColor).toBe("var(--color-accent)");
    });
  });

  it("labels each bar's value in $ / data typography with rounded-sm ends", () => {
    const { container } = render(<BarChart data={data} />);
    const value = container.querySelector('[data-bar-value="Flights"]');
    expect(value?.textContent).toBe("$890");
    expect(value?.className).toContain("text-data");
    const fill = container.querySelector('[data-bar-fill]');
    expect(fill?.className).toMatch(/rounded-\[length:var\(--radius-sm\)\]/);
  });
});
