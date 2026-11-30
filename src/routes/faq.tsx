import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/SiteHeader";
import { BRAND } from "@/lib/format";

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "O que é o NextTCG",
    p: [
      "O NextTCG é um marketplace de cartas e produtos lacrados de Pokémon. A venda é feita por lojas independentes. O NextTCG intermedia o pedido, as mensagens e a mediação.",
    ],
  },
  {
    h: "Como comprar",
    p: [
      "Abra a carta ou o produto, confira a loja, o preço e o estoque, entre na sua conta e coloque no carrinho. Ao fechar o pedido, o item fica reservado por 15 minutos e o pagamento segue na etapa seguinte, pelo Mercado Pago, quando essa etapa está ativa.",
    ],
  },
  {
    h: "Como uma loja vende",
    p: [
      "A loja cria uma conta, envia o cadastro e espera a curadoria. Depois de aprovada, anuncia a carta ou o produto lacrado com preço e quantidade. Vender não exige assinatura mensal.",
    ],
  },
  {
    h: "De onde vêm as fotos",
    p: [
      "A foto de produto lacrado vem da Liga Pokémon e é servida pelo próprio NextTCG. A foto da carta vem da TCGdex.",
    ],
  },
  {
    h: "Comissão",
    p: [
      "A comissão do marketplace está em 15% e incide sobre o preço do produto, não sobre o frete.",
    ],
  },
  {
    h: "Gráfico de preço da carta",
    p: [
      "O gráfico é referência histórica. A fonte é a TCGdex, com o preço de mercado do TCGplayer e as médias da Cardmarket. Não é o preço de uma venda fechada no NextTCG.",
    ],
  },
];

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: `Perguntas frequentes | ${BRAND.name}` },
      {
        name: "description",
        content: "Como comprar e vender no NextTCG, de onde vêm as fotos e o que o gráfico de preço representa.",
      },
      { property: "og:title", content: `Perguntas frequentes | ${BRAND.name}` },
      { property: "og:description", content: "Compra, venda, fotos e gráfico de preço no NextTCG." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FaqPage,
});

function FaqPage() {
  return (
    <PageShell>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Início
          </Link>
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold">Perguntas frequentes</h1>
        <p className="mt-3 text-muted-foreground">Respostas curtas para quem compra e para quem vende.</p>
        {SECTIONS.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-xl font-semibold">{s.h}</h2>
            {s.p.map((t) => (
              <p key={t} className="mt-2 text-muted-foreground">
                {t}
              </p>
            ))}
          </section>
        ))}
      </main>
    </PageShell>
  );
}
