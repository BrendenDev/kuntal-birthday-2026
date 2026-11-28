"""Run all puzzle asset generators in sequence."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

SCRIPTS = [
    "gen_pcap.py",
    "gen_stage2_server.py",
    "gen_stage4_assets.py",
    "gen_stage5_xor.py",
    "gen_stage6_cert.py",
]


def main() -> None:
    scripts_dir = Path(__file__).resolve().parent
    for name in SCRIPTS:
        script_path = scripts_dir / name
        print(f"\n=== Running {name} ===")
        res = subprocess.run([sys.executable, str(script_path)], check=False)
        if res.returncode != 0:
            raise SystemExit(res.returncode)
    print("\nAll puzzle assets generated and verified successfully.")


if __name__ == "__main__":
    main()
