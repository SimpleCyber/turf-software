import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RULES_PATH = path.resolve(process.cwd(), "firestore.rules");
const rulesSource = fs.readFileSync(RULES_PATH, "utf8");

function extractMatchBlock(source: string, matchHeader: string): string {
  const startIdx = source.indexOf(matchHeader);
  expect(startIdx, `Missing block: ${matchHeader}`).toBeGreaterThan(-1);

  const openBraceIdx = source.indexOf("{", startIdx + matchHeader.length);
  expect(openBraceIdx).toBeGreaterThan(-1);

  let depth = 0;
  for (let i = openBraceIdx; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startIdx, i + 1);
      }
    }
  }

  throw new Error(`Unclosed match block for ${matchHeader}`);
}

describe("firestore.rules multi-tenant security invariants", () => {
  it("declares rules_version = '2' and a root default-deny rule", () => {
    expect(rulesSource).toMatch(/rules_version\s*=\s*'2'\s*;/);
    const defaultDenyBlock = extractMatchBlock(
      rulesSource,
      "match /{document=**}",
    );
    expect(defaultDenyBlock).toMatch(/allow\s+read,\s*write:\s*if\s+false\s*;/);
  });

  it("enforces isActive == true in member helper and turf_admin role in admin helper", () => {
    expect(rulesSource).toMatch(
      /function\s+isSignedIn\(\)\s*\{\s*return\s+request\.auth\s*!=\s*null\s*;\s*\}/,
    );
    expect(rulesSource).toMatch(
      /function\s+memberPath\(turfId\)\s*\{\s*return\s+\/databases\/\$\(database\)\/documents\/turfs\/\$\(turfId\)\/members\/\$\(request\.auth\.uid\)\s*;\s*\}/,
    );
    expect(rulesSource).toMatch(
      /function\s+isActiveMember\(turfId\)\s*\{[\s\S]*exists\(memberPath\(turfId\)\)[\s\S]*get\(memberPath\(turfId\)\)\.data\.isActive\s*==\s*true[\s\S]*\}/,
    );
    expect(rulesSource).toMatch(
      /function\s+isActiveTurfAdmin\(turfId\)\s*\{[\s\S]*isActiveMember\(turfId\)[\s\S]*get\(memberPath\(turfId\)\)\.data\.role\s*==\s*"turf_admin"[\s\S]*\}/,
    );
  });

  it("locks down users/{uid} against privilege escalation (role, isBlocked) and bounds recentTurfs / adminTurfs", () => {
    const usersBlock = extractMatchBlock(rulesSource, "match /users/{uid}");

    expect(usersBlock).toMatch(
      /allow\s+read:\s*if\s+isSignedIn\(\)\s*&&\s*request\.auth\.uid\s*==\s*uid\s*;/,
    );
    expect(usersBlock).toMatch(/allow\s+delete:\s*if\s+false\s*;/);

    // Create whitelist forbids role/isBlocked/unblockRequest
    const createSection = usersBlock.match(
      /allow\s+create:[\s\S]*?allow\s+update:/,
    )?.[0];
    expect(createSection).toBeDefined();
    expect(createSection).toMatch(/request\.resource\.data\.keys\(\)\.hasOnly\(/);
    expect(createSection).toMatch(/request\.resource\.data\.id\s*==\s*uid/);
    expect(createSection).not.toMatch(/['"]role['"]/);
    expect(createSection).not.toMatch(/['"]isBlocked['"]/);
    expect(createSection).not.toMatch(/['"]unblockRequest['"]/);

    // Update diff whitelist forbids role/isBlocked/email/id mutation
    const updateSection = usersBlock.match(
      /allow\s+update:[\s\S]*?allow\s+delete:/,
    )?.[0];
    expect(updateSection).toBeDefined();
    expect(updateSection).toMatch(
      /request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\[\s*'name',\s*'phone',\s*'photoURL',\s*'updatedAt'\s*\]\)/,
    );
    expect(updateSection).not.toMatch(/['"]role['"]/);
    expect(updateSection).not.toMatch(/['"]isBlocked['"]/);

    // recentTurfs bounded key & size checks
    const recentBlock = extractMatchBlock(
      usersBlock,
      "match /recentTurfs/{turfId}",
    );
    expect(recentBlock).toMatch(
      /allow\s+read:\s*if\s+isSignedIn\(\)\s*&&\s*request\.auth\.uid\s*==\s*uid\s*;/,
    );
    expect(recentBlock).toMatch(/request\.resource\.data\.keys\(\)\.hasOnly\(/);
    expect(recentBlock).toMatch(/request\.resource\.data\.turfId\s*==\s*turfId/);
    expect(recentBlock).toMatch(/request\.resource\.data\.name\.size\(\)\s*<=\s*100/);
    expect(recentBlock).toMatch(/request\.resource\.data\.slug\.size\(\)\s*<=\s*40/);
    expect(recentBlock).toMatch(/request\.resource\.data\.sports\s+is\s+list/);
    expect(recentBlock).toMatch(/request\.resource\.data\.sports\.size\(\)\s*<=\s*10/);

    // adminTurfs is read-only for the owner user; client writes are denied
    const adminTurfsBlock = extractMatchBlock(
      usersBlock,
      "match /adminTurfs/{turfId}",
    );
    expect(adminTurfsBlock).toMatch(
      /allow\s+read:\s*if\s+isSignedIn\(\)\s*&&\s*request\.auth\.uid\s*==\s*uid\s*;/,
    );
    expect(adminTurfsBlock).toMatch(/allow\s+write:\s*if\s+false\s*;/);
  });

  it("enforces tenant isolation and server-only writes on turfs, courts, bookings, and members", () => {
    const turfsBlock = extractMatchBlock(rulesSource, "match /turfs/{turfId}");
    expect(turfsBlock).toMatch(/allow\s+read:\s*if\s+isActiveMember\(turfId\)\s*;/);
    expect(turfsBlock).toMatch(/allow\s+write:\s*if\s+false\s*;/);

    const courtsBlock = extractMatchBlock(
      turfsBlock,
      "match /courts/{courtId}",
    );
    expect(courtsBlock).toMatch(
      /allow\s+read:\s*if\s+isActiveMember\(turfId\)\s*;/,
    );
    expect(courtsBlock).toMatch(/allow\s+write:\s*if\s+false\s*;/);

    const bookingsBlock = extractMatchBlock(
      turfsBlock,
      "match /bookings/{bookingId}",
    );
    expect(bookingsBlock).toMatch(
      /allow\s+read:\s*if\s+isSignedIn\(\)\s*&&\s*resource\.data\.userId\s*==\s*request\.auth\.uid\s*;/,
    );
    expect(bookingsBlock).toMatch(/allow\s+write:\s*if\s+false\s*;/);

    const membersBlock = extractMatchBlock(
      turfsBlock,
      "match /members/{uid}",
    );
    expect(membersBlock).toMatch(
      /allow\s+read:\s*if\s+isSignedIn\(\)\s*&&\s*\(request\.auth\.uid\s*==\s*uid\s*\|\|\s*isActiveTurfAdmin\(turfId\)\)\s*;/,
    );
    expect(membersBlock).toMatch(/allow\s+write:\s*if\s+false\s*;/);
  });

  it.each([
    "match /invites/{email}",
    "match /bookingHistory/{historyId}",
    "match /dailyStats/{date}",
    "match /turfSlugs/{slug}",
    "match /dodoWebhookEvents/{webhookId}",
  ])("locks down server-only collection %s with allow read, write: if false", (header) => {
    const block = extractMatchBlock(rulesSource, header);
    expect(block).toMatch(/allow\s+read,\s*write:\s*if\s+false\s*;/);
  });
});
