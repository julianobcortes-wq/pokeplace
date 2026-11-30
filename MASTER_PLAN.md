# PokePlace — Plano Mestre de Finalização do Marketplace

Última atualização: 2026-11-27

## Visão Geral
Plano mestre vivo para fechamento completo e comercial do marketplace **PokePlace** (TanStack Start + Vite + Nitro/Cloudflare Workers + Supabase Postgres/RLS/Storage + Mercado Pago + Resend).

## Arquitetura e Decisões Técnicas Consolidadas
- **Hospedagem permanente**: Cloudflare Workers conectado ao GitHub (`@lovable.dev/vite-tanstack-config` já gera `.output/server/wrangler.json` e `.wrangler/deploy/config.json` via `npm run build`). Guia operacional em `docs/CLOUDFLARE_DEPLOY.md`.
- **Banco de dados**: Supabase Postgres com todas as migrações idempotentes consolidadas em `scripts/sql/all-migrations.sql` (sem editar `supabase/migrations/` ou `drizzle/`).
- **Pagamentos**: Mercado Pago (checkout, split/comissão, webhook com validação HMAC fail-closed, estornos, conciliação e idempotência). Mantido desabilitado em produção até configuração das credenciais reais; nunca aprova pagamentos simulados em produção.
- **Frete**: Regras por UF (estado), frete grátis configurável acima de valor mínimo, prazo de postagem (`handling_days`), código de rastreio + transportadora + etiqueta imprimível, arquitetura pronta para integração futura de APIs logísticas.
- **E-mails transacionais**: Resend (`RESEND_API_KEY`) com fallback seguro de log quando a chave não estiver presente.

---

## Status por Fase

### Fase 0 — Arquitetura, Infraestrutura, Deploy Permanente e Segurança
- [x] Infraestrutura base, paridade visual, catálogo de 3.864 cartas e precificação BRL (`main`)
- [x] Hardening inicial de segurança, guarda de produção 503 (`src/lib/config-guard.ts`), orçamento de saída TCGdex (`src/lib/rolling-budget.ts`)
- [x] Regra permanente `.cursor/rules/autonomous-execution.mdc`
- [x] Documentação de deploy permanente na Cloudflare (`docs/CLOUDFLARE_DEPLOY.md`) e compatibilidade de `env` no Worker (`src/server.ts`)
- [x] Rate limiting em rotas públicas e sensíveis (`src/lib/rate-limit.ts` + `src/server.ts`) e headers de segurança HTTP
- [x] Correção do bug `runAdminPriceSync({ data: { limit: 10 } })` em `admin.tsx`
- [x] Verificação de ausência de arquivos SQL expostos em `public/` (`favicon.png` e `robots.txt` apenas)

### Fase 1 — Funcionalidades dos Vendedores
- [x] Curadoria de vendedores, perfil de loja e anúncios unitários
- [x] Upload em massa via CSV (`src/lib/marketplace/bulk-listing.ts`, `src/components/BulkListingUpload.tsx`)
- [x] Edição em lote de preço/estoque/status (`src/lib/marketplace/bulk-edit.ts`, `src/components/BulkListingEditor.tsx`)
- [x] Edição em lote por % sobre preço de referência BRL (`reference_percent` + RPC `get_card_reference_prices` em `0014`)
- [x] Guia visual de condições (M, NM, SP, MP, HP, D) + validação de empresas/notas de grading (PSA, BGS, CGC, TAG) no cadastro unitário e CSV (`src/lib/marketplace/grading.ts`, `src/components/ConditionGuide.tsx`)
- [x] Galeria de fotos reais por unidade com rótulos frente/verso/detalhes e navegação lightbox (`NewListing` + `ListingPhotos`)

