"use client";

import { useRef, useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { sendMessageAction } from "@/app/actions/conversations";
import { Button } from "@/components/ui";
import { Paperclip, Send } from "lucide-react";

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.[0]) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", files[0]);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; urls?: string[]; error?: string };
      if (data.ok && data.urls?.[0]) setImageUrl(data.urls[0]);
    } finally {
      setUploading(false);
    }
  }

  function send() {
    if (!body.trim() && !imageUrl) return;
    start(async () => {
      const res = await sendMessageAction(conversationId, body.trim() || "(photo)", imageUrl);
      if (res.ok) {
        setBody("");
        setImageUrl(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="card p-3">
      {imageUrl && (
        <div className="mb-2 flex items-center gap-2 text-xs text-ink-500">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" className="h-10 w-10 rounded object-cover" />
          Photo attached
          <button onClick={() => setImageUrl(null)} className="text-red-500 underline">remove</button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          className="input min-h-11 flex-1 resize-none"
          rows={1}
          placeholder="Type a message…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files)} />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Attach photo">
          <Paperclip size={15} />
        </Button>
        <Button size="sm" onClick={send} disabled={pending || (!body.trim() && !imageUrl)}>
          <Send size={15} />
        </Button>
      </div>
    </div>
  );
}
