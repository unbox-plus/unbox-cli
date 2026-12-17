// O cartão do link (template/lib/cartao-do-link.ts, lib/cartao-da-porta.ts, app/compartilhamento.jpg/route.ts).
// O que prendem: a imagem atrás da porta da prévia (o WhatsApp recebia a tela de acesso), a foto crua no cartão do
// produto, a rota da foto buscando fora da loja e a porta mandando o cookie da prévia para um host forjado.
// Rodam o TS do template direto, como o kit-na-listagem.test.js; o que é do Next ou pacote da loja entra falso.
import { test as teste } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";

const PASTA = path.resolve(import.meta.dirname, "../template");
const TEMPLATE = pathToFileURL(PASTA + "/").href;
const le = (rel) => fs.readFileSync(path.join(PASTA, rel), "utf8");
const FALSOS = {
  "server-only": "",
  "@/lib/paginas-seo": `export const SITE_URL = "https://loja.com.br/"; export const SITE_NAME = "Loja";`,
  "@/lib/cartao-do-link-imagem": `export const fotoEmJpeg = async () => 1; export const respostaJpeg = () => new Response("jpeg");`,
  "@/middleware": `export const COOKIE = "c", chaveDoCookie = () => "k", tokenDaSenha = async () => "segredo";
    export const hostDePreview = (h) => [".vercel.app", ".myunbox.com.br"].some((s) => h.split(":")[0].endsWith(s));`,
};
const GANCHO = `
const RAIZ = ${JSON.stringify(TEMPLATE)}, FALSOS = ${JSON.stringify(FALSOS)};
export async function resolve(spec, ctx, next) {
  if (spec in FALSOS) return { url: "data:text/javascript," + encodeURIComponent(FALSOS[spec]), shortCircuit: true };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.startsWith(RAIZ) && /\\.tsx?$/.test(url)) return next(url, { ...ctx, format: "module-typescript" });
  return next(url, ctx);
}`;
const semTS = !process.features.typescript && "este Node não roda .ts sem flag";
if (!semTS) register("data:text/javascript," + encodeURIComponent(GANCHO), import.meta.url);
process.env.NEXT_PUBLIC_SITE_URL = "https://loja.com.br";
const carregar = (f) => (semTS ? {} : import(new URL(f, TEMPLATE).href));
const { fotoNoCartao, cartaoDaPagina } = await carregar("lib/cartao-do-link.ts");
const { cartaoDaPorta } = await carregar("lib/cartao-da-porta.ts");
const { GET } = await carregar("app/compartilhamento.jpg/route.ts");
const test = (nome, fn) => teste(nome, { skip: semTS }, fn);

/** roda `fn` com um fetch falso e devolve os pedidos que saíram */
async function comFetch(responder, fn) {
  const original = globalThis.fetch, pedidos = [];
  globalThis.fetch = async (u, o) => { pedidos.push({ url: String(u), headers: o?.headers ?? {} }); return responder(String(u)); };
  try { await fn(); } finally { globalThis.fetch = original; }
  return pedidos;
}

test("a foto vira a do cartão, em qualquer forma que a página a tenha; sem foto, a imagem da loja", () => {
  const url = (x) => fotoNoCartao(x)[0].url;
  assert.equal(url("https://cdn.com/a b.webp"), "https://loja.com.br/compartilhamento.jpg?foto=https%3A%2F%2Fcdn.com%2Fa%20b.webp");
  for (const x of ["/brand/a.png", ["/brand/a.png", "/b.png"], { url: "/brand/a.png" }, [{ src: "/brand/a.png" }], "https://loja.com.br/brand/a.png"])
    assert.equal(url(x), "https://loja.com.br/compartilhamento.jpg?foto=%2Fbrand%2Fa.png");
  for (const x of [undefined, null, [], "", [undefined]]) assert.equal(url(x), "https://loja.com.br/opengraph-image");
  const c = cartaoDaPagina({ titulo: "Rosto", caminho: "/categoria/rosto" });
  assert.equal(c.openGraph.siteName, "Loja");
  assert.deepEqual(c.openGraph.images, c.twitter.images);
});

