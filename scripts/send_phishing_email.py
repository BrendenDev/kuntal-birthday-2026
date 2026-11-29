"""Send (or dry-run preview) the Stage 1 phishing email to Kuntal's real Gmail inbox.

Uses only Python stdlib (smtplib + email.message.EmailMessage).
Custom headers (`X-Mailer`, `X-Originating-Subnet`, `X-Payload-Filename`) survive Gmail SMTP
relay and are visible in Gmail via `More (⋮) -> Show original`, with zero spoilers in the body.
"""

from __future__ import annotations

import argparse
import getpass
import os
import smtplib
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

from config_loader import ROOT_DIR, load_host_config

SUBJECT = "Hey friend! $500 Steam Wallet Gift Card from Gabe Newell"


def format_ordinal(raw: object) -> str:
    text = str(raw or "").strip()
    if not text.isdigit():
        return ""
    num = int(text)
    if 11 <= (num % 100) <= 13:
        return f"{num}th"
    return f"{num}" + {1: "st", 2: "nd", 3: "rd"}.get(num % 10, "th")


def build_phishing_message(
    sender: str,
    recipient: str,
    dummy_ip: str,
    age_ordinal: str = "",
) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = f"Gabe Newell <{sender}>"
    msg["To"] = recipient
    msg["Subject"] = SUBJECT
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain="steam-rewards-legit.invalid")
    msg["X-Mailer"] = "Hackerman Pro v1.0 (Unregistered Shareware)"
    msg["X-Originating-Subnet"] = dummy_ip
    msg["X-Payload-Filename"] = "Steam_Gift_Card_Codes_%E2%80%AErcs.exe"

    spoofed_display = "Steam_Gift_Card_Codes_\u202ercs.exe"
    birthday_greeting = (
        f"Wishing you a happy {age_ordinal} birthday!"
        if age_ordinal
        else "Wishing you a happy birthday!"
    )

    text_body = (
        "Hey friend,\n\n"
        f"It's me, Gabe Newell. {birthday_greeting}\n\n"
        "To celebrate, I wanted to send you a $500 Steam Wallet gift card.\n"
        f"Claim file staged for pickup: {spoofed_display}\n\n"
        "Best,\n"
        "Gabe Newell\n"
    )

    html_body = f"""<!doctype html>
<html>
<body style="font-family: Arial, sans-serif; background: #14181f; color: #eef3f8; padding: 24px;">
  <div style="max-width: 640px; margin: 0 auto; background: #1b2838; border: 2px solid #66c0f4; border-radius: 12px; padding: 24px;">
    <h2 style="margin-top: 0; color: #66c0f4;">Hey friend!</h2>
    <p>It's me, <strong>Gabe Newell</strong>. {birthday_greeting}</p>
    <p>
      To celebrate, I wanted to send you a <strong>$500 Steam Wallet gift card</strong>.
    </p>
    <p style="background: #0d1117; border: 1px dashed #66c0f4; padding: 12px 16px; border-radius: 8px; font-family: Consolas, monospace;">
      <strong>Claim File:</strong> <span dir="ltr">{spoofed_display}</span>
    </p>
    <p style="margin-bottom: 0;">Best,<br/>Gabe Newell</p>
  </div>
</body>
</html>
"""

    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")
    return msg


def main() -> None:
    parser = argparse.ArgumentParser(description="Send or preview the Stage 1 phishing email.")
    parser.add_argument("--dry-run", action="store_true", help="Write preview .eml to usb-kit/ without sending.")
    parser.add_argument("--to", default="kuntal@example.com", help="Recipient Gmail address.")
    parser.add_argument("--from", dest="sender", default="host@example.com", help="Sender email address.")
    parser.add_argument("--smtp-host", default="smtp.gmail.com", help="SMTP host (default: smtp.gmail.com).")
    parser.add_argument("--smtp-port", type=int, default=587, help="SMTP STARTTLS port (default: 587).")
    parser.add_argument("--username", default="", help="SMTP username (defaults to --from address).")
    args = parser.parse_args()

    cfg, cfg_path = load_host_config()
    dummy_ip = cfg["dummyLaptopIp"]
    age_ordinal = format_ordinal(cfg.get("kuntalAge", ""))
    msg = build_phishing_message(args.sender, args.to, dummy_ip, age_ordinal)

    if args.dry_run:
        out_path = ROOT_DIR / "usb-kit" / "phishing_email_preview.eml"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(msg.as_bytes())
        print(f"[send_phishing_email] Using config: {cfg_path.name}")
        print(f"[send_phishing_email] Dry-run preview written to {out_path}")
        return

    username = args.username or args.sender
    password = os.environ.get("SMTP_PASSWORD") or getpass.getpass(
        f"SMTP password / Gmail App Password for {username}: "
    )

    with smtplib.SMTP(args.smtp_host, args.smtp_port, timeout=20) as smtp:
        smtp.ehlo()
        smtp.starttls()
        smtp.ehlo()
        smtp.login(username, password)
        smtp.send_message(msg)

    print(f"[send_phishing_email] Sent phishing email to {args.to} via {args.smtp_host}:{args.smtp_port}")


if __name__ == "__main__":
    main()
