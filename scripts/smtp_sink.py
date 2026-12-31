#!/usr/bin/env python3
"""Local SMTP sink for E2E email testing: accepts any mail on 127.0.0.1:2525
and appends it to /tmp/smtp-sink.mbox."""
import asyncio
import sys
from pathlib import Path
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult, SMTP

MBOX = Path("/tmp/smtp-sink.mbox")

class Sink:
    async def handle_DATA(self, server, session, envelope):
        with MBOX.open("a") as f:
            f.write(f"From {envelope.mail_from} {asyncio.get_event_loop().time()}\n")
            f.write(f"From: {envelope.mail_from}\nTo: {', '.join(envelope.rcpt_tos)}\n")
            f.write(f"Subject: {envelope.content and '' or ''}")
            f.write(envelope.original_content.decode("utf8", "replace"))
            f.write("\n\n")
        print(f"[sink] mail from={envelope.mail_from} to={envelope.rcpt_tos}", flush=True)
        return "250 Message accepted for delivery"

async def authenticator(server, session, envelope, username, password):
    # Accept any credentials (test sink)
    return AuthResult(success=True, handled=True)

async def main():
    controller = Controller(Sink(), hostname="127.0.0.1", port=2525, authenticator=authenticator)
    controller.start()
    print("[sink] listening on 127.0.0.1:2525", flush=True)
    await asyncio.Event().wait()

if __name__ == "__main__":
    asyncio.run(main())
