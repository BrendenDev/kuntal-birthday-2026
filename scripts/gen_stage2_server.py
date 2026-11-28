"""Generate Stage 2 Dummy Laptop HTTP server payload and host setup guide."""

from __future__ import annotations

import base64
from config_loader import ROOT_DIR, load_host_config


def main() -> None:
    cfg, cfg_path = load_host_config()
    ip = cfg["dummyLaptopIp"]
    port = int(cfg.get("dummyLaptopPort", 31337))
    k3 = cfg["keys"]["k3"]
    k3_b64 = base64.b64encode(k3.encode("utf-8")).decode("ascii")

    out_dir = ROOT_DIR / "dummy-server"
    out_dir.mkdir(parents=True, exist_ok=True)

    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>TOTALLY_LEGIT_ENDPOINT // PORT {port}</title>
  <style>
    body {{
      background: #090d12;
      color: #39ff14;
      font-family: Consolas, "Courier New", monospace;
      margin: 0;
      padding: 2.5rem;
      line-height: 1.6;
    }}
    .box {{
      max-width: 820px;
      margin: 0 auto;
      border: 2px solid #39ff14;
      padding: 2rem;
      background: #0f1620;
    }}
    .token {{
      background: #05080b;
      border: 1px dashed #58a6ff;
      color: #58a6ff;
      padding: 1rem;
      font-size: 1.35rem;
      word-break: break-all;
    }}
    .muted {{ color: #8b949e; }}
  </style>
</head>
<body>
  <div class="box">
<pre>
 _   _    _    ____ _  _______ ____  __  __    _    _   _ 
| | | |  / \\  / ___| |/ / ____|  _ \\|  \\/  |  / \\  | \\ | |
| |_| | / _ \\| |   | ' /|  _| | |_) | |\\/| | / _ \\ |  \\| |
|  _  |/ ___ \\ |___| . \\| |___|  _ <| |  | |/ ___ \\| |\\  |
|_| |_/_/   \\_\\____|_|\\_\\_____|_| \\_\\_|  |_/_/   \\_\\_| \\_|
      ENDPOINT DIAGNOSTIC BANNER // PORT {port}
</pre>
    <p><strong>STATUS:</strong> Definitely NOT an attacker staging node. Nothing to see here, Kuntal.</p>
    <p><strong>NEXT_STAGE_BLOB (Base64):</strong></p>
    <div class="token" id="stage3-b64">{k3_b64}</div>
    <p class="muted">Decode the Base64 string above and submit it in the SOC Incident Console to unlock Stage 3.</p>
  </div>
</body>
</html>
"""
    (out_dir / "index.html").write_text(html, encoding="utf-8")

    readme = f"""# Stage 2 Dummy Attack Server — Setup Guide

Copy this entire `dummy-server/` folder onto your spare/dummy Windows laptop before the party.

## Configured Target
- **Expected LAN IP:** `{ip}`
- **Port:** `{port}`
- **Served Base64 Token:** `{k3_b64}`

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
   Confirm the IPv4 address matches `{ip}` (set a router DHCP reservation in advance if possible; otherwise update `dummyLaptopIp` in `host.config.json` and rebuild).
5. **Start the Dummy Server:**
   ```powershell
   cd path\\to\\dummy-server
   python -m http.server {port}
   ```
6. **Smoke Test from Another Machine:**
   ```powershell
   nmap -sV -p {port} {ip}
   curl http://{ip}:{port}
   ```

## Post-Party Cleanup
1. Press `Ctrl+C` in the terminal running `python -m http.server {port}`.
2. **Re-enable Windows Firewall:**
   ```powershell
   Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled True
   ```
"""
    (out_dir / "README.md").write_text(readme, encoding="utf-8")
    print(f"[gen_stage2_server] Using config: {cfg_path.name}")
    print(f"[gen_stage2_server] Wrote {out_dir / 'index.html'} and {out_dir / 'README.md'}")


if __name__ == "__main__":
    main()
