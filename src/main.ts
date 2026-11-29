import "./styles.css";
import { IDS_ALERT_MESSAGE, initAntiCheeseDefenses, isAdminBypassBait } from "./antiCheese.ts";
import { decryptStage, normalizeKey, type EncryptedBundle } from "./crypto.ts";
import {
  escapeHtml,
  renderStage0Body,
  renderStage1,
  renderStage2,
  renderStage3,
  renderStage4,
  renderStage5,
  renderStage6,
  renderStage7,
  renderStage8
} from "./stageRenderers.ts";
import type {
  AlbumPhoto,
  AnyStagePayload,
  Stage1Payload,
  Stage2Payload,
  Stage3Payload,
  Stage4Payload,
  Stage5Payload,
  Stage6Payload,
  Stage7Payload,
  Stage8Payload,
  ToolReference
} from "./types.ts";

const SESSION_KEY = "kuntal_ir_progress_v1";
const STAGE_TITLES = [
  "0: ALERT",
  "1: TRIAGE",
  "2: RECON",
  "3: VERIFY",
  "4: INTEGRITY",
  "5: CRYPTO",
  "6: TRUST",
  "7: ATTRIBUTION",
  "8: RECOVERY"
];

const STAGE_0_TOOLS: ToolReference[] = [
  {
    name: "John the Ripper",
    syntax: "john --wordlist=rockyou.txt evidence.pcap",
    note: "Runs dictionary cracking against extracted OS password hashes."
  },
  {
    name: "Wireshark / tshark",
    syntax: 'tshark -r evidence.pcap -Y "icmp" -V',
    note: "Inspects packet captures and filters by protocol or ASCII payload."
  },
  {
    name: "traceroute",
    syntax: "traceroute evidence.pcap",
    note: "Maps layer-3 network hops to an active remote destination."
  },
  {
    name: "strings",
    syntax: "strings evidence.pcap | grep -i access_key",
    note: "Extracts printable ASCII text directly from a capture file."
  }
];

interface SavedAttempt {
  stage: number;
  key: string;
  isOverride: boolean;
}

interface AppState {
  bundle: EncryptedBundle | null;
  unlocked: Map<number, AnyStagePayload>;
  attempts: Map<number, SavedAttempt>;
  activeStage: number;
  revealedToolkit: Set<number>;
  stageEnteredAt: number;
  errorBanner: string;
}

const state: AppState = {
  bundle: null,
  unlocked: new Map(),
  attempts: new Map(),
  activeStage: 0,
  revealedToolkit: new Set(),
  stageEnteredAt: Date.now(),
  errorBanner: ""
};

function saveAttempt(attempt: SavedAttempt): void {
  state.attempts.set(attempt.stage, attempt);
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const list: SavedAttempt[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((item) => item.stage !== attempt.stage);
    filtered.push(attempt);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore sessionStorage restrictions.
  }
}

async function restoreSession(bundle: EncryptedBundle): Promise<void> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const list: SavedAttempt[] = JSON.parse(raw);
    list.sort((a, b) => a.stage - b.stage);
    for (const item of list) {
      const rec = bundle.stages.find((s) => s.stage === item.stage);
      if (!rec) continue;
      try {
        const payload = await decryptStage<AnyStagePayload>(rec, item.key, item.isOverride);
        state.unlocked.set(item.stage, payload);
        state.attempts.set(item.stage, item);
        state.activeStage = item.stage;
      } catch {
        break;
      }
    }
  } catch {
    // Ignore corrupted session data.
  }
}

function getToolsForStage(stage: number): ToolReference[] {
  if (stage === 0) return STAGE_0_TOOLS;
  const payload = state.unlocked.get(stage);
  if (payload && "tools" in payload && Array.isArray(payload.tools)) {
    return payload.tools;
  }
  return [];
}

function highestUnlockedStage(): number {
  let maxStage = 0;
  for (const s of state.unlocked.keys()) {
    if (s > maxStage) maxStage = s;
  }
  return maxStage;
}

