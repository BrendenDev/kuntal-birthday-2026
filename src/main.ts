import "./styles.css";
import { IDS_ALERT_MESSAGE, initAntiCheeseDefenses, isAdminBypassBait } from "./antiCheese.ts";
import { decryptStage, normalizeKey, type EncryptedBundle } from "./crypto.ts";
import {
  cleanupActiveVisuals,
  maybeRunBootOverlay,
  startSidebarTelemetry,
  startStage0Waveform,
  startStage2Radar,
  triggerAccessDeniedFx,
  triggerUnlockSweep
} from "./cyberVisuals.ts";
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

interface SavedAttempt {
  stage: number;
  key: string;
  isOverride: boolean;
}

interface AuditEntry {
  time: string;
  level: "INFO" | "OK" | "WARN" | "ALERT";
  message: string;
}

interface AppState {
  bundle: EncryptedBundle | null;
  unlocked: Map<number, AnyStagePayload>;
  attempts: Map<number, SavedAttempt>;
  activeStage: number;
  justUnlockedStage: number | null;
  revealedToolkit: Set<number>;
  stageEnteredAt: number;
  errorBanner: string;
  terminalLines: string[];
  auditLog: AuditEntry[];
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

const state: AppState = {
  bundle: null,
  unlocked: new Map(),
  attempts: new Map(),
  activeStage: 0,
  justUnlockedStage: null,
  revealedToolkit: new Set(),
  stageEnteredAt: Date.now(),
  errorBanner: "",
  terminalLines: [],
  auditLog: [
    { time: nowTime(), level: "INFO", message: "SOC War Room initialized; awaiting Stage 0 ACCESS_KEY." }
  ]
};

function pushAudit(level: AuditEntry["level"], message: string): void {
  state.auditLog.push({ time: nowTime(), level, message });
  if (state.auditLog.length > 24) {
    state.auditLog.shift();
  }
}

function pushTerminal(line: string): void {
  state.terminalLines.push(line);
  if (state.terminalLines.length > 8) {
    state.terminalLines.shift();
  }
}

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
    if (state.unlocked.size > 0) {
      pushAudit("OK", `Restored ${state.unlocked.size} cleared stage(s) from session.`);
    }
  } catch {
    // Ignore corrupted session data.
  }
}

function getToolsForStage(stage: number): ToolReference[] {
  if (stage === 0) return [];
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
      <h3 style="margin-top:0;">Host Override: Unlock Stage ${nextStage}</h3>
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
    pushTerminal(`soc> ${rawInput}`);
    pushTerminal("[IDS ALERT] Attempted admin bypass blocked by SOC sensor.");
    pushAudit("ALERT", "IDS triggered: admin_bypass_token ('kuntal_is_cheating') submitted.");
    render(true);
    triggerAccessDeniedFx(document.querySelector(".soc-terminal"));
    return false;
  }

  const record = state.bundle.stages.find((s) => s.stage === targetStage);
  if (!record) return false;

  try {
    const payload = await decryptStage<AnyStagePayload>(record, rawInput, isOverride);
    state.unlocked.set(targetStage, payload);
    state.activeStage = targetStage;
    state.justUnlockedStage = targetStage;
    state.stageEnteredAt = Date.now();
    state.errorBanner = "";
    saveAttempt({ stage: targetStage, key: rawInput, isOverride });
    pushTerminal(`[PBKDF2-SHA256] 150,000 rounds -> [AES-256-GCM] Stage ${targetStage} unlocked.`);
    pushAudit(
      "OK",
      `Stage ${targetStage} (${STAGE_TITLES[targetStage] ?? targetStage}) decrypted${
        isOverride ? " via Host Override" : ""
      }.`
    );
    render();
    return true;
  } catch {
    const hasRtloArtifact =
      targetStage === 2 &&
      (rawInput.toLowerCase().includes("%e2%80%ae") || rawInput.includes("\u202e"));
    if (hasRtloArtifact) {
      state.errorBanner = "Close. Something in that filename isn't a real character.";
      pushTerminal("[HINT] Check for non-printing or encoded control characters in the filename.");
      pushAudit("WARN", "Stage 2 candidate rejected: contains non-printing control sequence.");
    } else {
      state.errorBanner =
        targetStage === 8
          ? `Attribution rejected for "${rawInput}". Check their alibi and the YARA indicators!`
          : "Decryption failed (AES-GCM auth tag mismatch). Double-check your key and try again.";
      pushTerminal(`[ERROR] AES-GCM auth tag mismatch for Stage ${targetStage}.`);
      pushAudit("WARN", `Failed key/attribution attempt for Stage ${targetStage}.`);
    }
    render(true);
    triggerAccessDeniedFx(document.querySelector(".soc-terminal"));
    return false;
  }
}

