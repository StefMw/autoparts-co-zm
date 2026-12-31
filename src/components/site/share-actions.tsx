"use client";

import { useState } from "react";
import { Share2, MessageCircle } from "lucide-react";

// Spec Part 8.2: share + WhatsApp contact on listing pages.
export function ShareButton({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-outline btn-sm w-full"
      onClick={async () => {
        const full = `${window.location.origin}${url}`;
        if (navigator.share) {
          try {
            await navigator.share({ title, url: full });
            return;
          } catch {
            /* user cancelled — fall through to copy */
          }
        }
        try {
          await navigator.clipboard.writeText(full);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      <Share2 size={15} className="inline" /> {copied ? "Link copied" : "Share"}
    </button>
  );
}

export function WhatsAppButton({ phone, message }: { phone: string; message: string }) {
  const digits = phone.replace(/[^0-9]/g, "");
  const msisdn = digits.startsWith("260") ? digits : `260${digits.replace(/^0+/, "")}`;
  return (
    <a
      className="btn-outline btn-sm w-full text-green-700"
      href={`https://wa.me/${msisdn}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <MessageCircle size={15} className="inline" /> WhatsApp
    </a>
  );
}