function openLightbox(photo: AlbumPhoto): void {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-card" style="max-width: 920px; text-align: center;">
      <img class="lightbox-img" src="${photo.dataUrl}" alt="${escapeHtml(photo.caption)}" />
      <p>${escapeHtml(photo.caption)}</p>
      <button type="button" class="btn primary" id="btn-close-lightbox">Close</button>
    </div>
  `;
  const close = () => modal.remove();
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  modal.querySelector("#btn-close-lightbox")?.addEventListener("click", close);
  document.body.appendChild(modal);
}

function openHostOverrideModal(): void {
  const nextStage = Math.min(8, state.activeStage + 1);
  if (nextStage > 8 || state.unlocked.has(nextStage)) return;

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-card">
      <h3 style="margin-top:0;">Host Override — Unlock Stage ${nextStage}</h3>
      <p style="color: var(--muted);">Enter the Host Override Code from <code>host_cheat_sheet.md</code> to bypass a stalled stage without touching client plaintext.</p>
      <div class="unlock-row">
        <input type="password" class="key-input" id="override-input" placeholder="Host Override Code" />
        <button type="button" class="btn primary" id="override-submit">Unlock Stage ${nextStage}</button>
        <button type="button" class="btn" id="override-cancel">Cancel</button>
      </div>
      <div id="override-error" style="color: var(--danger); margin-top: 0.75rem;"></div>
    </div>
  `;

  const close = () => modal.remove();
  modal.querySelector("#override-cancel")?.addEventListener("click", close);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });

  const submit = async () => {
    const input = modal.querySelector<HTMLInputElement>("#override-input")?.value ?? "";
    const errEl = modal.querySelector<HTMLElement>("#override-error");
    const ok = await attemptUnlock(nextStage, input, true);
    if (ok) {
      close();
    } else if (errEl) {
      errEl.textContent = "Invalid Host Override Code.";
    }
  };

  modal.querySelector("#override-submit")?.addEventListener("click", submit);
  modal.querySelector("#override-input")?.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key === "Enter") void submit();
  });

  document.body.appendChild(modal);
  modal.querySelector<HTMLInputElement>("#override-input")?.focus();
}

async function attemptUnlock(
  targetStage: number,
  rawInput: string,
  isOverride = false
): Promise<boolean> {
  if (!state.bundle) return false;
  if (isAdminBypassBait(rawInput)) {
    state.errorBanner = IDS_ALERT_MESSAGE;
    render();
    return false;
  }

  const record = state.bundle.stages.find((s) => s.stage === targetStage);
  if (!record) return false;

  try {
    const payload = await decryptStage<AnyStagePayload>(record, rawInput, isOverride);
    state.unlocked.set(targetStage, payload);
    state.activeStage = targetStage;
    state.stageEnteredAt = Date.now();
    state.errorBanner = "";
    saveAttempt({ stage: targetStage, key: rawInput, isOverride });
    render();
    return true;
  } catch {
    state.errorBanner =
      targetStage === 8
        ? `Attribution rejected for "${rawInput}". Check their alibi and the YARA indicators!`
        : "Decryption failed (AES-GCM auth tag mismatch). Double-check your key and try again.";
    render();
    return false;
  }
}

