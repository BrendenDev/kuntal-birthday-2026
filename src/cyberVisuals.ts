import { escapeHtml } from "./stageRenderers.ts";

const BOOT_SESSION_KEY = "kuntal_ir_booted_v1";
const activeLoops: number[] = [];

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function cleanupActiveVisuals(): void {
  while (activeLoops.length > 0) {
    const id = activeLoops.pop();
    if (id !== undefined) {
      cancelAnimationFrame(id);
    }
  }
}

export function maybeRunBootOverlay(): void {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  try {
    if (sessionStorage.getItem(BOOT_SESSION_KEY) === "1") return;
    sessionStorage.setItem(BOOT_SESSION_KEY, "1");
  } catch {
    return;
  }

  const overlay = document.createElement("div");
  overlay.className = "boot-overlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-label", "SOC Console Boot Sequence");
  overlay.innerHTML = `
    <div class="boot-window">
      <div class="boot-header">
        <span>SOC-OPS KERNEL BOOT</span>
        <span class="boot-skip">CLICK OR PRESS ANY KEY TO SKIP</span>
      </div>
      <div class="boot-lines">
        <div class="boot-line" style="animation-delay: 0.05s;">[SYS] SOC-OPS WORKBENCH v2.6 // PHOSPHOR DISPLAY INIT</div>
        <div class="boot-line" style="animation-delay: 0.25s;">[KDF] PBKDF2-HMAC-SHA256 (150,000 ROUNDS) READY</div>
        <div class="boot-line" style="animation-delay: 0.45s;">[ENC] AES-256-GCM STAGE CHAIN VERIFIED</div>
        <div class="boot-line alert" style="animation-delay: 0.65s;">[CASE] CASE-2026-KUNTAL // BREACH ACTIVE</div>
      </div>
      <div class="boot-bar-track">
        <div class="boot-bar-fill"></div>
      </div>
    </div>
  `;

  let closed = false;
  const dismiss = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener("keydown", dismiss);
    overlay.classList.add("boot-exit");
    window.setTimeout(() => overlay.remove(), 280);
  };

  overlay.addEventListener("click", dismiss);
  window.addEventListener("keydown", dismiss);
  document.body.appendChild(overlay);
  window.setTimeout(dismiss, 1180);
}

export function triggerUnlockSweep(card: HTMLElement | null): void {
  if (!card || prefersReducedMotion()) return;
  card.classList.add("just-unlocked");

  const heading = card.querySelector<HTMLElement>("#stage-body h2");
  if (heading) {
    const finalText = heading.textContent ?? "";
    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*";
    let frame = 0;
    const totalFrames = 14;
    const step = () => {
      frame += 1;
      const lockedChars = Math.floor((frame / totalFrames) * finalText.length);
      let scrambled = "";
      for (let i = 0; i < finalText.length; i += 1) {
        const ch = finalText[i];
        if (i < lockedChars || ch === " " || ch === ":") {
          scrambled += ch;
        } else {
          scrambled += glyphs[(i * 7 + frame * 3) % glyphs.length];
        }
      }
      heading.textContent = scrambled;
      if (frame < totalFrames) {
        requestAnimationFrame(step);
      } else {
        heading.textContent = finalText;
      }
    };
    requestAnimationFrame(step);
  }

  window.setTimeout(() => {
    card.classList.remove("just-unlocked");
  }, 700);
}

export function triggerAccessDeniedFx(terminal: HTMLElement | null): void {
  if (!terminal || prefersReducedMotion()) return;
  terminal.classList.remove("denied-glitch");
  void terminal.offsetWidth;
  terminal.classList.add("denied-glitch");
  window.setTimeout(() => {
    terminal.classList.remove("denied-glitch");
  }, 480);
}

