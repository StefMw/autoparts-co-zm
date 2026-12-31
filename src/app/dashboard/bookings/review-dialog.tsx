"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { submitReviewAction } from "@/app/actions/billing";
import { Button } from "@/components/ui";

export function ReviewDialog({
  targetType,
  targetId,
  bookingId,
  providerName,
}: {
  targetType: "SELLER" | "YARD" | "MECHANIC" | "GARAGE";
  targetId: string;
  bookingId?: string;
  providerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const router = useRouter();

  if (!open) {
    return (
      <button type="button" className="btn-outline btn-sm" onClick={() => setOpen(true)}>
        {done ? "Review submitted" : `Review ${providerName}`}
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg border border-ink-200 bg-white p-4">
      <p className="text-sm font-semibold text-ink-900">Review {providerName}</p>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-2 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            className={`text-xl leading-none ${n <= rating ? "text-amber-500" : "text-ink-300"}`}
          >
            ★
          </button>
        ))}
      </div>
      <input
        className="input mt-2"
        placeholder="Title (optional)"
        value={title}
        maxLength={80}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        className="input mt-2"
        rows={3}
        placeholder="How was the service or part? (at least 10 characters)"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          disabled={pending || body.trim().length < 10}
          onClick={() =>
            start(async () => {
              const fd = new FormData();
              fd.set("targetType", targetType);
              fd.set("targetId", targetId);
              fd.set("rating", String(rating));
              fd.set("title", title);
              fd.set("body", body);
              if (bookingId) fd.set("bookingId", bookingId);
              const res = await submitReviewAction(null, fd);
              if (res.ok) {
                setOpen(false);
                setDone(true);
                router.refresh();
              } else {
                setError(res.error || "Could not submit review");
              }
            })
          }
        >
          {pending ? "Submitting…" : "Submit review"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
