/** Official public origin. http, www, and http://www redirect here. */
export const CANONICAL_ORIGIN = "https://nextcg.com.br";
const CANONICAL_HOST = "nextcg.com.br";

export function canonicalUrl(pathname: string): string {
  const raw = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const path = raw.length > 1 ? raw.replace(/\/+$/, "") : "/";
  return `${CANONICAL_ORIGIN}${path}`;
}

function headerHost(request: Request, url: URL): string {
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || request.headers.get("host") || url.hostname;
  return host.split(":")[0]!.trim().toLowerCase();
}

function visitorScheme(request: Request, url: URL): string {
  const cfVisitor = request.headers.get("cf-visitor");
  if (cfVisitor) {
    try {
      const scheme = (JSON.parse(cfVisitor) as { scheme?: unknown }).scheme;
      if (scheme === "http" || scheme === "https") return scheme;
    } catch {
      /* ignore malformed cf-visitor */
    }
  }
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "http" || forwarded === "https") return forwarded;
  return url.protocol.replace(":", "");
}

/**
 * 301 to https://nextcg.com.br for the apex and www hostnames.
 * Other hosts (workers.dev, localhost) are left untouched.
 */
export function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const host = headerHost(request, url);
  if (host !== CANONICAL_HOST && host !== `www.${CANONICAL_HOST}`) return null;
  const scheme = visitorScheme(request, url);
  if (host === CANONICAL_HOST && scheme === "https") return null;
  const dest = `${CANONICAL_ORIGIN}${url.pathname}${url.search}`;
  return new Response(null, {
    status: 301,
    headers: {
      location: dest,
      "cache-control": "public, max-age=3600",
    },
  });
}

export type PublicOffer = {
  price: number | string;
  currency: string | null;
  quantity: number | null;
  store_name: string | null;
};

export function productJsonLd(input: {
  id: string;
  name: string;
  image?: string | null;
  offers: PublicOffer[];
}): string | null {
  const offers = input.offers.filter((o) => o.store_name && Number(o.price) > 0);
  if (offers.length === 0) return null;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    sku: input.id,
    url: canonicalUrl(`/carta/${input.id}`),
    ...(input.image ? { image: input.image } : {}),
    offers: offers.map((o) => ({
      "@type": "Offer",
      url: canonicalUrl(`/carta/${input.id}`),
      priceCurrency: o.currency || "BRL",
      price: Number(o.price).toFixed(2),
      availability: Number(o.quantity) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: o.store_name },
    })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const STATIC_PATHS = [
  "/",
  "/busca",
  "/colecoes",
  "/ranking",
  "/vender",
  "/faq",
  "/compra-garantida",
  "/seguranca",
  "/termos",
  "/privacidade",
  "/regras-vendedor",
  "/planos",
];

function xmlEscape(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function sitemapXml(paths: string[]): string {
  const unique = [...new Set(paths.filter((p) => p.startsWith("/")))];
  const body = unique
    .map((path) => `  <url><loc>${xmlEscape(canonicalUrl(path))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function staticSitemapPaths(): string[] {
  return [...STATIC_PATHS];
}
