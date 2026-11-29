"""Generate Stage 2 Dummy Laptop encrypted vault server (server.py, vault.enc.json, README.md)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from pathlib import Path

from config_loader import ROOT_DIR, load_host_config

ITERATIONS = 150_000

SUPPORTED_IMAGE_MIMES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


def format_ordinal(raw: object) -> str:
    text = str(raw or "").strip()
    if not text.isdigit():
        return ""
    num = int(text)
    if 11 <= (num % 100) <= 13:
        return f"{num}th"
    return f"{num}" + {1: "st", 2: "nd", 3: "rd"}.get(num % 10, "th")


def normalize_key(raw: str) -> str:
    return re.sub(r"\s+", "-", raw.strip().lower())


def load_gift_message(cfg: dict) -> str:
    for name in ("gift_message.md", "ashley_message.md"):
        msg_path = ROOT_DIR / "private-assets" / name
        if msg_path.exists():
            return msg_path.read_text(encoding="utf-8").strip()
    return str(cfg.get("giftMessage") or cfg.get("ashleyMessage") or "").strip()


def make_placeholder_svg_data_url(title: str, subtitle: str, accent: str) -> str:
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141b24"/>
      <stop offset="100%" stop-color="#1e2a38"/>
    </linearGradient>
  </defs>
  <rect width="960" height="640" rx="24" fill="url(#bg)"/>
  <rect x="28" y="28" width="904" height="584" rx="16" fill="none" stroke="{accent}" stroke-width="3" stroke-dasharray="10 8"/>
  <text x="480" y="280" text-anchor="middle" fill="#e6edf3" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="700">{title}</text>
  <text x="480" y="340" text-anchor="middle" fill="#9fb0c4" font-family="Segoe UI, Arial, sans-serif" font-size="24">{subtitle}</text>
  <text x="480" y="420" text-anchor="middle" fill="{accent}" font-family="Consolas, monospace" font-size="18">[HOST: Drop real photos into private-assets/photos/ before final build]</text>
</svg>"""
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode("ascii")


def load_album_photos(cfg: dict) -> list[dict[str, str]]:
    photos_dir = ROOT_DIR / "private-assets" / "photos"
    if photos_dir.exists():
        files = sorted(
            f for f in photos_dir.iterdir()
            if f.is_file() and f.suffix.lower() in SUPPORTED_IMAGE_MIMES
        )
        if files:
            result = []
            for file in files:
                mime = SUPPORTED_IMAGE_MIMES[file.suffix.lower()]
                caption = re.sub(r"^\d+\s*", "", re.sub(r"[-_]+", " ", file.stem)).strip()
                result.append(
                    {
                        "caption": caption or "Birthday Memory",
                        "dataUrl": f"data:{mime};base64,{base64.b64encode(file.read_bytes()).decode('ascii')}",
                    }
                )
            return result

    second_pup = cfg.get("secondPupName", "[Second Pup]")
    return [
        {
            "caption": "Placeholder Photo 1: Birthday Memories",
            "dataUrl": make_placeholder_svg_data_url(
                "Photo Slot 01: Birthday Memories",
                "Add JPG/PNG/WebP photos to private-assets/photos/",
                "#38bdf8",
            ),
        },
        {
            "caption": f"Placeholder Photo 2: Aria, Leo, Teddy & {second_pup}",
            "dataUrl": make_placeholder_svg_data_url(
                "Photo Slot 02: The Pet Crew",
                f"Aria, Leo, Teddy & {second_pup}",
                "#10b981",
            ),
        },
        {
            "caption": "Placeholder Photo 3: Adventures & Memories",
            "dataUrl": make_placeholder_svg_data_url(
                "Photo Slot 03: Birthday Highlights",
                "Locked inside the Dummy Server Vault",
                "#f59e0b",
            ),
        },
    ]


def keystream_sha256_ctr(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = []
    counter = 0
    produced = 0
    while produced < length:
        blocks.append(hashlib.sha256(enc_key + nonce + counter.to_bytes(8, "big")).digest())
        counter += 1
        produced += 32
    return b"".join(blocks)[:length]


def encrypt_vault(payload: dict, password: str) -> dict:
    salt = os.urandom(16)
    nonce = os.urandom(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        normalize_key(password).encode("utf-8"),
        salt,
        ITERATIONS,
        dklen=64,
    )
    enc_key, mac_key = dk[:32], dk[32:]
    plaintext = json.dumps(payload).encode("utf-8")
    stream = keystream_sha256_ctr(enc_key, nonce, len(plaintext))
    ciphertext = bytes(a ^ b for a, b in zip(plaintext, stream))
    tag = hmac.new(mac_key, salt + nonce + ciphertext, hashlib.sha256).digest()
    return {
        "kdf": "PBKDF2-HMAC-SHA256",
        "iterations": ITERATIONS,
        "salt": base64.b64encode(salt).decode("ascii"),
        "nonce": base64.b64encode(nonce).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext).decode("ascii"),
        "tag": base64.b64encode(tag).decode("ascii"),
    }


