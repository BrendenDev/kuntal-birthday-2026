"""Send (or dry-run preview) the Stage 1 phishing email to Kuntal's real Gmail inbox.

Uses only Python stdlib (smtplib + email.message.EmailMessage).
Custom headers (`X-Mailer`, `X-Originating-Subnet`, `X-Payload-Filename`) survive Gmail SMTP
relay and are visible in Gmail via `More (⋮) -> Show original`.
"""

from __future__ import annotations

import argparse
import getpass
import os
import smtplib
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

from config_loader import ROOT_DIR, load_host_config

SUBJECT = "URGENT: Hey friend! Claim Your $500 Steam Wallet Gift Card from Gabe Newell!"


def build_phishing_message(
    sender: str,
    recipient: str,
    dummy_ip: str,
) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = f"Gabe Newell (Steam Rewards) <{sender}>"
    msg["To"] = recipient
    msg["Subject"] = SUBJECT
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain="steam-rewards-legit.invalid")
    msg["X-Mailer"] = "Hackerman Pro v1.0 (Unregistered Shareware)"
    msg["X-Originating-Subnet"] = f"{dummy_ip} (Rogue Internal Staging Node)"
    msg["X-Payload-Filename"] = "Steam_Gift_Card_Codes_%E2%80%AErcs.exe"

    spoofed_display = "Steam_Gift_Card_Codes_\u202ercs.exe"

    text_body = (
        "Hey friend,\n\n"
        "It's me, Gabe Newell, CEO of Valve. I saw you are celebrating your birthday today "
        "and definitely not busy triaging security alerts!\n\n"
        "To celebrate, I'm personally sending you a $500 STEAM WALLET GIFT CARD "
        "(plus totally-real early access to Half-Life 3).\n\n"
        f"Staged Claim File: {spoofed_display}\n"
        "(Open the attached voucher terms and inspect the raw message headers in Gmail -> Show original.)\n\n"
        "Warmly,\n"
        "Gaben (Totally Not Phishing You)\n"
    )

    html_body = f"""<!doctype html>
<html>
<body style="font-family: Arial, sans-serif; background: #14181f; color: #eef3f8; padding: 24px;">
  <div style="max-width: 640px; margin: 0 auto; background: #1b2838; border: 2px solid #66c0f4; border-radius: 12px; padding: 24px;">
    <h2 style="margin-top: 0; color: #66c0f4;">Hey friend! $500 Steam Wallet Gift Card!</h2>
    <p>Hey friend,</p>
    <p>
      It's me, <strong>Gabe Newell</strong>. I heard it's your birthday and wanted to hook you up with a
      <strong>$500 STEAM WALLET GIFT CARD</strong> (plus totally-legit Half-Life 3 beta access).
    </p>
    <p style="background: #0d1117; border: 1px dashed #66c0f4; padding: 12px 16px; border-radius: 8px; font-family: Consolas, monospace;">
      <strong>Claim File:</strong> <span dir="ltr">{spoofed_display}</span>
    </p>
    <p style="color: #9fb0c4; font-size: 13px;">
      SOC Triage Hint: Open <strong>Show original</strong> on this email to inspect the sender headers
      and recover both the rogue subnet IP and the un-spoofed payload filename.
    </p>
  </div>
</body>
</html>
"""

    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    voucher_terms = (
        "VALVE / STEAM REWARDS — OFFICIAL BIRTHDAY VOUCHER TERMS\n"
        "=========================================================\n"
        "1. Hey friend! Redeemable for 100% real-looking Steam Wallet credit.\n"
        "2. Sent from Hackerman Pro v1.0 (Unregistered Shareware).\n"
        "3. Note for SOC Responders: Gmail blocks raw .exe attachments, so the\n"
        "   malicious filename header (`X-Payload-Filename`) and subnet indicator\n"
        "   (`X-Originating-Subnet`) are preserved in the raw SMTP headers.\n"
        "   Open `Show original` in Gmail to inspect them!\n"
    )
    msg.add_attachment(
        voucher_terms.encode("utf-8"),
        maintype="text",
        subtype="plain",
        filename="Steam_Voucher_Terms.txt",
    )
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
    msg = build_phishing_message(args.sender, args.to, dummy_ip)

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
