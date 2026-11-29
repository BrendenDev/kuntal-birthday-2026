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

function loadGiftMessage(config) {
  for (const name of ["gift_message.md", "ashley_message.md"]) {
    const msgPath = path.join(ROOT_DIR, "private-assets", name);
    if (fs.existsSync(msgPath)) {
      return fs.readFileSync(msgPath, "utf8").trim();
    }
  }
  return config.giftMessage || config.ashleyMessage || "";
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

function makeMysterySlideSvg(headline, title, subtitle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050b0f"/>
      <stop offset="100%" stop-color="#0e1d26"/>
    </linearGradient>
  </defs>
  <rect width="960" height="640" rx="18" fill="url(#bg)"/>
  <rect x="28" y="28" width="904" height="584" rx="12" fill="none" stroke="#ffb000" stroke-width="3" stroke-dasharray="10 8"/>
  <text x="480" y="255" text-anchor="middle" fill="#22ff88" font-family="JetBrains Mono, Consolas, monospace" font-size="140" font-weight="700">${headline}</text>
  <text x="480" y="365" text-anchor="middle" fill="#e2f7f2" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700">${title}</text>
  <text x="480" y="420" text-anchor="middle" fill="#7aa3a8" font-family="Segoe UI, Arial, sans-serif" font-size="22">${subtitle}</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function formatSlideCaption(filename) {
  const stem = path.basename(filename, path.extname(filename));
  const match = stem.match(/^(\d+)_([A-Za-z]+)_(\d+)$/);
  if (match) {
    const label = match[2];
    const idx = Number.parseInt(match[3], 10);
    if (label === "Memories") {
      return `Special Moment #${idx}`;
    }
    return `${label} (#${idx})`;
  }
  const clean = stem.replace(/[-_]+/g, " ").replace(/^\d+\s*/, "");
  return clean || "Birthday Memory";
}

function loadAlbumPhotos(config) {
  const webDir = path.join(ROOT_DIR, "private-assets", "photos-web");
  const fullDir = path.join(ROOT_DIR, "private-assets", "photos");
  const photosDir =
    fs.existsSync(webDir) && fs.readdirSync(webDir).some((n) => !n.startsWith("."))
      ? webDir
      : fullDir;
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
      const realSlides = files.map((file) => {
        const ext = path.extname(file).toLowerCase();
        const mime = supported.get(ext);
        const data = fs.readFileSync(path.join(photosDir, file));
        return {
          caption: formatSlideCaption(file),
          dataUrl: `data:${mime};base64,${data.toString("base64")}`
        };
      });
      realSlides.push(
        {
          caption: "November: Kuntal's 32nd Birthday (Tonight's photo goes here)",
          dataUrl: makeMysterySlideSvg(
            "?",
            "November: Kuntal's 32nd Birthday",
            "Saving this frame for tonight's birthday photo."
          )
        },
        {
          caption: "The Chapters Ahead (Growing Old Together)",
          dataUrl: makeMysterySlideSvg(
            "?",
            "The Chapters Still Ahead",
            "Here is to every milestone still to come."
          )
        }
      );
      return realSlides;
    }
  }

  return [
    {
      caption: "Placeholder Photo 1: Birthday Memories",
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 01: Birthday Memories",
        "Add JPG/PNG/WebP photos to private-assets/photos/",
        "#38bdf8"
      )
    },
    {
      caption: `Placeholder Photo 2: Aria, Leo, Teddy & ${config.secondPupName}`,
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 02: The Pet Crew",
        `Aria, Leo, Teddy & ${config.secondPupName}`,
        "#10b981"
      )
    },
    {
      caption: "Placeholder Photo 3: Adventures & Memories",
      dataUrl: makePlaceholderSvgDataUrl(
        "Photo Slot 03: Birthday Highlights",
        "Encrypted inside Stage 8 until Incident Closed",
        "#f59e0b"
      )
    }
  ];
}

