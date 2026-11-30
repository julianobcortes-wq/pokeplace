import { publicDb } from "./public-db";
import { sitemapXml, staticSitemapPaths } from "./seo";

const PAGE = 1000;
let cached: { at: number; xml: string } | undefined;
const TTL = 10 * 60 * 1000;

async function pagedIds(table: "cards" | "card_sets"): Promise<string[]> {
  const ids: string[] = [];
  for (let from = 0; from < 20000; from += PAGE) {
    const { data, error } = await publicDb().from(table).select("id").order("id").range(from, from + PAGE - 1);
    if (error || !data?.length) break;
    for (const row of data) ids.push(row.id);
    if (data.length < PAGE) break;
  }
  return ids;
}

async function storeSlugs(): Promise<string[]> {
  const { data, error } = await publicDb().rpc("list_public_sellers", { _limit: 500 });
  if (error || !data) return [];
  return data.map((row) => row.slug).filter((slug): slug is string => Boolean(slug));
}

export async function buildSitemap(): Promise<string> {
  if (cached && Date.now() - cached.at < TTL) return cached.xml;
  const paths = staticSitemapPaths();
  if (process.env["SUPABASE_URL"] && process.env["SUPABASE_PUBLISHABLE_KEY"]) {
    try {
      const [cards, sets, slugs] = await Promise.all([pagedIds("cards"), pagedIds("card_sets"), storeSlugs()]);
      for (const id of sets) paths.push(`/colecoes/${id}`);
      for (const id of cards) paths.push(`/carta/${id}`);
      for (const slug of slugs) paths.push(`/loja/${slug}`);
    } catch {
      /* static URLs still ship if the catalog read fails */
    }
  }
  const xml = sitemapXml(paths);
  cached = { at: Date.now(), xml };
  return xml;
}
