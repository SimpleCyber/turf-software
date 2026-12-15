import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WORKSPACE_ROOT = path.resolve(__dirname, "../..");

const SOURCE_DIRS = [
  "app",
  "components",
  "services",
  "lib",
  "hooks",
  "contexts",
  "types",
] as const;

const SCANNABLE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
]);

interface ForbiddenPattern {
  label: string;
  regex: RegExp;
  allowInComments?: boolean;
}

const FORBIDDEN_PATTERNS: ForbiddenPattern[] = [
  { label: "Live Dodo API key prefix", regex: /dodo_live_/ },
  { label: "Dodo webhook secret prefix", regex: /whsec_/ },
  {
    label: "Client-exposed Dodo env var",
    regex: /NEXT_PUBLIC_DODO_/,
    allowInComments: true,
  },
  {
    label: "Client-exposed Super Admin email list",
    regex: /NEXT_PUBLIC_SUPER_ADMIN_EMAILS/,
    allowInComments: true,
  },
  {
    label: "Hardcoded Firebase private key PEM header",
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
];

function stripLineComment(line: string): string {
  const trimmed = line.trim();
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*")
  ) {
    return "";
  }
  return line;
}

function collectFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const results: string[] = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (
      entry.isFile() &&
      SCANNABLE_EXTENSIONS.has(path.extname(entry.name))
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

function scanDirectories(
  dirs: readonly string[],
  checkCommentsStrictly = false,
): string[] {
  const violations: string[] = [];

  for (const relDir of dirs) {
    const absDir = path.join(WORKSPACE_ROOT, relDir);
    const files = collectFiles(absDir);
    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      const relPath = path.relative(WORKSPACE_ROOT, filePath);
      const lines = content.split(/\r?\n/);

      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.allowInComments && !checkCommentsStrictly) {
          const matchedLine = lines.findIndex((line) =>
            pattern.regex.test(stripLineComment(line)),
          );
          if (matchedLine >= 0) {
            violations.push(
              `${relPath}:${matchedLine + 1}: matched ${pattern.label}`,
            );
          }
        } else if (pattern.regex.test(content)) {
          violations.push(`${relPath}: matched ${pattern.label}`);
        }
      }
    }
  }

  return violations;
}

describe("secret hygiene & client bundle isolation", () => {
  it("contains zero hardcoded Dodo secrets, NEXT_PUBLIC_DODO_*, NEXT_PUBLIC_SUPER_ADMIN_EMAILS, or private keys in source directories", () => {
    const violations = scanDirectories(SOURCE_DIRS, false);
    expect(violations).toEqual([]);
  });

  it("contains zero secrets in built .next/static client bundles when present", () => {
    const staticDir = path.join(WORKSPACE_ROOT, ".next", "static");
    if (!fs.existsSync(staticDir)) {
      return;
    }

    const violations = scanDirectories([path.join(".next", "static")], true);
    expect(violations).toEqual([]);
  });
});
