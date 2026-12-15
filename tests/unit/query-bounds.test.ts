import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  clampPageSize,
  MAX_PAGE_SIZE,
  RESERVED_SLUGS,
} from "@/lib/server/turf-queries";

const WORKSPACE_ROOT = path.resolve(__dirname, "../..");
const SCAN_DIRS = ["services", "hooks", "app", "components", "lib"] as const;
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);

function collectCodeFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCodeFiles(fullPath));
    } else if (
      entry.isFile() &&
      CODE_EXTENSIONS.has(path.extname(entry.name))
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("query bounds & multi-tenant scoping invariants", () => {
  it("clamps page sizes to 1..50", () => {
    expect(MAX_PAGE_SIZE).toBe(50);
    expect(clampPageSize(undefined)).toBe(25);
    expect(clampPageSize(null, 12)).toBe(12);
    expect(clampPageSize("0", 12)).toBe(12);
    expect(clampPageSize(-5, 12)).toBe(12);
    expect(clampPageSize("not-a-number", 20)).toBe(20);
    expect(clampPageSize(10)).toBe(10);
    expect(clampPageSize("30")).toBe(30);
    expect(clampPageSize(50)).toBe(50);
    expect(clampPageSize(51)).toBe(50);
    expect(clampPageSize("999")).toBe(50);
    expect(clampPageSize(12, 100)).toBe(12);
    expect(clampPageSize(undefined, 100)).toBe(50);
  });

  it("includes all reserved platform route slugs in RESERVED_SLUGS", () => {
    const expectedReserved = [
      "admin",
      "super-admin",
      "onboarding",
      "api",
      "login",
      "profile",
      "t",
      "turf",
      "turfs",
      "billing",
      "webhooks",
      "health",
    ];

    for (const slug of expectedReserved) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
    }
    expect(RESERVED_SLUGS.has("satav-sports-arena")).toBe(false);
  });

  it("contains zero collection(db, 'users') or unscoped collection(db, 'bookings') queries across app/client/lib", () => {
    const unscopedPattern = /\bcollection\(\s*[^,]+,\s*["'](users|bookings)["']\s*\)/g;
    const violations: string[] = [];

    for (const relDir of SCAN_DIRS) {
      const files = collectCodeFiles(path.join(WORKSPACE_ROOT, relDir));
      for (const filePath of files) {
        const content = fs.readFileSync(filePath, "utf8");
        const lines = content.split(/\r?\n/);
        lines.forEach((line, index) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("//") || trimmed.startsWith("*")) {
            return;
          }
          if (unscopedPattern.test(line)) {
            violations.push(
              `${path.relative(WORKSPACE_ROOT, filePath)}:${index + 1}: ${trimmed}`,
            );
          }
          unscopedPattern.lastIndex = 0;
        });
      }
    }

    expect(violations).toEqual([]);
  });
});