def decrypt_vault(envelope: dict, password: str) -> dict:
    salt = base64.b64decode(envelope["salt"])
    nonce = base64.b64decode(envelope["nonce"])
    ciphertext = base64.b64decode(envelope["ciphertext"])
    tag = base64.b64decode(envelope["tag"])
    iterations = int(envelope["iterations"])

    dk = hashlib.pbkdf2_hmac(
        "sha256",
        normalize_key(password).encode("utf-8"),
        salt,
        iterations,
        dklen=64,
    )
    enc_key, mac_key = dk[:32], dk[32:]
    expected_tag = hmac.new(mac_key, salt + nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise ValueError("HMAC verification failed")
    stream = keystream_sha256_ctr(enc_key, nonce, len(ciphertext))
    plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream))
    return json.loads(plaintext.decode("utf-8"))


def build_server_script(port: int, k3_b64: str, age_ordinal: str = "") -> str:
    age_label = f"{age_ordinal} " if age_ordinal else ""
    return f'''"""Stage 2 & Stage 8 Dummy Attack Vault Server (stdlib only, zero pip deps)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = {port}
K3_B64 = "{k3_b64}"
VAULT_PATH = Path(__file__).resolve().parent / "vault.enc.json"


def normalize_key(raw: str) -> str:
    return re.sub(r"\\s+", "-", raw.strip().lower())


def keystream_sha256_ctr(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = []
    counter = 0
    produced = 0
    while produced < length:
        blocks.append(hashlib.sha256(enc_key + nonce + counter.to_bytes(8, "big")).digest())
        counter += 1
        produced += 32
    return b"".join(blocks)[:length]


def decrypt_vault(envelope: dict, password: str) -> dict:
    salt = base64.b64decode(envelope["salt"])
    nonce = base64.b64decode(envelope["nonce"])
    ciphertext = base64.b64decode(envelope["ciphertext"])
    tag = base64.b64decode(envelope["tag"])
    iterations = int(envelope["iterations"])

    dk = hashlib.pbkdf2_hmac(
        "sha256",
        normalize_key(password).encode("utf-8"),
        salt,
        iterations,
        dklen=64,
    )
    enc_key, mac_key = dk[:32], dk[32:]
    expected_tag = hmac.new(mac_key, salt + nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise ValueError("Invalid vault password")
    stream = keystream_sha256_ctr(enc_key, nonce, len(ciphertext))
    plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream))
    return json.loads(plaintext.decode("utf-8"))


INDEX_HTML = r"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ROGUE C2 LOCKER | PORT {port}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap"
    rel="stylesheet"
  />
  <style>
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      min-height: 100vh;
      background-color: #0c090a;
      color: #e8edf4;
      font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
      font-size: 20px;
      line-height: 1.55;
      padding: 2rem;
      -webkit-font-smoothing: antialiased;
      transition: background-color 0.5s ease;
    }}
    code, pre {{ font-family: "JetBrains Mono", Consolas, "Courier New", monospace; }}
    .wrap {{ max-width: 1040px; margin: 0 auto; }}
    .status-strip {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      background: #160c0e;
      border: 1px solid #7f1d1d;
      border-radius: 5px;
      padding: 0.75rem 1.2rem;
      margin-bottom: 1.15rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
      color: #fca5a5;
    }}
    .status-strip.unlocked {{
      background: #0d1e18;
      border-color: #065f46;
      color: #6ee7b7;
    }}
    .status-square {{
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 2px;
      background: #ef4444;
      margin-right: 0.55rem;
    }}
    .box {{
      border: 1px solid #7f1d1d;
      border-radius: 6px;
      padding: 1.85rem;
      background: #130b0d;
      transition: background-color 0.45s ease, border-color 0.45s ease;
    }}
    .box.unlocked {{
      border-color: #065f46;
      background: #101319;
    }}
    .banner {{ color: #f87171; font-size: 0.9rem; overflow-x: auto; margin-top: 0; }}
    .token-box {{
      background: #080506;
      border: 1px solid #252d3b;
      border-left: 3px solid #38bdf8;
      color: #38bdf8;
      padding: 0.95rem 1.15rem;
      border-radius: 4px;
      font-size: 1.15rem;
      word-break: break-all;
      margin: 0.75rem 0 1.25rem;
    }}
    .unlock-row {{ display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.75rem; }}
    input[type="text"], input[type="password"] {{
      flex: 1 1 320px;
      background: #080506;
      color: #e8edf4;
      border: 1px solid #5c1a1e;
      border-radius: 4px;
      padding: 0.75rem 0.95rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 1.05rem;
    }}
    button {{
      border: 1px solid #ef4444;
      background: #dc2626;
      color: #ffffff;
      font-family: "IBM Plex Sans", system-ui, sans-serif;
      font-weight: 600;
      font-size: 1rem;
      padding: 0.75rem 1.3rem;
      border-radius: 5px;
      cursor: pointer;
    }}
    button.success {{ background: #059669; border-color: #10b981; }}
    .alert {{
      margin-top: 1rem;
      padding: 0.9rem 1.1rem;
      border-radius: 4px;
      border: 1px solid #7f1d1d;
      border-left: 3px solid #ef4444;
      background: #1d1012;
      color: #fecaca;
    }}
    .letter {{
      background: #161b24;
      border: 1px solid #252d3b;
      border-left: 3px solid #f59e0b;
      border-radius: 5px;
      padding: 1.65rem 1.85rem;
      white-space: pre-wrap;
      font-size: 1.18rem;
      line-height: 1.75;
      margin: 1.5rem 0;
    }}
    .gallery {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
      gap: 1.15rem;
      margin: 1.5rem 0;
    }}
    .photo-card {{
      background: #161b24;
      border: 1px solid #252d3b;
      border-radius: 5px;
      overflow: hidden;
      cursor: pointer;
    }}
    .photo-card img {{ width: 100%; height: 230px; object-fit: cover; display: block; }}
    .photo-caption {{ padding: 0.8rem 1rem; font-size: 0.98rem; }}
    .summary {{
      background: #07090d;
      border: 1px solid #252d3b;
      border-radius: 5px;
      padding: 1rem 1.2rem;
      color: #8b97a8;
      white-space: pre-wrap;
      font-size: 0.92rem;
    }}
  </style>
</head>
<body>
  <main class="wrap">
    <div class="status-strip" id="c2-strip">
      <span><span class="status-square"></span>ROGUE C2 LOCKER | STAGING NODE: {port}</span>
      <span>CRYPTO: PBKDF2-SHA256 + HMAC</span>
    </div>
    <section class="box" id="vault-box">
      <div id="locked-view">
<pre class="banner">
 _   _    _    ____ _  _______ ____  __  __    _    _   _
| | | |  / \\  / ___| |/ / ____|  _ \\|  \\/  |  / \\  | \\ | |
| |_| | / _ \\| |   | ' /|  _| | |_) | |\\/| | / _ \\ |  \\| |
|  _  |/ ___ \\ |___| . \\| |___|  _ <| |  | |/ ___ \\| |\\  |
|_| |_/_/   \\_\\____|_|\\_\\_____|_| \\_\\_|  |_/_/   \\_\\_| \\_|
      EXFILTRATED BIRTHDAY GIFT LOCKER | PORT {port}
</pre>
        <h1 style="color:#fca5a5; margin-bottom:0.4rem;">STATUS: LOCKED (Brenden's {age_label}Birthday Gift Archive)</h1>
        <p style="color:#d6b4b8; margin-top:0;">
          The stolen gift archive and birthday message are sealed inside <code>vault.enc.json</code>.
        </p>

        <div style="border-top:1px solid #5c1a1e; padding-top:1rem; margin-top:1.25rem;">
          <strong>[DEBUG_TRACE] SLOPPY ATTACKER BASE64 LEAK:</strong>
          <div class="token-box" id="stage3-b64">{k3_b64}</div>
        </div>

        <div style="border-top:1px solid #5c1a1e; padding-top:1.25rem; margin-top:1.25rem;">
          <label for="vault-pw"><strong>locker@rogue-node:~$ unlock --password</strong></label>
          <div class="unlock-row">
            <input id="vault-pw" type="text" autocomplete="off" spellcheck="false" placeholder="Enter cracked vault master password..." />
            <button id="unlock-btn" type="button">Decrypt Vault</button>
          </div>
          <div id="vault-error" class="alert" hidden></div>
        </div>
      </div>

      <div id="unlocked-view" hidden></div>
    </section>
  </main>

  <script>
    function esc(text) {{
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }}

    function saveCaseFile(vault) {{
      const photosMarkup = vault.photos.map((p) =>
        `<figure style="margin:0;background:#182230;border:1px solid #2a3647;border-radius:12px;overflow:hidden;">` +
        `<img src="${{p.dataUrl}}" alt="${{esc(p.caption)}}" style="width:100%;display:block;" />` +
        `<figcaption style="padding:12px 16px;font-size:16px;color:#eef3f8;">${{esc(p.caption)}}</figcaption></figure>`
      ).join("\\n");
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>CASE-2026-KUNTAL</title></head>` +
        `<body style="margin:0;background:#0b0f14;color:#eef3f8;font-family:'Segoe UI',sans-serif;padding:32px;line-height:1.65;">` +
        `<main style="max-width:960px;margin:0 auto;">` +
        `<h1 style="color:#3fb950;font-size:40px;margin-bottom:6px;">${{esc(vault.headline)}}</h1>` +
        `<p style="font-size:22px;color:#9fb0c4;margin-top:0;">${{esc(vault.subtitle)}}</p>` +
        `<div style="background:#141e2a;border:1px solid #f2cc60;border-radius:14px;padding:24px;white-space:pre-wrap;font-size:19px;">${{esc(vault.giftMessage)}}</div>` +
        `<h2 style="margin-top:32px;">Recovered Birthday Album</h2>` +
        `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px;">${{photosMarkup}}</div>` +
        `<pre style="margin-top:32px;background:#070b10;padding:16px;border-radius:10px;color:#9fb0c4;white-space:pre-wrap;">${{esc(vault.caseSummary)}}</pre>` +
        `</main></body></html>`;
      const blob = new Blob([html], {{ type: "text/html;charset=utf-8" }});
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Kuntal_Birthday_Case_File.html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }}

    function openLightbox(photo) {{
      const bg = document.createElement("div");
      bg.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.82);display:grid;place-items:center;padding:1.5rem;z-index:99;";
      bg.innerHTML = `<div style="max-width:920px;width:100%;background:#121923;border:2px solid #2a3647;border-radius:16px;padding:1.5rem;text-align:center;">` +
        `<img src="${{photo.dataUrl}}" alt="${{esc(photo.caption)}}" style="max-width:100%;max-height:75vh;border-radius:10px;display:block;margin:0 auto 1rem;" />` +
        `<p>${{esc(photo.caption)}}</p><button type="button" id="lb-close">Close</button></div>`;
      bg.addEventListener("click", (ev) => {{ if (ev.target === bg) bg.remove(); }});
      bg.querySelector("#lb-close").addEventListener("click", () => bg.remove());
      document.body.appendChild(bg);
    }}

    async function unlockVault() {{
      const pw = document.getElementById("vault-pw").value;
      const err = document.getElementById("vault-error");
      if (pw.trim().toLowerCase() === "kuntal_is_cheating") {{
        err.textContent = "[IDS ALERT] Attempted admin bypass detected. Do the actual forensics, Kuntal.";
        err.hidden = false;
        return;
      }}
      err.hidden = true;
      const res = await fetch("/api/unlock", {{
        method: "POST",
        headers: {{ "Content-Type": "application/json" }},
        body: JSON.stringify({{ password: pw }})
      }});
      const data = await res.json();
      if (!res.ok || !data.ok) {{
        err.textContent = data.error || "Invalid vault password.";
        err.hidden = false;
        return;
      }}
      const vault = data.vault;
      const strip = document.getElementById("c2-strip");
      if (strip) {{
        strip.classList.add("unlocked");
        strip.innerHTML = `<span>LOCKER DECRYPTED // PORT {port}</span><span>STATUS: INCIDENT CLOSED</span>`;
      }}
      document.getElementById("vault-box").classList.add("unlocked");
      document.getElementById("locked-view").hidden = true;
      const unlocked = document.getElementById("unlocked-view");
      unlocked.hidden = false;
      unlocked.innerHTML =
        `<div style="text-align:center;border-bottom:2px solid rgba(63,185,80,0.35);padding-bottom:1.25rem;">` +
        `<h1 style="color:#3fb950;font-size:2.75rem;margin:0 0 0.35rem;">${{esc(vault.headline)}}</h1>` +
        `<p style="font-size:1.5rem;margin:0;">${{esc(vault.subtitle)}}</p></div>` +
        `<div class="letter">${{esc(vault.giftMessage)}}</div>` +
        `<div class="gallery">${{vault.photos.map((p, i) =>
          `<div class="photo-card" data-idx="${{i}}"><img src="${{p.dataUrl}}" alt="${{esc(p.caption)}}" /><div class="photo-caption">${{esc(p.caption)}}</div></div>`
        ).join("")}}</div>` +
        `<div style="margin-bottom:1rem;"><button type="button" class="success" id="btn-save-case">Save case file</button></div>` +
        `<pre class="summary">${{esc(vault.caseSummary)}}</pre>`;

      unlocked.querySelectorAll(".photo-card").forEach((el) => {{
        el.addEventListener("click", () => openLightbox(vault.photos[Number(el.dataset.idx)]));
      }});
      document.getElementById("btn-save-case").addEventListener("click", () => saveCaseFile(vault));
    }}

    document.getElementById("unlock-btn").addEventListener("click", unlockVault);
    document.getElementById("vault-pw").addEventListener("keydown", (ev) => {{
      if (ev.key === "Enter") unlockVault();
    }});
  </script>
</body>
</html>
"""


class VaultHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path.split("?", 1)[0] in ("/", "/index.html"):
            body = INDEX_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self) -> None:
        if self.path != "/api/unlock":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(length)
        try:
            data = json.loads(raw_body.decode("utf-8"))
            password = str(data.get("password", ""))
            envelope = json.loads(VAULT_PATH.read_text(encoding="utf-8"))
            vault = decrypt_vault(envelope, password)
            payload = json.dumps({{"ok": True, "vault": vault}}).encode("utf-8")
            self.send_response(200)
        except Exception:
            payload = json.dumps({{"ok": False, "error": "Invalid vault password. Keep cracking!"}}).encode("utf-8")
            self.send_response(403)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format: str, *args: object) -> None:
        print(f"[vault-server] {{self.address_string()}} - {{format % args}}")


DECOY_PORTS: dict[int, tuple[str, str, str]] = {{
    8080: (
        "GoogleHome-Cast-Proxy/3.14",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#0b0f14;color:#eef3f8;font-family:monospace;padding:2rem;'>"
        "<h2>Google Home Cast Proxy // Port 8080</h2>"
        "<p>Now playing: <em>Rain Sounds (8 Hours)</em>. Definitely NOT a birthday vault.</p>"
        "<p>Try scanning higher ports, Kuntal.</p></body></html>",
    ),
    30080: (
        "Hackerman-Pro-Shareware/1.0",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#0b0f14;color:#39ff14;font-family:monospace;padding:2rem;'>"
        "<h2>Hackerman Pro v1.0 (Unregistered Shareware)</h2>"
        "<p>Trial expired 400 days ago. Debug token:</p>"
        "<pre style='color:#58a6ff;font-size:1.2rem;'>SGFoYSwgd3JvbmcgcG9ydC4gS2VlcCBzY2FubmluZyE=</pre>"
        "</body></html>",
    ),
    31000: (
        "SmartDoorbellOS/2.1",
        "application/json; charset=utf-8",
        '{{"device":"front_porch_doorbell","motion_alert":"squirrel_detected","tls_private_key":4,"vault_hosted_here":false}}',
    ),
}}


def make_decoy_handler(server_banner: str, content_type: str, body: str):
    class DecoyHandler(BaseHTTPRequestHandler):
        server_version = server_banner
        sys_version = ""

        def do_GET(self) -> None:
            raw = body.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def log_message(self, format: str, *args: object) -> None:
            print(f"[decoy:{{server_banner}}] {{self.address_string()}} - {{format % args}}")

    return DecoyHandler


if __name__ == "__main__":
    for dport, (banner, ctype, dbody) in DECOY_PORTS.items():
        if dport == PORT:
            continue
        try:
            srv = ThreadingHTTPServer(("0.0.0.0", dport), make_decoy_handler(banner, ctype, dbody))
            threading.Thread(target=srv.serve_forever, daemon=True).start()
            print(f"[decoy-server] Listening on http://0.0.0.0:{{dport}} ({{banner}})")
        except OSError as exc:
            print(f"[decoy-server] Skipping decoy port {{dport}}: {{exc}}")

    print(f"[vault-server] Listening on http://0.0.0.0:{{PORT}} (serving locked vault)")
    ThreadingHTTPServer(("0.0.0.0", PORT), VaultHandler).serve_forever()
'''


