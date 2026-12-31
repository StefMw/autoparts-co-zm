"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavouriteAction } from "@/app/actions/favourites";

export function FavouriteButton({
  productId,
  initial = false,
  compact = false,
}: {
  productId: string;
  initial?: boolean;
  compact?: boolean;
}) {
  const [fav, setFav] = useState(initial);
  const [pending, start] = useTransition();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    start(async () => {
      const res = await toggleFavouriteAction(productId);
      if (res.ok) setFav(res.fav ?? false);
    });
  }

  if (compact) {
    return (
      <button
        onClick={toggle}
        disabled={pending}
        aria-label={fav ? "Remove from favourites" : "Save to favourites"}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:scale-105"
      >
        <Heart size={16} className={fav ? "fill-red-500 text-red-500" : "text-ink-400"} />
      </button>
    );
  }

  return (
    <button onClick={toggle} disabled={pending} className="btn-outline">
      <Heart size={16} className={fav ? "fill-red-500 text-red-500" : "text-ink-500"} />
      {fav ? "Saved" : "Save"}
    </button>
  );
}
