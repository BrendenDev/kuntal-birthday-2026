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
  return `
    <h2>Stage 0: The Alert</h2>
    <p>Ashley's birthday gift was phished off the family staging share and locked inside an encrypted vault on a rogue server on your local network.</p>
    <p>Use this SOC Incident Console as your forensic workbench to trace the rogue server and crack its vault password.</p>
    <p>Enter the recovered <code>ACCESS_KEY</code> below to decrypt Stage 1.</p>
  `;
}

export function renderStage1(container: HTMLElement, payload: Stage1Payload): void {
  container.innerHTML = `
    <h2>Stage 1: Phishing Triage</h2>
    <p>We recovered the malicious email that kicked off the compromise. Triage both the rendered message and the raw MIME headers.</p>
    <div class="tabs">
      <button type="button" class="btn active-tab" id="tab-rendered">Rendered Email</button>
      <button type="button" class="btn" id="tab-raw">Raw Headers &amp; MIME</button>
      <button type="button" class="btn" id="btn-download-eml">Download .eml</button>
    </div>
    <div id="view-rendered" class="email-frame">
      <div class="email-meta">
        <div><strong>From:</strong> ${escapeHtml(payload.from)}</div>
        <div><strong>To:</strong> ${escapeHtml(payload.to)}</div>
        <div><strong>Subject:</strong> ${escapeHtml(payload.subject)}</div>
        <div><strong>Date:</strong> ${escapeHtml(payload.date)}</div>
        <div><strong>X-Mailer:</strong> <code>${escapeHtml(payload.xMailer)}</code></div>
      </div>
      <p style="white-space: pre-wrap;">${escapeHtml(payload.emailBody)}</p>
      <div class="attachment-chip">Attachment: <span dir="ltr">${escapeHtml(payload.spoofedAttachmentDisplay)}</span></div>
    </div>
    <div id="view-raw" class="code-block" hidden>${escapeHtml(payload.rawHeaders)}</div>
    <div class="callout warn">
      <strong>Subnet Intel Recovered:</strong> ${escapeHtml(payload.attackerIpNote)}<br/>
      <span style="color: var(--muted);">Save that IP for Stage 2, and submit the <strong>true un-spoofed attachment filename</strong> (with the RTLO control character removed) to unlock Stage 2.</span>
    </div>
  `;

  const tabRendered = container.querySelector<HTMLButtonElement>("#tab-rendered");
  const tabRaw = container.querySelector<HTMLButtonElement>("#tab-raw");
  const viewRendered = container.querySelector<HTMLElement>("#view-rendered");
  const viewRaw = container.querySelector<HTMLElement>("#view-raw");

  tabRendered?.addEventListener("click", () => {
    tabRendered.classList.add("active-tab");
    tabRaw?.classList.remove("active-tab");
    if (viewRendered) viewRendered.hidden = false;
    if (viewRaw) viewRaw.hidden = true;
  });

  tabRaw?.addEventListener("click", () => {
    tabRaw.classList.add("active-tab");
    tabRendered?.classList.remove("active-tab");
    if (viewRendered) viewRendered.hidden = true;
    if (viewRaw) viewRaw.hidden = false;
  });

  container.querySelector("#btn-download-eml")?.addEventListener("click", () => {
    downloadTextFile("suspicious_steakhouse_offer.eml", payload.emlContent, "message/rfc822");
  });
}

export function renderStage2(container: HTMLElement, payload: Stage2Payload): void {
  container.innerHTML = `
    <h2>Stage 2: Live Network Reconnaissance (Nmap)</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="callout">
      <div><strong>Target Host:</strong> <code>${escapeHtml(payload.targetIp)}</code></div>
      <div><strong>Suggested Command:</strong> <code>${escapeHtml(payload.suggestedCommand)}</code></div>
    </div>
    <p>Once Nmap finds the open port, inspect the HTTP banner served there, decode the Base64 token, and submit it below.</p>
  `;
}