function loadSuspectPhoto(keys) {
  const profilesDir = path.join(ROOT_DIR, "private-assets", "profiles");
  if (!fs.existsSync(profilesDir)) return undefined;

  const supported = new Map([
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".png", "image/png"],
    [".webp", "image/webp"]
  ]);

  const files = fs.readdirSync(profilesDir).filter((name) => {
    const ext = path.extname(name).toLowerCase();
    return supported.has(ext) && fs.statSync(path.join(profilesDir, name)).isFile();
  });

  for (const rawKey of keys) {
    const target = String(rawKey || "").trim().toLowerCase();
    if (!target) continue;
    const match = files.find((file) => path.basename(file, path.extname(file)).toLowerCase() === target);
    if (match) {
      const ext = path.extname(match).toLowerCase();
      const mime = supported.get(ext);
      const data = fs.readFileSync(path.join(profilesDir, match));
      return `data:${mime};base64,${data.toString("base64")}`;
    }
  }
  return undefined;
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

function formatOrdinal(raw) {
  const text = String(raw || "").trim();
  const num = Number.parseInt(text, 10);
  if (!text || !Number.isFinite(num) || String(num) !== text) return "";
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1:
      return `${num}st`;
    case 2:
      return `${num}nd`;
    case 3:
      return `${num}rd`;
    default:
      return `${num}th`;
  }
}

