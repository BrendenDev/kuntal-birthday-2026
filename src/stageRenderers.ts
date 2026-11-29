import { buildZipBlob, dataUrlToBytes, type ZipEntryInput } from "./zipBuilder.ts";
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

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain"): void {
  downloadBlob(filename, new Blob([content], { type: `${mime};charset=utf-8` }));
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

function buildOfflineKeepsakeHtml(
  payload: Stage8Payload,
  offlinePhotos: Array<{ caption: string; relPath: string }>
): string {
  const dataJson = JSON.stringify({
    headline: payload.headline,
    subtitle: payload.subtitle,
    finaleTitle: "Happy 32nd Birthday, Kuntal & Congrats on Your Master's, Ashley!",
    giftMessage: payload.giftMessage,
    caseSummary: payload.caseSummary,
    photos: offlinePhotos
  }).replace(/<\//g, "<\\/");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CASE-2026-KUNTAL | Birthday Case File</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #050a0d; color: #e2f7f2; font-family: "Segoe UI", system-ui, sans-serif; font-size: 20px; line-height: 1.6; padding: 2rem; }
    .wrap { max-width: 1020px; margin: 0 auto; background: #070f13; border: 1px solid #166534; border-radius: 6px; padding: 2rem; }
    h1 { color: #22ff88; margin: 0 0 0.35rem; font-size: 2.4rem; text-align: center; }
    .sub { text-align: center; color: #ffb000; font-weight: 600; margin: 0 0 1.25rem; }
    .btn { border: 1px solid #22ff88; background: #083823; color: #e2fff0; font-family: Consolas, monospace; font-weight: 600; font-size: 0.95rem; padding: 0.7rem 1.25rem; border-radius: 4px; cursor: pointer; }
    .btn.alt { border-color: #00e5ff; background: #07333f; color: #e6fbff; }
    .slide-box { background: #020507; border: 1px solid #15333a; border-radius: 4px; overflow: hidden; margin: 1rem 0; text-align: center; }
    .slide-box img { width: 100%; max-height: 64vh; object-fit: contain; display: block; }
    .slide-bar { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background: #071016; border-top: 1px solid #15333a; font-family: Consolas, monospace; font-size: 0.9rem; }
    .ctrl { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: space-between; align-items: center; }
    .letter { background: #0b141c; border: 1px solid #15333a; border-left: 4px solid #ffb000; border-radius: 4px; padding: 1.5rem 1.75rem; white-space: pre-wrap; margin: 1.25rem 0; }
    .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin: 1.25rem 0; }
    .card { background: #0b141c; border: 1px solid #15333a; border-radius: 4px; overflow: hidden; cursor: pointer; }
    .card img { width: 100%; height: 220px; object-fit: cover; display: block; }
    .card div { padding: 0.75rem 0.9rem; font-size: 0.95rem; }
    pre { background: #030709; border: 1px solid #15333a; padding: 1rem; border-radius: 4px; color: #7aa3a8; white-space: pre-wrap; font-size: 0.88rem; }
  </style>
</head>
<body>
  <main class="wrap" id="app"></main>
  <script>
    const DATA = ${dataJson};
    const app = document.getElementById("app");
    function esc(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
    function openLB(p) {
      const m = document.createElement("div");
      m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.86);display:grid;place-items:center;padding:1.5rem;z-index:99;";
      m.innerHTML = '<div style="max-width:920px;width:100%;background:#070d12;border:1px solid #22ff88;border-radius:4px;padding:1.5rem;text-align:center;">' +
        '<img src="' + esc(p.relPath) + '" style="max-width:100%;max-height:75vh;display:block;margin:0 auto 1rem;" />' +
        '<p>' + esc(p.caption) + '</p><button class="btn" id="x">Close</button></div>';
      m.addEventListener("click", (e) => { if (e.target === m || e.target.id === "x") m.remove(); });
      document.body.appendChild(m);
    }
    let timer = 0;
    function showCover() {
      clearTimeout(timer);
      app.innerHTML = '<h1>' + esc(DATA.headline) + '</h1><p class="sub">' + esc(DATA.finaleTitle) + '</p>' +
        '<div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;margin:1.5rem 0;">' +
        '<button class="btn" id="go-show">Play Slideshow</button>' +
        '<button class="btn alt" id="go-fin">View Letter &amp; Album</button></div>';
      document.getElementById("go-show").onclick = () => showSlideshow();
      document.getElementById("go-fin").onclick = () => showFinale();
    }
    function showSlideshow() {
      let i = 0, playing = true;
      app.innerHTML = '<h1>' + esc(DATA.subtitle) + '</h1><div class="slide-box"><img id="simg" /><div class="slide-bar"><span id="scap"></span><span id="scnt"></span></div></div>' +
        '<div class="ctrl"><div style="display:flex;gap:0.5rem;"><button class="btn alt" id="prev">&larr; Prev</button><button class="btn alt" id="tog">Pause</button><button class="btn" id="next">Next &rarr;</button></div>' +
        '<button class="btn alt" id="fin">View Letter &amp; Album</button></div>';
      function sched() { clearTimeout(timer); if (playing) timer = setTimeout(() => step(1), 4800); }
      function render() {
        const p = DATA.photos[i];
        document.getElementById("simg").src = p.relPath;
        document.getElementById("scap").textContent = p.caption;
        document.getElementById("scnt").textContent = (i + 1) + " / " + DATA.photos.length;
        sched();
      }
      function step(d) { if (i + d >= DATA.photos.length) return showFinale(); i = Math.max(0, i + d); render(); }
      document.getElementById("prev").onclick = () => { i = (i - 1 + DATA.photos.length) % DATA.photos.length; render(); };
      document.getElementById("next").onclick = () => step(1);
      document.getElementById("tog").onclick = (e) => { playing = !playing; e.target.textContent = playing ? "Pause" : "Play"; if (playing) sched(); else clearTimeout(timer); };
      document.getElementById("fin").onclick = () => showFinale();
      render();
    }
    function showFinale() {
      clearTimeout(timer);
      app.innerHTML = '<h1>' + esc(DATA.headline) + '</h1><p class="sub">' + esc(DATA.finaleTitle) + '</p>' +
        '<div class="letter">' + esc(DATA.giftMessage) + '</div>' +
        '<div style="margin-bottom:1rem;"><button class="btn alt" id="re-show">Replay Slideshow</button></div>' +
        '<div class="gallery">' + DATA.photos.map((p, idx) => '<div class="card" data-i="' + idx + '"><img src="' + esc(p.relPath) + '" /><div>' + esc(p.caption) + '</div></div>').join("") + '</div>' +
        '<pre>' + esc(DATA.caseSummary) + '</pre>';
      document.getElementById("re-show").onclick = () => showSlideshow();
      app.querySelectorAll(".card").forEach((el) => el.onclick = () => openLB(DATA.photos[Number(el.dataset.i)]));
    }
    showCover();
  </script>
</body>
</html>`;
}

function downloadOfflineCaseZip(payload: Stage8Payload): void {
  const enc = new TextEncoder();
  const rootFolder = "Kuntal_Birthday_Case_File";
  const entries: ZipEntryInput[] = [];
  const offlinePhotos: Array<{ caption: string; relPath: string }> = [];

  payload.photos.forEach((photo, idx) => {
    const { bytes, ext } = dataUrlToBytes(photo.dataUrl);
    const num = String(idx + 1).padStart(2, "0");
    const relPath = `photos/slide_${num}.${ext}`;
    entries.push({ name: `${rootFolder}/${relPath}`, data: bytes });
    offlinePhotos.push({ caption: photo.caption, relPath });
  });

  const html = buildOfflineKeepsakeHtml(payload, offlinePhotos);
  entries.unshift({ name: `${rootFolder}/Brenden_Letter.txt`, data: enc.encode(payload.giftMessage + "\n") });
  entries.unshift({ name: `${rootFolder}/index.html`, data: enc.encode(html) });

  downloadBlob("Kuntal_Birthday_Case_File.zip", buildZipBlob(entries));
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
        <button type="button" class="btn success" id="btn-save-case-file">Save Case File (.zip)</button>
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
    downloadOfflineCaseZip(payload);
  });
}