function render(): void {
  const app = document.querySelector<HTMLElement>("#app");
  if (!app) return;

  const isClosed = state.unlocked.has(8);
  const nextStage = state.activeStage + 1;
  const canUnlockNext = state.activeStage < 8 && !state.unlocked.has(nextStage);

  const pillsHtml = STAGE_TITLES.map((title, idx) => {
    const unlocked = idx === 0 || state.unlocked.has(idx);
    const active = idx === state.activeStage;
    const classes = ["step-pill", unlocked ? "unlocked" : "", active ? "active" : ""]
      .filter(Boolean)
      .join(" ");
    return `<button type="button" class="${classes}" data-jump-stage="${idx}" ${
      unlocked ? "" : "disabled"
    }>${escapeHtml(title)}</button>`;
  }).join("");

  const errorHtml = state.errorBanner
    ? `<div class="callout danger" role="alert"><strong>${escapeHtml(state.errorBanner)}</strong></div>`
    : "";

  const tools = getToolsForStage(state.activeStage);
  const toolkitOpen = state.revealedToolkit.has(state.activeStage);
  const toolkitHtml =
    tools.length > 0
      ? `
      <div class="hints-box">
        <div class="hints-header">
          <strong>Stage ${state.activeStage} Toolkit &amp; Command Reference</strong>
          <button type="button" class="btn ghost" id="btn-toggle-toolkit">
            ${toolkitOpen ? "Hide Toolkit" : "Reveal Tools & Syntax"}
          </button>
        </div>
        ${
          toolkitOpen
            ? `<div class="toolkit-grid">${tools
                .map(
                  (t) => `
                  <div class="tool-item">
                    <div><strong>${escapeHtml(t.name)}</strong> &mdash; <span style="color: var(--muted);">${escapeHtml(t.note)}</span></div>
                    <div class="code-block" style="margin-top: 0.45rem; padding: 0.6rem 0.85rem;">${escapeHtml(t.syntax)}</div>
                  </div>`
                )
                .join("")}</div>`
            : `<p style="margin: 0.45rem 0 0; color: var(--muted); font-size: 0.95rem;">Need a command reference? Reveal the suggested tools for this stage (watch out for decoys).</p>`
        }
      </div>`
      : "";

  const unlockPromptHtml =
    canUnlockNext && state.activeStage !== 3 && state.activeStage !== 7
      ? `
      <div class="unlock-panel">
        <label for="stage-key-input"><strong>Submit Key to Decrypt Stage ${nextStage}:</strong></label>
        <div class="unlock-row">
          <input
            id="stage-key-input"
            type="text"
            class="key-input"
            autocomplete="off"
            spellcheck="false"
            placeholder="Enter Stage ${nextStage} unlock key..."
          />
          <button type="button" class="btn primary" id="btn-unlock-next">Decrypt Stage ${nextStage}</button>
        </div>
      </div>`
      : state.activeStage < 8 && state.activeStage !== 3 && state.unlocked.has(nextStage)
        ? `
        <div class="unlock-panel">
          <button type="button" class="btn success" id="btn-goto-next">Proceed to Stage ${nextStage} &rarr;</button>
        </div>`
        : "";

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <h1 class="brand-title">SOC Incident Console &mdash; CASE-2026-KUNTAL</h1>
        <div class="brand-meta">
          <span class="badge ${isClosed ? "closed" : ""}">${isClosed ? "INCIDENT CLOSED" : "ACTIVE INCIDENT"}</span>
          <span class="badge" id="stage-timer">Stage ${state.activeStage}</span>
        </div>
      </header>
      <nav class="progress-strip" aria-label="Incident stages">${pillsHtml}</nav>
      ${errorHtml}
      <main class="card">
        <div id="stage-body"></div>
        ${unlockPromptHtml}
        ${toolkitHtml}
      </main>
      <footer class="footer-bar">
        <span>Real client-side PBKDF2 + AES-256-GCM stage chaining</span>
        <div style="display:flex;gap:0.5rem;">
          ${
            state.activeStage < 8 && !state.unlocked.has(nextStage)
              ? `<button type="button" class="btn ghost" id="btn-host-override">Host Override</button>`
              : ""
          }
          <button type="button" class="btn ghost" id="btn-reset-case">Reset Console</button>
        </div>
      </footer>
    </div>
  `;

  app.querySelectorAll<HTMLButtonElement>("[data-jump-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.jumpStage);
      if (target === 0 || state.unlocked.has(target)) {
        state.activeStage = target;
        state.errorBanner = "";
        render();
      }
    });
  });

  const body = app.querySelector<HTMLElement>("#stage-body");
  if (body) {
    const s = state.activeStage;
    const payload = state.unlocked.get(s);
    if (s === 0) {
      body.innerHTML = renderStage0Body();
    } else if (s === 1 && payload) {
      renderStage1(body, payload as Stage1Payload);
    } else if (s === 2 && payload) {
      renderStage2(body, payload as Stage2Payload);
    } else if (s === 3 && payload) {
      const stage4AlreadyUnlocked = state.unlocked.has(4);
      renderStage3(body, payload as Stage3Payload, stage4AlreadyUnlocked, () => {
        if (stage4AlreadyUnlocked) {
          state.activeStage = 4;
          state.errorBanner = "";
          render();
          return;
        }
        const stage3Attempt = state.attempts.get(3);
        if (!stage3Attempt) return;
        if (stage3Attempt.isOverride) {
          void attemptUnlock(4, stage3Attempt.key, true);
        } else {
          void attemptUnlock(4, `${normalizeKey(stage3Attempt.key)}::trivia-complete`, false);
        }
      });
    } else if (s === 4 && payload) {
      renderStage4(body, payload as Stage4Payload, state.unlocked.has(5));
    } else if (s === 5 && payload) {
      renderStage5(body, payload as Stage5Payload, state.unlocked.get(4) as Stage4Payload | undefined);
    } else if (s === 6 && payload) {
      renderStage6(body, payload as Stage6Payload);
    } else if (s === 7 && payload) {
      renderStage7(body, payload as Stage7Payload, (suspectName) => {
        void attemptUnlock(8, suspectName, false);
      });
    } else if (s === 8 && payload) {
      renderStage8(body, payload as Stage8Payload, openLightbox);
    }
  }

  const keyInput = app.querySelector<HTMLInputElement>("#stage-key-input");
  const unlockBtn = app.querySelector<HTMLButtonElement>("#btn-unlock-next");
  const submitNext = () => {
    const val = keyInput?.value ?? "";
    void attemptUnlock(nextStage, val, false);
  };
  unlockBtn?.addEventListener("click", submitNext);
  keyInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitNext();
  });

  app.querySelector("#btn-goto-next")?.addEventListener("click", () => {
    state.activeStage = nextStage;
    state.errorBanner = "";
    render();
  });

  app.querySelector("#btn-toggle-toolkit")?.addEventListener("click", () => {
    if (state.revealedToolkit.has(state.activeStage)) {
      state.revealedToolkit.delete(state.activeStage);
    } else {
      state.revealedToolkit.add(state.activeStage);
    }
    render();
  });

  app.querySelector("#btn-host-override")?.addEventListener("click", openHostOverrideModal);

  app.querySelector("#btn-reset-case")?.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    state.unlocked.clear();
    state.attempts.clear();
    state.revealedToolkit.clear();
    state.activeStage = 0;
    state.errorBanner = "";
    state.stageEnteredAt = Date.now();
    render();
  });
}

async function boot(): Promise<void> {
  initAntiCheeseDefenses();

  try {
    const response = await fetch("./data/stages.enc.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} loading encrypted stages`);
    }
    state.bundle = (await response.json()) as EncryptedBundle;
    await restoreSession(state.bundle);
  } catch (err) {
    state.errorBanner =
      err instanceof Error
        ? `Failed to initialize encrypted case bundle: ${err.message}`
        : "Failed to initialize encrypted case bundle.";
  }

  setInterval(() => {
    const s = state.activeStage;
    if (s >= 8 || state.unlocked.has(s + 1)) return;
    const elapsedSec = Math.floor((Date.now() - state.stageEnteredAt) / 1000);
    const timerEl = document.querySelector("#stage-timer");
    if (timerEl) {
      const mins = Math.floor(elapsedSec / 60);
      const secs = String(elapsedSec % 60).padStart(2, "0");
      timerEl.textContent = `Stage ${s} (${mins}:${secs})`;
    }
  }, 1000);

  if (highestUnlockedStage() > state.activeStage) {
    state.activeStage = highestUnlockedStage();
  }
  render();
}

void boot();