def main() -> None:
    cfg, cfg_path = load_host_config()
    ip = cfg["dummyLaptopIp"]
    port = int(cfg.get("dummyLaptopPort", 31337))
    k3 = cfg["keys"]["k3"]
    k3_b64 = base64.b64encode(k3.encode("utf-8")).decode("ascii")
    vault_password = cfg["vaultPassword"]
    age_ordinal = format_ordinal(cfg.get("kuntalAge", ""))
    subtitle = f"Happy {age_ordinal} Birthday, Kuntal!" if age_ordinal else "Happy Birthday, Kuntal!"

    out_dir = ROOT_DIR / "dummy-server"
    out_dir.mkdir(parents=True, exist_ok=True)

    vault_payload = {
        "headline": "INCIDENT CLOSED.",
        "subtitle": subtitle,
        "giftMessage": load_gift_message(cfg),
        "photos": load_album_photos(cfg),
        "caseSummary": "\n".join(
            [
                "Case ID: CASE-2026-KUNTAL",
                "Status: RESOLVED (Dummy Server Vault Decrypted)",
                "Stages Cleared: 0 (ALERT) -> 1 (TRIAGE) -> 2 (RECON) -> 3 (VERIFY) -> 4 (INTEGRITY) -> 5 (CRYPTO) -> 6 (TRUST) -> 7 (ATTRIBUTION) -> 8 (RECOVERY)",
                "Severity: Birthday Critical -> Heartfelt",
            ]
        ),
    }

    envelope = encrypt_vault(vault_payload, vault_password)
    vault_path = out_dir / "vault.enc.json"
    vault_path.write_text(json.dumps(envelope, indent=2), encoding="utf-8")

    # Verify round-trip encryption & wrong-password rejection right at build time.
    recovered = decrypt_vault(envelope, vault_password)
    assert recovered["headline"] == "INCIDENT CLOSED."
    try:
        decrypt_vault(envelope, "definitely-wrong-password")
        raise AssertionError("Expected wrong vault password to fail HMAC check!")
    except ValueError:
        pass

    server_path = out_dir / "server.py"
    server_path.write_text(build_server_script(port, k3_b64, age_ordinal), encoding="utf-8")

    readme = f"""# Stage 2 & Stage 8 Dummy Attack Vault Server: Setup Guide

Copy this entire `dummy-server/` folder (`server.py`, `vault.enc.json`, `README.md`) onto your spare/dummy Windows laptop before the party.

## Configured Target
- **Expected LAN IP:** `{ip}`
- **Real Vault Port:** `{port}`
- **Decoy Ports (for Nmap fun):** `8080` (Google Home), `30080` (Hackerman Shareware), `31000` (Smart Doorbell)
- **Leaked Stage 2 Base64 Token:** `{k3_b64}`

## Party-Day Setup (30 Minutes Before Kickoff)
1. **Use Ethernet (Recommended):** Plug the dummy laptop directly into your router via Ethernet so Wi-Fi AP/client isolation cannot block Kuntal's Nmap scan.
2. **Keep Laptop Awake:** Set Windows Power/Sleep to **Never** while plugged in.
3. **Disable Windows Firewall Temporarily (Private & Public):**
   Open an **Administrator PowerShell** and run:
   ```powershell
   Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled False
   ```
4. **Verify LAN IP:**
   ```powershell
   ipconfig
   ```
   Confirm the IPv4 address matches `{ip}` (see `HOST_RUNBOOK.md` for router DHCP reservation or quick-sync options).
5. **Start the Dummy Vault Server:**
   ```powershell
   cd path\\to\\dummy-server
   python server.py
   ```
6. **Smoke Test from Another Machine:**
   ```powershell
   nmap -sV -p {port} {ip}
   curl http://{ip}:{port}
   ```

## Post-Party Cleanup
1. Press `Ctrl+C` in the terminal running `python server.py`.
2. **Re-enable Windows Firewall:**
   ```powershell
   Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled True
   ```
"""
    (out_dir / "README.md").write_text(readme, encoding="utf-8")

    # Clean up legacy index.html from earlier static-only dummy-server layout if present.
    legacy_index = out_dir / "index.html"
    if legacy_index.exists():
        legacy_index.unlink()

    print(f"[gen_stage2_server] Using config: {cfg_path.name}")
    print(f"[gen_stage2_server] Wrote {server_path}, {vault_path}, and {out_dir / 'README.md'}")


if __name__ == "__main__":
    main()
