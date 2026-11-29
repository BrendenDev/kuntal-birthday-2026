(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))o(n);new MutationObserver(n=>{for(const a of n)if(a.type==="childList")for(const c of a.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&o(c)}).observe(document,{childList:!0,subtree:!0});function i(n){const a={};return n.integrity&&(a.integrity=n.integrity),n.referrerPolicy&&(a.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?a.credentials="include":n.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function o(n){if(n.ep)return;n.ep=!0;const a=i(n);fetch(n.href,a)}})();const z="kuntal_is_cheating",W="[IDS ALERT] Attempted admin bypass detected. Do the actual forensics, Kuntal.";function V(){console.log("%cNice try, Kuntal. But the keys aren't in the plaintext. Get back to the incident.","color: #00ff00; font-size: 20px; font-weight: bold; background: black; padding: 10px;");try{globalThis.localStorage?.setItem("admin_bypass_token",z)}catch{}}function X(t){return t.trim().toLowerCase()===z}function G(t){return t.trim().toLowerCase().replace(/\s+/g,"-")}function O(t){const e=atob(t),i=new Uint8Array(new ArrayBuffer(e.length));for(let o=0;o<e.length;o+=1)i[o]=e.charCodeAt(o);return i}function K(){if(!globalThis.crypto||!globalThis.crypto.subtle)throw new Error("WebCrypto API (crypto.subtle) is unavailable. Serve this app over https:// or http://localhost (never file://).");return globalThis.crypto.subtle}async function Q(t,e,i,o){const n=K(),a=new TextEncoder,c=await n.importKey("raw",a.encode(t),"PBKDF2",!1,["deriveKey"]);return n.deriveKey({name:"PBKDF2",salt:e,iterations:i,hash:"SHA-256"},c,{name:"AES-GCM",length:256},!1,o)}async function Z(t,e){const i=K(),o=O(t.salt),n=O(t.iv),a=O(t.ciphertext),c=await Q(e,o,t.iterations,["decrypt"]),u=await i.decrypt({name:"AES-GCM",iv:n},c,a),g=new TextDecoder().decode(u);return JSON.parse(g)}async function j(t,e,i=!1){const o=G(e);if(!o)throw new Error("Empty decryption key");const n=i?`${o}::stage${t.stage}`:o,a=i?t.override:t.primary;return Z(a,n)}function P(t){return`<div class="hud-dispatch-strip">${t.map(e=>`
      <div class="hud-cell">
        <div class="hud-cell-label">${r(e.label)}</div>
        <div class="hud-cell-value ${e.tone??""}">${r(e.value)}</div>
      </div>`).join("")}</div>`}function r(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function D(t,e){if(!t)return;const i=t.textContent??"Copy";t.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(e),t.textContent="Copied!",setTimeout(()=>{t.textContent=i},1500)}catch{t.textContent="Copy failed (select text manually)"}})}function ee(){return`
    <h2>Stage 0: The Alert</h2>
    ${P([{label:"Incident ID",value:"CASE-2026-KUNTAL"},{label:"Protected Asset",value:"Brenden's 32nd Gift"},{label:"Segment Status",value:"EXFIL DETECTED",tone:"alert"}])}
    <div class="cyber-visual-frame">
      <canvas id="stage0-waveform" width="680" height="124" aria-label="Live LAN packet waveform"></canvas>
    </div>
    <p>Brenden's 32nd birthday gift was phished off the family staging share and locked inside an encrypted vault on a rogue server on your local network.</p>
    <p>Use this SOC Incident Console as your forensic workbench to trace the rogue server and crack its vault password.</p>
    <p>Enter the recovered <code>ACCESS_KEY</code> below to decrypt Stage 1.</p>
  `}function te(t,e){const i=P([{label:"Attack Vector",value:"SMTP Phishing"},{label:"Target Gateway",value:"Gmail / Headers"},{label:"Triage Status",value:"ACTIVE",tone:"alert"}]);t.innerHTML=`
    <h2>Stage 1: Phishing Triage</h2>
    ${i}
    <div class="cyber-visual-frame">
      ${ge()}
    </div>
    <p>Has a suspicious email landed in your Gmail inbox recently?</p>
    <p>${r(e.objective)}</p>
  `}function se(t,e){const i=P([{label:"Recon Mode",value:"LAN Service Scan"},{label:"Target Scope",value:"High TCP Ports"},{label:"Intel Leak",value:"Base64 Token",tone:"ok"}]);t.innerHTML=`
    <h2>Stage 2: Live Network Reconnaissance</h2>
    ${i}
    <div class="cyber-visual-frame">
      <canvas id="stage2-radar" width="680" height="164" aria-label="Tactical LAN radar sweep"></canvas>
    </div>
    <p>${r(e.brief)}</p>
  `}function ne(t,e,i,o){const n=new Map,a=e.questions.map((f,l)=>`
      <div class="trivia-card" data-qindex="${l}">
        <div class="trivia-question">${l+1}. ${r(f.question)}</div>
        <div class="trivia-actions">
          <button type="button" class="btn success btn-mark-ok" data-qindex="${l}">Yes! &#10003;</button>
          <button type="button" class="btn danger btn-mark-no" data-qindex="${l}">Nope! &#10005;</button>
        </div>
      </div>`).join("");t.innerHTML=`
    <div class="gamenight-banner">
      <div>
        <div style="font-size: 1.45rem; font-weight: 700;">INCIDENT PAUSED: FAMILY GAME NIGHT</div>
        <div style="font-size: 0.98rem;">Put down the terminal for 3 minutes and let the room play.</div>
      </div>
      <span class="gamenight-pill">AUDIENCE ROUND</span>
    </div>
    <h2>Stage 3: Family Trivia</h2>
    <p>${r(e.brief)}</p>
    <div class="trivia-grid">${a}</div>
    <div class="callout" id="trivia-score-banner" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
      <strong id="trivia-score-text">Marked: 0 / ${e.questions.length}</strong>
      <button type="button" class="btn primary" id="btn-trivia-continue" ${i?"":"disabled"}>
        ${i?"Resume Incident (Stage 4) &rarr;":"Confirm All 5 Answers to Resume Incident"}
      </button>
    </div>
  `;const c=t.querySelector("#trivia-score-text"),u=t.querySelector("#btn-trivia-continue"),g=()=>{const f=Array.from(n.values()).filter(Boolean).length;if(c&&(c.textContent=`Marked: ${n.size} / ${e.questions.length} (Correct: ${f})`),u&&!i){const l=n.size===e.questions.length;u.disabled=!l,u.textContent=l?"Lock In Family Score & Continue to Stage 4 →":`Confirm All ${e.questions.length} Answers to Unlock Stage 4`}};t.querySelectorAll(".btn-mark-ok").forEach(f=>{f.addEventListener("click",()=>{const l=Number(f.dataset.qindex);n.set(l,!0);const m=t.querySelector(`.trivia-card[data-qindex="${l}"]`);m?.classList.add("marked-correct"),m?.classList.remove("marked-wrong"),f.classList.add("selected-ok"),m?.querySelector(".btn-mark-no")?.classList.remove("selected-no"),g()})}),t.querySelectorAll(".btn-mark-no").forEach(f=>{f.addEventListener("click",()=>{const l=Number(f.dataset.qindex);n.set(l,!1);const m=t.querySelector(`.trivia-card[data-qindex="${l}"]`);m?.classList.add("marked-wrong"),m?.classList.remove("marked-correct"),f.classList.add("selected-no"),m?.querySelector(".btn-mark-ok")?.classList.remove("selected-ok"),g()})}),u?.addEventListener("click",o)}function ie(t,e,i){const o=e.files.map((a,c)=>`
      <div class="evidence-card">
        <div>
          <div class="evidence-top">
            <span>EXHIBIT 0${c+1}</span>
            <span>PDF // AUDIT</span>
          </div>
          <h3>${r(a.label)}</h3>
          <p style="color: var(--muted); font-size: 0.92rem; margin: 0.35rem 0 0;">${r(a.description)}</p>
        </div>
        <a class="btn primary" href="${r(a.url)}" download="${r(a.filename)}">
          Download ${r(a.filename)}
        </a>
      </div>`).join(""),n=i?`
    <div class="callout success">
      <strong>${r(e.debriefTitle)}</strong><br/>
      ${r(e.debriefBody)}<br/>
      <em>${r(e.vendorQuote)}</em>
    </div>`:"";t.innerHTML=`
    <h2>Stage 4: Integrity Check</h2>
    <div class="cyber-visual-frame">
      ${me(i)}
    </div>
    <p>${r(e.brief)}</p>
    <div class="file-grid">${o}</div>
    <p>Find the two files the vendor flagged, open both on screen to prove them wrong, and submit the <strong>first 8 characters of the second flagged file's SHA-256 hash</strong> below.</p>
    ${n}
  `}function oe(t,e,i){const o=i?`
    <div class="callout success">
      <strong>Stage 4 Debrief: ${r(i.debriefTitle)}</strong><br/>
      ${r(i.debriefBody)} <em>${r(i.vendorQuote)}</em>
    </div>`:"";t.innerHTML=`
    ${o}
    <h2>Stage 5: "Military-Grade" Encryption</h2>
    <p>${r(e.brief)}</p>
    <div class="callout warn"><strong>${r(e.vendorClaim)}</strong></div>
    ${ve(e.hexBlob)}
    <div class="tabs" style="margin-top: 1rem;">
      <button type="button" class="btn primary" id="btn-copy-hex">Copy Hex Payload</button>
      <a class="btn" href="${r(e.binUrl)}" download="stage5-vault.bin">Download stage5-vault.bin</a>
    </div>
  `,D(t.querySelector("#btn-copy-hex"),e.hexBlob)}function ae(t,e){t.innerHTML=`
    <h2>Stage 6: Bad Certificate (PKI Forensics)</h2>
    <div class="cyber-visual-frame">
      ${pe()}
    </div>
    <p>${r(e.brief)}</p>
    ${ye(e.pemText)}
    <div class="tabs" style="margin-top: 1rem;">
      <button type="button" class="btn primary" id="btn-copy-pem">Copy PEM Certificate</button>
      <a class="btn" href="${r(e.pemUrl)}" download="stage6-cert.pem">Download stage6-cert.pem</a>
    </div>
  `,D(t.querySelector("#btn-copy-pem"),e.pemText)}function re(t,e,i){const o=e.suspects.map((n,a)=>`
      <button type="button" class="suspect-btn" data-suspect="${r(n.name)}">
        <div class="suspect-header">
          ${n.photoDataUrl?`<img class="suspect-photo" src="${n.photoDataUrl}" alt="${r(n.name)}" />`:Se(n.id)}
          <div>
            <div class="dossier-tag">SUSPECT #0${a+1}</div>
            <div class="suspect-name">${r(n.name)}</div>
            <div class="suspect-role">${r(n.role)}</div>
          </div>
        </div>
        <div style="color: var(--muted); font-size: 0.92rem;">Alibi: ${r(n.alibi)}</div>
      </button>`).join("");t.innerHTML=`
    <h2>Stage 7: Unmask the Attacker</h2>
    <div class="cyber-visual-frame">
      ${be()}
    </div>
    <p>${r(e.brief)}</p>
    <div class="callout">
      <strong>Observed Origin IP:</strong> <code>${r(e.sourceIpObserved)}</code>
    </div>
    <div class="code-block">${ke(e.yaraRule)}</div>
    <h3>Suspect Lineup: Click the True Threat Actor</h3>
    <div class="suspect-grid">${o}</div>
  `,t.querySelectorAll(".suspect-btn").forEach(n=>{n.addEventListener("click",()=>{const a=n.dataset.suspect??"";i(a)})})}function le(t,e){t.innerHTML=`
    <div class="reveal-hero">
      <h2>VAULT PASSWORD CRACKED!</h2>
      <p style="font-size: 1.35rem; margin: 0;">Attribution confirmed. Use the recovered master password below to unlock Brenden's 32nd birthday gift on the rogue server.</p>
    </div>

    <div class="callout success">
      <div style="margin-bottom: 0.5rem;"><strong>Recovered Vault Master Password:</strong></div>
      <div class="code-block" style="font-size: 1.45rem; color: var(--success); border-color: var(--success);">${r(e.vaultPassword)}</div>
      <div class="tabs" style="margin-top: 1rem; margin-bottom: 0;">
        <button type="button" class="btn primary" id="btn-copy-vault-pw">Copy Vault Password</button>
      </div>
    </div>
  `,D(t.querySelector("#btn-copy-vault-pw"),e.vaultPassword)}const q="kuntal_ir_booted_v1",M=[];function E(){return typeof window<"u"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches}function ce(){for(;M.length>0;){const t=M.pop();t!==void 0&&cancelAnimationFrame(t)}}function de(){if(typeof document>"u"||E())return;try{if(sessionStorage.getItem(q)==="1")return;sessionStorage.setItem(q,"1")}catch{return}const t=document.createElement("div");t.className="boot-overlay",t.setAttribute("role","status"),t.setAttribute("aria-label","SOC Console Boot Sequence"),t.innerHTML=`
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
  `;let e=!1;const i=()=>{e||(e=!0,window.removeEventListener("keydown",i),t.classList.add("boot-exit"),window.setTimeout(()=>t.remove(),280))};t.addEventListener("click",i),window.addEventListener("keydown",i),document.body.appendChild(t),window.setTimeout(i,1180)}function fe(t){if(!t||E())return;t.classList.add("just-unlocked");const e=t.querySelector("#stage-body h2");if(e){const i=e.textContent??"",o="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*";let n=0;const a=14,c=()=>{n+=1;const u=Math.floor(n/a*i.length);let g="";for(let f=0;f<i.length;f+=1){const l=i[f];f<u||l===" "||l===":"?g+=l:g+=o[(f*7+n*3)%o.length]}e.textContent=g,n<a?requestAnimationFrame(c):e.textContent=i};requestAnimationFrame(c)}window.setTimeout(()=>{t.classList.remove("just-unlocked")},700)}function U(t){!t||E()||(t.classList.remove("denied-glitch"),t.offsetWidth,t.classList.add("denied-glitch"),window.setTimeout(()=>{t.classList.remove("denied-glitch")},480))}function ue(t){const e=t.getContext("2d");if(!e)return;const i=t.width,o=t.height,n=o-22,a=Array.from({length:44},(f,l)=>l===20||l===21?{kind:"ICMP",height:l===20?.78:.62}:l>=36?{kind:"UDP",height:.22+l*7%10*.015}:{kind:l%3===0?"DNS":l%2===0?"HTTP":"UDP",height:.24+l*13%11*.024});let c=16;const u=performance.now(),g=f=>{E()||(c=16+(f-u)%7e3/7e3*(i-32)),e.fillStyle="#030709",e.fillRect(0,0,i,o),e.strokeStyle="rgba(34, 255, 136, 0.1)",e.lineWidth=1;for(let y=26;y<n;y+=22)e.beginPath(),e.moveTo(14,y),e.lineTo(i-14,y),e.stroke();e.strokeStyle="rgba(0, 229, 255, 0.25)",e.beginPath(),e.moveTo(14,n),e.lineTo(i-14,n),e.stroke();const m=(i-36)/a.length,A=Math.max(5,m-4);for(let y=0;y<a.length;y+=1){const S=a[y],L=18+y*m,I=S.height*(n-28),b=n-I,k=Math.abs(L-c)<20;S.kind==="ICMP"?e.fillStyle=k?"#ff6680":"#ff3355":S.kind==="DNS"?e.fillStyle=k?"#66f2ff":"rgba(0, 229, 255, 0.55)":S.kind==="HTTP"?e.fillStyle=k?"#66ffaa":"rgba(34, 255, 136, 0.48)":e.fillStyle=k?"#94b8c4":"rgba(122, 163, 168, 0.35)",e.fillRect(L,b,A,I)}E()||(e.strokeStyle="rgba(34, 255, 136, 0.65)",e.lineWidth=1.5,e.beginPath(),e.moveTo(c,24),e.lineTo(c,n),e.stroke()),e.font='600 11px "JetBrains Mono", Consolas, monospace',e.fillStyle="#00e5ff",e.fillText("CAPTURE: evidence.pcap (44 PKTS)",14,17),e.fillStyle="#ff3355",e.fillText("ANOMALY: UNUSUAL BURST",i-175,17),e.fillStyle="#7aa3a8",e.fillText("BASELINE LAN TRAFFIC",14,o-6),e.fillStyle="#ff8fa3",e.fillText("ANOMALOUS PACKET SPIKE",i/2-70,o-6),E()||M.push(requestAnimationFrame(g))};g(u)}function he(t){const e=t.getContext("2d");if(!e)return;const i=t.width,o=t.height,n=i/2,a=o/2,c=Math.min(n,a)-18;let u=0;const g=[{r:.45,a:.9,label:"SVC-01",warn:!1},{r:.68,a:2.3,label:"SVC-02",warn:!1},{r:.82,a:3.7,label:"SVC-03",warn:!1},{r:.58,a:5.1,label:"VAULT?",warn:!0}],f=()=>{u=(u+.025)%(Math.PI*2),e.fillStyle="#030709",e.fillRect(0,0,i,o),e.strokeStyle="rgba(0, 229, 255, 0.2)",e.lineWidth=1,[.33,.66,1].forEach(l=>{e.beginPath(),e.arc(n,a,c*l,0,Math.PI*2),e.stroke()}),e.beginPath(),e.moveTo(n-c,a),e.lineTo(n+c,a),e.moveTo(n,a-c),e.lineTo(n,a+c),e.stroke(),e.fillStyle="rgba(34, 255, 136, 0.14)",e.beginPath(),e.moveTo(n,a),e.arc(n,a,c,u-.45,u),e.closePath(),e.fill(),e.strokeStyle="#22ff88",e.lineWidth=2,e.beginPath(),e.moveTo(n,a),e.lineTo(n+Math.cos(u)*c,a+Math.sin(u)*c),e.stroke(),e.font='600 11px "JetBrains Mono", Consolas, monospace';for(const l of g){const m=n+Math.cos(l.a)*(c*l.r),A=a+Math.sin(l.a)*(c*l.r),S=Math.abs((u-l.a+Math.PI*3)%(Math.PI*2)-Math.PI)<.7?1:.45;e.fillStyle=l.warn?`rgba(255, 51, 85, ${S})`:`rgba(0, 229, 255, ${S})`,e.beginPath(),e.arc(m,A,l.warn?4.5:3.2,0,Math.PI*2),e.fill(),e.fillText(l.label,m+7,A+4)}e.fillStyle="#00e5ff",e.fillText("TARGET SCOPE: LOCAL LAN",12,18),e.fillStyle="#22ff88",e.fillText("STATUS: PROBING",i-125,18),E()||M.push(requestAnimationFrame(f))};f()}function ge(){return`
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
  `}function me(t){const e=t?"#22ff88":"#ffb000";return`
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
      <line x1="424" y1="60" x2="484" y2="60" stroke="${e}" stroke-width="2" />
      <rect x="484" y="34" width="168" height="52" rx="4" fill="#121417" stroke="${e}" stroke-width="1.5" />
      <text x="568" y="57" text-anchor="middle" fill="${e}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${t?"COLLISION PROVEN":"MATCHING HASH?!"}</text>
      <text x="568" y="74" text-anchor="middle" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="10">VERIFY WITH SHA-256</text>
    </svg>
  `}function ve(t){const e=t.trim().split(/\s+/).filter(Boolean),i=[];for(let o=0;o<e.length;o+=16){const n=e.slice(o,o+16),a=o.toString(16).padStart(4,"0"),c=n.join(" ").padEnd(47," "),u=n.map(g=>{const f=Number.parseInt(g,16);return f>=32&&f<=126?String.fromCharCode(f):"."}).join("");i.push(`<div class="hex-row"><span class="hex-off">${a}</span><span class="hex-bytes">${r(c)}</span><span class="hex-ascii">|${r(u)}|</span></div>`)}return`
    <div class="crypto-gauge">
      <div class="gauge-label">CLAIMED CIPHER STRENGTH: <span>AES-4096 TURBO EDITION</span></div>
      <div class="gauge-bar"><div class="gauge-fill"></div></div>
      <div class="gauge-note">ACTUAL ENTROPY SENSOR: SUSPICIOUSLY LOW</div>
    </div>
    <div class="hex-editor" aria-label="Encrypted payload hex dump">
      <div class="hex-header"><span>OFFSET</span><span>HEXADECIMAL BYTES (stage5-vault.bin)</span><span>ASCII</span></div>
      ${i.join("")}
    </div>
  `}function pe(){return`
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
  `}function ye(t){const e=t.trimEnd().split(/\r?\n/);let i=0;return`<div class="pem-viewer" aria-label="PEM Certificate Bundle">${e.map((n,a)=>{const c=String(a+1).padStart(3,"0"),u=n.trim();return u.includes("BEGIN CERTIFICATE")?(i+=1,`<div class="pem-line pem-marker"><span class="pem-num">${c}</span><span>[CERT #0${i}] ${r(u)}</span></div>`):u.includes("END CERTIFICATE")?`<div class="pem-line pem-marker"><span class="pem-num">${c}</span><span>${r(u)}</span></div>`:`<div class="pem-line"><span class="pem-num">${c}</span><span>${r(u)}</span></div>`}).join("")}</div>`}function be(){return`
    <svg class="hud-svg" viewBox="0 0 680 120" role="img" aria-label="Loopback Origin Trace">
      <rect x="2" y="2" width="676" height="116" rx="4" fill="#030709" stroke="#15333a" />
      <circle cx="96" cy="60" r="10" fill="#ff3355" />
      <circle class="svg-pulse-ring" cx="96" cy="60" r="24" fill="none" stroke="#ff3355" stroke-width="1.5" />
      <circle class="svg-pulse-ring" cx="96" cy="60" r="42" fill="none" stroke="#ff3355" stroke-width="1" style="animation-delay: 0.6s;" />
      <text x="165" y="48" fill="#ff3355" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">TRACE LOCK: 127.0.0.1 (::1 LOOPBACK)</text>
      <text x="165" y="70" fill="#00e5ff" font-family="JetBrains Mono, monospace" font-size="12">ORIGIN ASSESSMENT: CALL IS COMING FROM INSIDE THE HOUSE</text>
      <text x="165" y="90" fill="#8aa6b2" font-family="JetBrains Mono, monospace" font-size="11">CORRELATE YARA INDICATORS + ALIBIS BELOW</text>
    </svg>
  `}function Se(t){return t==="leo"?`
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#00e5ff" />
        <polygon points="12,24 14,11 21,18" fill="none" stroke="#22ff88" stroke-width="2" />
        <polygon points="36,24 34,11 27,18" fill="none" stroke="#22ff88" stroke-width="2" />
        <circle cx="24" cy="26" r="10" fill="none" stroke="#22ff88" stroke-width="2" />
        <circle cx="20" cy="25" r="1.5" fill="#ffb000" />
        <circle cx="28" cy="25" r="1.5" fill="#ffb000" />
      </svg>
    `:t==="google-home"?`
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#00e5ff" />
        <rect x="15" y="16" width="18" height="20" rx="5" fill="none" stroke="#00e5ff" stroke-width="2" />
        <circle cx="21" cy="23" r="1.5" fill="#22ff88" />
        <circle cx="27" cy="23" r="1.5" fill="#22ff88" />
        <path d="M18 11 Q24 7 30 11" fill="none" stroke="#ffb000" stroke-width="1.8" />
      </svg>
    `:t==="ca"?`
      <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#ff3355" />
        <circle cx="24" cy="24" r="12" fill="none" stroke="#ffb000" stroke-width="2" />
        <polyline points="20,16 25,23 21,27 27,34" fill="none" stroke="#ff3355" stroke-width="2" />
      </svg>
    `:`
    <svg class="suspect-avatar" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="4" fill="#04080b" stroke="#ff3355" />
      <path d="M14 36 C14 27 34 27 34 36" fill="none" stroke="#22ff88" stroke-width="2" />
      <circle cx="24" cy="20" r="6" fill="none" stroke="#22ff88" stroke-width="2" />
      <line x1="18" y1="20" x2="30" y2="20" stroke="#ff3355" stroke-width="2" />
    </svg>
  `}function ke(t){return r(t).replace(/&quot;([^&]*?)&quot;/g,'<span class="yara-str">&quot;$1&quot;</span>').replace(/\b(rule|meta|strings|condition|any of|and)\b/g,'<span class="yara-kw">$1</span>').replace(/(\$s[0-9*]+)/g,'<span class="yara-var">$1</span>')}const N="kuntal_ir_progress_v1",C=["0: ALERT","1: TRIAGE","2: RECON","3: VERIFY","4: INTEGRITY","5: CRYPTO","6: TRUST","7: ATTRIBUTION","8: RECOVERY"];function $(){return new Date().toTimeString().slice(0,8)}const s={bundle:null,unlocked:new Map,attempts:new Map,activeStage:0,justUnlockedStage:null,revealedToolkit:new Set,stageEnteredAt:Date.now(),errorBanner:"",terminalLines:[],auditLog:[{time:$(),level:"INFO",message:"SOC War Room initialized; awaiting Stage 0 ACCESS_KEY."}]};function w(t,e){s.auditLog.push({time:$(),level:t,message:e}),s.auditLog.length>24&&s.auditLog.shift()}function v(t){s.terminalLines.push(t),s.terminalLines.length>8&&s.terminalLines.shift()}function xe(t){s.attempts.set(t.stage,t);try{const e=sessionStorage.getItem(N),o=(e?JSON.parse(e):[]).filter(n=>n.stage!==t.stage);o.push(t),sessionStorage.setItem(N,JSON.stringify(o))}catch{}}async function we(t){try{const e=sessionStorage.getItem(N);if(!e)return;const i=JSON.parse(e);i.sort((o,n)=>o.stage-n.stage);for(const o of i){const n=t.stages.find(a=>a.stage===o.stage);if(n)try{const a=await j(n,o.key,o.isOverride);s.unlocked.set(o.stage,a),s.attempts.set(o.stage,o),s.activeStage=o.stage}catch{break}}s.unlocked.size>0&&w("OK",`Restored ${s.unlocked.size} cleared stage(s) from session.`)}catch{}}function Te(t){if(t===0)return[];const e=s.unlocked.get(t);return e&&"tools"in e&&Array.isArray(e.tools)?e.tools:[]}function F(){let t=0;for(const e of s.unlocked.keys())e>t&&(t=e);return t}async function R(t,e,i=!1){if(!s.bundle)return!1;if(X(e))return s.errorBanner=W,v(`soc> ${e}`),v("[IDS ALERT] Attempted admin bypass blocked by SOC sensor."),w("ALERT","IDS triggered: admin_bypass_token ('kuntal_is_cheating') submitted."),p(!0),U(document.querySelector(".soc-terminal")),!1;const o=s.bundle.stages.find(n=>n.stage===t);if(!o)return!1;try{const n=await j(o,e,i);return s.unlocked.set(t,n),s.activeStage=t,s.justUnlockedStage=t,s.stageEnteredAt=Date.now(),s.errorBanner="",xe({stage:t,key:e,isOverride:i}),v(`[PBKDF2-SHA256] 150,000 rounds -> [AES-256-GCM] Stage ${t} unlocked.`),w("OK",`Stage ${t} (${C[t]??t}) decrypted${i?" via Host Override":""}.`),p(),!0}catch{return t===2&&(e.toLowerCase().includes("%e2%80%ae")||e.includes("‮"))?(s.errorBanner="Close. Something in that filename isn't a real character.",v("[HINT] Check for non-printing or encoded control characters in the filename."),w("WARN","Stage 2 candidate rejected: contains non-printing control sequence.")):(s.errorBanner=t===8?`Attribution rejected for "${e}". Check their alibi and the YARA indicators!`:"Decryption failed (AES-GCM auth tag mismatch). Double-check your key and try again.",v(`[ERROR] AES-GCM auth tag mismatch for Stage ${t}.`),w("WARN",`Failed key/attribution attempt for Stage ${t}.`)),p(!0),U(document.querySelector(".soc-terminal")),!1}}function Ee(t,e){const i=e.trim();if(!i)return;const o=i.toLowerCase();if(o==="whoami"){v(`soc> ${i}`),v("kuntal (uid=1337, groups=soc,ir,threat-hunting,birthday_vip)"),w("INFO","Shell query: whoami"),p(!0);return}if(o==="ls"||o==="ls -la"){v(`soc> ${i}`),v("stages.enc.json   robots.txt   DO_NOT_CHEAT.txt"),p(!0);return}if(o==="status"){v(`soc> ${i}`),v(`Active: ${C[s.activeStage]} | Cleared: ${s.unlocked.size}/8 stages`),p(!0);return}if(o==="clear"){s.terminalLines=[],p(!0);return}if(o==="sudo"||o.startsWith("sudo ")){v(`soc> ${i}`),v("kuntal is not in the sudoers file. This incident has been reported to Leo."),w("WARN","Unauthorized sudo attempt logged; Leo notified."),p(!0);return}v(`soc> decrypt --stage ${t} --key ****`),R(t,e,!1)}function p(t=!1){ce();const e=document.querySelector("#app");if(!e)return;const i=s.activeStage===3,o=s.activeStage===8;document.body.classList.toggle("theme-gamenight",i),document.body.classList.toggle("theme-recovered",o);const n=s.unlocked.has(8),a=s.activeStage+1,c=s.activeStage<8&&!s.unlocked.has(a),u=C.map((d,h)=>{const x=h===0||s.unlocked.has(h),T=h===s.activeStage,J=["step-pill",x?"unlocked":"",T?"active":""].filter(Boolean).join(" "),_=T?"RUN":x?"OK":"LOCK";return`<button type="button" class="${J}" data-jump-stage="${h}" ${x?"":"disabled"}><span>${r(d)}</span><span class="step-state">[${_}]</span></button>`}).join(""),g=s.errorBanner?`<div class="callout danger" role="alert"><strong>${r(s.errorBanner)}</strong></div>`:"",f=Te(s.activeStage),l=s.revealedToolkit.has(s.activeStage),m=f.length>0?`
      <div class="hints-box">
        <div class="hints-header">
          <strong>Stage ${s.activeStage} Toolkit &amp; Command Reference</strong>
          <button type="button" class="btn ghost" id="btn-toggle-toolkit">
            ${l?"Hide Toolkit":"Reveal Tools & Syntax"}
          </button>
        </div>
        ${l?`<div class="toolkit-grid">${f.map(d=>`
                  <div class="tool-item">
                    <div><strong>${r(d.name)}</strong>: <span style="color: var(--muted);">${r(d.note)}</span></div>
                    <div class="code-block" style="margin-top: 0.45rem; padding: 0.6rem 0.85rem;">${r(d.syntax)}</div>
                  </div>`).join("")}</div>`:""}
      </div>`:"",A=s.terminalLines.map(d=>`<div>${r(d)}</div>`).join(""),y=c&&s.activeStage!==3&&s.activeStage!==7?`
      <div class="soc-terminal">
        <div class="terminal-chrome">
          <span>ir-shell | target: Stage ${a} (${r(C[a]??"")})</span>
        </div>
        ${s.terminalLines.length>0?`<div class="terminal-output" id="terminal-output">${A}</div>`:""}
        <div class="terminal-prompt-row">
          <label class="prompt-prefix" for="stage-key-input">kuntal@soc:~$ unlock --s${a}</label>
          <input
            id="stage-key-input"
            type="text"
            class="key-input"
            autocomplete="off"
            spellcheck="false"
            placeholder="enter Stage ${a} key..."
          />
          <button type="button" class="btn primary" id="btn-unlock-next">Run</button>
        </div>
      </div>`:s.activeStage<8&&s.activeStage!==3&&s.unlocked.has(a)?`
        <div class="unlock-panel">
          <button type="button" class="btn success" id="btn-goto-next">Proceed to ${r(C[a]??`Stage ${a}`)} &rarr;</button>
        </div>`:"",S=s.auditLog.slice(-5).map(d=>`<div><span>[${r(d.time)}]</span> <span class="audit-tag ${d.level}">${d.level}</span> ${r(d.message)}</div>`).join(""),L=n?"INCIDENT CLOSED":i?"GAME NIGHT PAUSE":"SEVERITY: CRITICAL",I=n?"closed":"critical";e.innerHTML=`
    <div class="shell">
      <header class="soc-header">
        <div class="brand-cluster">
          <span class="status-square ${n?"closed":""}" aria-hidden="true"></span>
          <div>
            <h1 class="brand-title">SOC Incident Console</h1>
            <div class="brand-sub">CASE-2026-KUNTAL | IR WORKBENCH</div>
          </div>
        </div>
        <div class="telemetry-pills">
          <span class="badge ${I}">${L}</span>
          <span class="badge">${s.unlocked.size}/8 CLEARED</span>
          <span class="badge" id="stage-timer">Stage ${s.activeStage}</span>
          <span class="badge" id="live-clock">${$()}</span>
        </div>
      </header>

      <div class="soc-workspace">
        <aside class="playbook-rail">
          <h2 class="rail-title">IR Playbook</h2>
          <nav class="progress-strip" aria-label="Incident stages">${u}</nav>
        </aside>

        <div class="soc-main">
          ${g}
          <main class="card stage-enter">
            <div id="stage-body"></div>
            ${y}
            ${m}
          </main>

          <section class="audit-log" aria-label="SOC event audit log">
            <div class="audit-title">Event Audit Log</div>
            <div class="audit-lines">${S}</div>
          </section>

          <footer class="footer-bar">
            <button type="button" class="btn ghost" id="btn-reset-case">Reset Console</button>
          </footer>
        </div>
      </div>
    </div>
  `,e.querySelectorAll("[data-jump-stage]").forEach(d=>{d.addEventListener("click",()=>{const h=Number(d.dataset.jumpStage);(h===0||s.unlocked.has(h))&&(s.activeStage=h,s.errorBanner="",p())})});const b=e.querySelector("#stage-body");if(b){const d=s.activeStage,h=s.unlocked.get(d);if(d===0)b.innerHTML=ee();else if(d===1&&h)te(b,h);else if(d===2&&h)se(b,h);else if(d===3&&h){const x=s.unlocked.has(4);ne(b,h,x,()=>{if(x){s.activeStage=4,s.errorBanner="",p();return}const T=s.attempts.get(3);T&&(T.isOverride?R(4,T.key,!0):R(4,`${G(T.key)}::trivia-complete`,!1))})}else d===4&&h?ie(b,h,s.unlocked.has(5)):d===5&&h?oe(b,h,s.unlocked.get(4)):d===6&&h?ae(b,h):d===7&&h?re(b,h,x=>{R(8,x,!1)}):d===8&&h&&le(b,h)}if(!i){if(s.activeStage===0){const d=e.querySelector("#stage0-waveform");d&&ue(d)}else if(s.activeStage===2){const d=e.querySelector("#stage2-radar");d&&he(d)}}s.justUnlockedStage===s.activeStage&&(s.justUnlockedStage=null,fe(e.querySelector(".card")));const k=e.querySelector("#stage-key-input"),Y=e.querySelector("#btn-unlock-next"),H=()=>{Ee(a,k?.value??"")};Y?.addEventListener("click",H),k?.addEventListener("keydown",d=>{d.key==="Enter"&&H()}),t&&k&&k.focus();const B=e.querySelector("#terminal-output");B&&(B.scrollTop=B.scrollHeight),e.querySelector("#btn-goto-next")?.addEventListener("click",()=>{s.activeStage=a,s.errorBanner="",p()}),e.querySelector("#btn-toggle-toolkit")?.addEventListener("click",()=>{s.revealedToolkit.has(s.activeStage)?s.revealedToolkit.delete(s.activeStage):s.revealedToolkit.add(s.activeStage),p()}),e.querySelector("#btn-reset-case")?.addEventListener("click",()=>{sessionStorage.removeItem(N),s.unlocked.clear(),s.attempts.clear(),s.revealedToolkit.clear(),s.activeStage=0,s.errorBanner="",s.stageEnteredAt=Date.now(),s.terminalLines=[],s.auditLog=[{time:$(),level:"INFO",message:"Incident console reset."}],p()})}async function Ae(){V();try{const t=await fetch("./data/stages.enc.json",{cache:"no-store"});if(!t.ok)throw new Error(`HTTP ${t.status} loading encrypted stages`);s.bundle=await t.json(),await we(s.bundle)}catch(t){s.errorBanner=t instanceof Error?`Failed to initialize encrypted case bundle: ${t.message}`:"Failed to initialize encrypted case bundle.",w("ALERT",s.errorBanner)}setInterval(()=>{const t=document.querySelector("#live-clock");t&&(t.textContent=$());const e=s.activeStage;if(e>=8||s.unlocked.has(e+1))return;const i=Math.floor((Date.now()-s.stageEnteredAt)/1e3),o=document.querySelector("#stage-timer");if(o){const n=Math.floor(i/60),a=String(i%60).padStart(2,"0");o.textContent=`Stage ${e} (${n}:${a})`}},1e3),F()>s.activeStage&&(s.activeStage=F()),p(),s.unlocked.size===0&&de()}Ae();
