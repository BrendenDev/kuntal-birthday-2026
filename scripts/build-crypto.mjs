import fs from "node:fs";
import path from "node:path";
import { webcrypto } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ITERATIONS = 150_000;

function normalizeKey(raw) {
  return String(raw).trim().toLowerCase().replace(/\s+/g, "-");
}

async function encryptEnvelope(payload, passphrase, iterations = ITERATIONS) {
  const subtle = webcrypto.subtle;
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  webcrypto.getRandomValues(salt);
  webcrypto.getRandomValues(iv);

  const keyMaterial = await subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const aesKey = await subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );

  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plaintext);

  return {
    salt: Buffer.from(salt).toString("base64"),
    iv: Buffer.from(iv).toString("base64"),
    ciphertext: Buffer.from(new Uint8Array(encrypted)).toString("base64"),
    iterations
  };
}

function loadConfig() {
  const localPath = path.join(ROOT_DIR, "host.config.json");
  const examplePath = path.join(ROOT_DIR, "host.config.example.json");
  const targetPath = fs.existsSync(localPath) ? localPath : examplePath;
  const raw = JSON.parse(fs.readFileSync(targetPath, "utf8"));
  return { config: raw, sourcePath: targetPath };
}

function loadAshleyMessage(config) {
  const msgPath = path.join(ROOT_DIR, "private-assets", "ashley_message.md");
  if (fs.existsSync(msgPath)) {
    return fs.readFileSync(msgPath, "utf8").trim();
  }
  return config.ashleyMessage;
}

function makePlaceholderSvgDataUrl(title, subtitle, accentColor) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141b24"/>
      <stop offset="100%" stop-color="#1e2a38"/>
    </linearGradient>
  </defs>
  <rect width="960" height="640" rx="24" fill="url(#bg)"/>
  <rect x="28" y="28" width="904" height="584" rx="16" fill="none" stroke="${accentColor}" stroke-width="3" stroke-dasharray="10 8"/>
  <text x="480" y="280" text-anchor="middle" fill="#e6edf3" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="700">${title}</text>
  <text x="480" y="340" text-anchor="middle" fill="#9fb0c4" font-family="Segoe UI, Arial, sans-serif" font-size="24">${subtitle}</text>
  <text x="480" y="420" text-anchor="middle" fill="${accentColor}" font-family="Consolas, monospace" font-size="18">[HOST: Drop real photos into private-assets/photos/ before final build]</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function loadAlbumPhotos(config) {
  const photosDir = path.join(ROOT_DIR, "private-assets", "photos");
  const supported = new Map([
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".png", "image/png"],
    [".webp", "image/webp"],
    [".gif", "image/gif"]
  ]);

  if (fs.existsSync(photosDir)) {
    const files = fs
      .readdirSync(photosDir)
      .filter((name) => supported.has(path.extname(name).toLowerCase()))
      .sort();
    if (files.length > 0) {
      return files.map((file) => {
        const ext = path.extname(file).toLowerCase();
        const mime = supported.get(ext);
        const data = fs.readFileSync(path.join(photosDir, file));
        const caption = path
          .basename(file, path.extname(file))
          .replace(/[-_]+/g, " ")
          .replace(/^\d+\s*/, "");
        return {
          caption: caption || "Birthday Memory",
          dataUrl: `data:${mime};base64,${data.toString("base64")}`
        };
      });
    }
  }

  return [
    {
      caption: "Placeholder Photo 1 — Kuntal & Ashley",
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 01: Kuntal & Ashley",
        "Add JPG/PNG/WebP photos to private-assets/photos/",
        "#58a6ff"
      )
    },
    {
      caption: `Placeholder Photo 2 — Aria, Leo, Teddy & ${config.secondPupName}`,
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 02: The Pet Crew",
        `Aria, Leo, Teddy & ${config.secondPupName}`,
        "#3fb950"
      )
    },
    {
      caption: "Placeholder Photo 3 — Adventures & Memories",
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 03: Birthday Highlights",
        "Encrypted inside Stage 8 until Incident Closed",
        "#f2cc60"
      )
    }
  ];
}

