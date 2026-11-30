import { describe, expect, it } from "vitest";
import server from "@/server";
import { canonicalRedirect, canonicalUrl, productJsonLd, sitemapXml } from "@/lib/seo";

describe("canonical host", () => {
  it("names https://nextcg.com.br as the page URL", () => {
    expect(canonicalUrl("/carta/lacrado-36883")).toBe("https://nextcg.com.br/carta/lacrado-36883");
    expect(canonicalUrl("/")).toBe("https://nextcg.com.br/");
  });

  it("redirects http and www to the apex https host", () => {
    const http = canonicalRedirect(new Request("http://nextcg.com.br/carta/lacrado-36883"));
    expect(http?.status).toBe(301);
    expect(http?.headers.get("location")).toBe("https://nextcg.com.br/carta/lacrado-36883");

    const www = canonicalRedirect(new Request("https://www.nextcg.com.br/faq"));
    expect(www?.status).toBe(301);
    expect(www?.headers.get("location")).toBe("https://nextcg.com.br/faq");

    const both = canonicalRedirect(new Request("http://www.nextcg.com.br/loja/bella-figurinha?q=1"));
    expect(both?.headers.get("location")).toBe("https://nextcg.com.br/loja/bella-figurinha?q=1");

    expect(canonicalRedirect(new Request("https://nextcg.com.br/faq"))).toBeNull();
    expect(canonicalRedirect(new Request("https://pokeplace.example.workers.dev/"))).toBeNull();
  });

  it("trusts the visitor scheme Cloudflare reports", () => {
    const res = canonicalRedirect(
      new Request("https://nextcg.com.br/", { headers: { "cf-visitor": '{"scheme":"http"}' } }),
    );
    expect(res?.headers.get("location")).toBe("https://nextcg.com.br/");
  });

  it("answers http and www requests with a redirect", async () => {
    const http = await server.fetch(new Request("http://nextcg.com.br/carta/lacrado-36883"), {}, {});
    expect(http.status).toBe(301);
    expect(http.headers.get("location")).toBe("https://nextcg.com.br/carta/lacrado-36883");

    const www = await server.fetch(new Request("https://www.nextcg.com.br/faq"), {}, {});
    expect(www.status).toBe(301);
    expect(www.headers.get("location")).toBe("https://nextcg.com.br/faq");
  });
});

describe("product structured data", () => {
  it("includes price, availability and store when an offer exists", () => {
    const raw = productJsonLd({
      id: "lacrado-36883",
      name: "Booster",
      image: "https://nextcg.com.br/stores/sealed/36883.jpg",
      offers: [{ price: 13.99, currency: "BRL", quantity: 383, store_name: "Bella Figurinha" }],
    });
    const data = JSON.parse(raw ?? "{}") as {
      offers: { price: string; availability: string; seller: { name: string } }[];
    };
    expect(data.offers[0]?.price).toBe("13.99");
    expect(data.offers[0]?.availability).toBe("https://schema.org/InStock");
    expect(data.offers[0]?.seller.name).toBe("Bella Figurinha");
  });

  it("omits the product node when nobody is selling", () => {
    expect(productJsonLd({ id: "base1-4", name: "Charizard", offers: [] })).toBeNull();
  });
});

describe("sitemap", () => {
  it("lists the FAQ on the canonical host", () => {
    const xml = sitemapXml(["/", "/faq", "/carta/base1-4"]);
    expect(xml).toContain("https://nextcg.com.br/faq");
    expect(xml).toContain("https://nextcg.com.br/carta/base1-4");
    expect(xml.startsWith("<?xml")).toBe(true);
  });
});
