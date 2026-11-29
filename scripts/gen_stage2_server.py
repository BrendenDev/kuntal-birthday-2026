"""Generate Stage 2 Dummy Laptop encrypted vault server (server.py, vault.enc.json, README.md)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import shutil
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


def format_slide_caption(filename: str) -> tuple[str, str]:
    stem = Path(filename).stem
    match = re.match(r"^(\d+)_([A-Za-z]+)_(\d+)$", stem)
    if match:
        label = match.group(2)
        idx = int(match.group(3))
        if label == "Memories":
            return "Memories", f"Special Moment #{idx}"
        return label, f"{label} (#{idx})"
    clean = re.sub(r"^\d+\s*", "", re.sub(r"[-_]+", " ", stem)).strip()
    return "Memories", (clean or "Birthday Memory")


def make_mystery_slide_svg(headline: str, title: str, subtitle: str) -> str:
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050b0f"/>
      <stop offset="100%" stop-color="#0e1d26"/>
    </linearGradient>
  </defs>
  <rect width="960" height="640" rx="18" fill="url(#bg)"/>
  <rect x="28" y="28" width="904" height="584" rx="12" fill="none" stroke="#ffb000" stroke-width="3" stroke-dasharray="10 8"/>
  <text x="480" y="255" text-anchor="middle" fill="#22ff88" font-family="JetBrains Mono, Consolas, monospace" font-size="140" font-weight="700">{headline}</text>
  <text x="480" y="365" text-anchor="middle" fill="#e2f7f2" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700">{title}</text>
  <text x="480" y="420" text-anchor="middle" fill="#7aa3a8" font-family="Segoe UI, Arial, sans-serif" font-size="22">{subtitle}</text>
</svg>"""
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode("ascii")


