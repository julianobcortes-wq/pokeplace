import { sealedCardId } from "./sealed";

/** Copies we serve ourselves. Keyed by the sealed card slug (see sealedCardId). */
export const SEALED_IMAGE_FILES: Record<string, string> = {
  "33104": "33104.jpg",
  "35868": "35868.jpg",
  "36814": "36814.jpg",
  "36859": "36859.jpg",
  "36883": "36883.jpg",
  "36889": "36889.jpg",
  "36892": "36892.jpg",
  "36896": "36896.jpg",
  "36919": "36919.jpg",
  "36925": "36925.jpg",
  "36932": "36932.jpg",
  "36984": "36984.jpg",
  "36986": "36986.jpg",
  "36989": "36989.jpg",
  "36999": "36999.jpg",
  "37076": "37076.jpg",
  "37078": "37078.jpg",
  "37080": "37080.jpg",
  "37126": "37126.jpg",
  "37132": "37132.jpg",
  "37139": "37139.jpg",
  "37142": "37142.jpg",
  "37144": "37144.jpg",
  "37147": "37147.jpg",
  "37168": "37168.jpg",
  "37247": "37247.jpg",
  "37268": "37268.jpg",
  "37377": "37377.png",
  "booster-30anos": "booster-30anos.jpg",
  pkm125: "pkm125.jpg",
  pkm131: "pkm131.jpg",
  pkm138: "pkm138.jpg",
  pkm149: "pkm149.jpg",
  pkm151: "pkm151.jpg",
};

export const POKEDEX_IMAGE_HOST = "repositorio.sbrauble.com";
export const SEALED_IMAGE_ORIGIN = "https://nextcg.com.br";

export function hostedSealedImage(sku: string, origin = SEALED_IMAGE_ORIGIN): string | null {
  const slug = sealedCardId(sku).slice("lacrado-".length);
  const file = SEALED_IMAGE_FILES[slug];
  if (!file) return null;
  return `${origin.replace(/\/$/, "")}/stores/sealed/${file}`;
}

export function pokedexImagesFromHtml(html: string): { title: string; url: string }[] {
  const seen = new Set<string>();
  const out: { title: string; url: string }[] = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const src = tag.match(
      /(?:\bdata-src|\bsrc)="(\/\/repositorio\.sbrauble\.com\/arquivos\/up\/prod\/[^"]+\.(?:jpg|jpeg|png|webp))"/i,
    );
    if (!src?.[1] || seen.has(src[1])) continue;
    seen.add(src[1]);
    const raw = tag.match(/\b(?:alt|title)="([^"]*)"/i)?.[1] ?? "";
    const title = raw
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
    out.push({ title, url: `https:${src[1]}` });
  }
  return out;
}

/** Phrases Liga's search can match. The full product name is often not contiguous in their title. */
export function pokedexSearchPhrases(name: string): string[] {
  const clean = name
    .replace(/\(ingl[eê]s\)/gi, "")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const parts = clean
    .split("-")
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);
  return [...new Set([clean, ...parts.reverse()])].slice(0, 4);
}

export function pickPokedexImage(images: { title: string; url: string }[], name: string): string | null {
  if (images.length === 0) return null;
  const english = /\bingl[eê]s\b/i.test(name);
  const preferred = images.filter((image) => /^\(ing\)/i.test(image.title) === english);
  return (preferred[0] ?? images[0])?.url ?? null;
}

export function assertPokedexImageUrl(url: string): URL {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== POKEDEX_IMAGE_HOST) {
    throw new Error("Fonte de imagem inválida");
  }
  if (!parsed.pathname.startsWith("/arquivos/up/prod/")) {
    throw new Error("Fonte de imagem inválida");
  }
  return parsed;
}
