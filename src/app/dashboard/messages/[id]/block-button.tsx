"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { blockConversationAction } from "@/app/actions/conversations";

export function BlockButton({ conversationId }: { conversationId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-xs text-ink-400 underline hover:text-red-600"
      disabled={pending}
      onClick={() => {
        if (!confirm("Block this conversation? You will no longer receive messages from this user.")) return;
        start(async () => {
          await blockConversationAction(conversationId);
          router.refresh();
        });
      }}
    >
      Block conversation
    </button>
  );
}
