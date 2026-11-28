"""Generate Stage 0 PCAP (evidence.pcap) and INCIDENT_BRIEFING.txt without external deps."""

from __future__ import annotations

import socket
import struct
import time
from pathlib import Path

from config_loader import ROOT_DIR, load_host_config


def internet_checksum(data: bytes) -> int:
    """Compute standard RFC 1071 16-bit one's-complement checksum."""
    if len(data) % 2 == 1:
        data += b"\x00"
    total = 0
    for i in range(0, len(data), 2):
        total += (data[i] << 8) + data[i + 1]
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def mac_bytes(mac: str) -> bytes:
    return bytes(int(part, 16) for part in mac.split(":"))


def build_ethernet_frame(src_mac: str, dst_mac: str, ethertype: int, payload: bytes) -> bytes:
    return mac_bytes(dst_mac) + mac_bytes(src_mac) + struct.pack("!H", ethertype) + payload


def build_ipv4_packet(
    src_ip: str, dst_ip: str, protocol: int, ident: int, payload: bytes, ttl: int = 64
) -> bytes:
    version_ihl = (4 << 4) | 5
    tos = 0
    total_length = 20 + len(payload)
    flags_frag = 0x4000  # Don't fragment
    src = socket.inet_aton(src_ip)
    dst = socket.inet_aton(dst_ip)
    header_wo_csum = struct.pack(
        "!BBHHHBBH4s4s",
        version_ihl,
        tos,
        total_length,
        ident,
        flags_frag,
        ttl,
        protocol,
        0,
        src,
        dst,
    )
    csum = internet_checksum(header_wo_csum)
    header = struct.pack(
        "!BBHHHBBH4s4s",
        version_ihl,
        tos,
        total_length,
        ident,
        flags_frag,
        ttl,
        protocol,
        csum,
        src,
        dst,
    )
    return header + payload


def build_tcp_segment(
    src_ip: str,
    dst_ip: str,
    src_port: int,
    dst_port: int,
    seq: int,
    ack: int,
    flags: int,
    payload: bytes,
) -> bytes:
    offset_reserved = (5 << 4) | 0
    window = 65535
    tcp_wo_csum = (
        struct.pack(
            "!HHLLBBHHH",
            src_port,
            dst_port,
            seq,
            ack,
            offset_reserved,
            flags,
            window,
            0,
            0,
        )
        + payload
    )
    pseudo = (
        socket.inet_aton(src_ip)
        + socket.inet_aton(dst_ip)
        + struct.pack("!BBH", 0, 6, len(tcp_wo_csum))
    )
    csum = internet_checksum(pseudo + tcp_wo_csum)
    return (
        struct.pack(
            "!HHLLBBHHH",
            src_port,
            dst_port,
            seq,
            ack,
            offset_reserved,
            flags,
            window,
            csum,
            0,
        )
        + payload
    )


def build_icmp_echo(icmp_type: int, ident: int, seq: int, payload: bytes) -> bytes:
    header_wo_csum = struct.pack("!BBHHH", icmp_type, 0, 0, ident, seq) + payload
    csum = internet_checksum(header_wo_csum)
    return struct.pack("!BBHHH", icmp_type, 0, csum, ident, seq) + payload


