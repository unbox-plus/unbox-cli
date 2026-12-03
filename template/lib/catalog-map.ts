// Mapeia o catálogo cru da Unbox para os itens do catálogo da loja (client-side filtering).
import { kitBundleKey } from "@unbox-plus/sdk";
import { resolveProductPrice, parseBRL } from "@/lib/format";
import { respondePor } from "@/lib/acao-do-card";
import type { CatalogProductItem, CatalogCategory } from "@/components/catalog/catalog-client";

export function buildTagMap(tags: any[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const t of tags ?? []) if (t?.isVisible !== false) m.set(t._id, t.displayTitle || t.name);
  return m;
}

export function buildCategories(tags: any[]): CatalogCategory[] {
  return (tags ?? [])
    .filter((t: any) => t?.isVisible !== false)
    .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
    .map((t: any): CatalogCategory => ({ name: t.displayTitle || t.name, slug: t.slug }));
}

/**
 * Os itens do catálogo que as VITRINES do documento citam, para o card resolver o produto contra o
 * CATÁLOGO e não contra `combos`.
 *
 * `combos` é recorte editorial (kits, senão ofertas, senão os 8 primeiros, cortado em 10). Um produto
 * escolhido na vitrine e fora desse recorte virava card sem variante e sem preço antigo: sem botão de
 * comprar, com estoque no painel. A disponibilidade exibida ficava amarrada a estar em promoção.
 *
 * Só os citados, e não o catálogo inteiro: a home é componente de cliente, e cem produtos a mais
 * viajariam no HTML de toda visita.
 */
export function catalogoDasVitrines(items: CatalogProductItem[], vitrines: Record<string, { id: string; slug: string }[]> | undefined): CatalogProductItem[] {
  const citados = new Set<string>();
  for (const lista of Object.values(vitrines ?? {})) for (const p of lista) { citados.add(p.id); citados.add(p.slug); }
  if (!citados.size) return [];
  return items.filter((it) => citaOItem(citados, it));
}

const citaOItem = (citados: Set<string>, it: CatalogProductItem) => [...citados].some((c) => respondePor(it, c));

/**
 * Um kit por bundle. Cada opção de cota ("2 Caixas", "4 Caixas") é um produto próprio, todos de mesmo
 * título: listados juntos, o card se repete. A listagem mostra o bundle uma vez, no lugar da primeira
 * opção que chega, e a PDP traz as outras opções. Produto que não é kit passa direto. `ignorar` tira
 * também o bundle de quem já está na tela (a PDP de um kit não sugere as próprias opções).
 *
 * O card do bundle JUNTA as opções, porque cada uma traz só uma parte do que ele precisa:
 * - as tags: a Unbox costuma cadastrar a categoria numa opção só, e o filtro de categoria (que roda
 *   sobre `tagIds`) perdia o kit quando a opção que chegava primeiro era outra;
 * - o preço: o agregado vai do mais barato ao mais caro das opções (o card diz "a partir de");
 * - o endereço: o da opção mais barata à venda, a mesma que o "a partir de" anuncia;
 * - o esgotado: o bundle só esgota quando todas as opções esgotam.
 */
export function umKitPorBundle<T extends { title?: string | null; productType?: string | null }>(products: T[], ignorar?: string | null): T[] {
  const ignorado = ignorar ? kitBundleKey(ignorar) : null;
  const grupos = new Map<string, T[]>();
  const ordem: Array<T | string> = [];
  for (const p of products) {
    if (p.productType !== "KIT") { ordem.push(p); continue; }
    const k = kitBundleKey(p.title);
    if (k === ignorado) continue;
    const g = grupos.get(k);
    if (g) g.push(p);
    else { grupos.set(k, [p]); ordem.push(k); }
  }
  return ordem.map((x) => (typeof x === "string" ? juntarOpcoes(grupos.get(x)!) : x));
}

const agregado = (p: any) => (Array.isArray(p?.pricing) ? p.pricing[0] : p?.pricing) ?? null;
// preço 0 é cadastro incompleto, não "de graça": não entra na faixa nem escolhe a opção do card
const positivo = (n: unknown): number | null => (typeof n === "number" && n > 0 ? n : null);
const precoMinimo = (p: any): number | null => positivo(agregado(p)?.minPrice) ?? positivo(agregado(p)?.price);

