// Kit da Unbox na listagem (template/lib/catalog-map.ts, lib/format.ts, lib/acao-do-card.ts).
// A Unbox gera um produto por opção do kit, com o mesmo título; a variante de um produto KIT é a de um
// COMPONENTE; e o kit só entra no carrinho com a escolha dos itens. Estes testes rodam o TS do template
// direto (Node 24 tira os tipos), com um gancho que resolve o `@/` do tsconfig da loja.
import { test as teste } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const TEMPLATE = pathToFileURL(path.resolve(import.meta.dirname, "../template") + "/").href;
const GANCHO = `
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const RAIZ = ${JSON.stringify(TEMPLATE)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) {
    for (const ext of [".ts", ".tsx"]) {
      const url = new URL(spec.slice(2) + ext, RAIZ).href;
      if (existsSync(fileURLToPath(url))) return { url, shortCircuit: true };
    }
  }
  return next(spec, ctx);
}
// o template não declara "type": o .ts dele é ESM (é o que o Next lê), sem o Node adivinhar a cada arquivo
export async function load(url, ctx, next) {
  if (url.startsWith(RAIZ) && /\.tsx?$/.test(url)) return next(url, { ...ctx, format: "module-typescript" });
  return next(url, ctx);
}`;
// o TS do template roda sem build só com o type stripping do Node (22.18+, 23.6+; o CI usa 24)
const semTS = !process.features.typescript && "este Node não roda .ts sem flag";
if (!semTS) register("data:text/javascript," + encodeURIComponent(GANCHO), import.meta.url);

const carregar = (f) => (semTS ? {} : import(new URL(f, TEMPLATE).href));
const { mapCatalogItems, umKitPorBundle, destaqueDaPagina, catalogoDasVitrines } = await carregar("lib/catalog-map.ts");
const { resolveProductPrice } = await carregar("lib/format.ts");
const { acaoDoCard, respondePor } = await carregar("lib/acao-do-card.ts");
const test = (nome, fn) => teste(nome, { skip: semTS }, fn);

// o caso real: três opções do mesmo kit, a categoria cadastrada só na terceira, e a mesma variante
// (a de um componente, R$ 23,50) nas três
const componente = { _id: "var-item", title: "Item Avulso - 480ml", pricing: [{ price: 23.5, displayPrice: "R$ 23,50" }] };
const opcao = (sufixo, preco, extra = {}) => ({
  productId: `kit${sufixo}`, slug: `kit-trio${sufixo}`, title: "Kit Trio", productType: "KIT",
  pricing: [{ price: preco, minPrice: preco, maxPrice: preco, displayPrice: `R$ ${preco}` }],
  variants: [componente], tagIds: [], imageUrls: [], ...extra,
});
const avulso = {
  productId: "p1", slug: "item-avulso", title: "Item Avulso", productType: "SIMPLE",
  pricing: [{ price: 23.5, minPrice: 23.5, maxPrice: 23.5, displayPrice: "R$ 23,50" }],
  variants: [componente], tagIds: ["t-avulsos"], imageUrls: [],
};
const catalogo = () => [
  { product: opcao("-1", 120) },
  { product: avulso },
  { product: opcao("", 68.25) },
  { product: opcao("-2", 253.8, { tagIds: ["t-kits"] }) },
];
const tags = new Map([["t-kits", "Kits"], ["t-avulsos", "Avulsos"]]);

test("kit com 3 opções vira um card, no lugar da primeira, com a categoria da opção que tem tag", () => {
  const itens = mapCatalogItems(catalogo(), tags);
  assert.deepEqual(itens.map((i) => i.title), ["Kit Trio", "Item Avulso"]);
  const kit = itens[0];
  assert.deepEqual(kit.categories, ["Kits"], "o filtro de categoria não perde o kit");
  assert.equal(kit.slug, "kit-trio", "o card leva à opção mais barata, a que o 'a partir de' anuncia");
  assert.equal(kit.isKit, true);
  assert.equal(itens[1].isKit, false);
});

