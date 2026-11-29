"""Generate Stage 6 3-certificate PEM bundle hiding the bogus 1969 'Trust Me Bro CA' cert."""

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

        # 1. Clean HomeLab Intermediate CA + clean decoy leaf cert (shown first by `openssl x509`).
        homelab_cnf = tmp_dir / "homelab.cnf"
        homelab_cnf.write_text(
            """[ req ]
prompt = no
distinguished_name = dn
req_extensions = v3_req

[ dn ]
C = US
O = HomeLab Network Ops
OU = Edge TLS Listener
CN = gateway.homelab.local

[ v3_req ]
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
subjectAltName = @alt_names

[ alt_names ]
DNS.1 = gateway.homelab.local
DNS.2 = proxy.homelab.local
""",
            encoding="utf-8",
        )

        ext_leaf_cnf = tmp_dir / "ext_leaf.cnf"
        ext_leaf_cnf.write_text(
            """basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
subjectAltName = DNS:gateway.homelab.local,DNS:proxy.homelab.local
""",
            encoding="utf-8",
        )

        run_openssl(openssl, ["genrsa", "-out", "homelab_ca.key", "2048"], tmp_dir)
        run_openssl(
            openssl,
            [
                "req",
                "-new",
                "-x509",
                "-key",
                "homelab_ca.key",
                "-days",
                "1825",
                "-subj",
                "/C=US/O=HomeLab Network Ops/CN=HomeLab Intermediate CA",
                "-out",
                "homelab_ca.crt",
            ],
            tmp_dir,
        )

        run_openssl(openssl, ["genrsa", "-out", "decoy_leaf.key", "2048"], tmp_dir)
        run_openssl(
            openssl,
            ["req", "-new", "-key", "decoy_leaf.key", "-config", "homelab.cnf", "-out", "decoy_leaf.csr"],
            tmp_dir,
        )
        run_openssl(
            openssl,
            [
                "x509",
                "-req",
                "-in",
                "decoy_leaf.csr",
                "-CA",
                "homelab_ca.crt",
                "-CAkey",
                "homelab_ca.key",
                "-CAcreateserial",
                "-days",
                "730",
                "-sha256",
                "-extfile",
                "ext_leaf.cnf",
                "-out",
                "decoy_leaf.crt",
            ],
            tmp_dir,
        )

        # 2. Rogue 1969-1970 cert signed by ephemeral Trust Me Bro Root CA (no "Security Token" label).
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
OU = Totally Normal Operations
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

        run_openssl(openssl, ["genrsa", "-out", "leaf.key", "2048"], tmp_dir)
        run_openssl(
            openssl,
            ["req", "-new", "-key", "leaf.key", "-config", "ca.cnf", "-out", "leaf.csr"],
            tmp_dir,
        )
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

        decoy_text = run_openssl(openssl, ["x509", "-in", "decoy_leaf.crt", "-text", "-noout"], tmp_dir)
        rogue_text = run_openssl(openssl, ["x509", "-in", "leaf.crt", "-text", "-noout"], tmp_dir)

        assert k7 not in decoy_text and "Trust Me Bro CA" not in decoy_text
        assert "Trust Me Bro CA" in rogue_text
        assert "1969" in rogue_text and "1970" in rogue_text
        assert k7 in rogue_text
        assert "Security Token" not in rogue_text

        cert1_pem = run_openssl(openssl, ["x509", "-in", "decoy_leaf.crt", "-outform", "PEM"], tmp_dir)
        cert2_pem = run_openssl(openssl, ["x509", "-in", "leaf.crt", "-outform", "PEM"], tmp_dir)
        cert3_pem = run_openssl(openssl, ["x509", "-in", "homelab_ca.crt", "-outform", "PEM"], tmp_dir)

        bundle_pem = cert1_pem.strip() + "\n" + cert2_pem.strip() + "\n" + cert3_pem.strip() + "\n"
        assert bundle_pem.count("-----BEGIN CERTIFICATE-----") == 3
        out_path.write_text(bundle_pem, encoding="utf-8")

    print(f"[gen_stage6_cert] Using config: {cfg_path.name}")
    print(f"[gen_stage6_cert] Wrote 3-cert bundle to {out_path}")


if __name__ == "__main__":
    main()
