"""Download/verify 2017 SHAttered PDFs (A & B) and create decoy PDF (C) for Stage 4."""

from __future__ import annotations

import hashlib
from pathlib import Path
import requests

from config_loader import ROOT_DIR, load_host_config

EXPECTED_SHATTERED_SHA1 = "38762cf7f55934b34d179ae6a4c80cadccbb7f0a"
SHATTERED_URLS = {
    "document-a.pdf": "https://shattered.io/static/shattered-1.pdf",
    "document-b.pdf": "https://shattered.io/static/shattered-2.pdf",
}


def sha1_and_sha256(path: Path) -> tuple[str, str]:
    data = path.read_bytes()
    return hashlib.sha1(data).hexdigest(), hashlib.sha256(data).hexdigest()


def build_decoy_pdf(path: Path) -> None:
    """Create a minimal valid single-page PDF unrelated to the SHAttered collision pair."""
    stream = (
        b"BT\n"
        b"/F1 18 Tf\n"
        b"50 740 Td\n"
        b"(Vendor Integrity Receipt - Document C) Tj\n"
        b"0 -32 Td\n"
        b"/F1 12 Tf\n"
        b"(Status: Totally Verified By Trust Me Bro Security Labs.) Tj\n"
        b"0 -20 Td\n"
        b"(TLS Private Key Backup: 4) Tj\n"
        b"ET\n"
    )
    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii")
        + stream
        + b"endstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]
    parts = [b"%PDF-1.4\n"]
    offsets = [0]
    for obj in objects:
        offsets.append(sum(len(p) for p in parts))
        parts.append(obj)
    xref_pos = sum(len(p) for p in parts)
    xref_lines = [f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii")]
    for off in offsets[1:]:
        xref_lines.append(f"{off:010d} 00000 n \n".encode("ascii"))
    trailer = (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_pos}\n%%EOF\n"
    ).encode("ascii")
    path.write_bytes(b"".join(parts + xref_lines + [trailer]))


def download_if_needed(url: str, dest: Path) -> None:
    if dest.exists() and hashlib.sha1(dest.read_bytes()).hexdigest() == EXPECTED_SHATTERED_SHA1:
        print(f"[gen_stage4_assets] Cached valid {dest.name}")
        return
    print(f"[gen_stage4_assets] Downloading {url} -> {dest.name} ...")
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    dest.write_bytes(resp.content)


def main() -> None:
    cfg, _ = load_host_config()
    assets_dir = ROOT_DIR / "public" / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)

    for filename, url in SHATTERED_URLS.items():
        download_if_needed(url, assets_dir / filename)

    decoy_path = assets_dir / "document-c.pdf"
    build_decoy_pdf(decoy_path)

    sha1_a, sha256_a = sha1_and_sha256(assets_dir / "document-a.pdf")
    sha1_b, sha256_b = sha1_and_sha256(assets_dir / "document-b.pdf")
    sha1_c, sha256_c = sha1_and_sha256(decoy_path)

    assert sha1_a == EXPECTED_SHATTERED_SHA1, f"Unexpected SHA-1 for A: {sha1_a}"
    assert sha1_b == EXPECTED_SHATTERED_SHA1, f"Unexpected SHA-1 for B: {sha1_b}"
    assert sha256_a != sha256_b, "A and B must have distinct SHA-256 hashes!"
    assert sha1_c != sha1_a and sha256_c != sha256_a, "Decoy C must differ from A/B!"

    configured_k5 = cfg["keys"]["k5"].strip().lower()
    assert sha1_a.startswith(configured_k5), (
        f"Config k5 ({configured_k5}) must be prefix of {sha1_a}"
    )

    print(f"[gen_stage4_assets] Verified SHA-1 collision: {sha1_a}")
    print(f"[gen_stage4_assets] A SHA-256: {sha256_a}")
    print(f"[gen_stage4_assets] B SHA-256: {sha256_b}")
    print(f"[gen_stage4_assets] C SHA-1:   {sha1_c}")


if __name__ == "__main__":
    main()
