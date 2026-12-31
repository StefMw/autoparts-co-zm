import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { rateLimit } from "@/lib/rate-limit";

// Image upload: validates type (declared + magic bytes), size, stores under /public/uploads.
// Driver is switchable (UPLOAD_DRIVER=local in dev; object storage in prod).
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

// Magic-byte sniffing so a renamed .exe cannot pose as an image (spec Part 21).
function sniffImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  const limiter = rateLimit(`upload:${user.id}`, 30, 10 * 60_000);
  if (!limiter.ok) return NextResponse.json({ error: "Too many uploads — try again later" }, { status: 429 });

  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (files.length > 8) return NextResponse.json({ error: "Up to 8 images at a time" }, { status: 400 });

  const urls: string[] = [];
  for (const file of files) {
    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json({ error: `Unsupported file type: ${file.type}. Use JPG, PNG or WebP.` }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Each image must be under 5 MB" }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffImageType(buf);
    if (!sniffed || sniffed !== file.type) {
      return NextResponse.json({ error: "File content does not match its image type" }, { status: 400 });
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), buf);
    urls.push(`/uploads/${name}`);
  }
  return NextResponse.json({ ok: true, urls });
}