def load_album_photos(cfg: dict) -> list[dict[str, object]]:
    photos_dir = ROOT_DIR / "private-assets" / "photos"
    if photos_dir.exists():
        files = sorted(
            f for f in photos_dir.iterdir()
            if f.is_file() and f.suffix.lower() in SUPPORTED_IMAGE_MIMES
        )
        if files:
            result: list[dict[str, object]] = []
            for file in files:
                mime = SUPPORTED_IMAGE_MIMES[file.suffix.lower()]
                month, caption = format_slide_caption(file.name)
                result.append(
                    {
                        "month": month,
                        "caption": caption,
                        "isMystery": False,
                        "dataUrl": f"data:{mime};base64,{base64.b64encode(file.read_bytes()).decode('ascii')}",
                    }
                )
            result.extend(
                [
                    {
                        "month": "November",
                        "caption": "Kuntal's 32nd Birthday (Tonight's photo goes here)",
                        "isMystery": True,
                        "dataUrl": make_mystery_slide_svg(
                            "?",
                            "November: Kuntal's 32nd Birthday",
                            "Saving this frame for tonight's birthday photo.",
                        ),
                    },
                    {
                        "month": "The Future",
                        "caption": "The Chapters Still Ahead (Growing Old Together)",
                        "isMystery": True,
                        "dataUrl": make_mystery_slide_svg(
                            "?",
                            "The Chapters Still Ahead",
                            "Here is to every milestone still to come.",
                        ),
                    },
                ]
            )
            return result

    second_pup = cfg.get("secondPupName", "[Second Pup]")
    return [
        {
            "month": "Highlights",
            "caption": "Placeholder Photo 1: Birthday Memories",
            "isMystery": False,
            "dataUrl": make_placeholder_svg_data_url(
                "Photo Slot 01: Birthday Memories",
                "Add JPG/PNG/WebP photos to private-assets/photos/",
                "#38bdf8",
            ),
        },
        {
            "month": "The Crew",
            "caption": f"Placeholder Photo 2: Aria, Leo, Teddy & {second_pup}",
            "isMystery": False,
            "dataUrl": make_placeholder_svg_data_url(
                "Photo Slot 02: The Pet Crew",
                f"Aria, Leo, Teddy & {second_pup}",
                "#10b981",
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


OFFLINE_KEEPSAKE_TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CASE-2026-KUNTAL | Offline Birthday Keepsake</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: #050a0d;
      background-image: radial-gradient(circle at 50% 15%, rgba(34, 255, 136, 0.08), transparent 55%);
      color: #e2f7f2;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      font-size: 20px;
      line-height: 1.6;
      padding: 2rem;
    }
    .wrap {
      max-width: 1040px;
      margin: 0 auto;
      background: #070f13;
      border: 1px solid #166534;
      border-radius: 6px;
      padding: 1.85rem;
      box-shadow: 0 0 32px rgba(34, 255, 136, 0.12);
    }
    h1 { color: #22ff88; margin: 0 0 0.35rem; font-size: 2.5rem; text-align: center; }
    .sub { text-align: center; color: #ffb000; font-weight: 600; margin: 0 0 1.25rem; font-size: 1.2rem; }
    .hero-sub { text-align: center; color: #e2f7f2; margin: 0 0 0.35rem; font-size: 1.45rem; }
    button {
      border: 1px solid #22ff88;
      background: #083823;
      color: #e2fff0;
      font-family: Consolas, "Courier New", monospace;
      font-weight: 600;
      font-size: 0.95rem;
      padding: 0.72rem 1.25rem;
      border-radius: 4px;
      cursor: pointer;
    }
    button:hover { background: #0d5233; }
    button.alt { border-color: #00e5ff; background: #07333f; color: #e6fbff; }
    button.alt:hover { background: #0b4959; }
    .cinema-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      font-family: Consolas, monospace;
      font-size: 0.85rem;
      color: #00e5ff;
      margin-bottom: 0.75rem;
    }
    .music-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      background: #061016;
      border: 1px solid #15333a;
      border-left: 3px solid #22ff88;
      border-radius: 4px;
      padding: 0.65rem 1rem;
      margin-bottom: 1rem;
      font-family: Consolas, monospace;
      font-size: 0.85rem;
    }
    .slide-box {
      background: #020507;
      border: 1px solid #15333a;
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 1rem;
    }
    .slide-box img {
      width: 100%;
      max-height: 64vh;
      object-fit: contain;
      display: block;
      animation: kenBurns 5.2s ease-out forwards;
    }
    .prog-track { height: 4px; background: #091319; overflow: hidden; }
    .prog-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #22ff88, #00e5ff); transition: width 0.25s linear; }
    .slide-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.8rem 1rem;
      background: #071016;
      border-top: 1px solid #15333a;
      font-family: Consolas, monospace;
      font-size: 0.92rem;
    }
    .month-badge {
      display: inline-block;
      background: #083823;
      border: 1px solid #22ff88;
      color: #22ff88;
      padding: 0.18rem 0.6rem;
      border-radius: 3px;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-right: 0.6rem;
    }
    video.vijay-player { width: 100%; max-height: 64vh; border-radius: 4px; background: #000; display: block; margin-bottom: 0.9rem; }
    .ctrl { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: space-between; align-items: center; }
    .letter {
      background: #0b141c;
      border: 1px solid #15333a;
      border-left: 4px solid #ffb000;
      border-radius: 4px;
      padding: 1.65rem 1.85rem;
      white-space: pre-wrap;
      font-size: 1.16rem;
      line-height: 1.75;
      margin: 1.4rem 0;
    }
    .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.1rem; margin: 1.4rem 0; }
    .card { background: #0b141c; border: 1px solid #15333a; border-radius: 4px; overflow: hidden; cursor: pointer; transition: transform 0.15s ease, border-color 0.15s ease; }
    .card:hover { transform: translateY(-2px); border-color: #22ff88; }
    .card img { width: 100%; height: 225px; object-fit: cover; display: block; }
    .card div { padding: 0.78rem 0.95rem; font-size: 0.96rem; }
    pre { background: #030709; border: 1px solid #15333a; border-radius: 4px; padding: 1rem 1.2rem; color: #7aa3a8; white-space: pre-wrap; font-size: 0.9rem; }
    @keyframes kenBurns { from { opacity: 0.15; transform: scale(1.03); } to { opacity: 1; transform: scale(1); } }
  </style>
</head>
<body>
  <main class="wrap" id="app"></main>
  <script>
    const VAULT = __PAYLOAD_JSON__;
    const app = document.getElementById("app");
    let slideTimer = 0;

    function esc(s) {
      return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
    }

    function stopMedia() {
      if (slideTimer) { clearTimeout(slideTimer); slideTimer = 0; }
      const v = document.getElementById("vijay-video");
      if (v && !v.paused) v.pause();
    }

    function openLightbox(photo) {
      const m = document.createElement("div");
      m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.86);display:grid;place-items:center;padding:1.5rem;z-index:99;";
      m.innerHTML = '<div style="max-width:920px;width:100%;background:#070d12;border:1px solid #22ff88;border-radius:4px;padding:1.5rem;text-align:center;">' +
        '<img src="' + esc(photo.relPath) + '" alt="' + esc(photo.caption) + '" style="max-width:100%;max-height:75vh;display:block;margin:0 auto 1rem;" />' +
        '<p>' + esc(photo.caption) + '</p><button id="lb-x">Close</button></div>';
      m.addEventListener("click", (e) => { if (e.target === m || e.target.id === "lb-x") m.remove(); });
      document.body.appendChild(m);
    }

    function showCover() {
      stopMedia();
      app.innerHTML =
        '<h1>' + esc(VAULT.headline) + '</h1>' +
        '<p class="hero-sub">' + esc(VAULT.subtitle) + '</p>' +
        '<p class="sub">' + esc(VAULT.finaleTitle) + '</p>' +
        '<div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;margin:1.75rem 0 0.5rem;">' +
        '<button id="btn-play-all">' + (VAULT.videoPath ? 'Play Keepsake (Video + Slideshow)' : 'Play Keepsake Slideshow') + '</button>' +
        '<button class="alt" id="btn-jump-letter">Open Letter &amp; Photo Album</button>' +
        '</div>';
      document.getElementById("btn-play-all").onclick = () => {
        if (VAULT.videoPath) showVideoPhase();
        else showSlideshowPhase();
      };
      document.getElementById("btn-jump-letter").onclick = () => showFinalePhase();
    }

    function showVideoPhase() {
      stopMedia();
      app.innerHTML =
        '<div class="cinema-top"><span>DECRYPTED TRANSMISSION // MESSAGE FROM VIJAY</span><span>PHASE 1 OF 3</span></div>' +
        '<video class="vijay-player" id="vijay-video" src="' + esc(VAULT.videoPath) + '" controls autoplay playsinline></video>' +
        '<div class="ctrl" style="justify-content:flex-end;">' +
        '<button id="btn-vid-next">Continue to Slideshow &rarr;</button></div>';
      const vid = document.getElementById("vijay-video");
      if (vid) {
        vid.play().catch(() => {});
        vid.addEventListener("ended", showSlideshowPhase);
      }
      document.getElementById("btn-vid-next").onclick = showSlideshowPhase;
    }

    function showSlideshowPhase() {
      stopMedia();
      let idx = 0;
      let playing = true;
      const photos = VAULT.photos || [];
      const musicHtml = VAULT.audioPath
        ? '<audio id="bg-audio" src="' + esc(VAULT.audioPath) + '" autoplay loop hidden></audio>' +
          '<button class="alt" id="btn-mute" style="padding:0.4rem 0.85rem;font-size:0.82rem;">Mute Music</button>'
        : '<span style="color:#7aa3a8;">grentperez - Old With You</span>';

      app.innerHTML =
        '<div class="cinema-top"><span>LOOKING BACK AT THIS YEAR // KUNTAL &amp; ASHLEY</span><span>' + (VAULT.videoPath ? 'PHASE 2 OF 3' : 'PHASE 1 OF 2') + '</span></div>' +
        '<div class="music-bar"><div><strong style="color:#22ff88;">SOUNDTRACK:</strong> grentperez - Old With You</div>' + musicHtml + '</div>' +
        '<div class="slide-box"><div id="slide-stage"></div>' +
        '<div class="prog-track"><div class="prog-fill" id="prog"></div></div>' +
        '<div class="slide-bar"><div><span class="month-badge" id="smonth"></span><span id="scap"></span></div><span id="scnt" style="color:#7aa3a8;"></span></div></div>' +
        '<div class="ctrl"><div style="display:flex;gap:0.55rem;flex-wrap:wrap;">' +
        '<button class="alt" id="btn-prev">&larr; Prev</button>' +
        '<button class="alt" id="btn-tog">Pause</button>' +
        '<button id="btn-next">Next &rarr;</button></div>' +
        '<button class="alt" id="btn-cover">Cover</button></div>';

      const stageEl = document.getElementById("slide-stage");
      const monthEl = document.getElementById("smonth");
      const capEl = document.getElementById("scap");
      const cntEl = document.getElementById("scnt");
      const progEl = document.getElementById("prog");
      const togBtn = document.getElementById("btn-tog");

      function schedule() {
        if (slideTimer) clearTimeout(slideTimer);
        if (!playing || photos.length === 0) return;
        const delay = photos[idx] && photos[idx].isMystery ? 6000 : 4800;
        slideTimer = setTimeout(() => {
          if (idx + 1 >= photos.length) showFinalePhase();
          else { idx += 1; renderSlide(); }
        }, delay);
      }

      function renderSlide() {
        const p = photos[idx];
        stageEl.innerHTML = '<img src="' + esc(p.relPath) + '" alt="' + esc(p.caption) + '" />';
        monthEl.textContent = p.month || "MEMORY";
        capEl.textContent = p.caption || "";
        cntEl.textContent = (idx + 1) + " / " + photos.length;
        progEl.style.width = Math.round(((idx + 1) / photos.length) * 100) + "%";
        schedule();
      }

      document.getElementById("btn-prev").onclick = () => { idx = (idx - 1 + photos.length) % photos.length; renderSlide(); };
      document.getElementById("btn-next").onclick = () => { if (idx + 1 >= photos.length) showFinalePhase(); else { idx += 1; renderSlide(); } };
      togBtn.onclick = () => {
        playing = !playing;
        togBtn.textContent = playing ? "Pause" : "Play";
        if (playing) schedule();
        else if (slideTimer) clearTimeout(slideTimer);
      };
      document.getElementById("btn-cover").onclick = showCover;

      const audioEl = document.getElementById("bg-audio");
      const muteBtn = document.getElementById("btn-mute");
      if (audioEl) audioEl.play().catch(() => {});
      if (audioEl && muteBtn) {
        muteBtn.onclick = () => {
          audioEl.muted = !audioEl.muted;
          muteBtn.textContent = audioEl.muted ? "Unmute Music" : "Mute Music";
        };
      }

      if (photos.length > 0) renderSlide();
      else showFinalePhase();
    }

    function showFinalePhase() {
      stopMedia();
      app.innerHTML =
        '<h1>' + esc(VAULT.headline) + '</h1>' +
        '<p class="hero-sub">' + esc(VAULT.subtitle) + '</p>' +
        '<p class="sub">' + esc(VAULT.finaleTitle) + '</p>' +
        '<div class="letter">' + esc(VAULT.giftMessage) + '</div>' +
        '<div style="display:flex;gap:0.65rem;flex-wrap:wrap;margin-bottom:1.25rem;">' +
        (VAULT.videoPath ? '<button class="alt" id="re-vid">Replay Video</button>' : '') +
        '<button id="re-show">Replay Slideshow</button>' +
        '<button class="alt" id="re-cover">Cover</button></div>' +
        '<div class="gallery">' + (VAULT.photos || []).map((p, i) =>
          '<div class="card" data-i="' + i + '"><img src="' + esc(p.relPath) + '" alt="' + esc(p.caption) + '" /><div>' + esc(p.caption) + '</div></div>'
        ).join("") + '</div>' +
        '<pre>' + esc(VAULT.caseSummary) + '</pre>';
      const rv = document.getElementById("re-vid");
      if (rv) rv.onclick = showVideoPhase;
      document.getElementById("re-show").onclick = showSlideshowPhase;
      document.getElementById("re-cover").onclick = showCover;
      app.querySelectorAll(".card").forEach((el) => {
        el.onclick = () => openLightbox(VAULT.photos[Number(el.dataset.i)]);
      });
    }

    showCover();
  </script>
</body>
</html>
"""


DECOY_PORTS_DATA: dict[int, tuple[str, str, str]] = {
    80: (
        "HomeGateway-Status/1.4",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#050a0d;color:#e2f7f2;font-family:Consolas,monospace;padding:2rem;line-height:1.6;'>"
        "<h2 style='color:#00e5ff;'>Gateway Status // Port 80</h2>"
        "<p style='color:#7aa3a8;'>[NOTICE] Nothing is hosted on the front porch anymore.</p>"
        "<p>Last relay log mentioned something happening over on 8080 after the living-room device reboot.</p>"
        "</body></html>",
    ),
    443: (
        "HomeGateway-Alt/1.4",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#050a0d;color:#e2f7f2;font-family:Consolas,monospace;padding:2rem;line-height:1.6;'>"
        "<h2 style='color:#00e5ff;'>Legacy TLS Listener // Port 443</h2>"
        "<p style='color:#7aa3a8;'>[NOTICE] Service moved internally.</p>"
        "<p>Word in the local diagnostics channel is everyone is hanging out on 8080 today.</p>"
        "</body></html>",
    ),
    8080: (
        "GoogleHome-Cast-Proxy/3.14",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#050a0d;color:#e2f7f2;font-family:Consolas,monospace;padding:2rem;line-height:1.7;'>"
        "<h2 style='color:#22ff88;'>#living-room-ops // Device Relay Chat (Port 8080)</h2>"
        "<div style='background:#071016;border:1px solid #15333a;border-left:3px solid #00e5ff;padding:1.1rem 1.3rem;border-radius:4px;max-width:780px;'>"
        "<div><span style='color:#7aa3a8;'>[18:14]</span> <strong style='color:#00e5ff;'>google-home:</strong> Now playing Rain Sounds (8 Hours). Definitely not hosting any vaults here.</div>"
        "<div><span style='color:#7aa3a8;'>[18:17]</span> <strong style='color:#ffb000;'>front-doorbell:</strong> hey why is 30000-32000 reserved on this box for some reason right now??</div>"
        "<div><span style='color:#7aa3a8;'>[18:18]</span> <strong style='color:#ff3355;'>unknown_insider:</strong> shhh stop logging 30000-32000 in plaintext device chat</div>"
        "<div><span style='color:#7aa3a8;'>[18:19]</span> <strong style='color:#00e5ff;'>google-home:</strong> Okay, setting a timer for 30,000 minutes.</div>"
        "<div><span style='color:#7aa3a8;'>[18:20]</span> <strong style='color:#ffb000;'>front-doorbell:</strong> not helpful.</div>"
        "</div></body></html>",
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
    30420: (
        "Birthday-Vault-Unlocked/2.0",
        "text/html; charset=utf-8",
        "<!doctype html><html><body style='background:#050a0d;color:#e2f7f2;font-family:Consolas,monospace;padding:2rem;text-align:center;'>"
        "<h2 style='color:#ff3355;'>GIFT VAULT UNLOCKED?!</h2>"
        "<p style='color:#ffb000;'>Wait a minute... wrong port, Kuntal. Keep checking 30000-32000.</p>"
        "<div style='max-width:640px;margin:1rem auto;'>"
        "<iframe width='560' height='315' src='https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1' title='Never Gonna Give You Up' frameborder='0' allow='autoplay; encrypted-media' allowfullscreen></iframe>"
        "</div>"
        "<p><a href='https://www.youtube.com/watch?v=dQw4w9WgXcQ' target='_blank' style='color:#00e5ff;'>Emergency Fallback Link</a></p>"
        "</body></html>",
    ),
    31000: (
        "SmartDoorbellOS/2.1",
        "application/json; charset=utf-8",
        '{"device":"front_porch_doorbell","motion_alert":"squirrel_detected","tls_private_key":4,"vault_hosted_here":false}',
    ),
}


def build_server_script(port: int, k3_b64: str, age_ordinal: str = "") -> str:
    age_label = f"{age_ordinal} " if age_ordinal else ""
    offline_tpl_repr = repr(OFFLINE_KEEPSAKE_TEMPLATE)
    decoy_ports_repr = repr(DECOY_PORTS_DATA)
    return f'''"""Stage 2 & Stage 8 Dummy Attack Vault Server (stdlib only, zero pip deps)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import io
import json
import mimetypes
import re
import secrets
import socket
import threading
import urllib.parse
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = {port}
K3_B64 = "{k3_b64}"
BASE_DIR = Path(__file__).resolve().parent
VAULT_PATH = BASE_DIR / "vault.enc.json"
MEDIA_DIR = BASE_DIR / "media"
DROP_VIDEO_DIR = BASE_DIR / "drop-vijay-video-here"
DROP_AUDIO_DIR = BASE_DIR / "drop-music-here"
VIDEO_EXTS = {{".mp4", ".mov", ".webm", ".m4v"}}
AUDIO_EXTS = {{".mp3", ".m4a", ".wav", ".ogg", ".webm"}}
AUDIO_MIMES = {{
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".webm": "audio/webm",
}}
VIDEO_MIMES = {{
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
}}
UNLOCKED_SESSIONS: dict[str, dict] = {{}}
OFFLINE_TEMPLATE = {offline_tpl_repr}


def decode_data_url(data_url: str) -> tuple[bytes, str]:
    header, body = data_url.split(",", 1)
    mime = header[5:].split(";")[0].lower()
    ext_map = {{
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif",
        "image/svg+xml": "svg",
    }}
    ext = ext_map.get(mime, "bin")
    if ";base64" in header:
        return base64.b64decode(body), ext
    return urllib.parse.unquote(body).encode("utf-8"), ext


def build_case_zip(vault: dict) -> bytes:
    root_folder = "Kuntal_Birthday_Case_File"
    buf = io.BytesIO()
    offline_photos = []
    video_file = find_vijay_video()
    audio_file = find_slideshow_audio()
    video_rel = f"media/vijay_video{{video_file.suffix.lower()}}" if video_file else ""
    audio_rel = f"media/slideshow_music{{audio_file.suffix.lower()}}" if audio_file else ""

    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_STORED) as zf:
        for idx, photo in enumerate(vault.get("photos") or [], start=1):
            raw, ext = decode_data_url(str(photo["dataUrl"]))
            rel = f"photos/slide_{{idx:02d}}.{{ext}}"
            zf.writestr(f"{{root_folder}}/{{rel}}", raw)
            offline_photos.append({{
                "month": photo.get("month", ""),
                "caption": photo.get("caption", ""),
                "isMystery": bool(photo.get("isMystery", False)),
                "relPath": rel,
            }})

        if video_file and video_rel:
            zf.write(video_file, f"{{root_folder}}/{{video_rel}}")
        if audio_file and audio_rel:
            zf.write(audio_file, f"{{root_folder}}/{{audio_rel}}")

        offline_payload = {{
            "headline": vault.get("headline", "INCIDENT CLOSED."),
            "subtitle": vault.get("subtitle", ""),
            "finaleTitle": vault.get("finaleTitle", ""),
            "giftMessage": vault.get("giftMessage", ""),
            "caseSummary": vault.get("caseSummary", ""),
            "photos": offline_photos,
            "videoPath": video_rel,
            "audioPath": audio_rel,
        }}
        payload_json = json.dumps(offline_payload).replace("</", "<\\\\/")
        index_html = OFFLINE_TEMPLATE.replace("__PAYLOAD_JSON__", payload_json)
        zf.writestr(f"{{root_folder}}/index.html", index_html.encode("utf-8"))
        zf.writestr(f"{{root_folder}}/Brenden_Letter.txt", (str(vault.get("giftMessage", "")) + "\\n").encode("utf-8"))

    return buf.getvalue()


def find_media_file(prefix: str) -> Path | None:
    if not MEDIA_DIR.exists():
        return None
    for path in sorted(MEDIA_DIR.iterdir()):
        if path.is_file() and path.stem == prefix:
            return path
    return None


def find_drop_file(drop_dir: Path, exts: set[str]) -> Path | None:
    if not drop_dir.exists():
        return None
    matches = [
        p for p in drop_dir.iterdir()
        if p.is_file() and p.suffix.lower() in exts
    ]
    if not matches:
        return None
    matches.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return matches[0]


def find_vijay_video() -> Path | None:
    return find_drop_file(DROP_VIDEO_DIR, VIDEO_EXTS) or find_media_file("vijay_video")


def find_slideshow_audio() -> Path | None:
    return find_drop_file(DROP_AUDIO_DIR, AUDIO_EXTS) or find_media_file("slideshow_music")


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
      background-color: #070406;
      background-image: radial-gradient(circle at 20% 10%, rgba(255, 51, 85, 0.08), transparent 45%);
      color: #e2f7f2;
      font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
      font-size: 20px;
      line-height: 1.55;
      padding: 2rem;
      -webkit-font-smoothing: antialiased;
      transition: background-color 0.65s ease, background-image 0.65s ease;
    }}
    body::before {{
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 40;
      opacity: 0.35;
      background: repeating-linear-gradient(
        to bottom,
        rgba(0, 0, 0, 0) 0px,
        rgba(0, 0, 0, 0) 2px,
        rgba(0, 0, 0, 0.24) 3px,
        rgba(0, 0, 0, 0.24) 4px
      );
      transition: opacity 0.55s ease;
    }}
    body.unlocked {{
      background-color: #050a0d;
      background-image: radial-gradient(circle at 50% 15%, rgba(34, 255, 136, 0.08), transparent 55%);
    }}
    body.unlocked::before {{ opacity: 0; }}
    code, pre {{ font-family: "JetBrains Mono", Consolas, "Courier New", monospace; }}
    .wrap {{ max-width: 1060px; margin: 0 auto; animation: fadeSlideIn 0.35s ease-out; }}
    .status-strip {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      background: #14080b;
      border: 1px solid #991b1b;
      border-top: 2px solid #ff3355;
      border-radius: 4px;
      padding: 0.75rem 1.2rem;
      margin-bottom: 1.15rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
      color: #ff8fa3;
      transition: background-color 0.55s ease, border-color 0.55s ease, color 0.55s ease;
    }}
    .status-strip.unlocked {{
      background: #071913;
      border-color: #166534;
      border-top-color: #22ff88;
      color: #22ff88;
    }}
    .status-square {{
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 2px;
      background: #ff3355;
      box-shadow: 0 0 8px #ff3355;
      margin-right: 0.55rem;
      animation: pulseBeacon 1.4s ease-in-out infinite;
    }}
    .box {{
      position: relative;
      border: 1px solid #881337;
      border-radius: 4px;
      padding: 1.85rem;
      background: #10070a;
      box-shadow: 0 0 28px rgba(255, 51, 85, 0.09);
      transition: background-color 0.55s ease, border-color 0.55s ease, box-shadow 0.55s ease;
    }}
    .box.shake {{ animation: glitchShake 0.42s ease; }}
    .box.unlocked {{
      border-color: #166534;
      background: #070f13;
      box-shadow: 0 0 32px rgba(34, 255, 136, 0.14);
    }}
    .wave-frame {{
      background: #050203;
      border: 1px solid #4c1122;
      border-radius: 4px;
      padding: 0.45rem;
      margin-bottom: 1rem;
    }}
    .wave-frame canvas {{ width: 100%; height: 64px; display: block; }}
    .banner {{ color: #ff5573; font-size: 0.88rem; overflow-x: auto; margin-top: 0; }}
    .token-box {{
      background: #030709;
      border: 1px solid #15333a;
      border-left: 3px solid #00e5ff;
      color: #00e5ff;
      padding: 0.95rem 1.15rem;
      border-radius: 4px;
      font-size: 1.15rem;
      word-break: break-all;
      margin: 0.75rem 0 1.25rem;
    }}
    .unlock-row {{ display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.75rem; }}
    input[type="text"], input[type="password"] {{
      flex: 1 1 320px;
      background: #050304;
      color: #e2f7f2;
      border: 1px solid #5c1a2a;
      border-radius: 4px;
      padding: 0.75rem 0.95rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 1.05rem;
    }}
    input[type="text"]:focus {{ outline: none; border-color: #00e5ff; }}
    button {{
      border: 1px solid #ff3355;
      background: #4a0d1c;
      color: #ffe4e8;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-weight: 600;
      font-size: 0.95rem;
      padding: 0.75rem 1.3rem;
      border-radius: 4px;
      cursor: pointer;
      transition: background-color 0.15s ease, transform 0.1s ease;
    }}
    button:hover {{ background: #6b1329; }}
    button.success {{ background: #083823; border-color: #22ff88; color: #e2fff0; }}
    button.success:hover {{ background: #0d5233; }}
    .alert {{
      margin-top: 1rem;
      padding: 0.9rem 1.1rem;
      border-radius: 4px;
      border: 1px solid #7f1d1d;
      border-left: 3px solid #ff3355;
      background: #1d0c12;
      color: #fecaca;
      animation: fadeSlideIn 0.2s ease-out;
    }}
    #locked-view {{
      transition: opacity 0.32s ease, transform 0.32s ease;
    }}
    #locked-view.view-exit {{
      opacity: 0;
      transform: translateY(-10px) scale(0.985);
    }}
    .decrypt-panel {{
      border: 1px solid #22ff88;
      background: #04090c;
      border-radius: 4px;
      padding: 1.35rem 1.5rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      animation: fadeSlideIn 0.2s ease-out;
    }}
    .decrypt-steps {{ display: flex; flex-direction: column; gap: 0.4rem; color: #22ff88; font-size: 0.92rem; margin-bottom: 1rem; }}
    .decrypt-step {{ opacity: 0; animation: fadeSlideIn 0.2s ease forwards; }}
    .decrypt-track {{ height: 7px; background: #0b181f; border: 1px solid #15333a; overflow: hidden; }}
    .decrypt-fill {{ height: 100%; width: 0%; background: linear-gradient(90deg, #22ff88, #00e5ff); animation: barFill 0.95s ease-out forwards; }}
    .unlock-hero {{
      text-align: center;
      border-bottom: 1px solid rgba(34, 255, 136, 0.3);
      padding-bottom: 1.25rem;
      animation: stampIn 0.42s cubic-bezier(0.22, 1, 0.36, 1);
    }}
    .letter {{
      background: #0b141c;
      border: 1px solid #15333a;
      border-left: 3px solid #ffb000;
      border-radius: 4px;
      padding: 1.65rem 1.85rem;
      white-space: pre-wrap;
      font-size: 1.18rem;
      line-height: 1.75;
      margin: 1.5rem 0;
      opacity: 0;
      animation: fadeSlideIn 0.4s ease 0.16s forwards;
    }}
    .gallery {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
      gap: 1.15rem;
      margin: 1.5rem 0;
    }}
    .photo-card {{
      background: #0b141c;
      border: 1px solid #15333a;
      border-radius: 4px;
      overflow: hidden;
      cursor: pointer;
      opacity: 0;
      animation: fadeSlideIn 0.38s ease forwards;
      transition: transform 0.15s ease, border-color 0.15s ease;
    }}
    .photo-card:hover {{ transform: translateY(-2px); border-color: #22ff88; }}
    .photo-card img {{ width: 100%; height: 230px; object-fit: cover; display: block; }}
    .photo-caption {{ padding: 0.8rem 1rem; font-size: 0.98rem; }}
    .summary {{
      background: #030709;
      border: 1px solid #15333a;
      border-radius: 4px;
      padding: 1rem 1.2rem;
      color: #7aa3a8;
      white-space: pre-wrap;
      font-size: 0.92rem;
    }}
    .phase-card {{
      animation: fadeSlideIn 0.38s ease-out;
    }}
    .phase-exit {{
      opacity: 0;
      transform: translateY(-8px);
      transition: opacity 0.28s ease, transform 0.28s ease;
    }}
    .cinema-box {{
      background: #030709;
      border: 1px solid #15333a;
      border-top: 2px solid #00e5ff;
      border-radius: 4px;
      padding: 1rem 1.25rem;
      margin: 1rem 0 1.25rem;
    }}
    .cinema-top {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.65rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 0.85rem;
      color: #00e5ff;
      margin-bottom: 0.75rem;
    }}
    video.vijay-player {{
      width: 100%;
      max-height: 62vh;
      border-radius: 4px;
      background: #000000;
      display: block;
    }}
    .music-bar {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      background: #061016;
      border: 1px solid #15333a;
      border-left: 3px solid #22ff88;
      border-radius: 4px;
      padding: 0.65rem 1rem;
      margin-bottom: 1rem;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 0.82rem;
      color: #e2f7f2;
    }}
    .yt-frame {{
      width: 280px;
      height: 58px;
      border: 1px solid #15333a;
      border-radius: 4px;
      background: #000000;
    }}
    .slide-stage {{
      position: relative;
      background: #020507;
      border: 1px solid #15333a;
      border-radius: 4px;
      overflow: hidden;
      min-height: 460px;
      display: grid;
      place-items: center;
    }}
    .slide-stage img {{
      width: 100%;
      max-height: 62vh;
      object-fit: contain;
      display: block;
      animation: kenBurns 5.4s ease-out forwards;
    }}
    .slide-overlay {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding: 0.8rem 1rem;
      background: #071016;
      border-top: 1px solid #15333a;
      font-family: "JetBrains Mono", Consolas, monospace;
    }}
    .month-badge {{
      display: inline-block;
      background: #083823;
      border: 1px solid #22ff88;
      color: #22ff88;
      padding: 0.2rem 0.65rem;
      border-radius: 3px;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-right: 0.65rem;
    }}
    .slide-progress-track {{
      height: 4px;
      background: #091319;
      overflow: hidden;
    }}
    .slide-progress-fill {{
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #22ff88, #00e5ff);
      transition: width 0.25s linear;
    }}
    .ctrl-row {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.65rem;
      margin-top: 1rem;
    }}
    .congrats-card {{
      background: linear-gradient(135deg, #0b181f, #111d18);
      border: 1px solid #22ff88;
      border-left: 4px solid #ffb000;
      border-radius: 4px;
      padding: 1.4rem 1.65rem;
      margin: 1.25rem 0;
      animation: fadeSlideIn 0.4s ease 0.1s both;
    }}
    .congrats-card h2 {{
      margin: 0 0 0.4rem;
      color: #ffb000;
      font-size: 1.55rem;
    }}
    @keyframes kenBurns {{
      from {{ opacity: 0.15; transform: scale(1.03); }}
      to {{ opacity: 1; transform: scale(1); }}
    }}
    @keyframes fadeSlideIn {{ from {{ opacity: 0; transform: translateY(8px); }} to {{ opacity: 1; transform: translateY(0); }} }}
    @keyframes stampIn {{ from {{ opacity: 0; transform: scale(0.95); }} to {{ opacity: 1; transform: scale(1); }} }}
    @keyframes barFill {{ from {{ width: 0%; }} to {{ width: 100%; }} }}
    @keyframes pulseBeacon {{ 0%, 100% {{ opacity: 1; }} 50% {{ opacity: 0.4; }} }}
    @keyframes glitchShake {{
      0%, 100% {{ transform: translateX(0); }}
      20% {{ transform: translateX(-6px); }}
      40% {{ transform: translateX(6px); }}
      60% {{ transform: translateX(-4px); }}
      80% {{ transform: translateX(4px); }}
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
        <div class="wave-frame">
          <canvas id="locker-wave" width="960" height="64" aria-label="Vault lock status monitor"></canvas>
        </div>
<pre class="banner">
 _   _    _    ____ _  _______ ____  __  __    _    _   _
| | | |  / \\  / ___| |/ / ____|  _ \\|  \\/  |  / \\  | \\ | |
| |_| | / _ \\| |   | ' /|  _| | |_) | |\\/| | / _ \\ |  \\| |
|  _  |/ ___ \\ |___| . \\| |___|  _ <| |  | |/ ___ \\| |\\  |
|_| |_/_/   \\_\\____|_|\\_\\_____|_| \\_\\_|  |_/_/   \\_\\_| \\_|
      EXFILTRATED BIRTHDAY GIFT LOCKER | PORT {port}
</pre>
        <h1 style="color:#ff8fa3; margin-bottom:0.4rem;">STATUS: LOCKED (Brenden's {age_label}Birthday Gift Archive)</h1>
        <p style="color:#d6b4b8; margin-top:0;">
          The stolen gift archive and birthday message are sealed inside <code>vault.enc.json</code>.
        </p>

        <!-- TODO: disable /debug-trace endpoint before party night -->

        <div style="border-top:1px solid #5c1a2a; padding-top:1.25rem; margin-top:1.25rem;">
          <label for="vault-pw"><strong>locker@rogue-node:~$ unlock --password</strong></label>
          <div class="unlock-row">
            <input id="vault-pw" type="text" autocomplete="off" spellcheck="false" placeholder="Enter cracked vault master password..." />
            <button id="unlock-btn" type="button">Decrypt Vault</button>
          </div>
          <div id="vault-error" class="alert" hidden></div>
        </div>
      </div>

      <div id="decrypt-overlay" class="decrypt-panel" hidden></div>
      <div id="unlocked-view" hidden></div>
    </section>
  </main>

  <script>
    let waveAnimId = 0;
    (function startLockerWave() {{
      const canvas = document.getElementById("locker-wave");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const pts = new Array(72).fill(0.5);
      let tick = 0;
      function frame() {{
        tick += 1;
        if (tick % 2 === 0) {{
          pts.shift();
          pts.push(0.5 + Math.sin(tick * 0.22) * 0.22 + (Math.random() - 0.5) * 0.16);
        }}
        ctx.fillStyle = "#050203";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "rgba(255, 51, 85, 0.16)";
        ctx.beginPath();
        ctx.moveTo(0, 32);
        ctx.lineTo(canvas.width, 32);
        ctx.stroke();
        ctx.strokeStyle = "#ff3355";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 1) {{
          const x = (i / (pts.length - 1)) * canvas.width;
          const y = pts[i] * canvas.height;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }}
        ctx.stroke();
        ctx.fillStyle = "#ff8fa3";
        ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
        ctx.fillText("VAULT SEAL: LOCKED // AES-HMAC GUARD ACTIVE", 12, 18);
        waveAnimId = requestAnimationFrame(frame);
      }}
      frame();
    }})();

    function esc(text) {{
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }}

    function downloadCaseZip(token) {{
      const a = document.createElement("a");
      a.href = `/api/case-file.zip?token=${{encodeURIComponent(token)}}`;
      a.download = "Kuntal_Birthday_Case_File.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }}

    function openLightbox(photo) {{
      const bg = document.createElement("div");
      bg.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.86);display:grid;place-items:center;padding:1.5rem;z-index:99;animation:fadeSlideIn 0.2s ease-out;";
      bg.innerHTML = `<div style="max-width:920px;width:100%;background:#070d12;border:1px solid #22ff88;border-radius:4px;padding:1.5rem;text-align:center;">` +
        `<img src="${{photo.dataUrl}}" alt="${{esc(photo.caption)}}" style="max-width:100%;max-height:75vh;border-radius:4px;display:block;margin:0 auto 1rem;" />` +
        `<p>${{esc(photo.caption)}}</p><button type="button" class="success" id="lb-close">Close</button></div>`;
      const close = () => {{ bg.style.opacity = "0"; bg.style.transition = "opacity 0.18s ease"; setTimeout(() => bg.remove(), 180); }};
      bg.addEventListener("click", (ev) => {{ if (ev.target === bg) close(); }});
      bg.querySelector("#lb-close").addEventListener("click", close);
      document.body.appendChild(bg);
    }}

    function triggerBoxShake() {{
      const box = document.getElementById("vault-box");
      if (!box) return;
      box.classList.remove("shake");
      void box.offsetWidth;
      box.classList.add("shake");
    }}

    async function unlockVault() {{
      const pw = document.getElementById("vault-pw").value;
      const err = document.getElementById("vault-error");
      if (pw.trim().toLowerCase() === "kuntal_is_cheating") {{
        err.textContent = "[IDS ALERT] Attempted admin bypass detected. Do the actual forensics, Kuntal.";
        err.hidden = false;
        triggerBoxShake();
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
        triggerBoxShake();
        return;
      }}

      const vault = data.vault;
      const lockedView = document.getElementById("locked-view");
      const decryptOverlay = document.getElementById("decrypt-overlay");
      const unlocked = document.getElementById("unlocked-view");
      const box = document.getElementById("vault-box");
      const strip = document.getElementById("c2-strip");

      if (waveAnimId) cancelAnimationFrame(waveAnimId);
      lockedView.classList.add("view-exit");
      await new Promise((r) => setTimeout(r, 320));
      lockedView.hidden = true;

      decryptOverlay.hidden = false;
      decryptOverlay.innerHTML =
        `<div class="decrypt-steps">` +
        `<div class="decrypt-step" style="animation-delay:0.05s;">[KDF] PBKDF2-HMAC-SHA256 (150,000 ROUNDS) ... OK</div>` +
        `<div class="decrypt-step" style="animation-delay:0.28s;">[MAC] HMAC-SHA256 AUTH TAG ... VERIFIED</div>` +
        `<div class="decrypt-step" style="animation-delay:0.52s;">[DEC] STREAMING VAULT ARCHIVE ... COMPLETE</div>` +
        `<div class="decrypt-step" style="animation-delay:0.75s;color:#00e5ff;">[SYS] VAULT UNSEALED</div>` +
        `</div><div class="decrypt-track"><div class="decrypt-fill"></div></div>`;

      await new Promise((r) => setTimeout(r, 1020));
      decryptOverlay.hidden = true;

      document.body.classList.add("unlocked");
      if (strip) {{
        strip.classList.add("unlocked");
        strip.innerHTML = `<span>LOCKER DECRYPTED // PORT {port}</span><span>STATUS: INCIDENT CLOSED</span>`;
      }}
      box.classList.add("unlocked");
      startUnlockedExperience(unlocked, vault, data.token, Boolean(data.hasVideo), Boolean(data.hasLocalAudio));
    }}

    function startUnlockedExperience(root, vault, token, hasVideo, hasLocalAudio) {{
      root.hidden = false;
      let slideIdx = 0;
      let playing = true;
      let slideTimer = 0;

      function stopTimers() {{
        if (slideTimer) {{
          clearTimeout(slideTimer);
          slideTimer = 0;
        }}
        const vid = root.querySelector("#vijay-video");
        if (vid && !vid.paused) vid.pause();
      }}

      function renderVideoPhase() {{
        stopTimers();
        const videoSrc = `/api/video?token=${{encodeURIComponent(token)}}`;
        root.hidden = false;
        root.innerHTML =
          `<div class="phase-card" id="video-phase">` +
          `<div class="cinema-box">` +
          `<div class="cinema-top"><span>DECRYPTED TRANSMISSION // MESSAGE FROM VIJAY</span><span>PHASE 1 OF 3</span></div>` +
          (hasVideo
            ? `<video class="vijay-player" id="vijay-video" src="${{videoSrc}}" controls autoplay playsinline></video>`
            : `<div style="padding:2.2rem 1.5rem;text-align:center;border:1px dashed #15333a;border-radius:4px;">` +
              `<h2 style="color:#00e5ff;margin-top:0;">Video Slot Ready for Vijay</h2>` +
              `<p style="color:#7aa3a8;margin-bottom:0;">Once Vijay sends the video, place it inside <code>private-assets/video/</code> and rebuild assets.</p>` +
              `</div>`) +
          `<div class="ctrl-row" style="justify-content:flex-end;">` +
          `<button type="button" class="success" id="btn-to-slideshow">Continue to Slideshow &rarr;</button>` +
          `</div></div></div>`;

        const next = () => renderSlideshowPhase();
        root.querySelector("#btn-to-slideshow").addEventListener("click", next);
        const vid = root.querySelector("#vijay-video");
        if (vid) {{
          vid.addEventListener("ended", next);
        }}
      }}

      function renderSlideshowPhase() {{
        stopTimers();
        root.hidden = false;
        slideIdx = 0;
        playing = true;
        const photos = vault.photos || [];
        const audioSrc = `/api/audio?token=${{encodeURIComponent(token)}}`;
        const ytId = vault.youtubeVideoId || "1kPFYpYqDLc";
        const ytLink = `https://www.youtube.com/watch?v=${{ytId}}`;
        const musicHtml = hasLocalAudio
          ? `<audio id="bg-audio" src="${{audioSrc}}" autoplay loop hidden></audio>` +
            `<button type="button" id="btn-mute-audio" style="padding:0.4rem 0.85rem;font-size:0.82rem;">Mute Music</button>`
          : `<div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">` +
            `<iframe class="yt-frame" src="https://www.youtube.com/embed/${{ytId}}?autoplay=1&loop=1&playlist=${{ytId}}&rel=0" title="grentperez - Old With You" allow="autoplay; encrypted-media" allowfullscreen></iframe>` +
            `<a href="${{ytLink}}" target="_blank" rel="noopener noreferrer" style="color:#00e5ff;text-decoration:underline;">Open in YouTube</a></div>`;

        root.innerHTML =
          `<div class="phase-card" id="slideshow-phase">` +
          `<div class="cinema-top"><span>LOOKING BACK AT THIS YEAR // KUNTAL &amp; ASHLEY</span><span>${{hasVideo ? "PHASE 2 OF 3" : "PHASE 1 OF 2"}}</span></div>` +
          `<div class="music-bar">` +
          `<div><strong style="color:#22ff88;">SOUNDTRACK:</strong> grentperez - Old With You</div>` +
          `${{musicHtml}}</div>` +
          `<div class="cinema-box" style="padding:0;overflow:hidden;">` +
          `<div class="slide-stage" id="slide-stage"></div>` +
          `<div class="slide-progress-track"><div class="slide-progress-fill" id="slide-progress"></div></div>` +
          `<div class="slide-overlay">` +
          `<div><span class="month-badge" id="slide-month"></span><span id="slide-caption"></span></div>` +
          `<div id="slide-counter" style="color:#7aa3a8;font-size:0.85rem;"></div>` +
          `</div></div>` +
          `<div class="ctrl-row">` +
          `<div style="display:flex;gap:0.55rem;flex-wrap:wrap;">` +
          `<button type="button" id="btn-prev-slide">&larr; Prev</button>` +
          `<button type="button" id="btn-toggle-play">Pause</button>` +
          `<button type="button" id="btn-next-slide">Next &rarr;</button>` +
          `</div>` +
          `</div></div>`;

        const stageEl = root.querySelector("#slide-stage");
        const monthEl = root.querySelector("#slide-month");
        const capEl = root.querySelector("#slide-caption");
        const cntEl = root.querySelector("#slide-counter");
        const progEl = root.querySelector("#slide-progress");
        const toggleBtn = root.querySelector("#btn-toggle-play");

        function scheduleNext() {{
          if (slideTimer) clearTimeout(slideTimer);
          if (!playing || photos.length === 0) return;
          const current = photos[slideIdx];
          const delay = current && current.isMystery ? 6000 : 4800;
          slideTimer = setTimeout(() => {{
            if (slideIdx + 1 >= photos.length) {{
              renderFinalePhase();
            }} else {{
              slideIdx += 1;
              showSlide(slideIdx);
            }}
          }}, delay);
        }}

        function showSlide(idx) {{
          if (photos.length === 0) return;
          const p = photos[idx];
          stageEl.innerHTML = `<img key="${{idx}}" src="${{p.dataUrl}}" alt="${{esc(p.caption)}}" />`;
          monthEl.textContent = p.month || "MEMORY";
          capEl.textContent = p.caption || "";
          cntEl.textContent = `${{idx + 1}} / ${{photos.length}}`;
          progEl.style.width = `${{Math.round(((idx + 1) / photos.length) * 100)}}%`;
          scheduleNext();
        }}

        root.querySelector("#btn-prev-slide").addEventListener("click", () => {{
          slideIdx = (slideIdx - 1 + photos.length) % photos.length;
          showSlide(slideIdx);
        }});
        root.querySelector("#btn-next-slide").addEventListener("click", () => {{
          if (slideIdx + 1 >= photos.length) {{
            renderFinalePhase();
          }} else {{
            slideIdx += 1;
            showSlide(slideIdx);
          }}
        }});
        toggleBtn.addEventListener("click", () => {{
          playing = !playing;
          toggleBtn.textContent = playing ? "Pause" : "Play";
          if (playing) scheduleNext();
          else if (slideTimer) clearTimeout(slideTimer);
        }});

        if (photos.length > 0) showSlide(0);
        else renderFinalePhase();
        const audioEl = root.querySelector("#bg-audio");
        const muteBtn = root.querySelector("#btn-mute-audio");
        if (audioEl) audioEl.play().catch(() => {{}});
        if (audioEl && muteBtn) {{
          muteBtn.addEventListener("click", () => {{
            audioEl.muted = !audioEl.muted;
            muteBtn.textContent = audioEl.muted ? "Unmute Music" : "Mute Music";
          }});
        }}
      }}

      function renderFinalePhase() {{
        stopTimers();
        root.hidden = false;
        root.innerHTML =
          `<div class="phase-card" id="finale-phase">` +
          `<div class="unlock-hero">` +
          `<h1 style="color:#22ff88;font-size:2.75rem;margin:0 0 0.35rem;">${{esc(vault.headline)}}</h1>` +
          `<p style="font-size:1.5rem;margin:0 0 0.35rem;color:#e2f7f2;">${{esc(vault.subtitle)}}</p>` +
          `<p style="font-size:1.18rem;margin:0;color:#ffb000;font-weight:600;">${{esc(vault.finaleTitle || "Happy 32nd Birthday, Kuntal & Congrats on Your Master's, Ashley!")}}</p>` +
          `</div>` +
          `<div class="letter">${{esc(vault.giftMessage)}}</div>` +
          `<div style="display:flex;flex-wrap:wrap;gap:0.65rem;margin-bottom:1.25rem;">` +
          (hasVideo ? `<button type="button" id="btn-replay-video">Replay Video</button>` : "") +
          `<button type="button" id="btn-replay-show">Replay Slideshow</button>` +
          `<button type="button" class="success" id="btn-save-case">Save Case File (.zip)</button>` +
          `</div>` +
          `<div class="gallery">${{(vault.photos || []).map((p, i) =>
            `<div class="photo-card" data-idx="${{i}}" style="animation-delay:${{0.12 + i * 0.04}}s;"><img src="${{p.dataUrl}}" alt="${{esc(p.caption)}}" /><div class="photo-caption">${{esc(p.caption)}}</div></div>`
          ).join("")}}</div>` +
          `<pre class="summary">${{esc(vault.caseSummary)}}</pre>` +
          `</div>`;

        root.querySelectorAll(".photo-card").forEach((el) => {{
          el.addEventListener("click", () => openLightbox(vault.photos[Number(el.dataset.idx)]));
        }});
        const replayVidBtn = root.querySelector("#btn-replay-video");
        if (replayVidBtn) replayVidBtn.addEventListener("click", renderVideoPhase);
        root.querySelector("#btn-replay-show").addEventListener("click", renderSlideshowPhase);
        root.querySelector("#btn-save-case").addEventListener("click", () => downloadCaseZip(token));
      }}

      if (hasVideo) renderVideoPhase();
      else renderSlideshowPhase();
    }}

    document.getElementById("unlock-btn").addEventListener("click", unlockVault);
    document.getElementById("vault-pw").addEventListener("keydown", (ev) => {{
      if (ev.key === "Enter") unlockVault();
    }});
    fetch("/api/status").catch(() => {{}});
  </script>
</body>
</html>
"""


class VaultHandler(BaseHTTPRequestHandler):
    def serve_media(self, media_path: Path | None, mime_map: dict[str, str], query_str: str) -> None:
        params = urllib.parse.parse_qs(query_str)
        token = (params.get("token") or [""])[0]
        if not token or token not in UNLOCKED_SESSIONS:
            self.send_response(403)
            self.end_headers()
            return
        if not media_path:
            self.send_response(404)
            self.end_headers()
            return
        ext = media_path.suffix.lower()
        ctype = mime_map.get(ext) or mimetypes.guess_type(str(media_path))[0]
        content_type = ctype or "application/octet-stream"
        data = media_path.read_bytes()
        total = len(data)
        range_header = self.headers.get("Range")
        if range_header and range_header.startswith("bytes="):
            spec = range_header[6:].split(",", 1)[0].strip()
            start_str, _, end_str = spec.partition("-")
            start = int(start_str) if start_str else 0
            end = int(end_str) if end_str else total - 1
            end = min(end, total - 1)
            if start <= end < total:
                chunk = data[start : end + 1]
                self.send_response(206)
                self.send_header("Content-Type", content_type)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {{start}}-{{end}}/{{total}}")
                self.send_header("Content-Length", str(len(chunk)))
                self.end_headers()
                self.wfile.write(chunk)
                return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(total))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path in ("/", "/index.html"):
            body = INDEX_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("X-Debug-Endpoint", "/api/status")
            self.send_header("X-Vault-Debug-Trace", K3_B64)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if parsed.path == "/robots.txt":
            body = b"User-agent: *\\nDisallow: /debug-trace\\nDisallow: /api/status\\nDisallow: /api/unlock\\n"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if parsed.path in ("/api/status", "/debug-trace", "/debug"):
            payload = json.dumps(
                {{
                    "service": "rogue-birthday-vault",
                    "port": PORT,
                    "status": "LOCKED",
                    "debug_mode": True,
                    "warning": "TODO disable debug trace before locking Brenden's gift",
                    "leaked_stage_token_b64": K3_B64,
                }},
                indent=2,
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("X-Vault-Debug-Trace", K3_B64)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        if parsed.path == "/api/case-file.zip":
            params = urllib.parse.parse_qs(parsed.query)
            token = (params.get("token") or [""])[0]
            vault = UNLOCKED_SESSIONS.get(token)
            if not vault:
                self.send_response(403)
                self.end_headers()
                return
            zip_bytes = build_case_zip(vault)
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Disposition", 'attachment; filename="Kuntal_Birthday_Case_File.zip"')
            self.send_header("Content-Length", str(len(zip_bytes)))
            self.end_headers()
            self.wfile.write(zip_bytes)
            return
        if parsed.path == "/api/video":
            self.serve_media(find_vijay_video(), VIDEO_MIMES, parsed.query)
            return
        if parsed.path == "/api/audio":
            self.serve_media(find_slideshow_audio(), AUDIO_MIMES, parsed.query)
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
            token = secrets.token_urlsafe(24)
            UNLOCKED_SESSIONS[token] = vault
            payload = json.dumps(
                {{
                    "ok": True,
                    "vault": vault,
                    "token": token,
                    "hasVideo": find_vijay_video() is not None,
                    "hasLocalAudio": find_slideshow_audio() is not None,
                }}
            ).encode("utf-8")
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


DECOY_PORTS: dict[int, tuple[str, str, str]] = {decoy_ports_repr}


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


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return str(s.getsockname()[0])
    except OSError:
        return ""


if __name__ == "__main__":
    lan_ip = get_lan_ip()
    for dport, (banner, ctype, dbody) in DECOY_PORTS.items():
        if dport == PORT:
            continue
        try:
            srv = ThreadingHTTPServer(("0.0.0.0", dport), make_decoy_handler(banner, ctype, dbody))
            threading.Thread(target=srv.serve_forever, daemon=True).start()
            print(f"[decoy-server] Listening on http://localhost:{{dport}} ({{banner}})")
        except OSError as exc:
            print(f"[decoy-server] Skipping decoy port {{dport}}: {{exc}}")

    print(f"[vault-server] Open locally at:  http://localhost:{{PORT}}")
    if lan_ip:
        print(f"[vault-server] LAN / remote URL: http://{{lan_ip}}:{{PORT}}")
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
        "finaleTitle": "Happy 32nd Birthday, Kuntal & Congrats on Your Master's, Ashley!",
        "finaleBody": (
            "Congratulations to Ashley on earning her Master's degree, and happy 32nd birthday to Kuntal! "
            "Wishing the two of you a lifetime of laughter, adventures, and growing old together happily."
        ),
        "youtubeVideoId": "1kPFYpYqDLc",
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

    media_out = out_dir / "media"
    if media_out.exists():
        shutil.rmtree(media_out)
    media_out.mkdir(parents=True, exist_ok=True)

    video_dir = ROOT_DIR / "private-assets" / "video"
    if video_dir.exists():
        videos = sorted(
            f for f in video_dir.iterdir()
            if f.is_file() and f.suffix.lower() in {".mp4", ".mov", ".webm", ".m4v"}
        )
        if videos:
            shutil.copy2(videos[0], media_out / f"vijay_video{videos[0].suffix.lower()}")

    audio_dir = ROOT_DIR / "private-assets" / "audio"
    if audio_dir.exists():
        audios = sorted(
            f for f in audio_dir.iterdir()
            if f.is_file() and f.suffix.lower() in {".mp3", ".m4a", ".wav", ".ogg", ".webm"}
        )
        if audios:
            shutil.copy2(audios[0], media_out / f"slideshow_music{audios[0].suffix.lower()}")

    drop_video_dir = out_dir / "drop-vijay-video-here"
    drop_audio_dir = out_dir / "drop-music-here"
    drop_video_dir.mkdir(parents=True, exist_ok=True)
    drop_audio_dir.mkdir(parents=True, exist_ok=True)
    (drop_video_dir / "DROP_VIDEO_HERE.txt").write_text(
        "Drop Vijay's video (.mp4, .mov, .webm, or .m4v) into this folder via File Explorer.\n"
        "Any filename works, and you do NOT need to restart python server.py.\n"
        "If this folder is empty when the vault unlocks, it automatically skips straight to the slideshow.\n",
        encoding="utf-8",
    )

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

Copy this entire `dummy-server/` folder (`server.py`, `vault.enc.json`, `media/`, `drop-vijay-video-here/`, `drop-music-here/`, `README.md`) onto your spare/dummy Windows laptop before the party.

## Quick-Drop Folders (No Restart Needed!)
- **Vijay's Video (`dummy-server/drop-vijay-video-here/`):** Drop any `.mp4`, `.mov`, `.webm`, or `.m4v` file directly into this folder via File Explorer (even after `python server.py` is already running). If no video is present when the vault is unlocked, it automatically skips straight to the slideshow.
- **Slideshow Music (`media/` or `dummy-server/drop-music-here/`):** `slideshow.m4a` (`grentperez - Old With You`) is pre-bundled into `media/` from `private-assets/audio/`, or you can drop an `.mp3`/`.m4a` override into `drop-music-here/`.

## Configured Target
- **Expected LAN IP:** `{ip}`
- **Real Vault Port:** `{port}`
- **Decoy Ports (Breadcrumb Trail):** `80` / `443` (hint -> `8080`), `8080` (smart-home chat -> `30000-32000`), `30080` (Hackerman Shareware), `30420` (Rick Roll), `31000` (Smart Doorbell)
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
   curl -i http://{ip}:{port}
   curl http://{ip}:{port}/debug-trace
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