export function startStage0Waveform(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const baseLine = h - 22;

  // Deterministic 44-packet capture timeline matching evidence.pcap (noisy decoys + mid-capture ICMP burst)
  const bars = Array.from({ length: 44 }, (_, idx) => {
    if (idx === 20 || idx === 21) {
      return { kind: "ICMP" as const, height: idx === 20 ? 0.78 : 0.62 };
    }
    if (idx >= 36) {
      return { kind: "UDP" as const, height: 0.22 + ((idx * 7) % 10) * 0.015 };
    }
    const kind = idx % 3 === 0 ? ("DNS" as const) : idx % 2 === 0 ? ("HTTP" as const) : ("UDP" as const);
    return { kind, height: 0.24 + ((idx * 13) % 11) * 0.024 };
  });

  let sweepX = 16;
  const startTime = performance.now();

  const drawFrame = (now: number) => {
    if (!prefersReducedMotion()) {
      const elapsed = ((now - startTime) % 7000) / 7000;
      sweepX = 16 + elapsed * (w - 32);
    }

    ctx.fillStyle = "#030709";
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal grid + baseline
    ctx.strokeStyle = "rgba(34, 255, 136, 0.1)";
    ctx.lineWidth = 1;
    for (let y = 26; y < baseLine; y += 22) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(w - 14, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
    ctx.beginPath();
    ctx.moveTo(14, baseLine);
    ctx.lineTo(w - 14, baseLine);
    ctx.stroke();

    // Packet bars
    const usableW = w - 36;
    const step = usableW / bars.length;
    const barW = Math.max(5, step - 4);
    for (let i = 0; i < bars.length; i += 1) {
      const bar = bars[i];
      const bx = 18 + i * step;
      const bh = bar.height * (baseLine - 28);
      const by = baseLine - bh;
      const nearSweep = Math.abs(bx - sweepX) < 20;

      if (bar.kind === "ICMP") {
        ctx.fillStyle = nearSweep ? "#ff6680" : "#ff3355";
      } else if (bar.kind === "DNS") {
        ctx.fillStyle = nearSweep ? "#66f2ff" : "rgba(0, 229, 255, 0.55)";
      } else if (bar.kind === "HTTP") {
        ctx.fillStyle = nearSweep ? "#66ffaa" : "rgba(34, 255, 136, 0.48)";
      } else {
        ctx.fillStyle = nearSweep ? "#94b8c4" : "rgba(122, 163, 168, 0.35)";
      }
      ctx.fillRect(bx, by, barW, bh);
    }

    // Slow playhead sweep cursor
    if (!prefersReducedMotion()) {
      ctx.strokeStyle = "rgba(34, 255, 136, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sweepX, 24);
      ctx.lineTo(sweepX, baseLine);
      ctx.stroke();
    }

    // Header & legend
    ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = "#00e5ff";
    ctx.fillText("CAPTURE: evidence.pcap (44 PKTS)", 14, 17);
    ctx.fillStyle = "#ff3355";
    ctx.fillText("ANOMALY: MID-CAPTURE ICMP", w - 188, 17);

    ctx.fillStyle = "#7aa3a8";
    ctx.fillText("DNS / HTTP / UDP NOISE", 14, h - 6);
    ctx.fillStyle = "#ff8fa3";
    ctx.fillText("ICMP EXFIL SPIKE", w / 2 - 48, h - 6);

    if (!prefersReducedMotion()) {
      activeLoops.push(requestAnimationFrame(drawFrame));
    }
  };

  drawFrame(startTime);
}

export function startStage2Radar(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(cx, cy) - 18;
  let angle = 0;

  const blips = [
    { r: 0.45, a: 0.9, label: ":8080", warn: false },
    { r: 0.68, a: 2.3, label: ":30080", warn: false },
    { r: 0.82, a: 3.7, label: ":31000", warn: false },
    { r: 0.58, a: 5.1, label: "VAULT", warn: true }
  ];

  const drawFrame = () => {
    angle = (angle + 0.025) % (Math.PI * 2);

    ctx.fillStyle = "#030709";
    ctx.fillRect(0, 0, w, h);

    // Concentric range rings
    ctx.strokeStyle = "rgba(0, 229, 255, 0.2)";
    ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach((scale) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Sweep cone
    ctx.fillStyle = "rgba(34, 255, 136, 0.14)";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, angle - 0.45, angle);
    ctx.closePath();
    ctx.fill();

    // Sweep arm
    ctx.strokeStyle = "#22ff88";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.stroke();

    // Unknown host blips
    ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
    for (const blip of blips) {
      const bx = cx + Math.cos(blip.a) * (radius * blip.r);
      const by = cy + Math.sin(blip.a) * (radius * blip.r);
      const diff = Math.abs(((angle - blip.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const bright = diff < 0.7 ? 1 : 0.45;
      ctx.fillStyle = blip.warn ? `rgba(255, 51, 85, ${bright})` : `rgba(0, 229, 255, ${bright})`;
      ctx.beginPath();
      ctx.arc(bx, by, blip.warn ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(blip.label, bx + 7, by + 4);
    }

    ctx.fillStyle = "#00e5ff";
    ctx.fillText("SCAN RANGE: TCP 30000-32000", 12, 18);
    ctx.fillStyle = "#22ff88";
    ctx.fillText("STATUS: PROBING", w - 125, 18);

    if (!prefersReducedMotion()) {
      activeLoops.push(requestAnimationFrame(drawFrame));
    }
  };

  drawFrame();
}

export function renderStage1ScannerSvg(): string {
  return `
    <svg class="hud-svg" viewBox="0 0 680 124" role="img" aria-label="SMTP Gateway Scanner">
      <rect x="2" y="2" width="676" height="120" rx="4" fill="#030709" stroke="#15333a" />
      <line x1="20" y1="62" x2="660" y2="62" stroke="#15333a" stroke-dasharray="5 5" />
      <g transform="translate(46, 36)">
        <rect width="128" height="52" rx="4" fill="#07131a" stroke="#00e5ff" />
        <text x="64" y="24" text-anchor="middle" fill="#00e5ff" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">EXTERNAL RELAY</text>
        <text x="64" y="40" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">SMTP INBOUND</text>
      </g>
      <g transform="translate(274, 24)">
        <rect width="132" height="76" rx="4" fill="#0c151b" stroke="#22ff88" stroke-width="1.5" />
        <rect class="svg-scan-beam" x="8" y="8" width="116" height="4" fill="#22ff88" opacity="0.65" />
        <rect x="34" y="24" width="64" height="36" rx="3" fill="none" stroke="#ffb000" stroke-width="1.5" />
        <polyline points="34,24 66,44 98,24" fill="none" stroke="#ffb000" stroke-width="1.5" />
        <text x="66" y="71" text-anchor="middle" fill="#ffb000" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">ANOMALY FLAGGED</text>
      </g>
      <g transform="translate(506, 36)">
        <rect width="128" height="52" rx="4" fill="#180a10" stroke="#ff3355" />
        <text x="64" y="24" text-anchor="middle" fill="#ff3355" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">TARGET INBOX</text>
        <text x="64" y="40" text-anchor="middle" fill="#fca5a5" font-family="JetBrains Mono, monospace" font-size="10">AWAITING TRIAGE</text>
      </g>
      <polygon points="256,62 246,56 246,68" fill="#00e5ff" />
      <polygon points="494,62 484,56 484,68" fill="#ff3355" />
    </svg>
  `;
}

export function renderStage4ComparatorSvg(solved: boolean): string {
  const statusColor = solved ? "#22ff88" : "#ffb000";
  const statusText = solved ? "COLLISION PROVEN" : "MATCHING HASH?!";
  return `
    <svg class="hud-svg" viewBox="0 0 680 120" role="img" aria-label="Vendor Integrity Flow">
      <rect x="2" y="2" width="676" height="116" rx="4" fill="#030709" stroke="#15333a" />
      <rect x="28" y="18" width="150" height="34" rx="3" fill="#07131a" stroke="#00e5ff" />
      <text x="103" y="39" text-anchor="middle" fill="#e2f7f2" font-family="JetBrains Mono, monospace" font-size="11">FLAGGED FILE #1</text>
      <rect x="28" y="68" width="150" height="34" rx="3" fill="#07131a" stroke="#00e5ff" />
      <text x="103" y="89" text-anchor="middle" fill="#e2f7f2" font-family="JetBrains Mono, monospace" font-size="11">FLAGGED FILE #2</text>
      <polyline points="178,35 245,35 268,60" fill="none" stroke="#00e5ff" stroke-width="1.5" />
      <polyline points="178,85 245,85 268,60" fill="none" stroke="#00e5ff" stroke-width="1.5" />
      <rect x="268" y="36" width="156" height="48" rx="4" fill="#0b151c" stroke="#22ff88" />
      <text x="346" y="57" text-anchor="middle" fill="#22ff88" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">LEGACY CHECK</text>
      <text x="346" y="74" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">VENDOR ASSURANCE</text>
      <line x1="424" y1="60" x2="484" y2="60" stroke="${statusColor}" stroke-width="2" />
      <rect x="484" y="34" width="168" height="52" rx="4" fill="#121417" stroke="${statusColor}" stroke-width="1.5" />
      <text x="568" y="57" text-anchor="middle" fill="${statusColor}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${statusText}</text>
      <text x="568" y="74" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">VERIFY WITH SHA-256</text>
    </svg>
  `;
}

export function renderStage5HexDump(hexBlob: string): string {
  const tokens = hexBlob.trim().split(/\s+/).filter(Boolean);
  const rows: string[] = [];

  for (let offset = 0; offset < tokens.length; offset += 16) {
    const slice = tokens.slice(offset, offset + 16);
    const addr = offset.toString(16).padStart(4, "0");
    const hexPart = slice.join(" ").padEnd(16 * 3 - 1, " ");
    const asciiPart = slice
      .map((byteHex) => {
        const code = Number.parseInt(byteHex, 16);
        return code >= 32 && code <= 126 ? String.fromCharCode(code) : ".";
      })
      .join("");

    rows.push(
      `<div class="hex-row"><span class="hex-off">${addr}</span><span class="hex-bytes">${escapeHtml(
        hexPart
      )}</span><span class="hex-ascii">|${escapeHtml(asciiPart)}|</span></div>`
    );
  }

  return `
    <div class="crypto-gauge">
      <div class="gauge-label">CLAIMED CIPHER STRENGTH: <span>AES-4096 TURBO EDITION</span></div>
      <div class="gauge-bar"><div class="gauge-fill"></div></div>
      <div class="gauge-note">ACTUAL ENTROPY SENSOR: SUSPICIOUSLY LOW</div>
    </div>
    <div class="hex-editor" aria-label="Encrypted payload hex dump">
      <div class="hex-header"><span>OFFSET</span><span>HEXADECIMAL BYTES (stage5-vault.bin)</span><span>ASCII</span></div>
      ${rows.join("")}
    </div>
  `;
}

export function renderStage6TrustChainSvg(): string {
  return `
    <svg class="hud-svg" viewBox="0 0 680 120" role="img" aria-label="Broken PKI Trust Chain">
      <rect x="2" y="2" width="676" height="116" rx="4" fill="#030709" stroke="#15333a" />
      <rect x="24" y="34" width="166" height="52" rx="4" fill="#07131a" stroke="#22ff88" />
      <text x="107" y="56" text-anchor="middle" fill="#22ff88" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">CERT 01 // LEAF</text>
      <text x="107" y="73" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">STANDARD TLS</text>
      <line x1="190" y1="60" x2="246" y2="60" stroke="#ff3355" stroke-width="2" stroke-dasharray="4 4" />
      <text x="218" y="52" text-anchor="middle" fill="#ff3355" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">X</text>
      <rect x="246" y="26" width="188" height="68" rx="4" fill="#180a10" stroke="#ff3355" stroke-width="1.5" />
      <text x="340" y="50" text-anchor="middle" fill="#ff3355" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">CERT 02 // ANOMALY</text>
      <text x="340" y="67" text-anchor="middle" fill="#fca5a5" font-family="JetBrains Mono, monospace" font-size="10">ROGUE CA / 1969</text>
      <text x="340" y="83" text-anchor="middle" fill="#ffb000" font-family="JetBrains Mono, monospace" font-size="10">INSPECT EXTENSIONS</text>
      <line x1="434" y1="60" x2="490" y2="60" stroke="#15333a" stroke-width="2" />
      <rect x="490" y="34" width="166" height="52" rx="4" fill="#07131a" stroke="#00e5ff" />
      <text x="573" y="56" text-anchor="middle" fill="#00e5ff" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">CERT 03 // CA</text>
      <text x="573" y="73" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">INTERMEDIATE</text>
    </svg>
  `;
}

export function renderStage6PemViewer(pemText: string): string {
  const lines = pemText.trimEnd().split(/\r?\n/);
  let certCount = 0;

  const formatted = lines
    .map((line, index) => {
      const lineNum = String(index + 1).padStart(3, "0");
      const trimmed = line.trim();
      if (trimmed.includes("BEGIN CERTIFICATE")) {
        certCount += 1;
        return `<div class="pem-line pem-marker"><span class="pem-num">${lineNum}</span><span>[CERT #0${certCount}] ${escapeHtml(
          trimmed
        )}</span></div>`;
      }
      if (trimmed.includes("END CERTIFICATE")) {
        return `<div class="pem-line pem-marker"><span class="pem-num">${lineNum}</span><span>${escapeHtml(
          trimmed
        )}</span></div>`;
      }
      return `<div class="pem-line"><span class="pem-num">${lineNum}</span><span>${escapeHtml(trimmed)}</span></div>`;
    })
    .join("");

  return `<div class="pem-viewer" aria-label="PEM Certificate Bundle">${formatted}</div>`;
}

export function renderStage7LoopbackSvg(): string {
  return `
    <svg class="hud-svg" viewBox="0 0 680 120" role="img" aria-label="Loopback Origin Trace">
      <rect x="2" y="2" width="676" height="116" rx="4" fill="#030709" stroke="#15333a" />
      <circle cx="96" cy="60" r="10" fill="#ff3355" />
      <circle class="svg-pulse-ring" cx="96" cy="60" r="24" fill="none" stroke="#ff3355" stroke-width="1.5" />
      <circle class="svg-pulse-ring" cx="96" cy="60" r="42" fill="none" stroke="#ff3355" stroke-width="1" style="animation-delay: 0.6s;" />
      <text x="165" y="48" fill="#ff3355" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">TRACE LOCK: 127.0.0.1 (::1 LOOPBACK)</text>
      <text x="165" y="70" fill="#00e5ff" font-family="JetBrains Mono, monospace" font-size="12">ORIGIN ASSESSMENT: CALL IS COMING FROM INSIDE THE HOUSE</text>
      <text x="165" y="90" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="11">CORRELATE YARA INDICATORS + ALIBIS BELOW</text>
    </svg>
  `;
}

export function renderSuspectAvatarSvg(id: string): string {
  if (id === "leo") {
    return `
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#00e5ff" />
        <polygon points="12,24 14,11 21,18" fill="none" stroke="#22ff88" stroke-width="2" />
        <polygon points="36,24 34,11 27,18" fill="none" stroke="#22ff88" stroke-width="2" />
        <circle cx="24" cy="26" r="10" fill="none" stroke="#22ff88" stroke-width="2" />
        <circle cx="20" cy="25" r="1.5" fill="#ffb000" />
        <circle cx="28" cy="25" r="1.5" fill="#ffb000" />
      </svg>
    `;
  }
  if (id === "google-home") {
    return `
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#00e5ff" />
        <rect x="15" y="16" width="18" height="20" rx="5" fill="none" stroke="#00e5ff" stroke-width="2" />
        <circle cx="21" cy="23" r="1.5" fill="#22ff88" />
        <circle cx="27" cy="23" r="1.5" fill="#22ff88" />
        <path d="M18 11 Q24 7 30 11" fill="none" stroke="#ffb000" stroke-width="1.8" />
      </svg>
    `;
  }
  if (id === "ca") {
    return `
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#ff3355" />
        <circle cx="24" cy="24" r="12" fill="none" stroke="#ffb000" stroke-width="2" />
        <polyline points="20,16 25,23 21,27 27,34" fill="none" stroke="#ff3355" stroke-width="2" />
      </svg>
    `;
  }
  return `
    <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#ff3355" />
      <path d="M14 36 C14 27 34 27 34 36" fill="none" stroke="#22ff88" stroke-width="2" />
      <circle cx="24" cy="20" r="6" fill="none" stroke="#22ff88" stroke-width="2" />
      <line x1="18" y1="20" x2="30" y2="20" stroke="#ff3355" stroke-width="2" />
    </svg>
  `;
}

export function highlightYaraRule(ruleText: string): string {
  return escapeHtml(ruleText)
    .replace(/&quot;([^&]*?)&quot;/g, '<span class="yara-str">&quot;$1&quot;</span>')
    .replace(/\b(rule|meta|strings|condition|any of|and)\b/g, '<span class="yara-kw">$1</span>')
    .replace(/(\$s[0-9*]+)/g, '<span class="yara-var">$1</span>');
}
