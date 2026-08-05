#!/usr/bin/env node
// Grep-based CI guard for AC 1 (UX-DR1): no component file may hardcode a hex
// value that duplicates a design token instead of referencing one. Token
// *values* live only in app/globals.css — components/ui/* must reference
// them via Tailwind theme utilities or var(--token-name).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const COMPONENTS_DIR = join(import.meta.dirname, "..", "components", "ui");
const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;

export function findHardcodedHex(dir) {
  const violations = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      violations.push(...findHardcodedHex(join(dir, entry.name)));
      continue;
    }
    if (!/\.(tsx?|jsx?)$/.test(entry.name)) continue;

    const filePath = join(dir, entry.name);
    const lines = readFileSync(filePath, "utf-8").split("\n");
    lines.forEach((line, i) => {
      const matches = line.match(HEX_RE);
      if (matches) {
        violations.push({ file: filePath, line: i + 1, matches });
      }
    });
  }

  return violations;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const violations = findHardcodedHex(COMPONENTS_DIR);
  if (violations.length > 0) {
    console.error("Hardcoded hex values found outside the token layer:\n");
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line} — ${v.matches.join(", ")}`);
    }
    console.error("\nReference a design token (Tailwind utility or var(--token)) instead.");
    process.exit(1);
  }
  console.log("No hardcoded hex values found in components/ui/*.");
}
