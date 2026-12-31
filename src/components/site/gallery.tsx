"use client";

import { useState } from "react";

export function Gallery({ images, title }: { images: { url: string; alt: string }[]; title: string }) {
  const list = images.length ? images : [{ url: "/placeholder-part.png", alt: title }];
  const [active, setActive] = useState(0);
  return (
    <div className="p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img id="gallery-main" src={list[active].url} alt={list[active].alt} className="aspect-[4/3] w-full rounded-lg bg-ink-100 object-cover" />
      {list.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {list.slice(0, 10).map((img, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              className={`overflow-hidden rounded-md border-2 transition ${i === active ? "border-brand-600" : "border-transparent hover:opacity-90"}`}
              aria-label={`View image ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.alt} className="aspect-square w-full bg-ink-100 object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
