#!/usr/bin/env node
// GATEWAY FALSO da API de parceiros, para medir quantas chamadas o `next build` de uma loja faz SEM
// tocar na API de verdade. A contagem do WAF é por api key do PARCEIRO, e um build medido contra a
// chave real pode bloquear por ~1 min todas as lojas dele em produção: medição é sempre aqui.
//
// Responde às operações de leitura que o @unbox-plus/sdk manda no build com um catálogo sintético
// (N produtos, tags, loja, meios de pagamento) e grava uma linha JSON por requisição no arquivo de
// log: {t, op, kind}. O que ele não conhece devolve `data: { <campo>: null }`.
//
//   node tools/gateway-falso.mjs --porta 4555 --produtos 100 --log /caminho/chamadas.jsonl \
//        [--latencia 80] [--limite 600]
//
// `--limite N` imita a regra do WAF (N requisições em 60 s, janela móvel): passou, responde 403 com
// o corpo que o log do build mostrou (`errors[].message = "403 Forbidden"`). O `errorType` real do
// WAF não está confirmado; o daqui é só um palpite marcado como tal.
import http from "node:http";
import fs from "node:fs";

const arg = (nome, padrao) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? process.argv[i + 1] : padrao;
};
const PORTA = Number(arg("porta", 4555));
const N = Number(arg("produtos", 100));
const LOG = arg("log", "chamadas.jsonl");
const LATENCIA = Number(arg("latencia", 80));
const LIMITE = Number(arg("limite", 0));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = () =>
  `${b64({ alg: "none" })}.${b64({
    exp: Math.floor(Date.now() / 1000) + 24 * 3600,
    "arn:unbox:shopId": "lojaFalsa0001",
    "arn:unbox:shopSlug": "loja-falsa",
  })}.x`;

const preco = (i) => ({ displayPrice: `R$ ${49 + i},90`, price: 49.9 + i, minPrice: 49.9 + i, maxPrice: 49.9 + i,
  minCompareAtPrice: null });
const TAGS = Array.from({ length: 8 }, (_, i) => ({
  _id: `tag${i}`, name: `Categoria ${i}`, displayTitle: `Categoria ${i}`, slug: `categoria-${i}`, description: "",
  isTopLevel: true, isVisible: true, position: i, subTagIds: [], featuredProductIds: [],
}));
const produto = (i) => ({
  _id: `prod${i}`, productId: `prod${i}`, title: `Produto ${i}`, pageTitle: `Produto ${i}`, slug: `produto-${i}`,
  description: "<p>Descrição.</p>", additionalInformation: null, productType: "SIMPLE", sku: `SKU${i}`,
  isVisible: true, isSoldOut: false, isBackorder: false, isLowQuantity: false, recurrenceAllowed: i % 3 === 0,
  erpCode: `ERP${i}`, requiredPicksPerGroup: null, kitGroupDescription: null, relatedInfo: null, group: null,
  minOrderQuantity: 1, maxOrderQuantity: 10, imageUrls: [], videoUrls: [], tagIds: [`tag${i % TAGS.length}`],
  metaDescription: null, unitPriceLabel: null, pricingPerUnit: null, pricing: preco(i), pricingOnRecurrence: preco(i),
  variants: [{ _id: `var${i}`, title: "Única", sku: `SKU${i}`, isSoldOut: false,
    pricing: { price: 49.9 + i, displayPrice: `R$ ${49 + i},90`, compareAtPrice: null },
    pricingOnRecurrence: { price: 44.9 + i, displayPrice: `R$ ${44 + i},90` } }],
});
const no = (i) => ({ __typename: "CatalogItemProduct", _id: `ci${i}`, shortDescription: "", cardDescription: "",
  publishedUrl: null, product: produto(i) });
const PRODUTOS = Array.from({ length: N }, (_, i) => no(i));

const LOJA = {
  _id: "lojaFalsa0001", name: "Loja Falsa", slug: "loja-falsa", acceptsBoleto: true, acceptsCreditCard: true,
  settings: { maxInstallments: 6, allowAnonymousRecurringOrders: false, allowLegalPersonSales: false,
    showOutOfStockCatalogs: true },
  shopSales: [],
  recurringOrdersPolicy: { _id: "pol", enabled: true,
    allowedFrequencies: [{ _id: "f30", title: "Mensal", periodicity: "MONTH", interval: 1 }],
    pricingPolicy: { type: "PERCENTAGE", value: 10 },
    customerActions: { canSkipCycle: true, canPause: true, canChangeFrequency: true, canChangeAddress: true,
      canAddProducts: true, canRemoveProducts: true, canChangeProductQuantity: true } },
};

function catalogItems(v) {
  let lista = PRODUTOS;
  if (v.ids) lista = PRODUTOS.filter((n) => v.ids.includes(n.product._id) || v.ids.includes(n.product.erpCode));
  if (v.tagIds?.length) lista = lista.filter((n) => n.product.tagIds.some((t) => v.tagIds.includes(t)));
  if (v.searchText) lista = lista.filter((n) => n.product.title.toLowerCase().includes(String(v.searchText).toLowerCase()));
  const first = v.first ?? 24;
  const offset = v.offset ?? 0;
  const nodes = lista.slice(offset, offset + first);
  return { totalCount: lista.length, pageInfo: { hasNextPage: offset + first < lista.length, endCursor: null }, nodes };
}

function responder(campo, v) {
  switch (campo) {
    case "signIn": return { access_token: token(), id_token: "x" };
    case "catalogItems": return catalogItems(v);
    case "catalogItemProductBySlug": return PRODUTOS.find((n) => n.product.slug === v.productSlug) ?? null;
    case "productKit": return null;
    case "tags": return { nodes: TAGS };
    case "shopBySlug": return LOJA;
    case "availablePaymentMethods":
      return [{ name: "credit_card", displayName: "Cartão", isEnabled: true, canRefund: true, pluginName: "x" }];
    case "discountCodes": return { totalCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] };
    default: return null;
  }
}

// O primeiro campo da seleção: o que vem depois da primeira `{` do documento.
const campoDe = (q) => /\{\s*([A-Za-z_]\w*)/.exec(q)?.[1] ?? "?";
const tipoDe = (q) => (/^\s*mutation/.test(q) ? "mutation" : "query");

const janela = [];
fs.writeFileSync(LOG, "");
http
  .createServer((req, res) => {
    let corpo = "";
    req.on("data", (c) => (corpo += c));
    req.on("end", () => {
      const t = Date.now();
      let q = "", v = {};
      try { ({ query: q = "", variables: v = {} } = JSON.parse(corpo)); } catch {}
      const op = campoDe(q);
      while (janela.length && janela[0] < t - 60_000) janela.shift();
      janela.push(t);
      const bloqueado = LIMITE > 0 && janela.length > LIMITE;
      fs.appendFileSync(LOG, JSON.stringify({ t, op, kind: tipoDe(q), bloqueado }) + "\n");
      setTimeout(() => {
        res.setHeader("content-type", "application/json");
        if (bloqueado) {
          res.statusCode = 403;
          // palpite: o corpo do log do build, com um errorType que NÃO foi confirmado no WAF real
          res.end(JSON.stringify({ errors: [{ errorType: "WAFForbiddenException", message: "403 Forbidden" }] }));
          return;
        }
        res.end(JSON.stringify({ data: { [op]: responder(op, v ?? {}) } }));
      }, LATENCIA);
    });
  })
  .listen(PORTA, "127.0.0.1", () => console.log(`gateway falso em http://127.0.0.1:${PORTA}/graphql (${N} produtos, log ${LOG})`));
