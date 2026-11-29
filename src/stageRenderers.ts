import {
  highlightYaraRule,
  renderStage1ScannerSvg,
  renderStage4ComparatorSvg,
  renderStage5HexDump,
  renderStage6PemViewer,
  renderStage6TrustChainSvg,
  renderStage7LoopbackSvg,
  renderSuspectAvatarSvg
} from "./cyberVisuals.ts";
import type {
  AlbumPhoto,
  Stage1Payload,
  Stage2Payload,
  Stage3Payload,
  Stage4Payload,
  Stage5Payload,
  Stage6Payload,
  Stage7Payload,
  Stage8Payload
} from "./types.ts";

function renderHudStrip(
  cells: Array<{ label: string; value: string; tone?: "alert" | "ok" }>
): string {
  return `<div class="hud-dispatch-strip">${cells
    .map(
      (c) => `
      <div class="hud-cell">
        <div class="hud-cell-label">${escapeHtml(c.label)}</div>
        <div class="hud-cell-value ${c.tone ?? ""}">${escapeHtml(c.value)}</div>
      </div>`
    )
    .join("")}</div>`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain"): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function bindCopyButton(btn: HTMLButtonElement | null, textToCopy: string): void {
  if (!btn) return;
  const original = btn.textContent ?? "Copy";
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = original;
      }, 1500);
    } catch {
      btn.textContent = "Copy failed (select text manually)";
    }
  });
}

export function renderStage0Body(): string {
  const hud = renderHudStrip([
    { label: "Incident ID", value: "CASE-2026-KUNTAL" },
    { label: "Protected Asset", value: "Brenden's 32nd Gift" },
    { label: "Segment Status", value: "EXFIL DETECTED", tone: "alert" }
  ]);
  return `
    <h2>Stage 0: The Alert</h2>
    ${hud}
    <div class="cyber-visual-frame">
      <canvas id="stage0-waveform" width="680" height="124" aria-label="Live LAN packet waveform"></canvas>
    </div>
    <p>Brenden's 32nd birthday gift was phished off the family staging share and locked inside an encrypted vault on a rogue server on your local network.</p>
    <p>Use this SOC Incident Console as your forensic workbench to trace the rogue server and crack its vault password.</p>
    <p>Enter the recovered <code>ACCESS_KEY</code> below to decrypt Stage 1.</p>
  `;
}

export function renderStage1(container: HTMLElement, payload: Stage1Payload): void {
  const hud = renderHudStrip([
    { label: "Attack Vector", value: "SMTP Phishing" },
    { label: "Target Gateway", value: "Gmail / Headers" },
    { label: "Triage Status", value: "ACTIVE", tone: "alert" }
  ]);
  container.innerHTML = `
    <h2>Stage 1: Phishing Triage</h2>
    ${hud}
    <div class="cyber-visual-frame">
      ${renderStage1ScannerSvg()}
    </div>
    <p>Has a suspicious email landed in your Gmail inbox recently?</p>
    <p>${escapeHtml(payload.objective)}</p>
  `;
}

export function renderStage2(container: HTMLElement, payload: Stage2Payload): void {
  const hud = renderHudStrip([
    { label: "Recon Mode", value: "LAN Service Scan" },
    { label: "Target Scope", value: "High TCP Ports" },
    { label: "Intel Leak", value: "Base64 Token", tone: "ok" }
  ]);
  container.innerHTML = `
    <h2>Stage 2: Live Network Reconnaissance</h2>
    ${hud}
    <div class="cyber-visual-frame">
      <canvas id="stage2-radar" width="680" height="164" aria-label="Tactical LAN radar sweep"></canvas>
    </div>
    <p>${escapeHtml(payload.brief)}</p>
  `;
}