/** As opções de um bundle num item só (ver `umKitPorBundle`). Uma opção só volta como chegou. */
function juntarOpcoes<T>(opcoes: T[]): T {
  if (opcoes.length === 1) return opcoes[0];
  const todas = opcoes as any[];
  const aVenda = todas.filter((o) => !o.isSoldOut);
  // a faixa e o endereço saem das MESMAS opções: as à venda (todas, se o bundle esgotou). Opção esgotada não
  // entra no "a partir de", senão o card anuncia um preço que a página do kit mostra esgotado.
  const vitrine = aVenda.length ? aVenda : todas;
  const comPreco = vitrine.filter((o) => precoMinimo(o) != null);
  const base = comPreco.length ? comPreco.reduce((a, b) => (precoMinimo(b)! < precoMinimo(a)! ? b : a)) : vitrine[0];
  const minimos = comPreco.map((o) => precoMinimo(o)!);
  const maximos = comPreco.map((o) => positivo(agregado(o)?.maxPrice) ?? precoMinimo(o)!);
  const tagIds = [...new Set(todas.flatMap((o) => (o.tagIds ?? []) as string[]))];
  const agg = agregado(base);
  return {
    ...base,
    tagIds,
    // os endereços e ids de TODAS as opções: a vitrine do editor pode citar qualquer uma (ver `catalogoDasVitrines`)
    kitOpcoes: todas.flatMap((o) => [o.productId, o.slug].filter(Boolean)),
    isSoldOut: aVenda.length === 0,
    pricing: minimos.length
      ? [{ ...agg, minPrice: Math.min(...minimos), maxPrice: Math.max(...maximos, ...minimos) }]
      : base.pricing,
  } as T;
}

/**
 * O produto em destaque da página (`HomeData.featured`): o bloco de compra o vende por quantidade e o leva a
 * /carrinho/oferta. Kit não cabe nesse fluxo (ele só entra no carrinho com a escolha dos itens, feita na página
 * dele), então o destaque é o primeiro produto que NÃO é kit, dos destaques e depois do catálogo. Loja só de kits
 * cai no primeiro kit, e /carrinho/oferta o manda para a página do kit.
 */
export function destaqueDaPagina(combos: CatalogProductItem[], items: CatalogProductItem[]): CatalogProductItem | null {
  return combos.find((c) => !c.isKit) ?? items.find((c) => !c.isKit) ?? combos[0] ?? items[0] ?? null;
}

export function mapCatalogItems(nodes: any[], tagMap: Map<string, string>): CatalogProductItem[] {
  return umKitPorBundle((nodes ?? []).map((n: any) => n.product ?? n).filter((p: any) => p?.slug))
    .map((p: any): CatalogProductItem => {
      // KIT: a variante é a de um COMPONENTE do kit (outro nome, outro preço). O card do kit usa o preço
      // do bundle (`resolveProductPrice`) e não mostra o nome da variante.
      const isKit = p.productType === "KIT";
      const v0 = p.variants?.[0];
      const rp = resolveProductPrice(p);
      const price = (isKit ? rp.price : v0?.pricing?.[0]?.price ?? rp.price) ?? 0;
      const displayOld = isKit ? null : v0?.pricing?.[0]?.compareAtPrice?.displayAmount ?? rp.compareAt ?? null;
      const oldPrice = parseBRL(displayOld);
      const hasOld = oldPrice != null && oldPrice > price;
      const offPct = hasOld && oldPrice ? Math.round((1 - price / oldPrice) * 100) : null;
      const categories = ((p.tagIds ?? []) as string[]).map((id) => tagMap.get(id)).filter(Boolean) as string[];
      return {
        slug: p.slug,
        title: p.title,
        weight: isKit ? "" : v0?.title ?? "",
        categories,
        price,
        displayPrice: rp.displayPrice,
        oldPrice: hasOld ? oldPrice : null,
        displayOld: hasOld ? displayOld : null,
        offPct,
        imageUrl: p.imageUrls?.[0] ?? null,
        productId: p.productId,
        variantId: v0?._id ?? null,
        badge: p.isSoldOut
          ? { label: "ESGOTADO", bg: "var(--store-surface-2)", fg: "var(--store-muted)" }
          : hasOld
            ? { label: "OFERTA", bg: "var(--store-sale-soft)", fg: "var(--store-sale)" }
            : p.isLowQuantity
              ? { label: "ÚLTIMAS", bg: "var(--store-cta-soft)", fg: "var(--store-cta-dark)" }
              : null,
        soldOut: !!p.isSoldOut,
        isKit,
        fromPrice: !!rp.fromPrice,
        ...(isKit && p.kitOpcoes ? { kitOpcoes: p.kitOpcoes as string[] } : {}),
      };
    });
}