function handleTerminalCommand(targetStage: number, rawInput: string): void {
  const trimmed = rawInput.trim();
  if (!trimmed) return;

  const lower = trimmed.toLowerCase();
  if (lower === "whoami") {
    pushTerminal(`soc> ${trimmed}`);
    pushTerminal("kuntal (uid=1337, groups=soc,ir,threat-hunting,birthday_vip)");
    pushAudit("INFO", "Shell query: whoami");
    render(true);
    return;
  }
  if (lower === "ls" || lower === "ls -la") {
    pushTerminal(`soc> ${trimmed}`);
    pushTerminal("stages.enc.json   robots.txt   DO_NOT_CHEAT.txt");
    render(true);
    return;
  }
  if (lower === "status") {
    pushTerminal(`soc> ${trimmed}`);
    pushTerminal(`Active: ${STAGE_TITLES[state.activeStage]} | Cleared: ${state.unlocked.size}/8 stages`);
    render(true);
    return;
  }
  if (lower === "clear") {
    state.terminalLines = [];
    render(true);
    return;
  }
  if (lower === "sudo" || lower.startsWith("sudo ")) {
    pushTerminal(`soc> ${trimmed}`);
    pushTerminal("kuntal is not in the sudoers file. This incident has been reported to Leo.");
    pushAudit("WARN", "Unauthorized sudo attempt logged; Leo notified.");
    render(true);
    return;
  }

  pushTerminal(`soc> decrypt --stage ${targetStage} --key ****`);
  void attemptUnlock(targetStage, rawInput, false);
}