export function renderStage3(
  container: HTMLElement,
  payload: Stage3Payload,
  alreadySolved: boolean,
  onComplete: () => void
): void {
  const choices = new Map<number, boolean>();

  const cardsHtml = payload.questions
    .map(
      (q, index) => `
      <div class="trivia-card" data-qindex="${index}">
        <div class="trivia-question">${index + 1}. ${escapeHtml(q.question)}</div>
        <div class="trivia-actions">
          <button type="button" class="btn success btn-mark-ok" data-qindex="${index}">Yes! &#10003;</button>
          <button type="button" class="btn danger btn-mark-no" data-qindex="${index}">Nope! &#10005;</button>
        </div>
      </div>`
    )
    .join("");

  container.innerHTML = `
    <div class="gamenight-banner">
      <div>
        <div style="font-size: 1.45rem; font-weight: 700;">INCIDENT PAUSED: FAMILY GAME NIGHT</div>
        <div style="font-size: 0.98rem;">Put down the terminal for 3 minutes and let the room play.</div>
      </div>
      <span class="gamenight-pill">AUDIENCE ROUND</span>
    </div>
    <h2>Stage 3: Family Trivia</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="trivia-grid">${cardsHtml}</div>
    <div class="callout" id="trivia-score-banner" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
      <strong id="trivia-score-text">Marked: 0 / ${payload.questions.length}</strong>
      <button type="button" class="btn primary" id="btn-trivia-continue" ${
        alreadySolved ? "" : "disabled"
      }>
        ${alreadySolved ? "Resume Incident (Stage 4) &rarr;" : "Confirm All 5 Answers to Resume Incident"}
      </button>
    </div>
  `;

  const scoreText = container.querySelector<HTMLElement>("#trivia-score-text");
  const continueBtn = container.querySelector<HTMLButtonElement>("#btn-trivia-continue");

  const syncStatus = () => {
    const yesCount = Array.from(choices.values()).filter(Boolean).length;
    if (scoreText) {
      scoreText.textContent = `Marked: ${choices.size} / ${payload.questions.length} (Correct: ${yesCount})`;
    }
    if (continueBtn && !alreadySolved) {
      const ready = choices.size === payload.questions.length;
      continueBtn.disabled = !ready;
      continueBtn.textContent = ready
        ? "Lock In Family Score & Continue to Stage 4 →"
        : `Confirm All ${payload.questions.length} Answers to Unlock Stage 4`;
    }
  };

  container.querySelectorAll<HTMLButtonElement>(".btn-mark-ok").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.qindex);
      choices.set(idx, true);
      const card = container.querySelector(`.trivia-card[data-qindex="${idx}"]`);
      card?.classList.add("marked-correct");
      card?.classList.remove("marked-wrong");
      btn.classList.add("selected-ok");
      card?.querySelector(".btn-mark-no")?.classList.remove("selected-no");
      syncStatus();
    });
  });

  container.querySelectorAll<HTMLButtonElement>(".btn-mark-no").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.qindex);
      choices.set(idx, false);
      const card = container.querySelector(`.trivia-card[data-qindex="${idx}"]`);
      card?.classList.add("marked-wrong");
      card?.classList.remove("marked-correct");
      btn.classList.add("selected-no");
      card?.querySelector(".btn-mark-ok")?.classList.remove("selected-ok");
      syncStatus();
    });
  });

  continueBtn?.addEventListener("click", onComplete);
}

export function renderStage4(
  container: HTMLElement,
  payload: Stage4Payload,
  alreadySolved: boolean
): void {
  const filesHtml = payload.files
    .map(
      (f, idx) => `
      <div class="evidence-card">
        <div>
          <div class="evidence-top">
            <span>EXHIBIT 0${idx + 1}</span>
            <span>PDF // AUDIT</span>
          </div>
          <h3>${escapeHtml(f.label)}</h3>
          <p style="color: var(--muted); font-size: 0.92rem; margin: 0.35rem 0 0;">${escapeHtml(f.description)}</p>
        </div>
        <a class="btn primary" href="${escapeHtml(f.url)}" download="${escapeHtml(f.filename)}">
          Download ${escapeHtml(f.filename)}
        </a>
      </div>`
    )
    .join("");

  const debriefHtml = alreadySolved
    ? `
    <div class="callout success">
      <strong>${escapeHtml(payload.debriefTitle)}</strong><br/>
      ${escapeHtml(payload.debriefBody)}<br/>
      <em>${escapeHtml(payload.vendorQuote)}</em>
    </div>`
    : "";

  container.innerHTML = `
    <h2>Stage 4: Integrity Check</h2>
    <div class="cyber-visual-frame">
      ${renderStage4ComparatorSvg(alreadySolved)}
    </div>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="file-grid">${filesHtml}</div>
    <p>Find the two files the vendor flagged, open both on screen to prove them wrong, and submit the <strong>first 8 characters of the second flagged file's SHA-256 hash</strong> below.</p>
    ${debriefHtml}
  `;
}