### Fase 2 — Funcionalidades dos Compradores e Conversão
- [x] Sistema de propostas ("Fazer oferta"): envio, contra-oferta, aceite/recusa, expiração 48h, reserva de estoque automática ao aceitar (`0015`, `offers.ts`, `OfferModal.tsx`, `OffersInbox.tsx`)
- [x] RPC de correspondência de lista de desejos com preço-alvo (`get_wishlist_matches` em `0015`; UI integrada na Fase 5 em `colecao.tsx`)
- [x] Cupons de desconto por loja (`store_coupons`) + descontos progressivos por volume (`store_volume_discounts`, `promotions.ts`, `SellerPromotions.tsx`)
- [x] Carrinho e checkout exibindo frete por UF, barra de progresso de frete grátis, cupons e descontos por volume antes do pagamento (`carrinho.tsx` + `place_order_v2`)

### Fase 3 — Pedidos, Checkout, Logística, Comunicação e Mercado Pago Completo
- [x] Frete por UF (`shipping_profiles.state_rates`), frete grátis configurável, transportadora e link de rastreio (`shipping.ts`, `ShippingEditor`, `ShipmentControl`)
- [x] Etiqueta imprimível de envio para vendedores (`printShippingLabel` em `minha-loja.tsx`)
- [x] E-mails transacionais completos via Resend (`src/lib/notify/email.ts`: pago, enviado + link de rastreio, aviso SLA, aviso pré-confirmação de entrega, alerta de preço — com fallback seguro sem chave)
- [x] Cron unificado `/api/cron/orders-maintenance` (`src/lib/ops/orders-cron.ts` + `src/server.ts`: `expire_unpaid_orders`, `expire_stale_offers`, `auto_confirm_delivered_orders`, avisos de entrega)
- [x] Integração completa Mercado Pago (`0016`, `mercadopago.ts`, `webhook.ts`, `functions.ts`, `AdminPaymentsOps.tsx`): preferência com metadados de split/comissão, webhook HMAC fail-closed + idempotência (`payment_webhook_events`), estorno via API (`payment_refunds`), conciliação administrativa — desativado em produção sem credenciais

### Fase 4 — Reputação, Confiança, Disputas e Mediação
- [x] Termômetro 5 níveis, medalhas PokeLíder, strikes, CDC art. 49 (7 dias), SLA de envio, ranking opt-in `/ranking`
- [x] Anexos de evidência (fotos até 5 MB, máx. 4 por mensagem) em disputas (`0017`, `dispute_messages.attachment_paths`, `reply_dispute_with_attachments`, `DisputeThread`)
- [x] Contagem regressiva de prazo de resposta do vendedor (`disputeDeadlineStatus`) e painel claro de decisão de mediação administrativa
- [x] Fluxo de revisão/recurso de strikes pelo vendedor (`seller_strike_appeals`, `submit_strike_appeal`, `admin_review_strike_appeal`, `SellerTrustPanel` + fila em `AdminOps`)
- [x] Histórico de suporte vinculado diretamente ao pedido (`SupportInbox` + link clicável de rastreio + resumo de descontos em `pedidos.$orderId.tsx`)

### Fase 5 — Portfólio Estilo Collectr e Inteligência de Preços
- [x] Custo de aquisição, condição, valorização ajustada por condição, P&L (lucro/prejuízo R$ e %), agrupamento por coleção e correspondências de lista de desejos (`0018`, `portfolio.ts`, `colecao.tsx`)
- [x] Histórico de preços multi-janela (7D / 1M / 3M / 6M / 1A / Tudo) e comparativo estimado por condição (M/NM/SP/MP/HP/D) na página da carta (`carta.$cardId.tsx`)
- [x] Alertas de preço (acima/abaixo de valor BRL) com criação rápida na carta, gestão em `/colecao` e avaliação em lote no cron (`price_alerts`, `evaluate_price_alerts`, `CollectionActions.tsx`, `orders-cron.ts`)
- [x] Exportação CSV UTF-8 BOM da coleção e link público compartilhável opt-in (LGPD) em `/acervo/$slug` (`get_public_collection`, `acervo.$slug.tsx`)