export function renderStage3(
  container: HTMLElement,
  payload: Stage3Payload,
  onPassphraseChange: (phrase: string) => void
): void {
  const cardsHtml = payload.questions
    .map(
      (q, index) => `
      <div class="trivia-card" data-qindex="${index}">
        <div>
          <div class="trivia-question">${index + 1}. ${escapeHtml(q.question)}</div>
          <input
            type="text"
            class="text-input trivia-word"
            data-qindex="${index}"
            placeholder="${escapeHtml(q.placeholder)}"
            aria-label="Answer ${index + 1}"
          />
        </div>
        <div class="trivia-actions">
          <button type="button" class="btn success btn-mark-ok" data-qindex="${index}" title="Mark correct">&#10003;</button>
          <button type="button" class="btn danger btn-mark-no" data-qindex="${index}" title="Mark wrong">&#10005;</button>
        </div>
      </div>`
    )
    .join("");

  container.innerHTML = `
    <h2>Stage 3: Family Trivia Round</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="trivia-grid">${cardsHtml}</div>
  `;

  const wordInputs = Array.from(container.querySelectorAll<HTMLInputElement>(".trivia-word"));
  const syncPassphrase = () => {
    const words = wordInputs.map((el) => el.value.trim().toLowerCase()).filter(Boolean);
    onPassphraseChange(words.join("-"));
  };

  wordInputs.forEach((input) => {
    input.addEventListener("input", syncPassphrase);
  });

  container.querySelectorAll<HTMLButtonElement>(".btn-mark-ok").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = container.querySelector(`.trivia-card[data-qindex="${btn.dataset.qindex}"]`);
      card?.classList.add("marked-correct");
      card?.classList.remove("marked-wrong");
    });
  });

  container.querySelectorAll<HTMLButtonElement>(".btn-mark-no").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = container.querySelector(`.trivia-card[data-qindex="${btn.dataset.qindex}"]`);
      card?.classList.add("marked-wrong");
      card?.classList.remove("marked-correct");
    });
  });
}

export function renderStage4(
  container: HTMLElement,
  payload: Stage4Payload,
  alreadySolved: boolean
): void {
  const filesHtml = payload.files
    .map(
      (f) => `
      <div class="tile">
        <h3>${escapeHtml(f.label)}</h3>
        <p style="color: var(--muted); font-size: 0.95rem;">${escapeHtml(f.description)}</p>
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
    <h2>Stage 4: Integrity Check (The SHA-1 Collision)</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="file-grid">${filesHtml}</div>
    <div class="code-block">sha1sum document-a.pdf document-b.pdf document-c.pdf
sha256sum document-a.pdf document-b.pdf document-c.pdf</div>
    <p>Submit the <strong>first 8 hex characters</strong> of the colliding SHA-1 digest below.</p>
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
      <strong>Stage 4 Debrief — ${escapeHtml(stage4Debrief.debriefTitle)}</strong><br/>
      ${escapeHtml(stage4Debrief.debriefBody)} <em>${escapeHtml(stage4Debrief.vendorQuote)}</em>
    </div>`
    : "";

  container.innerHTML = `
    ${debriefBanner}
    <h2>Stage 5: "Military-Grade" Encryption</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="callout warn"><strong>${escapeHtml(payload.vendorClaim)}</strong></div>
    <div class="code-block">${escapeHtml(payload.hexBlob)}</div>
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
    <p>${escapeHtml(payload.brief)}</p>
    <div class="code-block">${escapeHtml(payload.pemText)}</div>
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
      (s) => `
      <button type="button" class="suspect-btn" data-suspect="${escapeHtml(s.name)}">
        <div class="suspect-name">${escapeHtml(s.name)}</div>
        <div class="suspect-role">${escapeHtml(s.role)}</div>
        <div style="color: var(--muted); font-size: 0.95rem;">Alibi: ${escapeHtml(s.alibi)}</div>
      </button>`
    )
    .join("");

  container.innerHTML = `
    <h2>Stage 7: Unmask the Attacker</h2>
    <p>${escapeHtml(payload.brief)}</p>
    <div class="callout">
      <strong>Observed Origin IP:</strong> <code>${escapeHtml(payload.sourceIpObserved)}</code>
    </div>
    <div class="code-block">${escapeHtml(payload.yaraRule)}</div>
    <h3>Suspect Lineup — Click the True Threat Actor</h3>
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
      <figure style="margin:0;background:#182230;border:1px solid #2a3647;border-radius:12px;overflow:hidden;">
        <img src="${p.dataUrl}" alt="${escapeHtml(p.caption)}" style="width:100%;display:block;" />
        <figcaption style="padding:12px 16px;font-size:16px;color:#eef3f8;">${escapeHtml(p.caption)}</figcaption>
      </figure>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>CASE-2026-KUNTAL — Birthday Case File</title>
</head>
<body style="margin:0;background:#0b0f14;color:#eef3f8;font-family:'Segoe UI',sans-serif;padding:32px;line-height:1.65;">
  <main style="max-width:960px;margin:0 auto;">
    <h1 style="color:#3fb950;font-size:40px;margin-bottom:6px;">${escapeHtml(payload.headline)}</h1>
    <p style="font-size:22px;color:#9fb0c4;margin-top:0;">${escapeHtml(payload.subtitle)}</p>
    <div style="background:#141e2a;border:1px solid #f2cc60;border-radius:14px;padding:24px;white-space:pre-wrap;font-size:19px;">${escapeHtml(payload.ashleyMessage)}</div>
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
      <p style="font-size: 1.35rem; margin: 0;">Attribution confirmed. Use the recovered master password below to unlock Ashley's birthday gift on the rogue server.</p>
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
      <div class="ashley-letter">${escapeHtml(payload.ashleyMessage)}</div>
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
