"""Prepare Stage 4 audit PDFs: two SHAttered collision files and two neutral decoys."""

from __future__ import annotations

import hashlib
from pathlib import Path
import requests

from config_loader import ROOT_DIR, load_host_config

EXPECTED_SHATTERED_SHA1 = "38762cf7f55934b34d179ae6a4c80cadccbb7f0a"
SHATTERED_TARGETS = {
    "audit-01.pdf": (
        "https://shattered.io/static/shattered-1.pdf",
        "document-a.pdf",
    ),
    "audit-03.pdf": (
        "https://shattered.io/static/shattered-2.pdf",
        "document-b.pdf",
    ),
}
LEGACY_FILES = ("document-a.pdf", "document-b.pdf", "document-c.pdf")


def sha1_and_sha256(path: Path) -> tuple[str, str]:
    """Return lowercase hex (sha1, sha256) digests for a file."""
    data = path.read_bytes()
    return hashlib.sha1(data).hexdigest(), hashlib.sha256(data).hexdigest()


def build_decoy_pdf(path: Path, title: str, ref_code: str) -> None:
    """Create a minimal valid single-page PDF unrelated to the SHAttered collision pair."""
    stream = (
        f"BT\n"
        f"/F1 18 Tf\n"
        f"50 740 Td\n"
        f"({title}) Tj\n"
        f"0 -32 Td\n"
        f"/F1 12 Tf\n"
        f"(Status: Verified by External Vendor Assurance.) Tj\n"
        f"0 -20 Td\n"
        f"(Archive Batch: {ref_code}) Tj\n"
        f"ET\n"
    ).encode("ascii")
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


def prepare_shattered_pdf(assets_dir: Path, filename: str, url: str, legacy_name: str) -> None:
    """Ensure the SHAttered PDF is cached at dest, migrating legacy cache or downloading."""
    dest = assets_dir / filename
    if dest.exists() and hashlib.sha1(dest.read_bytes()).hexdigest() == EXPECTED_SHATTERED_SHA1:
        print(f"[gen_stage4_assets] Cached valid {dest.name}")
        return

    legacy_path = assets_dir / legacy_name
    if legacy_path.exists() and hashlib.sha1(legacy_path.read_bytes()).hexdigest() == EXPECTED_SHATTERED_SHA1:
        dest.write_bytes(legacy_path.read_bytes())
        print(f"[gen_stage4_assets] Migrated cached {legacy_name} -> {dest.name}")
        return

    print(f"[gen_stage4_assets] Downloading {url} -> {dest.name} ...")
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    dest.write_bytes(resp.content)


def main() -> None:
    cfg, _ = load_host_config()
    assets_dir = ROOT_DIR / "public" / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)

    for filename, (url, legacy_name) in SHATTERED_TARGETS.items():
        prepare_shattered_pdf(assets_dir, filename, url, legacy_name)

    for legacy_name in LEGACY_FILES:
        legacy_path = assets_dir / legacy_name
        if legacy_path.exists():
            legacy_path.unlink()
            print(f"[gen_stage4_assets] Removed legacy {legacy_name}")

    decoy_02 = assets_dir / "audit-02.pdf"
    decoy_04 = assets_dir / "audit-04.pdf"
    build_decoy_pdf(decoy_02, "Vendor Audit Manifest - Record 02", "STG-2026-02")
    build_decoy_pdf(decoy_04, "Vendor Integrity Receipt - Record 04", "STG-2026-04")

    sha1_01, sha256_01 = sha1_and_sha256(assets_dir / "audit-01.pdf")
    sha1_02, sha256_02 = sha1_and_sha256(decoy_02)
    sha1_03, sha256_03 = sha1_and_sha256(assets_dir / "audit-03.pdf")
    sha1_04, sha256_04 = sha1_and_sha256(decoy_04)

    assert sha1_01 == EXPECTED_SHATTERED_SHA1, f"Unexpected SHA-1 for audit-01: {sha1_01}"
    assert sha1_03 == EXPECTED_SHATTERED_SHA1, f"Unexpected SHA-1 for audit-03: {sha1_03}"
    assert sha256_01 != sha256_03, "audit-01 and audit-03 must have distinct SHA-256 hashes!"
    assert len({sha1_01, sha1_02, sha1_04}) == 3, "Decoys must have unique SHA-1 hashes!"
    assert len({sha256_01, sha256_02, sha256_03, sha256_04}) == 4, "All 4 PDFs must have unique SHA-256 hashes!"

    configured_k5 = cfg["keys"]["k5"].strip().lower()
    assert sha256_03.startswith(configured_k5), (
        f"Config k5 ({configured_k5}) must be prefix of audit-03 SHA-256 ({sha256_03})"
    )

    print(f"[gen_stage4_assets] Verified SHA-1 collision (01 & 03): {sha1_01}")
    print(f"[gen_stage4_assets] audit-01 SHA-256: {sha256_01}")
    print(f"[gen_stage4_assets] audit-02 SHA-1:   {sha1_02}")
    print(f"[gen_stage4_assets] audit-03 SHA-256: {sha256_03}")
    print(f"[gen_stage4_assets] audit-04 SHA-1:   {sha1_04}")


if __name__ == "__main__":
    main()
