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
    `Return-Path: <gaben@steam-rewards-legit.invalid>`,
    `Received: from attacker-laptop.local ([${ip}]) by mx.google.com with ESMTPS id KUNTAL-2026`,
    `From: "Gabe Newell (Steam Rewards)" <gaben@steam-rewards-legit.invalid>`,
    `To: "Kuntal" <kuntal@gmail.com>`,
    `Subject: URGENT: Hey friend! Claim Your $500 Steam Wallet Gift Card from Gabe Newell!`,
    `Date: Sat, 28 Nov 2026 18:24:11 -0700`,
    `X-Mailer: Hackerman Pro v1.0 (Unregistered Shareware)`,
    `X-Originating-Subnet: ${ip} (Rogue Internal Staging Node)`,
    `X-Payload-Filename: Steam_Gift_Card_Codes_%E2%80%AErcs.exe`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="BOUNDARY-STEAM-2026"`,
    ``,
    `--BOUNDARY-STEAM-2026`,
    `Content-Type: text/plain; charset="utf-8"`,
    ``,
    `Hey friend! It's me, Gabe Newell. Click Steam_Gift_Card_Codes_\u202ercs.exe for $500 Steam credit!`,
    ``,
    `--BOUNDARY-STEAM-2026`,
    `Content-Type: text/plain; name="Steam_Voucher_Terms.txt"`,
    `Content-Disposition: attachment; filename="Steam_Voucher_Terms.txt"`,
    ``,
    `Note for SOC Responders: Gmail blocks raw .exe attachments, so inspect X-Payload-Filename and X-Originating-Subnet in Show original.`,
    `--BOUNDARY-STEAM-2026--`
  ].join("\n");

  const stage1 = {
    subject: "URGENT: Hey friend! Claim Your $500 Steam Wallet Gift Card from Gabe Newell!",
    from: "Gabe Newell (Steam Rewards) <gaben@steam-rewards-legit.invalid>",
    to: "Kuntal <kuntal@gmail.com>",
    date: "Sat, 28 Nov 2026 18:24:11 -0700",
    xMailer: "Hackerman Pro v1.0 (Unregistered Shareware)",
    spoofedAttachmentDisplay: "Steam_Gift_Card_Codes_\u202ercs.exe",
    emailBody:
      "Hey friend,\n\n" +
      "It's me, Gabe Newell, CEO of Valve. I saw you are celebrating your birthday today " +
      "and wanted to personally send you a $500 STEAM WALLET GIFT CARD (plus totally-real Half-Life 3 beta access)!\n\n" +
      "Inspect the raw SMTP headers (`Show original` in Gmail) to recover the rogue subnet IP and the un-spoofed payload filename.",
    rawHeaders,
    emlContent: rawHeaders,
    attackerIpNote: `Save the rogue subnet IP from X-Originating-Subnet (${ip}) for Stage 2, and strip the %E2%80%AE RTLO sequence from X-Payload-Filename to unlock Stage 2.`,
    tools: [
      {
        name: "Gmail — Show Original",
        syntax: "Open email -> More (⋮) -> Show original",
        note: "Displays raw SMTP headers including X-Mailer, X-Originating-Subnet, and X-Payload-Filename."
      },
      {
        name: "Python Unicode / URL Decoder",
        syntax: "python -c \"import urllib.parse; print(ascii(urllib.parse.unquote('Steam_Gift_Card_Codes_%E2%80%AErcs.exe')))\"",
        note: "Reveals hidden BiDi control characters such as \\u202e (RTLO)."
      },
      {
        name: "Volatility 3",
        syntax: "vol -f email.eml windows.pslist",
        note: "Inspects memory dump artifacts from volatile process lists."
      },
      {
        name: "tcpdump",
        syntax: "tcpdump -i eth0 port 25 -A",
        note: "Captures live unencrypted SMTP traffic off a local network interface."
      }
    ]
  };

  const stage2 = {
    targetIp: ip,
    targetPort: port,
    brief:
      `Nice catch on the RTLO spoofing! The phishing headers confirm the rogue vault server holding Ashley's gift is at ${ip}. ` +
      `Scan the host with Nmap, locate the locked birthday vault service, and inspect its page for the attacker's sloppy Base64 debug leak.`,
    suggestedCommand: `nmap -sV ${ip}`,
    tools: [
      {
        name: "Nmap Service Scan",
        syntax: `nmap -sV -p 30000-32000 ${ip}`,
        note: "Probes non-standard high TCP ports and grabs service banners."
      },
      {
        name: "curl + base64",
        syntax: `curl -s http://${ip}:${port} && echo "<BASE64>" | base64 -d`,
        note: "Fetches HTTP banner text and decodes Base64 payloads on the CLI."
      },
      {
        name: "sqlmap",
        syntax: `sqlmap -u "http://${ip}:${port}/?id=1" --batch`,
        note: "Tests HTTP query parameters for automated SQL injection."
      },
      {
        name: "aircrack-ng",
        syntax: "aircrack-ng -w rockyou.txt capture.cap",
        note: "Audits captured 802.11 WPA/WPA2 handshakes offline."
      }
    ]
  };

  const stage3 = {
    brief:
      "The attacker gated the next vault key-recovery module behind Kuntal's family knowledge base. " +
      "Read each question aloud for the room and click Yes if the family nailed it or No if they missed it!",
    questions: config.trivia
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
    tools: [
      {
        name: "sha1sum / sha256sum",
        syntax: "sha1sum document-*.pdf && sha256sum document-*.pdf",
        note: "Computes SHA-1 and SHA-256 file digests (macOS: shasum -a 1 / -a 256)."
      },
      {
        name: "PowerShell Get-FileHash",
        syntax: "Get-FileHash document-*.pdf -Algorithm SHA1; Get-FileHash document-*.pdf -Algorithm SHA256",
        note: "Native Windows PowerShell cmdlet for comparing file hashes."
      },
      {
        name: "ExifTool",
        syntax: "exiftool document-a.pdf document-b.pdf",
        note: "Reads embedded XMP and PDF document metadata tags."
      },
      {
        name: "Binwalk",
        syntax: "binwalk -e document-c.pdf",
        note: "Scans binary files for embedded firmware images and archives."
      }
    ]
  };

  const stage5 = {
    brief:
      "We recovered an encrypted vault key-backup blob from the attacker's notes, advertised as \"AES-4096 Military-Grade Encryption.\" " +
      "Analyze the ciphertext below (or download the raw `.bin`) and crack it.",
    vendorClaim: "CIPHER SUITE: AES-4096-MILITARY-GRADE-TURBO-EDITION (Patent Pending)",
    hexBlob: readAssetHex("public/assets/stage5-vault.bin"),
    binUrl: "./assets/stage5-vault.bin",
    tools: [
      {
        name: "CyberChef — XOR Brute Force",
        syntax: "From Hex -> XOR Brute Force (Key length: 1)",
        note: "Paste the hex blob into CyberChef and inspect readable ASCII output."
      },
      {
        name: "Python Single-Byte XOR",
        syntax: "python -c \"d=open('stage5-vault.bin','rb').read(); print([bytes(b^k for b in d) for k in range(256) if b'STAGE' in bytes(b^k for b in d)])\"",
        note: "Brute-forces all 256 single-byte XOR keys locally."
      },
      {
        name: "Hashcat",
        syntax: "hashcat -m 0 -a 3 stage5-vault.bin ?a?a?a?a",
        note: "GPU password-hash cracking against raw digest lists."
      },
      {
        name: "Ghidra Headless",
        syntax: "analyzeHeadless ./proj Demo -import stage5-vault.bin",
        note: "Decompiles compiled ELF/PE machine code binaries."
      }
    ]
  };

  const stage6 = {
    brief:
      "The rogue vault server presented a wildly suspicious X.509 certificate for its TLS listener. " +
      "Inspect the certificate fields and extensions to extract the hidden Stage 7 unlock token.",
    pemText: readAssetText("public/assets/stage6-cert.pem"),
    pemUrl: "./assets/stage6-cert.pem",
    tools: [
      {
        name: "OpenSSL X.509 Parser",
        syntax: "openssl x509 -in stage6-cert.pem -text -noout",
        note: "Dumps Issuer, Validity dates, Subject OU, and X509v3 Subject Alternative Name."
      },
      {
        name: "CyberChef — Parse X.509 Certificate",
        syntax: "Paste PEM -> Parse X.509 Certificate",
        note: "Browser-based ASN.1 / PEM certificate field decoder."
      },
      {
        name: "Certbot",
        syntax: "certbot certificates --cert-name stage6-cert.pem",
        note: "Manages Let's Encrypt ACME certificate renewals on web servers."
      },
      {
        name: "Nmap Heartbleed Script",
        syntax: "nmap -p 443 --script ssl-heartbleed stage6-cert.pem",
        note: "Probes live TLS endpoints for CVE-2014-0160 memory leaks."
      }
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
    tools: [
      {
        name: "YARA Scanner",
        syntax: "yara -s apt_meow.yar ./",
        note: "Evaluates rule conditions and matched string indicators."
      },
      {
        name: "Loopback Check",
        syntax: "ping 127.0.0.1",
        note: "Tests local host loopback interface (the call is coming from inside the house)."
      },
      {
        name: "WHOIS Lookup",
        syntax: "whois 127.0.0.1",
        note: "Queries ARIN/IANA registration records for public IP blocks."
      },
      {
        name: "Shodan CLI",
        syntax: "shodan host ::1",
        note: "Searches internet-facing exposure history for public hosts."
      }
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

  const stage4Key = normalizeKey(`${config.keys.k3}::trivia-complete`);

  return [
    { stage: 1, label: "Stage 1: Phishing Triage", key: config.keys.k1, payload: stage1 },
    { stage: 2, label: "Stage 2: Live Nmap Scan", key: config.keys.k2, payload: stage2 },
    { stage: 3, label: "Stage 3: Family Trivia", key: config.keys.k3, payload: stage3 },
    { stage: 4, label: "Stage 4: SHAttered Integrity Check", key: stage4Key, payload: stage4 },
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
| Stage 4 (SHAttered) | Auto-derived after confirming all 5 Yes/No trivia cards | \`${normalizedKeys.k4}\` |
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
