import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { findHardcodedHex } from "../scripts/check-no-hardcoded-hex.mjs";

describe("check-no-hardcoded-hex guard", () => {
  it("finds zero violations in the current components/ui library", () => {
    const violations = findHardcodedHex(join(import.meta.dirname, "..", "components", "ui"));
    expect(violations).toEqual([]);
  });

  describe("detection behavior (against a throwaway fixture, not the real library)", () => {
    let dir: string;

    afterEach(() => {
      if (dir) rmSync(dir, { recursive: true, force: true });
    });

    it("flags a literal hex color duplicating a token instead of referencing it", () => {
      dir = mkdtempSync(join(tmpdir(), "token-guard-"));
      writeFileSync(
        join(dir, "bad.tsx"),
        'export const Bad = () => <div style={{ color: "#447A57" }} />;\n'
      );

      const violations = findHardcodedHex(dir);
      expect(violations).toHaveLength(1);
      expect(violations[0].matches).toContain("#447A57");
    });

    it("ignores files that only reference tokens via var()/Tailwind classes", () => {
      dir = mkdtempSync(join(tmpdir(), "token-guard-"));
      writeFileSync(
        join(dir, "good.tsx"),
        'export const Good = () => <div className="bg-success" style={{ color: "var(--color-success)" }} />;\n'
      );

      expect(findHardcodedHex(dir)).toEqual([]);
    });
  });
});