function readAssetHex(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required generated asset: ${relPath}. Run npm run build:assets first.`);
  }
  const bytes = fs.readFileSync(fullPath);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");
}

function readAssetText(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required generated asset: ${relPath}. Run npm run build:assets first.`);
  }
  return fs.readFileSync(fullPath, "utf8");
}

function buildStagePayloads(config) {
  const ip = config.dummyLaptopIp;
  const port = Number(config.dummyLaptopPort || 31337);
  const ageNote = config.kuntalAge ? ` (Birthday #${config.kuntalAge})` : "";

  const rawHeaders = [
    `Return-Path: <deals@prime-rib-palace.invalid>`,
    `Received: from attacker-laptop.local ([${ip}]) by mx.family-soc.local with ESMTP id KUNTAL-2026`,
    `From: "Prime Rib Palace Rewards" <vip-steaks@prime-rib-palace.invalid>`,
    `To: "Kuntal" <kuntal@family-soc.local>`,
    `Subject: URGENT: Claim Your $500 Ultra-Rare Tomahawk Steakhouse Gift Card!`,
    `Date: Sat, 28 Nov 2026 18:24:11 -0700`,
    `X-Mailer: Hackerman Pro v1.0 (Unregistered Shareware)`,
    `X-Originating-IP: [${ip}]`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="BOUNDARY-STEAK-2026"`,
    ``,
    `--BOUNDARY-STEAK-2026`,
    `Content-Type: text/plain; charset="utf-8"`,
    ``,
    `Congrats Kuntal! Click the attached screensaver to claim 40oz of medium-rare ribeye!`,
    ``,
    `--BOUNDARY-STEAK-2026`,
    `Content-Type: application/octet-stream; name*=UTF-8''Gift_Card_Codes_%E2%80%AErcs.exe`,
    `Content-Disposition: attachment; filename*=UTF-8''Gift_Card_Codes_%E2%80%AErcs.exe`,
    `Content-Transfer-Encoding: base64`,
    ``,
    `VGhpcyBpcyBub3QgYSByZWFsIGV4ZWN1dGFibGUsIGp1c3QgdGhlIHB1enpsZSBoZWFkZXIu`,
    `--BOUNDARY-STEAK-2026--`
  ].join("\n");

  const stage1 = {
    subject: "URGENT: Claim Your $500 Ultra-Rare Tomahawk Steakhouse Gift Card!",
    from: "Prime Rib Palace Rewards <vip-steaks@prime-rib-palace.invalid>",
    to: "Kuntal <kuntal@family-soc.local>",
    date: "Sat, 28 Nov 2026 18:24:11 -0700",
    xMailer: "Hackerman Pro v1.0 (Unregistered Shareware)",
    spoofedAttachmentDisplay: "Gift_Card_Codes_\u202ercs.exe",
    emailBody:
      "Dear Valued Steak Enthusiast,\n\n" +
      "You have been randomly selected for a $500 ALL-MEAT TOMAHAWK STEAKHOUSE GIFT CARD! " +
      "(Nothing says 'happy birthday to a lifelong vegetarian' like 3 pounds of prime rib, right?)\n\n" +
      "Simply open the totally harmless screensaver attachment below to claim your voucher.",
    rawHeaders,
    emlContent: rawHeaders,
    attackerIpNote: `The attacker is operating from inside our subnet: ${ip}`,
    hints: [
      "Look closely at the raw MIME attachment header: %E2%80%AE is Unicode U+202E (Right-To-Left Override / RTLO).",
      "RTLO reverses the characters after it visually (`rcs.exe` looks like `exe.scr`). Strip the %E2%80%AE control character to get the real filename.",
      "Submit the true un-spoofed filename (`Gift_Card_Codes_...`) as the Stage 2 key, and note the internal IP in the Received header!"
    ]
  };

  const stage2 = {
    targetIp: ip,
    targetPort: port,
    brief:
      `Nice catch on the RTLO spoofing! Email headers confirm the rogue vault server holding Ashley's gift is at ${ip}. ` +
      `Scan the host with Nmap, locate the locked birthday vault service, and inspect its page for the attacker's sloppy Base64 debug leak.`,
    suggestedCommand: `nmap -sV ${ip}`,
    hints: [
      `Run \`nmap -sV ${ip}\` (or scan high ports such as 30000–32000) from your terminal.`,
      `Open \`http://${ip}:${port}\` in your browser or fetch it with \`curl http://${ip}:${port}\`—you'll see Ashley's locked vault plus a Base64 debug blob.`,
      "Copy the Base64 string shown on the vault page and decode it (`base64 -d` or CyberChef) to unlock Stage 3."
    ]
  };

  const stage3 = {
    brief:
      "The attacker gated the next vault key-recovery module behind Kuntal's family knowledge base. Cast this screen to the TV and have the family shout out answers to all 5 questions! " +
      "Mark each card as you go, then enter the 5-word passphrase formed by joining the 5 single-word answers with hyphens (`word1-word2-word3-word4-word5`).",
    questions: config.trivia,
    hints: [
      "Each of the 5 answers is a single lowercase word (e.g., `word1-word2-word3-word4-word5`).",
      "Check with the host if there's any ambiguity on spelling or which variant of a dish/game/snack was chosen.",
      "Make sure all 5 words are joined with hyphens and zero extra spaces."
    ]
  };

  const stage4 = {
    brief:
      "We intercepted three audit PDFs from the attacker's vault server (`document-a.pdf`, `document-b.pdf`, and `document-c.pdf`). " +
      "A third-party vendor swears two of them are identical because their SHA-1 hashes match. Verify both `sha1sum` and `sha256sum` to extract the next key shard.",
    files: [
      {
        label: "Suspect File A",
        filename: "document-a.pdf",
        url: "./assets/document-a.pdf",
        description: "Intercepted vendor contract revision A"
      },
      {
        label: "Suspect File B",
        filename: "document-b.pdf",
        url: "./assets/document-b.pdf",
        description: "Intercepted vendor contract revision B"
      },
      {
        label: "Suspect File C",
        filename: "document-c.pdf",
        url: "./assets/document-c.pdf",
        description: "Independent control receipt C"
      }
    ],
    debriefTitle: "2017 Google / CWI SHAttered Attack Verified",
    debriefBody:
      "Those first two files are the real 2017 Google & CWI Amsterdam SHAttered PDFs—the first practical SHA-1 collision ever published. " +
      "Same SHA-1 digest, completely different SHA-256 digests and visual content.",
    vendorQuote: "Vendor SOC response: \"Hash matches, closing ticket.\"",
    hints: [
      "Download all three PDFs and run `sha1sum document-*.pdf` and `sha256sum document-*.pdf` (or `Get-FileHash -Algorithm SHA1` in PowerShell).",
      "Two files share the exact same SHA-1 hash while having different SHA-256 hashes.",
      "Enter the first 8 hex characters of that shared SHA-1 digest to unlock Stage 5."
    ]
  };

  const stage5 = {
    brief:
      "We recovered an encrypted vault key-backup blob from the attacker's notes, advertised as \"AES-4096 Military-Grade Encryption.\" " +
      "Analyze the ciphertext below (or download the raw `.bin`) and crack it in CyberChef.",
    vendorClaim: "CIPHER SUITE: AES-4096-MILITARY-GRADE-TURBO-EDITION (Patent Pending)",
    hexBlob: readAssetHex("public/assets/stage5-vault.bin"),
    binUrl: "./assets/stage5-vault.bin",
    hints: [
      "\"AES-4096\" isn't even a standard AES key size. Look at byte patterns and run CyberChef's `XOR Brute Force` operation.",
      "Single-byte XOR across the ASCII range reveals a clean readable header and `STAGE_6_KEY`.",
      "Copy the value after `STAGE_6_KEY:` (not the full sentence) and submit it below."
    ]
  };

  const stage6 = {
    brief:
      "The rogue vault server presented a wildly suspicious X.509 certificate for its TLS listener. " +
      "Inspect the certificate fields and extensions to extract the hidden Stage 7 unlock token.",
    pemText: readAssetText("public/assets/stage6-cert.pem"),
    pemUrl: "./assets/stage6-cert.pem",
    hints: [
      "Run `openssl x509 -in stage6-cert.pem -text -noout` or drop the PEM into CyberChef's `Parse X.509 Certificate`.",
      "Check the Issuer (`Trust Me Bro CA`), the 1969–1970 validity window, and the Subject Alternative Name (SAN) / OU fields.",
      "The token appears in the SAN DNS entry (`<token>.trustmebro.invalid`) and in the Organizational Unit."
    ]
  };

  const stage7 = {
    brief:
      "Final attribution! Threat intelligence correlated the vault traffic, endpoint telemetry, and the YARA match below. " +
      "Review the indicators and select the true mastermind from the suspect lineup to finish cracking the Dummy Server vault password.",
    sourceIpObserved: "127.0.0.1 (::1 loopback)",
    yaraRule: [
      "rule APT_MEOW {",
      "  meta:",
      '    author = "Family SOC"',
      '    description = "Detects suspicious keyboard interference and birthday gift hijacking"',
      '    category = "sits on laptop"',
      "  strings:",
      '    $s1 = "Aria"',
      '    $s2 = "Leo"',
      '    $s3 = "Teddy"',
      `    $s4 = "${config.secondPupName}"`,
      '    $s5 = "127.0.0.1"',
      "  condition:",
      '    any of ($s*) and category == "sits on laptop"',
      "}"
    ].join("\n"),
    suspects: [
      {
        id: "aria",
        name: "Aria",
        role: "Feline Keyboard Occupant",
        alibi: "Too busy napping on warm laptop vents to register a domain."
      },
      {
        id: "google-home",
        name: "Google Home (Living Room)",
        role: "Overly Helpful Smart Speaker",
        alibi: "Misheard 'lock the birthday vault' as 'play rain sounds for 8 hours'; lacks opposable thumbs."
      },
      {
        id: "ca",
        name: "Trust Me Bro CA",
        role: "1969 Certificate Authority",
        alibi: "Expired before Unix epoch even warmed up."
      },
      {
        id: "host",
        name: config.hostName,
        role: "Suspiciously Helpful Party Host",
        alibi: "Was literally sitting next to Kuntal with a USB stick marked EVIDENCE."
      }
    ],
    hints: [
      "Notice the origin IP resolved to `127.0.0.1` / `::1`—the threat was right inside the house the entire time.",
      "Who handed you the USB stick and set up the dummy server?",
      `Click the suspect card for ${config.hostName} to reveal the cracked vault password.`
    ]
  };

  const vaultPassword = normalizeKey(config.vaultPassword);
  const vaultUrl = `http://${ip}:${port}`;

  const stage8 = {
    headline: "INCIDENT CLOSED.",
    subtitle: `Happy Birthday${ageNote}, Kuntal!`,
    vaultPassword,
    vaultUrl,
    ashleyMessage: loadAshleyMessage(config),
    photos: loadAlbumPhotos(config),
    caseSummary: [
      "Case ID: CASE-2026-KUNTAL",
      "Status: RESOLVED — Vault Password Cracked & Gift Recovered",
      "Stages Cleared: 0 (PCAP) -> 1 (Phishing/RTLO) -> 2 (Nmap) -> 3 (Family Trivia) -> 4 (SHAttered) -> 5 (XOR) -> 6 (X.509) -> 7 (Attribution) -> 8 (Vault Unlocked)",
      "Severity: Birthday Critical -> Heartfelt"
    ].join("\n")
  };

  return [
    { stage: 1, label: "Stage 1: Phishing Triage", key: config.keys.k1, payload: stage1 },
    { stage: 2, label: "Stage 2: Live Nmap Scan", key: config.keys.k2, payload: stage2 },
    { stage: 3, label: "Stage 3: Family Trivia", key: config.keys.k3, payload: stage3 },
    { stage: 4, label: "Stage 4: SHAttered Integrity Check", key: config.keys.k4, payload: stage4 },
    { stage: 5, label: "Stage 5: Military-Grade Encryption", key: config.keys.k5, payload: stage5 },
    { stage: 6, label: "Stage 6: Bad Certificate", key: config.keys.k6, payload: stage6 },
    { stage: 7, label: "Stage 7: Unmask the Attacker", key: config.keys.k7, payload: stage7 },
    { stage: 8, label: "Stage 8: Recovery & Reveal", key: config.keys.k8, payload: stage8 }
  ];
}

