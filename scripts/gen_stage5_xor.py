"""Generate Stage 5 single-byte XOR blob masquerading as 'AES-4096 Military-Grade Encryption'."""

from __future__ import annotations

from config_loader import ROOT_DIR, load_host_config

XOR_KEY = 0x42


def main() -> None:
    cfg, cfg_path = load_host_config()
    k6 = cfg["keys"]["k6"]

    plaintext = (
        "VENDOR_CRYPTO_HEADER: AES-4096-MILITARY-GRADE-TURBO-EDITION // "
        "REAL_CIPHER: SINGLE_BYTE_XOR // "
        f"STAGE_6_KEY: {k6} // "
        "NOTE: Nice CyberChef XOR Brute Force, Kuntal."
    ).encode("utf-8")

    cipher = bytes(b ^ XOR_KEY for b in plaintext)
    recovered = bytes(b ^ XOR_KEY for b in cipher)
    assert recovered == plaintext

    out_path = ROOT_DIR / "public" / "assets" / "stage5-vault.bin"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(cipher)

    print(f"[gen_stage5_xor] Using config: {cfg_path.name}")
    print(f"[gen_stage5_xor] Wrote {out_path} ({len(cipher)} bytes, XOR key 0x{XOR_KEY:02x})")


if __name__ == "__main__":
    main()
