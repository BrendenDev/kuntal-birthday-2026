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
    flags_frag = 0x4000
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


def build_udp_datagram(
    src_ip: str, dst_ip: str, src_port: int, dst_port: int, payload: bytes
) -> bytes:
    length = 8 + len(payload)
    udp_wo_csum = struct.pack("!HHHH", src_port, dst_port, length, 0) + payload
    pseudo = (
        socket.inet_aton(src_ip)
        + socket.inet_aton(dst_ip)
        + struct.pack("!BBH", 0, 17, length)
    )
    csum = internet_checksum(pseudo + udp_wo_csum) or 0xFFFF
    return struct.pack("!HHHH", src_port, dst_port, length, csum) + payload


def build_dns_query(txid: int, domain: str) -> bytes:
    qname = b"".join(
        bytes([len(label)]) + label.encode("ascii") for label in domain.split(".") if label
    ) + b"\x00"
    header = struct.pack("!HHHHHH", txid, 0x0100, 1, 0, 0, 0)
    question = qname + struct.pack("!HH", 1, 1)
    return header + question


def build_icmp_echo(icmp_type: int, ident: int, seq: int, payload: bytes) -> bytes:
    header_wo_csum = struct.pack("!BBHHH", icmp_type, 0, 0, ident, seq) + payload
    csum = internet_checksum(header_wo_csum)
    return struct.pack("!BBHHH", icmp_type, 0, csum, ident, seq) + payload


