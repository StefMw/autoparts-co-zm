// ============================================================
// REAL PART PHOTO POOLS
// Demo listings draw their photos from public/demo/parts/ —
// real product photography, 4 shots per part type.
// partImages("brake-pads") rotates the start index per call so
// two listings of the same type never lead with the same photo,
// and returns 2-3 urls per listing for the gallery.
// ============================================================
import fs from "fs";
import path from "path";

const PARTS_DIR = path.join(process.cwd(), "public", "demo", "parts");

function poolSize(name: string): number {
  try {
    let n = 0;
    for (let i = 1; i <= 8; i++) {
      if (fs.existsSync(path.join(PARTS_DIR, `${name}-${i}.jpg`))) n = i;
    }
    return n;
  } catch {
    return 0;
  }
}

const counters = new Map<string, number>();

export function partImages(name: string, count = 2): string[] {
  const size = poolSize(name);
  if (size === 0) return [`/demo/${name}.jpg`];
  const start = counters.get(name) || 0;
  counters.set(name, start + 1);
  const take = Math.min(count, size);
  return Array.from({ length: take }, (_, i) => `/demo/parts/${name}-${((start + i) % size) + 1}.jpg`);
}

// Legacy single-path helper (donor vehicles, ads, hero) - now real photos.
export function img(n: string): string {
  const size = poolSize(n);
  return size > 0 ? `/demo/parts/${n}-1.jpg` : `/demo/${n}.jpg`;
}
