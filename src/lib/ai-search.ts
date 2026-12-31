// AI-powered part finder (spec Part 17.1/17.2).
// Architecture: fully modular and configurable —
//   * Heuristic parser always available (no external dependency).
//   * If AI_API_URL + AI_API_KEY are configured, an LLM is used to extract
//     structured intent from natural language; the heuristic result is the
//     fallback. Uncertainty is always communicated; results are search
//     *suggestions*, never guaranteed compatibility.
//   * Kill-switch: platform setting `ai.enabled` (Admin > Monetization settings).
import "server-only";
import { getSetting } from "./settings";
import { prisma } from "./db";

export interface AiSearchIntent {
  part: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  position: string | null; // front/rear/left/right
  keywords: string[];
  source: "heuristic" | "llm";
  confidenceNote: string;
}

const POSITIONS = ["front left", "front right", "rear left", "rear right", "front", "rear", "left", "right"];
const PART_KEYWORDS: [RegExp, string][] = [
  [/head ?light|headlamp/i, "headlights"],
  [/tail ?light|brake light|taillight/i, "tail lights"],
  [/bumper/i, "bumpers"],
  [/bonnet|hood/i, "bonnet"],
  [/boot lid|tailgate/i, "tailgates"],
  [/radiator/i, "radiators"],
  [/alternator/i, "alternators"],
  [/starter/i, "starters"],
  [/gearbox|transmission/i, "gearboxes"],
  [/clutch/i, "clutches"],
  [/shock ?absorber|shocker/i, "shock absorbers"],
  [/brake pad/i, "brake pads"],
  [/brake disc|brake rotor/i, "brake discs"],
  [/caliper/i, "calipers"],
  [/wheel hub|hub nut/i, "wheel hubs"],
  [/drive ?shaft|cv joint/i, "driveshafts"],
  [/door mirror|wing mirror/i, "mirrors"],
  [/windscreen|windshield/i, "windscreens"],
  [/engine/i, "engines"],
  [/turbo/i, "turbochargers"],
  [/injector/i, "injectors"],
  [/battery/i, "batteries"],
  [/ecu|computer box/i, "ecus"],
  [/air ?con|a\/c compressor/i, "compressors"],
  [/timing belt|timing chain/i, "timing components"],
  [/water pump/i, "water pumps"],
  [/fuel pump/i, "fuel pumps"],
  [/exhaust/i, "exhaust pipes"],
  [/catalytic converter/i, "catalytic converters"],
  [/tyre|tire/i, "wheels and tyres"],
  [/grille|grill/i, "grilles"],
  [/fender|wing \(?panel\)?/i, "fenders"],
];

/** Heuristic natural-language extraction (always available). */
export function heuristicParse(input: string): AiSearchIntent {
  const text = input.trim();
  const intent: AiSearchIntent = {
    part: null, make: null, model: null, year: null, position: null,
    keywords: [], source: "heuristic",
    confidenceNote: "Parsed from your description using pattern matching. Check compatibility with the seller before purchase.",
  };

  // Year: 1980-2035
  const yearMatch = text.match(/\b(19[8-9]\d|20[0-3]\d)\b/);
  if (yearMatch) intent.year = parseInt(yearMatch[1], 10);

  // Position phrase
  for (const p of POSITIONS) {
    if (new RegExp(`\\b${p}\\b`, "i").test(text)) { intent.position = p; break; }
  }

  // Part keyword (first match wins)
  for (const [re, category] of PART_KEYWORDS) {
    if (re.test(text)) { intent.part = category; break; }
  }

  intent.keywords = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "for", "and", "with", "need", "want", "have", "please", "looking"].includes(w))
    .slice(0, 6);

  return intent;
}

/** Optional LLM extraction when an AI provider is configured. */
async function llmParse(input: string): Promise<AiSearchIntent | null> {
  const url = process.env.AI_API_URL;
  const key = process.env.AI_API_KEY;
  if (!url || !key) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        messages: [
          { role: "system", content: "Extract vehicle part search intent as strict JSON {part, make, model, year, position}. Use null for unknowns. part should be a category like 'headlights', 'brake pads'." },
          { role: "user", content: input.slice(0, 400) },
        ],
        temperature: 0,
        max_tokens: 120,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    const json = JSON.parse(content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1)) as Record<string, unknown>;
    const base = heuristicParse(input);
    return {
      part: (json.part as string) || base.part,
      make: (json.make as string) || base.make,
      model: (json.model as string) || base.model,
      year: (json.year as number) || base.year,
      position: (json.position as string) || base.position,
      keywords: base.keywords,
      source: "llm",
      confidenceNote: "Parsed with AI assistance. Always confirm fitment with the seller — AI suggestions are not a compatibility guarantee.",
    };
  } catch {
    return null;
  }
}

export async function aiEnabled(): Promise<boolean> {
  try {
    return (await getSetting<boolean>("ai.enabled", true)) !== false;
  } catch {
    return true;
  }
}

export async function parseIntent(input: string): Promise<AiSearchIntent> {
  if (await aiEnabled()) {
    const llm = await llmParse(input);
    if (llm) return llm;
  }
  return heuristicParse(input);
}

/** Resolve the parsed intent to concrete filter values against the catalogue. */
export async function resolveIntent(intent: AiSearchIntent): Promise<{
  categorySlug?: string;
  makeSlug?: string;
  modelSlug?: string;
  year?: number;
  fallbackQuery?: string;
}> {
  const out: { categorySlug?: string; makeSlug?: string; modelSlug?: string; year?: number; fallbackQuery?: string } = {};
  if (intent.part) {
    const cats = await prisma.category.findMany({
      where: { OR: [{ name: { contains: intent.part } }, { slug: { contains: intent.part.replace(/ /g, "-") } }], active: true },
      take: 1,
      select: { slug: true, name: true },
    });
    if (cats[0]) out.categorySlug = cats[0].slug;
  }
  if (intent.make) {
    const make = await prisma.vehicleMake.findFirst({
      where: { OR: [{ name: { contains: intent.make } }, { aliases: { contains: intent.make } }] },
      select: { slug: true },
    });
    if (make) {
      out.makeSlug = make.slug;
      if (intent.model) {
        const model = await prisma.vehicleModel.findFirst({
          where: { name: { contains: intent.model }, make: { slug: make.slug } },
          select: { slug: true, make: { select: { slug: true } } },
        });
        if (model) { out.modelSlug = model.slug; out.makeSlug = model.make.slug; }
      }
    }
  }
  if (intent.year) out.year = intent.year;
  if (!out.categorySlug && intent.keywords.length) out.fallbackQuery = intent.keywords.join(" ");
  return out;
}
