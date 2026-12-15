// Fetchers server-side reutilizáveis. Catálogo/loja/tags são públicos e estáveis → cacheados
// (unstable_cache, revalidável on-demand via /api/revalidate). cache() dedup por request.
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { withStoreClient, getShopContext } from "./unbox";

const TTL = 300; // 5 min

// UMA CHAMADA EM VOO POR CHAVE, POR PROCESSO, só em volta da ida à rede, DENTRO do `unstable_cache`.
// O `unstable_cache` não segura pedido em voo: com o cache frio, oito páginas pedindo a loja ao mesmo
// tempo saem oito vezes para a API. No `next build` cada worker renderiza várias páginas por vez, e na
// Vercel o cache do build é só memória, um por worker: a loja, as tags e o catálogo saíam uma vez por
// PÁGINA (medido com 100 produtos: 234 chamadas, pico de 196 num segundo). A api key é do PARCEIRO e o
// limite dela (600 por minuto) vale para todas as lojas dele.
// Tem de ficar DENTRO: é o `unstable_cache`, chamado por cada página, que registra nela as tags e o
// `revalidate` e lê o cache com o contexto da request dela. Por fora, quem pegava a chamada de outra
// página ficava sem as tags e podia sair sem ISR. Aqui dentro, só a falta de cache simultânea vira uma
// chamada; o acerto de cache é o de sempre. Cada um recebe a SUA cópia do resultado. A falha é repassada
// a todos os que esperavam e sai do mapa na hora: o próximo pedido tenta de novo.
const emVoo = new Map<string, Promise<unknown>>();
async function umaEmVoo<T>(chave: string, buscar: () => Promise<T>): Promise<T> {
  let p = emVoo.get(chave) as Promise<T> | undefined;
  if (!p) {
    p = buscar().finally(() => emVoo.delete(chave));
    emVoo.set(chave, p);
  }
  return structuredClone(await p);
}

export const getShopData = cache(
  unstable_cache(
    () =>
      umaEmVoo("shop", async () => {
        const { shopSlug } = await getShopContext();
        return withStoreClient((c) => c.getShop(shopSlug));
      }),
    ["unbox-shop"],
    { revalidate: TTL, tags: ["shop"] },
  ),
);

export const getTopTags = cache(
  unstable_cache(
    () => umaEmVoo("tags", () => withStoreClient((c) => c.getTags())),
    ["unbox-top-tags"],
    { revalidate: 600, tags: ["tags"] },
  ),
);

export const getPaymentMethods = cache(
  unstable_cache(
    () => umaEmVoo("payment-methods", () => withStoreClient((c) => c.getPaymentMethods())),
    ["unbox-payment-methods"],
    { revalidate: TTL, tags: ["shop"] },
  ),
);

/**
 * Lista paginada do catálogo (busca/filtro/ordenação). Cacheado por `opts` — o Next 15 NÃO
 * cacheia fetch() por padrão (diferente do 13/14), então sem unstable_cache explícito toda
 * chamada batia direto na Unbox: /produtos, /categoria/* e as ofertas de upsell do checkout
 * levavam de 1 a 8s por navegação. Com cache: consistentemente < 0.1s em hit.
 */
export const getCatalog = cache((opts: {
  first?: number; offset?: number; searchText?: string; tagIds?: string[];
  sortBy?: string; sortOrder?: "asc" | "desc";
} = {}) =>
  unstable_cache(
    () => umaEmVoo(`catalog:${JSON.stringify(opts)}`, () => withStoreClient((c) => c.getCatalog(opts))),
    ["unbox-catalog", JSON.stringify(opts)],
    { revalidate: TTL, tags: ["catalog"] },
  )(),
);

// Cacheado por slug: data cache compartilhado entre requests (revalidável) + dedup por
// request via cache() — a PDP busca o mesmo slug em generateMetadata e no corpo da página.
export const getProductBySlug = cache((slug: string) =>
  unstable_cache(
    () => umaEmVoo(`product:${slug}`, () => withStoreClient((c) => c.getProductBySlug(slug))),
    ["unbox-product", slug],
    { revalidate: TTL, tags: ["catalog", `product:${slug}`] },
  )(),
);

// Itens e cota do kit (só PDP de kit). Mesmo cache do produto: some junto na revalidação do catálogo.
export const getKit = cache((productId: string) =>
  unstable_cache(
    () => umaEmVoo(`kit:${productId}`, () => withStoreClient((c) => c.getProductKit(productId))),
    ["unbox-kit", productId],
    { revalidate: TTL, tags: ["catalog", `kit:${productId}`] },
  )(),
);

// A foto OFICIAL do produto no catálogo (`imageUrls[0]`) — a única que pode ir como `thumbnail`
// da linha do carrinho (quem aplica é `lib/cart-thumbnail.ts`). Uma chamada por produto, cacheada
// por id e revalidada junto com o catálogo: o carrinho típico tem 1 ou 2 ids e quase sempre bate
// no cache do catálogo que a tela de origem já aqueceu.
export const getProductImage = cache((productId: string) =>
  unstable_cache(
    async () => {
      const [p] = await withStoreClient((c) => c.getProductsByIds([productId]));
      return p?.imageUrls?.[0] ?? null;
    },
    ["unbox-product-image", productId],
    { revalidate: TTL, tags: ["catalog", `product-image:${productId}`] },
  )(),
);

// Nome da opção do kit ("3 Caixas"), para o card do carrinho: o carrinho só devolve o título do bundle.
export const getKitLabel = cache((productId: string) =>
  unstable_cache(
    async () => (await withStoreClient((c) => c.getProductById(productId)))?.product?.group?.label ?? null,
    ["unbox-kit-label", productId],
    { revalidate: TTL, tags: ["catalog", `kit:${productId}`] },
  )(),
);

export async function getDiscountCodes(first = 50) {
  return withStoreClient((c) => c.listDiscountCodes(first));
}