test("a rota da foto só busca na própria loja, e cai na imagem da loja quando a foto não abre", async () => {
  const pedidos = await comFetch(() => new Response(null, { status: 404 }), async () => {
    for (const foto of ["/brand/a.webp", "//fora.com/a.png", "/\\fora.com/a.png", "/\t/fora.com/a.png", "http://fora.com/a.png", "https://cdn.com/a.png", ""]) {
      const r = await GET(new Request(`https://loja.com.br/compartilhamento.jpg?foto=${encodeURIComponent(foto)}`));
      assert.equal(r.status, 307);
      assert.equal(r.headers.get("location"), "https://loja.com.br/opengraph-image");
    }
  });
  assert.ok(pedidos.some((p) => p.url === "https://loja.com.br/brand/a.webp"));
  for (const p of pedidos) assert.ok(p.url.startsWith("https://loja.com.br/"), p.url);
});

test("a porta repete o cartão do produto pedido, com a imagem no host que a pessoa usou", async () => {
  const html = `<meta property="og:title" content="S&amp;rum"/><meta property="og:image" content="https://loja.com.br/compartilhamento.jpg?foto=%2Fa.png&amp;v=1"/>`;
  const pedidos = await comFetch(() => new Response(html), async () => {
    const m = await cartaoDaPorta("/produto/serum?x=1", "preview.loja.myunbox.com.br");
    assert.equal(m.openGraph.title, "S&rum");
    assert.equal(m.openGraph.images[0].url, "https://preview.loja.myunbox.com.br/compartilhamento.jpg?foto=%2Fa.png&v=1");
    for (const de of ["/", "/minha-conta/pedidos", "https://fora.com/produto/x", "//fora.com/produto/x"])
      assert.equal((await cartaoDaPorta(de, "preview.loja.myunbox.com.br")).openGraph.images[0].url, "https://preview.loja.myunbox.com.br/opengraph-image");
  });
  assert.deepEqual(pedidos.map((p) => p.url), ["https://preview.loja.myunbox.com.br/produto/serum"]);
});

test("host forjado nunca recebe o cookie da prévia", async () => {
  const pedidos = await comFetch(() => new Response(""), async () => {
    for (const host of ["fora.com", "fora.com#.myunbox.com.br", "fora.com/.myunbox.com.br", "a@fora.com?.vercel.app", "localhost.fora.com", null]) await cartaoDaPorta("/produto/serum", host);
  });
  assert.equal(pedidos.length, 6);
  for (const p of pedidos) assert.equal(p.url, "https://loja.com.br/produto/serum");
});

test("a porta deixa passar a imagem do cartão, e só ela; a página de produto não manda a foto crua", () => {
  const porta = le("middleware.ts");
  const linha = porta.split("\n").find((l) => l.includes("/compartilhamento.jpg"));
  assert.match(linha, /return NextResponse\.next\(\);$/);
  const passa = new Function("pathname", `return ${linha.match(/if \((.*)\) return/)[1]}`);
  for (const p of ["/opengraph-image", "/opengraph-image.png", "/compartilhamento.jpg"]) assert.equal(passa(p), true, p);
  for (const p of ["/", "/produto/serum", "/produtos", "/opengraph-imagem", "/produto/opengraph-image", "/produto/x/compartilhamento.jpg"]) assert.equal(passa(p), false, p);
  assert.ok(porta.indexOf(linha) < porta.indexOf('url.pathname = "/acesso"'));
  assert.match(le("app/(loja)/produto/[productSlug]/page.tsx"), /images: fotoNoCartao\(/);
  assert.match(le("app/(loja)/categoria/[tagSlug]/page.tsx"), /\.\.\.cartaoDaPagina\(/);
});

test("o sharp vai na mesma faixa do Next, para a instalação não ganhar pacote", () => {
  const { dependencies } = JSON.parse(le("package.json"));
  assert.equal(dependencies.next, "15.5.24", "o Next mudou: confira a faixa do sharp em optionalDependencies dele");
  assert.equal(dependencies.sharp, "^0.34.3 || ^0.35.3");
});