def format_ordinal(raw: object) -> str:
    text = str(raw or "").strip()
    if not text.isdigit():
        return ""
    num = int(text)
    if 11 <= (num % 100) <= 13:
        return f"{num}th"
    return f"{num}" + {1: "st", 2: "nd", 3: "rd"}.get(num % 10, "th")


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
    age_ordinal = format_ordinal(cfg.get("kuntalAge", ""))
    gift_phrase = f"a {age_ordinal} birthday gift" if age_ordinal else "a birthday gift"

    usb_dir = ROOT_DIR / "usb-kit"
    usb_dir.mkdir(parents=True, exist_ok=True)

    base_ts = int(time.mktime((2026, 11, 28, 18, 30, 0, 0, 0, -1)))
    client_mac = "02:42:ac:11:00:0a"
    router_mac = "02:42:ac:11:00:63"

    dns_decoys = [
        ("10.42.0.14", "10.42.0.1", "google-home-livingroom.local"),
        ("10.42.0.18", "10.42.0.1", "front-doorbell.local"),
        ("10.42.0.21", "10.42.0.1", "driveway-cam.nvr.local"),
        ("10.42.0.25", "10.42.0.1", "livingroom-cam.nvr.local"),
        ("10.42.0.29", "10.42.0.1", "icebath-timer.googlehome.local"),
        ("10.42.0.31", "10.42.0.1", "backyard-cam.nvr.local"),
        ("10.42.0.22", "10.42.0.1", "updates.hackerman-shareware.invalid"),
        ("10.42.0.18", "10.42.0.1", "chime-sync.doorbell.local"),
    ]

    http_exchanges = [
        (
            "10.42.0.14",
            "10.42.0.80",
            51204,
            80,
            b"POST /assistant/voice-query HTTP/1.1\r\n"
            b"Host: google-home.local\r\n"
            b"User-Agent: GoogleHome/3.14 (Cast-Audio; LivingRoom)\r\n"
            b"Content-Length: 42\r\n\r\n"
            b'transcript="hey google set ice bath 3m"\n',
            b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 39\r\n\r\n"
            b'{"timer":"3m00s","status":"brrr_ready"}',
        ),
        (
            "10.42.0.18",
            "10.42.0.80",
            51209,
            80,
            b"POST /events/porch-motion HTTP/1.1\r\n"
            b"Host: doorbell.local\r\n"
            b"User-Agent: SmartDoorbellOS/2.1 (Porch-Cam)\r\n"
            b"Content-Length: 36\r\n\r\n"
            b"zone=front_porch&trigger=delivery\r\n",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 29\r\n\r\n"
            b"recorded=true; false_alarm=1\n",
        ),
        (
            "10.42.0.21",
            "10.42.0.80",
            51211,
            8080,
            b"GET /nvr/stream/driveway/health HTTP/1.1\r\n"
            b"Host: cam-nvr.local:8080\r\n"
            b"User-Agent: HomeSecCam/4.0 (Driveway-4K)\r\n\r\n",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 23\r\n\r\n"
            b"fps=30; ir_night=auto\r\n",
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
            b"HTTP/1.1 403 Forbidden\r\nContent-Type: text/plain\r\nContent-Length: 25\r\n\r\n"
            b"Please register shareware",
        ),
        (
            "10.42.0.18",
            "10.42.0.80",
            51220,
            80,
            b"GET /firmware/tls-key HTTP/1.1\r\n"
            b"Host: doorbell.local\r\n"
            b"User-Agent: SmartDoorbellOS/2.1 (Porch-Cam)\r\n"
            b"X-Private-Key-Draft: 4\r\n\r\n",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 17\r\n\r\n"
            b"tls_private_key=4",
        ),
        (
            "10.42.0.25",
            "10.42.0.80",
            51233,
            80,
            b"POST /nvr/motion/living-room HTTP/1.1\r\n"
            b"Host: cam-nvr.local\r\n"
            b"User-Agent: HomeSecCam/4.0 (LivingRoom-Cam)\r\n"
            b"Content-Length: 28\r\n\r\n"
            b"subject=Leo&zone=laptop_keys",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 28\r\n\r\n"
            b"cat=Leo; status=on_keyboard\n",
        ),
        (
            "10.42.0.31",
            "10.42.0.80",
            51241,
            80,
            b"POST /nvr/motion/backyard HTTP/1.1\r\n"
            b"Host: cam-nvr.local\r\n"
            b"User-Agent: HomeSecCam/4.0 (Backyard-Cam)\r\n"
            b"Content-Length: 27\r\n\r\n"
            b"subject=Teddy&event=zoomies",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 12\r\n\r\n"
            b"severity=LOW",
        ),
        (
            "10.42.0.14",
            "10.42.0.80",
            51250,
            80,
            b"GET /cast/volume?room=living_room HTTP/1.1\r\n"
            b"Host: google-home.local\r\n"
            b"User-Agent: GoogleHome/3.14 (Cast-Audio; LivingRoom)\r\n\r\n",
            b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: 24\r\n\r\n"
            b"volume=40; playing=false",
        ),
        (
            "10.42.0.18",
            "10.42.0.80",
            51262,
            80,
            b"GET /admin/keys/fake HTTP/1.1\r\n"
            b"Host: doorbell.local\r\n"
            b"User-Agent: SmartDoorbellOS/2.1 (Porch-Cam)\r\n\r\n",
            b"HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 24\r\n\r\n"
            b"Nice try checking HTTP\r\n",
        ),
    ]

    syslog_messages = [
        ("10.42.0.14", b"<14>Nov 28 18:30:01 google-home: cast audio idle in living room"),
        ("10.42.0.18", b"<14>Nov 28 18:30:02 doorbell: porch snapshot uploaded; no package thief"),
        ("10.42.0.25", b"<13>Nov 28 18:30:03 livingroom-cam: Aria inspecting cardboard box"),
        ("10.42.0.31", b"<14>Nov 28 18:30:04 backyard-cam: Teddy barked at squirrel again"),
        ("10.42.0.21", b"<14>Nov 28 18:30:05 driveway-cam: infrared night mode enabled"),
        ("10.42.0.22", b"<12>Nov 28 18:30:06 hackerman: shareware trial expires in -400 days"),
        ("10.42.0.18", b"<14>Nov 28 18:30:07 doorbell: chime volume check nominal"),
        ("10.42.0.14", b"<14>Nov 28 18:30:08 google-home: hey google, where did the gift go"),
    ]

    frames: list[tuple[float, bytes]] = []
    ident = 1000
    ts_offset = 0.0

    def add_ip_packet(src_ip: str, dst_ip: str, proto: int, l4_bytes: bytes, reverse: bool = False) -> None:
        nonlocal ident, ts_offset
        ident += 1
        ts_offset += 0.14
        ip = build_ipv4_packet(src_ip, dst_ip, proto, ident, l4_bytes)
        smac, dmac = (router_mac, client_mac) if reverse else (client_mac, router_mac)
        frames.append((base_ts + ts_offset, build_ethernet_frame(smac, dmac, 0x0800, ip)))

    # First half of decoy traffic (DNS + HTTP + UDP syslog).
    for idx in range(len(dns_decoys)):
        sip, dip, domain = dns_decoys[idx]
        dns = build_dns_query(0x4100 + idx, domain)
        udp = build_udp_datagram(sip, dip, 54000 + idx, 53, dns)
        add_ip_packet(sip, dip, 17, udp)

        if idx < len(http_exchanges) // 2:
            hsip, hdip, sport, dport, req, resp = http_exchanges[idx]
            add_ip_packet(hsip, hdip, 6, build_tcp_segment(hsip, hdip, sport, dport, 1000, 1, 0x18, req))
            add_ip_packet(
                hdip,
                hsip,
                6,
                build_tcp_segment(hdip, hsip, dport, sport, 5000, 1000 + len(req), 0x18, resp),
                reverse=True,
            )

        if idx < len(syslog_messages) // 2:
            lsip, msg = syslog_messages[idx]
            add_ip_packet(lsip, "10.42.0.5", 17, build_udp_datagram(lsip, "10.42.0.5", 49100 + idx, 514, msg))

    # Real Stage 0 ICMP Exfiltration Beacon & Echo Reply right in the middle of the capture.
    exfil_payload = (
        f"EXFIL_BEACON :: CASE_URL={case_url} :: ACCESS_KEY={k1} :: "
        f"NOTE=Good eye, Kuntal. Open CASE_URL and submit ACCESS_KEY."
    ).encode("ascii")
    add_ip_packet("10.42.0.10", "10.42.0.99", 1, build_icmp_echo(8, 0x1337, 1, exfil_payload))
    add_ip_packet(
        "10.42.0.99",
        "10.42.0.10",
        1,
        build_icmp_echo(0, 0x1337, 1, b"ACK_EXFIL_RECEIVED // KUNTAL_SOC_CASE_OPEN"),
        reverse=True,
    )

    # Second half of decoy traffic.
    for idx in range(len(http_exchanges) // 2, len(http_exchanges)):
        hsip, hdip, sport, dport, req, resp = http_exchanges[idx]
        add_ip_packet(hsip, hdip, 6, build_tcp_segment(hsip, hdip, sport, dport, 2000, 1, 0x18, req))
        add_ip_packet(
            hdip,
            hsip,
            6,
            build_tcp_segment(hdip, hsip, dport, sport, 6000, 2000 + len(req), 0x18, resp),
            reverse=True,
        )

    for idx in range(len(syslog_messages) // 2, len(syslog_messages)):
        lsip, msg = syslog_messages[idx]
        add_ip_packet(lsip, "10.42.0.5", 17, build_udp_datagram(lsip, "10.42.0.5", 49200 + idx, 514, msg))

    # Extra UDP telemetry chatter on port 9999.
    for idx in range(8):
        sip = f"10.42.0.{14 + idx}"
        msg = f"telemetry_heartbeat seq={idx} device=iot_{idx} status=ok".encode("ascii")
        add_ip_packet(sip, "10.42.0.255", 17, build_udp_datagram(sip, "10.42.0.255", 60000 + idx, 9999, msg))

    pcap_path = usb_dir / "evidence.pcap"
    write_pcap(pcap_path, frames)

    briefing = f"""====================================================================
INCIDENT BRIEFING: CASE-2026-KUNTAL (PRIORITY: BIRTHDAY-CRITICAL)
====================================================================

TO:       Kuntal (Lead Incident Responder)
FROM:     Family SOC Dispatch
SUBJECT:  Exfiltration of Brenden's Birthday Gift

SUMMARY:
Brenden prepared {gift_phrase} and personal message for you.
Minutes ago, an unknown threat actor inside the local network
phished the package off the staging share and locked it inside an
encrypted vault on a rogue server on your LAN.

We captured a brief packet trace (`evidence.pcap`) from the compromised
segment right before the attacker went quiet.

YOUR OBJECTIVE (STAGE 0):
1. Open `evidence.pcap` in Wireshark.
2. Separate the noisy IoT/HTTP decoys from the real exfiltration traffic.
3. Recover the SOC Incident Console URL (`CASE_URL`) and Stage 1
   decryption token (`ACCESS_KEY`).
4. Open the SOC Incident Console in your browser (not via file://) to
   trace the rogue server and crack the vault password.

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
