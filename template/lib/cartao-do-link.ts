// O CARTÃO DO LINK: o que o WhatsApp e as redes mostram quando alguém manda um link da loja.
//
// · Página que declara `openGraph` embrulha a foto: `images: fotoNoCartao(produto.imagem)`. Página nova com cartão
//   próprio usa `cartaoDaPagina`: o App Router troca o `openGraph` do layout INTEIRO pelo da página, e declarar só o
//   título apaga a imagem.
// · POR QUE NÃO A FOTO CRUA: a do catálogo pode ter vários MB ou ser WebP, e o WhatsApp descarta a imagem pesada e não
//   garante a WebP. A rota /compartilhamento.jpg a entrega inteira, em fundo branco, 1200×630, JPEG leve.
// · Não crie `opengraph-image.tsx` dentro de produto/ ou categoria/: o arquivo vence o `images` declarado aqui.
import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/paginas-seo";

const ENDERECO = SITE_URL.replace(/\/+$/, "");

/** A foto (endereço, objeto ou lista: vale a primeira) no formato do cartão. Sem foto, a imagem da loja. */
export function fotoNoCartao(fotos: unknown) {
  const primeira = [fotos].flat(2).find(Boolean) as string | { url?: string | URL; src?: string; alt?: string } | undefined;
  const alt = typeof primeira === "object" ? primeira.alt : undefined;
  const foto = String((typeof primeira === "object" ? primeira.url ?? primeira.src : primeira) ?? "").replace(ENDERECO + "/", "/");
  // o endereço leva a foto: quando ela muda, muda também, e o WhatsApp (que guarda a imagem pelo endereço) busca a nova
  const url = foto ? `${ENDERECO}/compartilhamento.jpg?foto=${encodeURIComponent(foto)}` : `${ENDERECO}/opengraph-image`;
  return [{ url, width: 1200, height: 630, type: "image/jpeg", ...(alt ? { alt } : {}) }];
}

/** O cartão inteiro de uma página. */
export function cartaoDaPagina({ titulo, descricao, caminho, foto }: { titulo: string; descricao?: string; caminho: string; foto?: unknown }): Pick<Metadata, "openGraph" | "twitter"> {
  const images = fotoNoCartao(foto);
  return {
    openGraph: { type: "website", locale: "pt_BR", siteName: SITE_NAME, url: caminho, title: titulo, description: descricao, images },
    twitter: { card: "summary_large_image", title: titulo, description: descricao, images },
  };
}
