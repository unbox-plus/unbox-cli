// O cartão que a PORTA DA PRÉVIA mostra. Na prévia, todo link cai em /acesso?de=<caminho>, e é o cartão desta tela que o
// WhatsApp lê. Aqui ele vira o da página pedida: a porta busca a página por dentro, com o cookie dela, e repete título,
// descrição e imagem. Importar a página seria mais direto, mas traria o código dela para cá e dobraria o peso da tela de
// acesso (medido: 106 para 218 KB).
//
// O que aparece para quem não entrou é só isso: título, descrição e foto de um produto ou de uma categoria. A página
// continua fechada.
import "server-only";
import type { Metadata } from "next";
import { COOKIE, chaveDoCookie, hostDePreview, tokenDaSenha } from "@/middleware";

const ENDERECO_DA_LOJA = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const SIMBOLOS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };
const texto = (s: string) => s.replace(/&(amp|lt|gt|quot|#x27|#39);/g, (_, k: string) => SIMBOLOS[k]);
const local = (host: string) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);

type Cartao = { title?: string; description?: string; image?: string };

/**
 * O endereço desta loja como a pessoa a abriu, ou o dela quando o `host` não é conhecido. O cabeçalho `Host` vem de quem
 * chama e, fora da Vercel, qualquer um escreve o que quiser nele: sem esta conferência a porta buscaria a página em outro
 * servidor e mandaria junto o cookie que abre a prévia.
 */
function origemConhecida(host: string | null): string {
  const daLoja = new URL(ENDERECO_DA_LOJA);
  // só letras, números, ponto e hífen: com `#` ou `/` no meio, o fim do texto parece um host de prévia e o começo é outro
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host) || !(hostDePreview(host) || local(host) || host === daLoja.host)) return daLoja.origin;
  return `${local(host) ? "http" : "https"}://${host}`;
}

async function daPagina(origem: string, caminho: string): Promise<Cartao> {
  try {
    const r = await fetch(origem + caminho, {
      headers: { cookie: `${COOKIE}=${await tokenDaSenha(chaveDoCookie())}`, "user-agent": "WhatsApp/2 (porta da previa)" },
      redirect: "manual", // sem isto, um cookie recusado voltaria para esta mesma tela, sem fim
      signal: AbortSignal.timeout(6_000),
      next: { revalidate: 300 },
    });
    if (r.status !== 200) return {};
    const html = await r.text();
    const og = (nome: string) => { const m = html.match(new RegExp(`<meta property="og:${nome}" content="([^"]*)"`)); return m?.[1] ? texto(m[1]) : undefined; };
    return { title: og("title"), description: og("description"), image: og("image") };
  } catch {
    return {}; // a página não respondeu: o cartão da loja serve, e a porta abre do mesmo jeito
  }
}

export async function cartaoDaPorta(de: string, host: string | null): Promise<Metadata> {
  const origem = origemConhecida(host);
  // só produto e categoria têm cartão próprio; o resto é o da loja
  const caminho = de.match(/^\/(?:produto|categoria)\/[^/?#]+/)?.[0];
  const { title, description, image } = caminho ? await daPagina(origem, caminho) : ({} as Cartao);
  const escrito = { ...(title ? { title } : {}), ...(description ? { description } : {}) };
  const images = [{ url: image ? aqui(image) : `${origem}/opengraph-image`, width: 1200, height: 630 }];
  return {
    ...(title ? { title: { absolute: title } } : {}), ...(description ? { description } : {}),
    robots: { index: false },
    openGraph: { type: "website", locale: "pt_BR", ...escrito, images },
    twitter: { card: "summary_large_image", ...escrito, images },
  };

  // a imagem da própria loja sai no endereço que a pessoa usou: o domínio da marca pode ainda não apontar para cá
  function aqui(imagem: string) {
    const u = new URL(imagem, origem);
    return u.origin === new URL(ENDERECO_DA_LOJA).origin ? `${origem}${u.pathname}${u.search}` : u.toString();
  }
}
