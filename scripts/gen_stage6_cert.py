"""Generate Stage 6 bogus X.509 PEM certificate issued by 'Trust Me Bro CA' (1969-1970)."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from config_loader import ROOT_DIR, load_host_config


def find_openssl() -> str:
    exe = shutil.which("openssl")
    if exe:
        return exe
    fallback = Path(r"C:\msys64\mingw64\bin\openssl.exe")
    if fallback.exists():
        return str(fallback)
    raise RuntimeError("openssl executable not found on PATH or C:\\msys64\\mingw64\\bin\\openssl.exe")


def run_openssl(openssl: str, args: list[str], cwd: Path) -> str:
    proc = subprocess.run(
        [openssl, *args],
        cwd=cwd,
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(
            f"openssl {' '.join(args)} failed ({proc.returncode}):\n{proc.stderr}\n{proc.stdout}"
        )
    return proc.stdout


def main() -> None:
    cfg, cfg_path = load_host_config()
    k7 = cfg["keys"]["k7"]
    openssl = find_openssl()

    out_path = ROOT_DIR / "public" / "assets" / "stage6-cert.pem"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        (tmp_dir / "newcerts").mkdir()
        (tmp_dir / "index.txt").write_text("", encoding="utf-8")
        (tmp_dir / "serial").write_text("1000\n", encoding="utf-8")

        ca_cnf = tmp_dir / "ca.cnf"
        ca_cnf.write_text(
            f"""[ ca ]
default_ca = CA_default

[ CA_default ]
dir = .
new_certs_dir = $dir/newcerts
database = $dir/index.txt
serial = $dir/serial
private_key = $dir/ca.key
certificate = $dir/ca.crt
default_md = sha256
policy = policy_loose
copy_extensions = copy

[ policy_loose ]
countryName = optional
stateOrProvinceName = optional
organizationName = optional
organizationalUnitName = optional
commonName = supplied

[ req ]
prompt = no
distinguished_name = dn
req_extensions = v3_req

[ dn ]
C = US
O = Definitely Legit Vendor Corp
OU = Security Token ({k7})
CN = portal.birthday-incident.invalid

[ v3_req ]
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
subjectAltName = @alt_names

[ alt_names ]
DNS.1 = portal.birthday-incident.invalid
DNS.2 = {k7}.trustmebro.invalid
""",
            encoding="utf-8",
        )

        # Generate ephemeral CA key + cert (never written to workspace).
        run_openssl(openssl, ["genrsa", "-out", "ca.key", "2048"], tmp_dir)
        run_openssl(
            openssl,
            [
                "req",
                "-new",
                "-x509",
                "-key",
                "ca.key",
                "-days",
                "365",
                "-subj",
                "/C=US/O=Trust Me Bro CA/CN=Trust Me Bro Root CA",
                "-out",
                "ca.crt",
            ],
            tmp_dir,
        )

        # Generate leaf key + CSR.
        run_openssl(openssl, ["genrsa", "-out", "leaf.key", "2048"], tmp_dir)
        run_openssl(
            openssl,
            ["req", "-new", "-key", "leaf.key", "-config", "ca.cnf", "-out", "leaf.csr"],
            tmp_dir,
        )

        # Sign with explicit 1969-01-01 to 1970-01-01 UTCTime dates.
        run_openssl(
            openssl,
            [
                "ca",
                "-batch",
                "-config",
                "ca.cnf",
                "-startdate",
                "690101000000Z",
                "-enddate",
                "700101000000Z",
                "-in",
                "leaf.csr",
                "-out",
                "leaf.crt",
            ],
            tmp_dir,
        )

        cert_text = run_openssl(openssl, ["x509", "-in", "leaf.crt", "-text", "-noout"], tmp_dir)
        assert "Trust Me Bro CA" in cert_text, "Issuer missing Trust Me Bro CA"
        assert "1969" in cert_text and "1970" in cert_text, "Validity must span 1969-1970"
        assert k7 in cert_text, "Hidden k7 missing from certificate text"

        run_openssl(
            openssl,
            ["x509", "-in", "leaf.crt", "-outform", "PEM", "-out", str(out_path)],
            tmp_dir,
        )

    print(f"[gen_stage6_cert] Using config: {cfg_path.name}")
    print(f"[gen_stage6_cert] Wrote {out_path}")


if __name__ == "__main__":
    main()
