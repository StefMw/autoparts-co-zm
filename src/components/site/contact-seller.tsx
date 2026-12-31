"use client";

import { useState, useTransition } from "react";
import { MessageSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { startConversationAction } from "@/app/actions/conversations";
import { Button, Alert } from "@/components/ui";

export function ContactSeller({
  productId,
  sellerUserId,
  title,
  defaultOpen = false,
}: {
  productId: string;
  sellerUserId: string;
  title: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function send() {
    if (!message.trim()) return;
    start(async () => {
      const res = await startConversationAction({ context: "PRODUCT", productId, sellerUserId, title, message: message.trim() });
      if (res.ok && res.conversationId) {
        router.push(`/dashboard/messages/${res.conversationId}`);
      } else {
        setError(res.error || "Could not start the conversation");
      }
    });
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} className="w-full">
        <MessageSquare size={16} /> Contact seller
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      {error && <Alert tone="error">{error} {error.includes("log in") && <a href={`/login?next=/listing`} className="underline">Log in</a>}</Alert>}
      <textarea
        className="input min-h-24"
        placeholder={`Hi, I'm interested in "${title.slice(0, 40)}…". Is it still available?`}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button onClick={send} disabled={pending || !message.trim()}>
          {pending ? "Sending…" : "Send message"}
        </Button>
      </div>
      <p className="text-xs text-ink-400">Keep communication on-platform for your safety.</p>
    </div>
  );
}