export function renderStage5(
  container: HTMLElement,
  payload: Stage5Payload,
  stage4Debrief: Stage4Payload | undefined
): void {
  const debriefBanner = stage4Debrief
    ? `
    <div class="callout success">
      <strong>Stage 4 Debrief: ${escapeHtml(stage4Debrief.debriefTitle)}</strong><br/>
      ${escapeHtml(stage4Debrief.debriefBody)} <em>${escapeHtml(stage4Debrief.vendorQuote)}</em>
    </div>`
    : "";

  container.innerHTML = `
    ${debriefBanner}
    <h2>Stage 5: "Military-Grade" Encryption</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="callout warn"><strong>${escapeHtml(payload.vendorClaim)}</strong></div>
    ${renderStage5HexDump(payload.hexBlob)}
    <div class="tabs" style="margin-top: 1rem;">
      <button type="button" class="btn primary" id="btn-copy-hex">Copy Hex Payload</button>
      <a class="btn" href="${escapeHtml(payload.binUrl)}" download="stage5-vault.bin">Download stage5-vault.bin</a>
    </div>
  `;

  bindCopyButton(container.querySelector("#btn-copy-hex"), payload.hexBlob);
}

export function renderStage6(container: HTMLElement, payload: Stage6Payload): void {
  container.innerHTML = `
    <h2>Stage 6: Bad Certificate (PKI Forensics)</h2>
    <div class="cyber-visual-frame">
      ${renderStage6TrustChainSvg()}
    </div>
    <p>${escapeHtml(payload.brief)}</p>
    ${renderStage6PemViewer(payload.pemText)}
    <div class="tabs" style="margin-top: 1rem;">
      <button type="button" class="btn primary" id="btn-copy-pem">Copy PEM Certificate</button>
      <a class="btn" href="${escapeHtml(payload.pemUrl)}" download="stage6-cert.pem">Download stage6-cert.pem</a>
    </div>
  `;

  bindCopyButton(container.querySelector("#btn-copy-pem"), payload.pemText);
}

export function renderStage7(
  container: HTMLElement,
  payload: Stage7Payload,
  onSelectSuspect: (name: string) => void
): void {
  const suspectsHtml = payload.suspects
    .map(
      (s, idx) => `
      <button type="button" class="suspect-btn" data-suspect="${escapeHtml(s.name)}">
        <div class="suspect-header">
          ${
            s.photoDataUrl
              ? `<img class="suspect-photo" src="${s.photoDataUrl}" alt="${escapeHtml(s.name)}" />`
              : renderSuspectAvatarSvg(s.id)
          }
          <div>
            <div class="dossier-tag">SUSPECT #0${idx + 1}</div>
            <div class="suspect-name">${escapeHtml(s.name)}</div>
            <div class="suspect-role">${escapeHtml(s.role)}</div>
          </div>
        </div>
        <div style="color: var(--muted); font-size: 0.92rem;">Alibi: ${escapeHtml(s.alibi)}</div>
      </button>`
    )
    .join("");

  container.innerHTML = `
    <h2>Stage 7: Unmask the Attacker</h2>
    <div class="cyber-visual-frame">
      ${renderStage7LoopbackSvg()}
    </div>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="callout">
      <strong>Observed Origin IP:</strong> <code>${escapeHtml(payload.sourceIpObserved)}</code>
    </div>
    <div class="code-block">${highlightYaraRule(payload.yaraRule)}</div>
    <h3>Suspect Lineup: Click the True Threat Actor</h3>
    <div class="suspect-grid">${suspectsHtml}</div>
  `;

  container.querySelectorAll<HTMLButtonElement>(".suspect-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const suspectName = btn.dataset.suspect ?? "";
      onSelectSuspect(suspectName);
    });
  });
}

