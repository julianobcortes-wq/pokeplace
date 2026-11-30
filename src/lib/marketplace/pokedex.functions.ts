import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertPokedexImageUrl,
  hostedSealedImage,
  pickPokedexImage,
  pokedexImagesFromHtml,
  pokedexSearchPhrases,
  SEALED_IMAGE_ORIGIN,
} from "@/lib/marketplace/pokedex";
import { isSealedProduct } from "@/lib/marketplace/sealed";

const CATALOG_BUCKET = "catalog-images";

type Authed = {
  supabase: {
    from: (table: string) => any;
  };
  userId: string;
};

function auth(context: unknown): Authed {
  const ctx = context as Partial<Authed>;
  if (!ctx.supabase || !ctx.userId) throw new Error("Acesso negado");
  return ctx as Authed;
}

async function assertSeller(ctx: Authed) {
  const { data, error } = await ctx.supabase.from("sellers").select("id").eq("user_id", ctx.userId).maybeSingle();
  if (error || !data) throw new Error("Acesso negado");
}

async function searchPokedex(name: string): Promise<string | null> {
  for (const phrase of pokedexSearchPhrases(name)) {
    const url = `https://www.ligapokemon.com.br/?view=cards/search&card=${encodeURIComponent(phrase)}&searchprod=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "text/html" },
      redirect: "follow",
    });
    if (!res.ok) continue;
    const html = await res.text();
    const image = pickPokedexImage(pokedexImagesFromHtml(html), name);
    if (image) return image;
  }
  return null;
}

/** Pull the Liga Pokédex photo for a sealed product and store a copy we serve. */
export const attachSealedImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cardId: string }) => z.object({ cardId: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = auth(context);
    await assertSeller(ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: card, error } = await supabaseAdmin
      .from("cards")
      .select("id,name,number,supertype,set_id,image_small")
      .eq("id", data.cardId)
      .maybeSingle();
    if (error || !card) throw new Error("Produto não encontrado");
    if (!isSealedProduct({ supertype: card.supertype, setId: card.set_id })) {
      throw new Error("A foto automática vale só para produto lacrado");
    }
    const hosted = hostedSealedImage(card.number);
    if (hosted) {
      if (card.image_small !== hosted) {
        const { error: updateError } = await supabaseAdmin
          .from("cards")
          .update({ image_small: hosted, image_large: hosted })
          .eq("id", card.id);
        if (updateError) throw new Error(updateError.message);
      }
      return { image: hosted };
    }
    if (card.image_small?.startsWith(`${SEALED_IMAGE_ORIGIN}/stores/sealed/`) || card.image_small?.includes(`/${CATALOG_BUCKET}/`)) {
      return { image: card.image_small };
    }
    const source = await searchPokedex(card.name);
    if (!source) throw new Error("O Pokédex da Liga Pokémon não tem foto deste produto");
    assertPokedexImageUrl(source);
    const imageRes = await fetch(source, { headers: { "User-Agent": "Mozilla/5.0", Accept: "image/*" } });
    if (!imageRes.ok) throw new Error("Não foi possível copiar a foto do Pokédex");
    const bytes = new Uint8Array(await imageRes.arrayBuffer());
    if (bytes.byteLength < 8000 || bytes.byteLength > 5_000_000) throw new Error("Foto do Pokédex inválida");
    const png = bytes[0] === 0x89 && bytes[1] === 0x50;
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    if (!png && !jpeg) throw new Error("Foto do Pokédex inválida");
    const ext = png ? "png" : "jpg";
    const path = `sealed/${card.id}.${ext}`;
    const { error: uploadError } = await supabaseAdmin.storage.from(CATALOG_BUCKET).upload(path, bytes, {
      contentType: png ? "image/png" : "image/jpeg",
      upsert: true,
    });
    if (uploadError) throw new Error(uploadError.message);
    const { data: pub } = supabaseAdmin.storage.from(CATALOG_BUCKET).getPublicUrl(path);
    const image = pub.publicUrl;
    const { error: updateError } = await supabaseAdmin
      .from("cards")
      .update({ image_small: image, image_large: image })
      .eq("id", card.id);
    if (updateError) throw new Error(updateError.message);
    return { image };
  });
