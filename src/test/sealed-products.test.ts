import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isSealedProduct, listingSubtitle, publishedPrice, sealedCardId, SEALED_SET_ID, SEALED_SUPERTYPE } from "@/lib/marketplace/sealed";
import {
  SEALED_IMAGE_FILES,
  assertPokedexImageUrl,
  hostedSealedImage,
  pickPokedexImage,
  pokedexImagesFromHtml,
  pokedexSearchPhrases,
} from "@/lib/marketplace/pokedex";

describe("sealed products", () => {
  it("recognizes the sealed set and supertype", () => {
    expect(isSealedProduct({ supertype: SEALED_SUPERTYPE })).toBe(true);
    expect(isSealedProduct({ setId: SEALED_SET_ID })).toBe(true);
    expect(isSealedProduct({ supertype: "Pokémon", setId: "sv3pt5" })).toBe(false);
    expect(isSealedProduct(null)).toBe(false);
  });

  it("keeps a SKU out of the public catalog unless a price was published", () => {
    expect(publishedPrice(null)).toBeNull();
    expect(publishedPrice(undefined)).toBeNull();
    expect(publishedPrice(0)).toBeNull();
    expect(publishedPrice("0.00")).toBeNull();
    expect(publishedPrice("")).toBeNull();
    expect(publishedPrice("abc")).toBeNull();
    expect(publishedPrice(-5)).toBeNull();
    expect(publishedPrice(39.9)).toBe(39.9);
    expect(publishedPrice("12.5")).toBe(12.5);
  });

  it("builds a stable id and keeps the store label as a sealed unit count", () => {
    expect(sealedCardId("36883")).toBe("lacrado-36883");
    expect(sealedCardId("PKM131")).toBe("lacrado-pkm131");
    expect(sealedCardId("Booster 30anos")).toBe("lacrado-booster-30anos");
    expect(listingSubtitle({ sealed: true, quantity: 383, condition: "M", setName: "Produtos lacrados" })).toBe("Lacrado · 383 un");
    expect(listingSubtitle({ sealed: false, setName: "Obsidian Flames", condition: "NM" })).toBe("Obsidian Flames · NM");
  });

  it("wraps the thermometer call so a thenable builder cannot hide the store", () => {
    const src = readFileSync("src/lib/catalog.functions.ts", "utf8");
    const at = src.indexOf('rpc("get_seller_thermometer"');
    expect(at).toBeGreaterThan(0);
    expect(src.slice(at - 400, at)).toContain("Promise.resolve");
  });

  it("reads the Liga Pokédex image and serves our own copy", () => {
    const html = `<img class="lazy card-img-top" data-src="//repositorio.sbrauble.com/arquivos/up/prod/20260619/1782303766_7591.jpg" alt="(PT-BR) Booster Avulso - Megaevolução 5 - Escuridão Absoluta">`;
    const images = pokedexImagesFromHtml(html);
    expect(images).toEqual([
      {
        title: "(PT-BR) Booster Avulso - Megaevolução 5 - Escuridão Absoluta",
        url: "https://repositorio.sbrauble.com/arquivos/up/prod/20260619/1782303766_7591.jpg",
      },
    ]);
    expect(pickPokedexImage(images, "Booster – Escuridão Absoluta")).toBe(images[0]?.url);
    expect(pokedexSearchPhrases("Blister Triplo – Equilíbrio Perfeito")).toContain("Equilíbrio Perfeito");
    expect(hostedSealedImage("36883")).toBe("https://nextcg.com.br/stores/sealed/36883.jpg");
    expect(hostedSealedImage("Booster 30anos")).toBe("https://nextcg.com.br/stores/sealed/booster-30anos.jpg");
    expect(hostedSealedImage("37377")).toBe("https://nextcg.com.br/stores/sealed/37377.png");
    expect(Object.keys(SEALED_IMAGE_FILES)).toHaveLength(34);
    for (const file of Object.values(SEALED_IMAGE_FILES)) {
      expect(existsSync(`public/stores/sealed/${file}`), file).toBe(true);
    }
    expect(() => assertPokedexImageUrl("https://evil.example/x.jpg")).toThrow(/inválida/);
    const form = readFileSync("src/routes/_authenticated/minha-loja.tsx", "utf8");
    const note = form.indexOf("Foto oficial do Pokédex da Liga Pokémon");
    expect(note).toBeGreaterThan(0);
    expect(form.slice(note, form.indexOf("<MediaUpload", note))).toContain("não aceita foto enviada");
  });

  it("stores unpriced sealed stock outside anon access and requires price > 0", () => {
    const sql = readFileSync("scripts/sql/all-migrations.sql", "utf8");
    const section = sql.slice(sql.indexOf("0019_sealed_products.sql"));
    expect(section).toContain("CREATE TABLE IF NOT EXISTS public.sealed_stock");
    expect(section).toContain("CHECK (price IS NULL OR price > 0)");
    expect(section).toContain("REVOKE ALL ON TABLE public.sealed_stock FROM PUBLIC, anon, authenticated");
    expect(section).toContain("'lacrados'");
  });
});