### Fase 6 — Analytics e Ferramentas Comerciais dos Vendedores
- [x] Painel de analytics do vendedor (`analytics.ts`, `SellerAnalytics.tsx`, `minha-loja.tsx`): vendas por período (7d/30d/90d/tudo), receita bruta, comissões, receita líquida, ticket médio, giro (sell-through), valor de estoque ativo, gráfico diário e top cartas mais vendidas
- [x] Preço sugerido inteligente (`suggestListingPrice` + `SmartPriceButton` em `NewListing`) combinando histórico BRL ajustado por condição e menor oferta concorrente ativa
- [x] Promoções de volume por loja (`store_volume_discounts`, `SellerPromotions.tsx`) e cupons por loja integrados ao carrinho e `place_order_v2`

### Fase 7 — Testes, Segurança, Performance e Auditoria Final Independente
- [x] Cobertura completa de testes unitários e de segurança/integridade (`20` suítes / `131` testes verdes, incluindo `rate-limit.test.ts`, `grading-and-repricing.test.ts`, `offers-promotions-shipping.test.ts`, `payments-emails-cron.test.ts`, `disputes-appeals.test.ts`, `portfolio-alerts.test.ts`, `analytics-pricing.test.ts` e `security-and-integrity.test.ts`)
- [x] Auditoria de segurança (RLS em 100% das novas tabelas, RPCs administrativas com `has_role(..., 'admin')`, RPCs internas restritas a `service_role`, webhook HMAC fail-closed + idempotência, headers HTTP de segurança, zero segredos ou arquivos `.sql` em `public/` ou `.output/public/`, zero imports de `client.server` em código cliente)
- [x] Auditoria completa de UI/rotas/links/botões/TODOs (`0` TODOs/FIXMEs/links `#`/handlers vazios, verificação HTTP SSR real em `/`, `/colecoes`, `/carta/swsh7-95`, `/ranking`, `/carrinho`, `/compra-garantida`, `/acervo/demo-test`, `/api/health`, `/api/mercadopago/webhook` -> 401, `/api/cron/orders-maintenance` -> 503)
- [x] Build de produção Cloudflare Workers (`npm run build` gerando `.output/server/wrangler.json` e `.wrangler/deploy/config.json`) e `tsc --noEmit` 100% limpos

---

## Bugs Identificados
1. **[Fase 0 — CORRIGIDO]** `src/routes/_authenticated/admin.tsx` chamava `runAdminPriceSync({ data: { limit: 30 } })`, mas a validação Zod de `runAdminPriceSync` exige `limit <= 10`. Corrigido para `limit: 10`.

## Bloqueios Exclusivamente Externos (Dependem do Proprietário)
1. **Cloudflare Workers**: Conectar o repositório GitHub no dashboard da Cloudflare e cadastrar as variáveis de ambiente descritas em `docs/CLOUDFLARE_DEPLOY.md`.
2. **Supabase SQL**: Executar `scripts/sql/all-migrations.sql` no SQL Editor do projeto Supabase após o merge final para aplicar todas as novas tabelas, colunas, políticas RLS e RPCs.
3. **Credenciais de produção**: Definir `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `APP_PUBLIC_URL`, `RESEND_API_KEY`, `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` na Cloudflare (e configurar o webhook do Mercado Pago apontando para `https://<dominio>/api/mercadopago/webhook`).
4. **Cron agendado na Cloudflare**: Configurar um Cron Trigger ou GitHub Actions agendado chamando `/api/cron/sync-prices` e `/api/cron/orders-maintenance` com header `x-cron-secret`.

## Próxima Tarefa Imediata
SEO no ar: a página de produto com oferta já nasce com loja, preço e estoque; o endereço oficial é `https://nextcg.com.br` (http e www redirecionam); `/sitemap.xml` está no `robots.txt`; `/faq` explica compra, venda, fotos (Liga Pokémon / TCGdex), comissão de 15% sobre o produto e gráfico de referência da TCGdex. Loja Bella Figurinha: produtos lacrados entram no catálogo público somente com preço publicado maior que zero. A foto de um produto lacrado vem do Pokédex da Liga Pokémon e é servida por cópia nossa; cartas continuam com a imagem do TCGdex.