function render(focusTerminal = false): void {
  cleanupActiveVisuals();
  const app = document.querySelector<HTMLElement>("#app");
  if (!app) return;

  const isGameNight = state.activeStage === 3;
  const isRecovered = state.activeStage === 8;
  document.body.classList.toggle("theme-gamenight", isGameNight);
  document.body.classList.toggle("theme-recovered", isRecovered);

  const isClosed = state.unlocked.has(8);
  const clearedBlocks = "#".repeat(state.unlocked.size) + "-".repeat(8 - state.unlocked.size);
  const nextStage = state.activeStage + 1;
  const canUnlockNext = state.activeStage < 8 && !state.unlocked.has(nextStage);

  const pillsHtml = STAGE_TITLES.map((title, idx) => {
    const unlocked = idx === 0 || state.unlocked.has(idx);
    const active = idx === state.activeStage;
    const classes = ["step-pill", unlocked ? "unlocked" : "", active ? "active" : ""]
      .filter(Boolean)
      .join(" ");
    const tag = active ? "RUN" : unlocked ? "OK" : "LOCK";
    return `<button type="button" class="${classes}" data-jump-stage="${idx}" ${
      unlocked ? "" : "disabled"
    }><span>${escapeHtml(title)}</span><span class="step-state">[${tag}]</span></button>`;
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
                    <div><strong>${escapeHtml(t.name)}</strong>: <span style="color: var(--muted);">${escapeHtml(t.note)}</span></div>
                    <div class="code-block" style="margin-top: 0.45rem; padding: 0.6rem 0.85rem;">${escapeHtml(t.syntax)}</div>
                  </div>`
                )
                .join("")}</div>`
            : ""
        }
      </div>`
      : "";

  const terminalHistoryHtml = state.terminalLines
    .map((line) => `<div>${escapeHtml(line)}</div>`)
    .join("");

  const unlockPromptHtml =
    canUnlockNext && state.activeStage !== 3 && state.activeStage !== 7
      ? `
      <div class="soc-terminal">
        <div class="terminal-chrome">
          <span>ir-shell | target: Stage ${nextStage} (${escapeHtml(STAGE_TITLES[nextStage] ?? "")})</span>
        </div>
        ${state.terminalLines.length > 0 ? `<div class="terminal-output" id="terminal-output">${terminalHistoryHtml}</div>` : ""}
        <div class="terminal-prompt-row">
          <label class="prompt-prefix" for="stage-key-input">kuntal@soc:~$ unlock --s${nextStage}</label>
          <input
            id="stage-key-input"
            type="text"
            class="key-input"
            autocomplete="off"
            spellcheck="false"
            placeholder="enter Stage ${nextStage} key..."
          />
          <button type="button" class="btn primary" id="btn-unlock-next">Run</button>
        </div>
      </div>`
      : state.activeStage < 8 && state.activeStage !== 3 && state.unlocked.has(nextStage)
        ? `
        <div class="unlock-panel">
          <button type="button" class="btn success" id="btn-goto-next">Proceed to ${escapeHtml(STAGE_TITLES[nextStage] ?? `Stage ${nextStage}`)} &rarr;</button>
        </div>`
        : "";

  const auditHtml = state.auditLog
    .slice(-5)
    .map(
      (entry) =>
        `<div><span>[${escapeHtml(entry.time)}]</span> <span class="audit-tag ${entry.level}">${entry.level}</span> ${escapeHtml(entry.message)}</div>`
    )
    .join("");

  const severityLabel = isClosed
    ? "INCIDENT CLOSED"
    : isGameNight
      ? "GAME NIGHT PAUSE"
      : "SEVERITY: CRITICAL";
  const severityClass = isClosed ? "closed" : "critical";

  app.innerHTML = `
    <div class="shell">
      <header class="soc-header">
        <div class="brand-cluster">
          <span class="status-square ${isClosed ? "closed" : ""}" aria-hidden="true"></span>
          <div>
            <h1 class="brand-title">SOC Incident Console</h1>
            <div class="brand-sub">CASE-2026-KUNTAL | IR WORKBENCH</div>
          </div>
        </div>
        <div class="telemetry-pills">
          <span class="badge ${severityClass}">${severityLabel}</span>
          <span class="badge">${state.unlocked.size}/8 CLEARED</span>
          <span class="badge" id="stage-timer">Stage ${state.activeStage}</span>
          <span class="badge" id="live-clock">${nowTime()}</span>
        </div>
      </header>

      <div class="soc-workspace">
        <aside class="playbook-rail">
          <h2 class="rail-title">IR Playbook</h2>
          <nav class="progress-strip" aria-label="Incident stages">${pillsHtml}</nav>
          <div class="telemetry-widget">
            <div class="telemetry-title">
              <span>PKT STREAM</span>
              <span>${isClosed ? "IDLE" : "LIVE"}</span>
            </div>
            <canvas class="telemetry-canvas" id="sidebar-telemetry" width="215" height="64"></canvas>
            <div class="telemetry-ascii">CHAIN [${clearedBlocks}] ${state.unlocked.size}/8</div>
            <div class="telemetry-meta">
              <span>KDF: PBKDF2-SHA256</span>
              <span>CIPHER: AES-256-GCM</span>
            </div>
          </div>
        </aside>

        <div class="soc-main">
          ${errorHtml}
          <main class="card stage-enter">
            <div id="stage-body"></div>
            ${unlockPromptHtml}
            ${toolkitHtml}
          </main>

          <section class="audit-log" aria-label="SOC event audit log">
            <div class="audit-title">Event Audit Log</div>
            <div class="audit-lines">${auditHtml}</div>
          </section>

          <footer class="footer-bar">
            ${
              state.activeStage < 8 && !state.unlocked.has(nextStage)
                ? `<button type="button" class="btn ghost" id="btn-host-override">Host Override</button>`
                : ""
            }
            <button type="button" class="btn ghost" id="btn-reset-case">Reset Console</button>
          </footer>
        </div>
      </div>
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

  if (!isGameNight) {
    const sidebarCanvas = app.querySelector<HTMLCanvasElement>("#sidebar-telemetry");
    if (sidebarCanvas) {
      startSidebarTelemetry(sidebarCanvas, isClosed);
    }
    if (state.activeStage === 0) {
      const stage0Canvas = app.querySelector<HTMLCanvasElement>("#stage0-waveform");
      if (stage0Canvas) startStage0Waveform(stage0Canvas);
    } else if (state.activeStage === 2) {
      const stage2Canvas = app.querySelector<HTMLCanvasElement>("#stage2-radar");
      if (stage2Canvas) startStage2Radar(stage2Canvas);
    }
  }

  if (state.justUnlockedStage === state.activeStage) {
    state.justUnlockedStage = null;
    triggerUnlockSweep(app.querySelector<HTMLElement>(".card"));
  }

  const keyInput = app.querySelector<HTMLInputElement>("#stage-key-input");
  const unlockBtn = app.querySelector<HTMLButtonElement>("#btn-unlock-next");
  const submitNext = () => {
    handleTerminalCommand(nextStage, keyInput?.value ?? "");
  };
  unlockBtn?.addEventListener("click", submitNext);
  keyInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitNext();
  });
  if (focusTerminal && keyInput) {
    keyInput.focus();
  }

  const termOut = app.querySelector<HTMLElement>("#terminal-output");
  if (termOut) {
    termOut.scrollTop = termOut.scrollHeight;
  }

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
    state.terminalLines = [];
    state.auditLog = [{ time: nowTime(), level: "INFO", message: "Incident console reset." }];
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
    pushAudit("ALERT", state.errorBanner);
  }

  setInterval(() => {
    const clockEl = document.querySelector("#live-clock");
    if (clockEl) {
      clockEl.textContent = nowTime();
    }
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
  if (state.unlocked.size === 0) {
    maybeRunBootOverlay();
  }
}

void boot();