async function main() {
  const { config, sourcePath } = loadConfig();
  const overrideBase = normalizeKey(config.hostOverrideCode);
  const stageItems = buildStagePayloads(config);

  const encryptedStages = [];
  const normalizedKeys = {};

  for (const item of stageItems) {
    const primaryKey = normalizeKey(item.key);
    const overrideKey = `${overrideBase}::stage${item.stage}`;
    normalizedKeys[`k${item.stage}`] = primaryKey;

    const primary = await encryptEnvelope(item.payload, primaryKey);
    const override = await encryptEnvelope(item.payload, overrideKey);

    encryptedStages.push({
      stage: item.stage,
      label: item.label,
      primary,
      override
    });
  }

  const outBundlePath = path.join(ROOT_DIR, "public", "data", "stages.enc.json");
  fs.mkdirSync(path.dirname(outBundlePath), { recursive: true });
  fs.writeFileSync(
    outBundlePath,
    JSON.stringify(
      {
        version: 1,
        generatedAt: new Date().toISOString(),
        stages: encryptedStages
      },
      null,
      2
    ),
    "utf8"
  );

  const keysOutput = {
    sourceConfig: path.basename(sourcePath),
    generatedAt: new Date().toISOString(),
    caseUrl: config.caseUrl,
    dummyLaptopIp: config.dummyLaptopIp,
    dummyLaptopPort: config.dummyLaptopPort,
    vaultPassword: normalizeKey(config.vaultPassword),
    hostOverrideCode: overrideBase,
    normalizedKeys
  };
  fs.writeFileSync(path.join(ROOT_DIR, "keys.json"), JSON.stringify(keysOutput, null, 2), "utf8");

  const cheatSheet = `# Host Cheat Sheet — Operation: Kuntal's Birthday Incident

> KEEP PRIVATE & PRINT ON PAPER — Never leave this file in git or on Kuntal's screen.

- **Config Source:** \`${path.basename(sourcePath)}\`
- **Case URL:** \`${config.caseUrl}\`
- **Dummy Laptop Vault Server:** \`http://${config.dummyLaptopIp}:${config.dummyLaptopPort}\` (run \`python server.py\`)
- **Stage 8 Vault Master Password:** \`${normalizeKey(config.vaultPassword)}\`
- **Host Override Code (unlocks any stage via footer button):** \`${overrideBase}\`

## Stage Keys (Normalized)

| Unlocks | How Kuntal Finds It | Exact Key |
| --- | --- | --- |
| Stage 1 (Phishing) | USB \`evidence.pcap\` ICMP Echo Request payload | \`${normalizedKeys.k1}\` |
| Stage 2 (Nmap) | Un-spoofed RTLO attachment filename (\`%E2%80%AE\` removed) | \`${normalizedKeys.k2}\` |
| Stage 3 (Trivia) | Base64 on \`http://${config.dummyLaptopIp}:${config.dummyLaptopPort}\` | \`${normalizedKeys.k3}\` |
| Stage 4 (SHAttered) | 5 trivia words joined with hyphens | \`${normalizedKeys.k4}\` |
| Stage 5 (XOR) | First 8 hex chars of shared SHAttered SHA-1 | \`${normalizedKeys.k5}\` |
| Stage 6 (Cert) | CyberChef XOR Brute Force on \`stage5-vault.bin\` | \`${normalizedKeys.k6}\` |
| Stage 7 (Attribution) | SAN DNS / OU inside \`stage6-cert.pem\` | \`${normalizedKeys.k7}\` |
| Stage 8 (Vault Password) | Click host suspect card (\`${config.hostName}\`) | \`${normalizedKeys.k8}\` |
`;
  fs.writeFileSync(path.join(ROOT_DIR, "host_cheat_sheet.md"), cheatSheet, "utf8");

  console.log(`[build-crypto] Encrypted ${encryptedStages.length} stages from ${path.basename(sourcePath)}`);
  console.log(`[build-crypto] Wrote ${outBundlePath}`);
  console.log(`[build-crypto] Wrote keys.json and host_cheat_sheet.md (gitignored)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