function buildStagePayloads(config) {
  const ip = config.dummyLaptopIp;
  const port = Number(config.dummyLaptopPort || 31337);
  const ageOrdinal = formatOrdinal(config.kuntalAge);

  const stage1 = {
    objective:
      "Triage any suspicious emails and submit the true payload filename for our service to analyze.",
    tools: [
      {
        name: "Volatility 3",
        syntax: "vol -f email.eml windows.pslist",
        note: "Inspects memory dump artifacts from volatile process lists."
      },
      {
        name: "tcpdump",
        syntax: "tcpdump -i eth0 port 25 -A",
        note: "Captures live unencrypted SMTP traffic off a local network interface."
      },
      {
        name: "Gmail: Show Original",
        syntax: "Open email -> More (⋮) -> Show original",
        note: "Displays raw SMTP headers."
      },
      {
        name: "Python Unicode / URL Decoder",
        syntax: "python -c \"import urllib.parse; print(ascii(urllib.parse.unquote('<encoded_string>')))\"",
        note: "Reveals hidden BiDi control characters such as \\u202e (RTLO)."
      }
    ]
  };

  const stage2 = {
    brief:
      "Nice catch on the RTLO spoofing! The phishing email included something phishy that points to the rogue vault server holding Brenden's gift. " +
      "Scan the host and locate any open ports on the vault service. Word is there is a sloppy Base64 debug leak.",
    tools: [
      {
        name: "aircrack-ng",
        syntax: "aircrack-ng -w rockyou.txt capture.cap",
        note: "Audits captured 802.11 WPA/WPA2 handshakes offline."
      },
      {
        name: "Nmap Service Scan",
        syntax: [
          "nmap -sV -p 1-1024 [ip]",
          "nmap -sV -p 8000-9000 [ip]",
          "nmap -sV -p 20000-22000 [ip]",
          "nmap -sV -p 30000-32000 [ip]",
          "nmap -sV -p 40000-42000 [ip]"
        ].join("\n"),
        note: "Probes TCP port ranges and grabs service banners."
      },
      {
        name: "sqlmap",
        syntax: "sqlmap -u \"http://[ip]:[port]/?id=1\" --batch",
        note: "Tests HTTP query parameters for automated SQL injection."
      },
      {
        name: "curl + base64",
        syntax: "curl -is http://[ip]:[port] && echo \"<BASE64>\" | base64 -d",
        note: "Fetches HTTP response headers/body and decodes Base64 payloads on the CLI."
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
      "We pulled four audit PDFs from the attacker's staging server. " +
      "A third-party vendor ran their legacy integrity check, saw two files with matching hashes, and closed the ticket as harmless duplicates.",
    files: [
      {
        label: "Audit File 01",
        filename: "audit-01.pdf",
        url: "./assets/audit-01.pdf",
        description: "Staging archive document 01"
      },
      {
        label: "Audit File 02",
        filename: "audit-02.pdf",
        url: "./assets/audit-02.pdf",
        description: "Staging archive document 02"
      },
      {
        label: "Audit File 03",
        filename: "audit-03.pdf",
        url: "./assets/audit-03.pdf",
        description: "Staging archive document 03"
      },
      {
        label: "Audit File 04",
        filename: "audit-04.pdf",
        url: "./assets/audit-04.pdf",
        description: "Staging archive document 04"
      }
    ],
    debriefTitle: "2017 Google / CWI SHAttered Attack Verified",
    debriefBody:
      "Those two colliding files (audit-01.pdf and audit-03.pdf) are the real 2017 Google & CWI Amsterdam SHAttered PDFs, the first practical SHA-1 collision ever published. " +
      "Same SHA-1 hash, completely different SHA-256 hashes and visual content.",
    vendorQuote: "Vendor SOC response: \"Hash matches, closing ticket.\"",
    tools: [
      {
        name: "Binwalk",
        syntax: "binwalk -e audit-04.pdf",
        note: "Scans binary files for embedded firmware images and archives."
      },
      {
        name: "ExifTool",
        syntax: "exiftool audit-01.pdf audit-02.pdf",
        note: "Reads embedded XMP and PDF document metadata tags."
      },
      {
        name: "sha1sum",
        syntax: "sha1sum <file>",
        note: "Computes the SHA-1 hash of a single file (PowerShell: Get-FileHash <file> -Algorithm SHA1)."
      }
    ]
  };

  const stage5 = {
    brief:
      "We recovered an encrypted vault key-backup blob from the attacker's notes, advertised as \"AES-4096 Military-Grade Encryption.\" " +
      "Analyze the ciphertext below (or download the raw `.bin`) and crack it.",
    vendorClaim: "CIPHER SUITE: AES-4096-MILITARY-GRADE-TURBO-EDITION (Patent Pending)",
    hexBlob: readAssetHex("public/assets/stage5-vault.bin"),
    binUrl: "./assets/stage5-vault.bin"
  };

  const stage6 = {
    brief:
      "The rogue vault server presented a suspicious TLS certificate bundle. " +
      "Inspect the full chain, find the rogue certificate, and submit the subdomain prefix (before the first dot) of its extra DNS entry.",
    pemText: readAssetText("public/assets/stage6-cert.pem"),
    pemUrl: "./assets/stage6-cert.pem",
    tools: [
      {
        name: "Certbot",
        syntax: "certbot certificates --cert-name stage6-cert.pem",
        note: "Manages Let's Encrypt ACME certificate renewals on web servers."
      },
      {
        name: "OpenSSL X.509 Parser",
        syntax: "openssl x509 -in stage6-cert.pem -text -noout",
        note: "Parses X.509 certificate fields and extensions."
      },
      {
        name: "Nmap Heartbleed Script",
        syntax: "nmap -p 443 --script ssl-heartbleed stage6-cert.pem",
        note: "Probes live TLS endpoints for CVE-2014-0160 memory leaks."
      },
      {
        name: "CyberChef: Parse X.509 Certificate",
        syntax: "Paste PEM -> Parse X.509 Certificate",
        note: "Browser-based ASN.1 / PEM certificate field decoder."
      }
    ]
  };

  const threatActor = config.threatActorName || config.hostName || "Vijay";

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
      '    $s1 = "Leo"',
      '    $s2 = "Aria"',
      '    $s3 = "Teddy"',
      `    $s4 = "${config.secondPupName}"`,
      '    $s5 = "127.0.0.1"',
      "  condition:",
      '    any of ($s*) and category == "sits on laptop"',
      "}"
    ].join("\n"),
    suspects: [
      {
        id: "leo",
        name: "Leo",
        role: "Feline Keyboard Occupant",
        alibi: "Too busy napping on warm laptop keys to register a domain.",
        photoDataUrl: loadSuspectPhoto(["leo"])
      },
      {
        id: "ashley",
        name: "Ashley",
        role: "Chief Birthday Coordinator",
        alibi: "Way too busy coordinating 32nd birthday plans to run a rogue C2 server.",
        photoDataUrl: loadSuspectPhoto(["ashley"])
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
        alibi: "Expired before Unix epoch even warmed up.",
        photoDataUrl: loadSuspectPhoto(["trustmebro", "ca"])
      },
      {
        id: "insider",
        name: threatActor,
        role: "Suspiciously Quiet Insider",
        alibi: "Insists he was just grabbing snacks when the loopback alert fired from inside the house.",
        photoDataUrl: loadSuspectPhoto([threatActor, "vijay"])
      }
    ],
    tools: [
      {
        name: "WHOIS Lookup",
        syntax: "whois 127.0.0.1",
        note: "Queries ARIN/IANA registration records for public IP blocks."
      },
      {
        name: "Shodan CLI",
        syntax: "shodan host ::1",
        note: "Searches internet-facing exposure history for public hosts."
      },
      {
        name: "YARA Scanner",
        syntax: "yara -s apt_meow.yar ./",
        note: "Evaluates rule conditions and matched string indicators."
      },
      {
        name: "Loopback Check",
        syntax: "ping 127.0.0.1",
        note: "Tests local host loopback interface (the call is coming from inside the house)."
      }
    ]
  };

  const vaultPassword = normalizeKey(config.vaultPassword);
  const vaultUrl = `http://${ip}:${port}`;

  const stage8 = {
    headline: "INCIDENT CLOSED.",
    subtitle: ageOrdinal ? `Happy ${ageOrdinal} Birthday, Kuntal!` : "Happy Birthday, Kuntal!",
    vaultPassword,
    vaultUrl,
    giftMessage: loadGiftMessage(config),
    photos: loadAlbumPhotos(config),
    caseSummary: [
      "Case ID: CASE-2026-KUNTAL",
      "Status: RESOLVED (Vault Password Cracked & Gift Recovered)",
      "Stages Cleared: 0 (ALERT) -> 1 (TRIAGE) -> 2 (RECON) -> 3 (VERIFY) -> 4 (INTEGRITY) -> 5 (CRYPTO) -> 6 (TRUST) -> 7 (ATTRIBUTION) -> 8 (RECOVERY)",
      "Severity: Birthday Critical -> Heartfelt"
    ].join("\n")
  };

  const stage4Key = normalizeKey(`${config.keys.k3}::trivia-complete`);

  return [
    { stage: 1, label: "1: TRIAGE", key: config.keys.k1, payload: stage1 },
    { stage: 2, label: "2: RECON", key: config.keys.k2, payload: stage2 },
    { stage: 3, label: "3: VERIFY", key: config.keys.k3, payload: stage3 },
    { stage: 4, label: "4: INTEGRITY", key: stage4Key, payload: stage4 },
    { stage: 5, label: "5: CRYPTO", key: config.keys.k5, payload: stage5 },
    { stage: 6, label: "6: TRUST", key: config.keys.k6, payload: stage6 },
    { stage: 7, label: "7: ATTRIBUTION", key: config.keys.k7, payload: stage7 },
    { stage: 8, label: "8: RECOVERY", key: config.keys.k8, payload: stage8 }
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

  const cheatSheet = `# Host Cheat Sheet: Operation Kuntal's Birthday Incident

> KEEP PRIVATE & PRINT ON PAPER. Never leave this file in git or on Kuntal's screen.

- **Config Source:** \`${path.basename(sourcePath)}\`
- **Case URL:** \`${config.caseUrl}\`
- **Dummy Laptop Vault Server:** \`http://${config.dummyLaptopIp}:${config.dummyLaptopPort}\` (run \`python server.py\`)
- **Stage 8 Vault Master Password:** \`${normalizeKey(config.vaultPassword)}\`
- **Host Override Code (unlocks any stage via footer button):** \`${overrideBase}\`

## Stage Keys (Normalized)

| Unlocks | How Kuntal Finds It | Exact Key |
| --- | --- | --- |
| Stage 1 (TRIAGE) | USB \`evidence.pcap\` ICMP Echo Request payload | \`${normalizedKeys.k1}\` |
| Stage 2 (RECON) | Un-spoofed RTLO attachment filename (\`%E2%80%AE\` removed) | \`${normalizedKeys.k2}\` |
| Stage 3 (VERIFY) | Base64 on \`http://${config.dummyLaptopIp}:${config.dummyLaptopPort}\` | \`${normalizedKeys.k3}\` |
| Stage 4 (INTEGRITY) | Auto-derived after confirming all 5 Yes/No trivia cards | \`${normalizedKeys.k4}\` |
| Stage 5 (CRYPTO) | First 8 hex chars of audit-03.pdf SHA-256 | \`${normalizedKeys.k5}\` |
| Stage 6 (TRUST) | CyberChef XOR Brute Force on \`stage5-vault.bin\` | \`${normalizedKeys.k6}\` |
| Stage 7 (ATTRIBUTION) | Cert #2 (Trust Me Bro CA, 1969) SAN inside 3-cert \`stage6-cert.pem\` bundle | \`${normalizedKeys.k7}\` |
| Stage 8 (RECOVERY) | Click threat actor suspect card (\`${config.threatActorName || config.hostName || "Vijay"}\`) | \`${normalizedKeys.k8}\` |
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
