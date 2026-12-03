// O que o botão "+" de um card de produto faz. Fonte única para todo card que lista o catálogo (grade,
// lista, vitrines da home, relacionados da PDP): a regra mora aqui para nenhum card divergir.
//
// KIT não entra no carrinho pelo card. O kit exige a escolha dos itens que fecham a cota (`kit.picks`),
// e a Unbox recusa o kit sem ela (HTTP 400, INVALID_PRODUCT_CONFIGURATIONS_ERROR). O card não tem onde
// fazer essa escolha: o botão é o mesmo do produto, no mesmo lugar, e leva à página do kit, que monta.

export type AcaoDoCard = "carrinho" | "kit" | null;

export interface ItemDoCard {
  isKit?: boolean;
  variantId?: string | null;
  price?: number | null;
  soldOut?: boolean;
}

/** "carrinho" = o "+" adiciona; "kit" = o "+" leva à página do kit; null = sem botão (esgotado, sem preço). */
export function acaoDoCard(p: ItemDoCard): AcaoDoCard {
  if (p.soldOut || !(p.price != null && p.price > 0)) return null;
  if (p.isKit) return "kit";
  return p.variantId ? "carrinho" : null;
}

export const hrefDoProduto = (slug: string) => `/produto/${encodeURIComponent(slug)}`;

/**
 * O item do catálogo responde por este id ou endereço? O card de um kit responde por TODAS as opções dele
 * (`kitOpcoes`): a vitrine do editor cita a opção que o lojista escolheu, que nem sempre é a do card.
 */
export function respondePor(it: { productId?: string | null; slug: string; kitOpcoes?: string[] }, idOuSlug: string): boolean {
  return it.productId === idOuSlug || it.slug === idOuSlug || !!it.kitOpcoes?.includes(idOuSlug);
}
