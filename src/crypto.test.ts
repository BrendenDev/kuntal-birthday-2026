import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ADMIN_BYPASS_TOKEN, isAdminBypassBait } from "./antiCheese.ts";
import { buildZipBytes, dataUrlToBytes } from "./zipBuilder.ts";
import {
  decryptEnvelope,
  decryptStage,
  encryptEnvelope,
  normalizeKey,
  type EncryptedBundle
} from "./crypto.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("crypto utilities", () => {
  it("normalizes whitespace and casing consistently", () => {
    expect(normalizeKey("  Biryani  Mario   Samosa  Aria Bike ")).toBe(
      "biryani-mario-samosa-aria-bike"
    );
    expect(normalizeKey("Steam_Gift_Card_Codes_rcs.exe")).toBe("steam_gift_card_codes_rcs.exe");
  });

  it("round-trips AES-256-GCM payloads and rejects wrong keys", async () => {
    const envelope = await encryptEnvelope({ secret: "birthday-cake" }, "correct-key", 10_000);
    const decrypted = await decryptEnvelope<{ secret: string }>(envelope, "correct-key");
    expect(decrypted.secret).toBe("birthday-cake");

    await expect(decryptEnvelope(envelope, "wrong-key")).rejects.toThrow();
  });

  it("flags localStorage admin bypass bait submissions", () => {
    expect(isAdminBypassBait(ADMIN_BYPASS_TOKEN)).toBe(true);
    expect(isAdminBypassBait("  KUNTAL_IS_CHEATING ")).toBe(true);
    expect(isAdminBypassBait("icmp-exfil-0x2026")).toBe(false);
  });

  it("builds valid PKZIP STORE archives from entries and data URLs", () => {
    const sample = dataUrlToBytes("data:image/jpeg;base64,/9j/4AAQ");
    expect(sample.ext).toBe("jpg");
    const zip = buildZipBytes([
      { name: "Kuntal_Birthday_Case_File/index.html", data: new TextEncoder().encode("<html></html>") },
      { name: "Kuntal_Birthday_Case_File/photos/01_slide.jpg", data: sample.bytes }
    ]);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
    const decoded = new TextDecoder().decode(zip);
    expect(decoded).toContain("Kuntal_Birthday_Case_File/index.html");
    expect(decoded).toContain("Kuntal_Birthday_Case_File/photos/01_slide.jpg");
  });
});

describe("generated encrypted stage bundle", () => {
  const bundlePath = path.join(ROOT, "public", "data", "stages.enc.json");
  const keysPath = path.join(ROOT, "keys.json");

  it("decrypts all 8 stages with primary keys and override code without leaking next keys", async () => {
    const bundle = JSON.parse(fs.readFileSync(bundlePath, "utf8")) as EncryptedBundle;
    const keysData = JSON.parse(fs.readFileSync(keysPath, "utf8")) as {
      hostOverrideCode: string;
      vaultPassword: string;
      normalizedKeys: Record<string, string>;
    };

    expect(bundle.stages).toHaveLength(8);
    expect(keysData.vaultPassword).toBeTruthy();
    expect(keysData.normalizedKeys.k4).toBe(
      normalizeKey(`${keysData.normalizedKeys.k3}::trivia-complete`)
    );

    for (const record of bundle.stages) {
      const keyName = `k${record.stage}`;
      const primaryKey = keysData.normalizedKeys[keyName];
      expect(primaryKey).toBeTruthy();

      const decryptedPrimary = await decryptStage<Record<string, unknown>>(
        record,
        primaryKey,
        false
      );
      const decryptedOverride = await decryptStage<Record<string, unknown>>(
        record,
        keysData.hostOverrideCode,
        true
      );
      expect(decryptedPrimary).toEqual(decryptedOverride);

      const serialized = JSON.stringify(decryptedPrimary).toLowerCase();
      if (record.stage < 8) {
        expect(serialized).not.toContain(keysData.vaultPassword.toLowerCase());
      } else {
        expect(serialized).toContain(keysData.vaultPassword.toLowerCase());
      }

      // Crucial security invariant: Stage N decrypted payload must never contain K_{N+1}.
      const nextKey = keysData.normalizedKeys[`k${record.stage + 1}`];
      if (nextKey) {
        // Stage 7 intentionally displays all suspect names including the host's name as a choice.
        if (record.stage !== 7) {
          expect(serialized).not.toContain(nextKey);
        }
      }
    }
  });
});