test("preço do kit no card: o do bundle, não o da variante do componente", () => {
  const kit = mapCatalogItems(catalogo(), tags)[0];
  assert.equal(kit.price, 68.25);
  assert.equal(kit.fromPrice, true);
  assert.equal(kit.displayPrice, new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(68.25));
  assert.equal(kit.weight, "", "o subtítulo não é o nome do componente");
  assert.equal(kit.displayOld, null);
  // produto simples continua lendo a variante
  const simples = mapCatalogItems(catalogo(), tags)[1];
  assert.equal(simples.price, 23.5);
  assert.equal(simples.weight, "Item Avulso - 480ml");
});

test("kit de uma opção só: preço único, sem 'a partir de'", () => {
  const [kit] = mapCatalogItems([{ product: opcao("", 68.25) }], tags);
  assert.equal(kit.price, 68.25);
  assert.equal(kit.fromPrice, false);
  assert.equal(kit.displayPrice, "R$ 68.25", "preço único usa o displayPrice da API");
});

test("resolveProductPrice: kit usa o agregado; produto simples, a variante", () => {
  assert.equal(resolveProductPrice(opcao("", 68.25)).price, 68.25);
  assert.equal(resolveProductPrice(avulso).price, 23.5);
});

test("bundle esgota só com todas as opções esgotadas; o card aponta para uma opção à venda", () => {
  const nodes = [opcao("", 68.25, { isSoldOut: true }), opcao("-1", 120), opcao("-2", 253.8)];
  const [kit] = umKitPorBundle(nodes);
  assert.equal(kit.isSoldOut, false);
  assert.equal(kit.slug, "kit-trio-1");
  assert.equal(kit.pricing[0].minPrice, 120, "opção esgotada não entra no 'a partir de'");
  assert.equal(kit.pricing[0].maxPrice, 253.8);
  const [esgotado] = umKitPorBundle(nodes.map((o) => ({ ...o, isSoldOut: true })));
  assert.equal(esgotado.isSoldOut, true);
});

test("umKitPorBundle: `ignorar` tira o bundle da própria PDP", () => {
  const r = umKitPorBundle([opcao("", 68.25), avulso, opcao("-1", 120)], "Kit Trio");
  assert.deepEqual(r.map((p) => p.slug), ["item-avulso"]);
});

test("quickAdd de kit não chama o carrinho: o '+' do kit leva à página dele", () => {
  const [kit, simples] = mapCatalogItems(catalogo(), tags);
  assert.equal(acaoDoCard(kit), "kit");
  assert.equal(acaoDoCard(simples), "carrinho");
  assert.equal(acaoDoCard({ ...simples, soldOut: true }), null);
  assert.equal(acaoDoCard({ ...kit, soldOut: true }), null);
  assert.equal(acaoDoCard({ ...simples, variantId: null }), null);
});

test("o destaque do bloco de compra não é kit quando há outro produto", () => {
  const itens = mapCatalogItems(catalogo(), tags);
  assert.equal(destaqueDaPagina(itens, itens)?.slug, "item-avulso");
  const soKits = itens.filter((i) => i.isKit);
  assert.equal(destaqueDaPagina(soKits, soKits)?.slug, "kit-trio");
});

test("opção com preço 0 não derruba o bundle nem vira o 'a partir de'", () => {
  const [kit] = mapCatalogItems([{ product: opcao("", 0) }, { product: opcao("-1", 120) }], tags);
  assert.equal(kit.price, 120);
  assert.equal(kit.slug, "kit-trio-1");
  assert.equal(acaoDoCard(kit), "kit");
});

test("opções à venda sem preço: o card não aponta para a opção esgotada", () => {
  const [kit] = umKitPorBundle([opcao("", 68.25, { isSoldOut: true }), opcao("-1", 0)]);
  assert.equal(kit.slug, "kit-trio-1");
  assert.equal(kit.isSoldOut, false);
});

test("vitrine do editor acha o card do kit por qualquer opção", () => {
  const itens = mapCatalogItems(catalogo(), tags);
  const kit = itens.find((i) => i.isKit);
  assert.ok(respondePor(kit, "kit-2"), "o id de outra opção");
  assert.ok(respondePor(kit, "kit-trio-1"), "o endereço de outra opção");
  assert.ok(!respondePor(kit, "p1"));
  const citados = catalogoDasVitrines(itens, { "home.destaques.vitrine": [{ id: "kit-2", slug: "kit-trio-2" }] });
  assert.deepEqual(citados.map((i) => i.slug), ["kit-trio"]);
});