def write_pcap(path: Path, packets: list[tuple[float, bytes]]) -> None:
    """Write a standard little-endian libpcap capture file."""
    global_header = struct.pack("<IHHIIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1)
    chunks = [global_header]
    for ts, frame in packets:
        sec = int(ts)
        usec = int((ts - sec) * 1_000_000)
        chunks.append(struct.pack("<IIII", sec, usec, len(frame), len(frame)))
        chunks.append(frame)
    path.write_bytes(b"".join(chunks))


def main() -> None:
    cfg, cfg_path = load_host_config()
    case_url = cfg["caseUrl"]
    k1 = cfg["keys"]["k1"]

    usb_dir = ROOT_DIR / "usb-kit"
    usb_dir.mkdir(parents=True, exist_ok=True)

    base_ts = int(time.mktime((2026, 11, 28, 18, 30, 0, 0, 0, -1)))
    src_mac = "02:42:ac:11:00:0a"
    dst_mac = "02:42:ac:11:00:63"

    http_decoys = [
        (
            "10.42.0.14",
            "10.42.0.80",
            51204,
            80,
            b"GET /toast/brownness?level=burnt HTTP/1.1\r\n"
            b"Host: toaster.local\r\n"
            b"User-Agent: SmartToaster OS 1.0\r\n"
            b"Accept: */*\r\n\r\n",
        ),
        (
            "10.42.0.18",
            "10.42.0.80",
            51209,
            80,
            b"GET /inventory/protein HTTP/1.1\r\n"
            b"Host: fridge.local\r\n"
            b"User-Agent: SmartFridge/2.4 (Vegetarian-Alert; No-Steak-Detected)\r\n"
            b"X-Ice-Bath-Timer: 3m00s\r\n\r\n",
        ),
        (
            "10.42.0.22",
            "10.42.0.80",
            51215,
            80,
            b"POST /telemetry/beacon HTTP/1.1\r\n"
            b"Host: totally-not-c2.local\r\n"
            b"User-Agent: HackermanBrowser/0.1 (Unregistered Shareware)\r\n"
            b"Content-Length: 25\r\n\r\n"
            b"status=nothing_to_see_here",
        ),
        (
            "10.42.0.14",
            "10.42.0.80",
            51220,
            80,
            b"GET /firmware/tls-key HTTP/1.1\r\n"
            b"Host: toaster.local\r\n"
            b"User-Agent: SmartToaster OS 1.0\r\n"
            b"X-Private-Key-Draft: 4\r\n\r\n",
        ),
    ]

    frames: list[tuple[float, bytes]] = []
    ident = 1000
    for idx, (sip, dip, sport, dport, http_bytes) in enumerate(http_decoys):
        ident += 1
        tcp = build_tcp_segment(sip, dip, sport, dport, 1000 + idx * 100, 1, 0x18, http_bytes)
        ip = build_ipv4_packet(sip, dip, 6, ident, tcp)
        frames.append((base_ts + idx * 0.45, build_ethernet_frame(src_mac, dst_mac, 0x0800, ip)))

    exfil_payload = (
        f"EXFIL_BEACON :: CASE_URL={case_url} :: ACCESS_KEY={k1} :: "
        f"NOTE=Good eye, Kuntal. Open CASE_URL and submit ACCESS_KEY."
    ).encode("ascii")

    ident += 1
    icmp_req = build_icmp_echo(8, 0x1337, 1, exfil_payload)
    ip_req = build_ipv4_packet("10.42.0.10", "10.42.0.99", 1, ident, icmp_req)
    frames.append((base_ts + 2.15, build_ethernet_frame(src_mac, dst_mac, 0x0800, ip_req)))

    ident += 1
    icmp_rep = build_icmp_echo(0, 0x1337, 1, b"ACK_EXFIL_RECEIVED // KUNTAL_SOC_CASE_OPEN")
    ip_rep = build_ipv4_packet("10.42.0.99", "10.42.0.10", 1, ident, icmp_rep)
    frames.append((base_ts + 2.20, build_ethernet_frame(dst_mac, src_mac, 0x0800, ip_rep)))

    pcap_path = usb_dir / "evidence.pcap"
    write_pcap(pcap_path, frames)

    briefing = f"""====================================================================
INCIDENT BRIEFING — CASE-2026-KUNTAL (PRIORITY: BIRTHDAY-CRITICAL)
====================================================================

TO:       Kuntal (Lead Incident Responder)
FROM:     Family SOC Dispatch
SUBJECT:  Exfiltration of Ashley's Birthday Gift

SUMMARY:
Ashley prepared a birthday photo album and personal message for you.
Minutes ago, an unknown threat actor inside the local network
phished the package off the staging share and encrypted the portal.

We captured a brief packet trace (`evidence.pcap`) from the compromised
segment right before the attacker went quiet.

YOUR OBJECTIVE (STAGE 0):
1. Open `evidence.pcap` in Wireshark.
2. Separate the noisy IoT/HTTP decoys from the real exfiltration traffic.
3. Recover the Case Portal URL (`CASE_URL`) and Stage 1 decryption
   token (`ACCESS_KEY`).
4. Open the Case Portal in your browser (not via file://) and begin triage.

Good luck, Kuntal. Everyone is watching the big screen.
====================================================================
"""
    briefing_path = usb_dir / "INCIDENT_BRIEFING.txt"
    briefing_path.write_text(briefing, encoding="utf-8")

    print(f"[gen_pcap] Using config: {cfg_path.name}")
    print(f"[gen_pcap] Wrote {pcap_path} ({pcap_path.stat().st_size} bytes, {len(frames)} packets)")
    print(f"[gen_pcap] Wrote {briefing_path}")


if __name__ == "__main__":
    main()