function buildSaveCaseFileHtml(payload: Stage8Payload): string {
  const photosMarkup = payload.photos
    .map(
      (p) => `
      <figure style="margin:0;background:#161b24;border:1px solid #252d3b;border-radius:5px;overflow:hidden;">
        <img src="${p.dataUrl}" alt="${escapeHtml(p.caption)}" style="width:100%;display:block;" />
        <figcaption style="padding:12px 16px;font-size:16px;color:#e8edf4;">${escapeHtml(p.caption)}</figcaption>
      </figure>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>CASE-2026-KUNTAL | Birthday Case File</title>
</head>
<body style="margin:0;background:#0b0f14;color:#eef3f8;font-family:'Segoe UI',sans-serif;padding:32px;line-height:1.65;">
  <main style="max-width:960px;margin:0 auto;">
    <h1 style="color:#3fb950;font-size:40px;margin-bottom:6px;">${escapeHtml(payload.headline)}</h1>
    <p style="font-size:22px;color:#9fb0c4;margin-top:0;">${escapeHtml(payload.subtitle)}</p>
    <div style="background:#141e2a;border:1px solid #f2cc60;border-radius:14px;padding:24px;white-space:pre-wrap;font-size:19px;">${escapeHtml(payload.giftMessage)}</div>
    <h2 style="margin-top:32px;">Recovered Birthday Album</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px;">
      ${photosMarkup}
    </div>
    <pre style="margin-top:32px;background:#070b10;padding:16px;border-radius:10px;color:#9fb0c4;white-space:pre-wrap;">${escapeHtml(payload.caseSummary)}</pre>
  </main>
</body>
</html>`;
}

export function renderStage8(
  container: HTMLElement,
  payload: Stage8Payload,
  onOpenLightbox: (photo: AlbumPhoto) => void
): void {
  const photosHtml = payload.photos
    .map(
      (photo, idx) => `
      <div class="photo-card" data-photo-idx="${idx}" tabindex="0" role="button">
        <img src="${photo.dataUrl}" alt="${escapeHtml(photo.caption)}" />
        <div class="photo-caption">${escapeHtml(photo.caption)}</div>
      </div>`
    )
    .join("");

  container.innerHTML = `
    <div class="reveal-hero">
      <h2>VAULT PASSWORD CRACKED!</h2>
      <p style="font-size: 1.35rem; margin: 0;">Attribution confirmed. Use the recovered master password below to unlock Brenden's 32nd birthday gift on the rogue server.</p>
    </div>

    <div class="callout success">
      <div style="margin-bottom: 0.5rem;"><strong>Recovered Vault Master Password:</strong></div>
      <div class="code-block" style="font-size: 1.45rem; color: var(--success); border-color: var(--success);">${escapeHtml(payload.vaultPassword)}</div>
      <div class="tabs" style="margin-top: 1rem; margin-bottom: 0;">
        <button type="button" class="btn primary" id="btn-copy-vault-pw">Copy Vault Password</button>
        <a class="btn success" href="${escapeHtml(payload.vaultUrl)}" target="_blank" rel="noopener noreferrer">
          Open Dummy Server Vault (${escapeHtml(payload.vaultUrl)}) &rarr;
        </a>
      </div>
    </div>

    <div style="margin-top: 1.25rem;">
      <button type="button" class="btn ghost" id="btn-toggle-backup">
        Dummy server unreachable? Open local backup copy
      </button>
    </div>

    <div id="stage8-backup-reveal" hidden style="margin-top: 1.5rem; border-top: 2px solid var(--border); padding-top: 1.5rem;">
      <div class="reveal-hero">
        <h2>${escapeHtml(payload.headline)}</h2>
        <p style="font-size: 1.5rem; margin: 0;">${escapeHtml(payload.subtitle)}</p>
      </div>
      <div class="gift-letter">${escapeHtml(payload.giftMessage)}</div>
      <div class="gallery-grid">${photosHtml}</div>
      <div class="tabs">
        <button type="button" class="btn success" id="btn-save-case-file">Save case file</button>
      </div>
      <div class="code-block" style="margin-top: 1rem;">${escapeHtml(payload.caseSummary)}</div>
    </div>
  `;

  bindCopyButton(container.querySelector("#btn-copy-vault-pw"), payload.vaultPassword);

  const backupPanel = container.querySelector<HTMLElement>("#stage8-backup-reveal");
  const toggleBtn = container.querySelector<HTMLButtonElement>("#btn-toggle-backup");
  toggleBtn?.addEventListener("click", () => {
    if (!backupPanel) return;
    backupPanel.hidden = !backupPanel.hidden;
    toggleBtn.textContent = backupPanel.hidden
      ? "Dummy server unreachable? Open local backup copy"
      : "Hide local backup copy";
  });

  container.querySelectorAll<HTMLElement>(".photo-card").forEach((card) => {
    const open = () => {
      const idx = Number(card.dataset.photoIdx);
      const photo = payload.photos[idx];
      if (photo) onOpenLightbox(photo);
    };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        open();
      }
    });
  });

  container.querySelector("#btn-save-case-file")?.addEventListener("click", () => {
    downloadTextFile("Kuntal_Birthday_Case_File.html", buildSaveCaseFileHtml(payload), "text/html");
  });
}
