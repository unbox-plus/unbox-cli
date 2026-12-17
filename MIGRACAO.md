# Migração de lojas já geradas

A loja gerada é uma CÓPIA de `template/` na versão que a criou. Ela não recebe atualização sozinha: trazer uma
loja ao template atual é decidir, arquivo a arquivo, entre copiar o novo, reaplicar o que a loja mudou por cima,
ou manter o da loja. Este arquivo é a ficha que essa decisão consome, **uma seção por versão**, escrita por quem
fecha a versão (é quem sabe o que mudou; reconstruir depois lendo diffs custa uma sessão inteira por loja).

O `CHANGELOG.md` conta a história e vira o release no GitHub; aqui fica só o que uma loja já no ar precisa
fazer. Quem lê este arquivo: `unbox analyze-version` (imprime as fichas entre a base da loja e a versão atual) e
`unbox upgrade-template` (o relatório de pendentes), a skill `migrar-loja-analisar`, `tools/cli-version-lojas.sh` e
o gate `tools/check-migracao.mjs`, que recusa fechar uma versão sem a seção dela aqui. O arquivo vai no pacote npm.

## Como se sabe a versão de uma loja

- **Da 0.30.0 em diante**: `unbox create` carimba `unbox.templateVersion` no `package.json` da loja. É a fonte.
- **Antes disso**: marcadores em `src/version-markers.json` (um arquivo ou trecho que só existe a partir
  daquela versão). Loja sincronizada à mão aparece com a versão para a qual foi atualizada; o primeiro commit
  dela (`scaffold: create-unbox-store ...`) diz a verdadeira.
- Tags no git: 0.17.1, 0.20.1, 0.20.3–0.20.5, 0.21.3, 0.21.5–0.21.9, 0.22.0, 0.22.1, 0.23.0, 0.24.0, 0.25.0; da
  0.26.0 à 0.29.0 o template é o `HEAD` de `main`. Versão sem tag nem marcador (0.20.0, 0.20.2, 0.21.0–0.21.2,
  0.21.4, 0.27, 0.28) é lida como a anterior.

## O formato de cada seção (o gate confere os títulos)

```
## X.Y.Z
### Template
+ arquivo novo · ~ arquivo alterado · - arquivo removido   (sai de `git diff --name-status <anterior> HEAD -- template`)
### Loja já gerada
o que copiar, o que reaplicar, o que recriar em outro lugar; "nada" quando for só docs
### Ambiente
variáveis que entram e saem (ou "nada")
### Mudanças de comportamento
o que o lojista ou o cliente passa a ver diferente, e a escolha migrar × manter quando houver (ou "nada")
### Armadilhas
o que custou numa migração real (ou "nenhuma conhecida"); a próxima migração acrescenta aqui
```

Mudança que entra em `develop` antes de a versão existir vai numa seção `## próxima`, no topo, com os mesmos
cinco títulos; quem fecha a versão a renomeia para `## X.Y.Z` (é o passo 3 do release em `CLAUDE.md`). A CLI
ignora essa seção (o parser só lê título com número), e o gate `check-migracao` recusa pacote e release enquanto
ela existir, para a ficha nunca apontar para uma versão que ainda não saiu nem ficar sem número depois de sair.

Onde está "(inferido)" nas seções antigas, o CHANGELOG não tinha o parágrafo e a lista veio do `git diff`.

## Refatorar ou refazer: a régua de corte

Abaixo de **0.22.0, refazer** (`unbox create` novo e portar `public/brand/`, fontes, tokens de cor, `marca/`,
redirects e as seções, páginas e PDP próprias, tal qual, embrulhadas em primitivos): a 0.22.0 trocou a API inteira,
entre 0.21.0 e 0.22.0 há dez consertos encadeados nos mesmos arquivos, e abaixo de 0.21.0 o próprio CHANGELOG diz
"mais barato regerar". Distância medida (fração do template atual que mudou desde um template puro daquela versão):
0.22.0 = 0,44; 0.21.3 = 0,50; 0.20.1 = 0,64; 0.17.1 = 0,74.

Nos dois caminhos a meta de layout é a mesma: a loja sai igual à que entrou (mesmas seções, copy, imagens e
comportamento em 1440 e 390), comparada contra as capturas que a análise tira antes de qualquer mudança. Só muda
de aparência o que o dono da loja escolheu migrar nas "Mudanças de comportamento". Quando primitivo e layout
conflitam, o layout ganha e o componente fica registrado como "sem primitivo, por fidelidade"; os 80% do gate são
meta, não restrição. A execução, refatorando ou refazendo, começa por um plano por bloco (origem de cada arquivo,
critério de pronto por comando, lógica própria que muda de lugar), revisado por um agente adversarial e aprovado
pelo usuário antes do primeiro arquivo.

De 0.22.0 em diante, refatorar, salvo três ou mais sinais da loja (os números são do script da skill):
`reescrita ≥ 10`, `fracao_em_conflito ≥ 0,4`, `foundation_editada_a_mao > 0`,
`integracao_com_logica_propria ≥ 1` com base < 0.25.0, `sem_primitivo ≥ 30` e `rotas_sem_declaracao ≥ 8`.

### Custo por salto (ordem de grandeza, loja com customização média)

| Salto | Refatorar | O que pesa |
|---|---|---|
| 0.24.0 → atual | 1,5 a 2 dias | SDK (~30 arquivos de import; lógica em `store.ts`), conta/assinaturas (cópia), docs |
| 0.23.0 → atual | + 0,5 dia | LPs por público, `catalog-client` novo, `moldura-da-loja` |
| 0.22.x → atual | + 1 dia | home para `PaginaInicial`, borda do público, `/api/unbox/publicos` |
| 0.21.x → atual | + 1 a 2 dias e o merge dos dez consertos | a régua manda refazer |
| < 0.21.0 | não refatore | refazer |
| Editor até 80% | 0,1 dia por componente sem primitivo + 0,5 dia para rotas, colisões e gate | igual nos dois caminhos |
| Refazer (qualquer base) | 1 a 2 dias de scaffold + marca + redirects, mais o editor | as seções próprias nascem com primitivos |

---

## próxima
### Template
+ app/acesso/porta.tsx (o formulário da porta, que era `app/acesso/page.tsx`)
+ app/compartilhamento.jpg/route.ts
+ lib/cartao-da-porta.ts
+ lib/cartao-do-link-imagem.ts
+ lib/cartao-do-link.ts
~ CLAUDE.md, DEPLOY.md, README.md, agents/definitions/14-seo.md (docs)
~ app/(loja)/categoria/[tagSlug]/page.tsx
~ app/(loja)/produto/[productSlug]/page.tsx
~ app/acesso/page.tsx
~ app/opengraph-image.tsx
~ middleware.ts
~ package.json (`sharp`, na mesma faixa que o Next já pede)
### Loja já gerada
- **Por que migrar:** o link da loja mandado no WhatsApp chegava sem imagem. Na prévia, `/opengraph-image` caía na porta
  e quem monta o cartão recebia a tela de acesso; o link de um produto mostrava o cartão da página inicial. No domínio
  da marca, o produto mandava a foto crua do catálogo, que o WhatsApp descarta quando é pesada.
- `lib/cartao-do-link.ts`, `lib/cartao-do-link-imagem.ts`, `lib/cartao-da-porta.ts` e
  `app/compartilhamento.jpg/route.ts`: copiar. `package.json`: `sharp` e `npm install` (não baixa pacote novo, o Next já
  o instala).
- `middleware.ts`: reaplicar a linha do CARTÃO DO LINK logo depois da que libera `/acesso`, e o `export` de
  `hostDePreview`.
- `app/acesso`: loja que não mexeu na tela, copiar os dois arquivos. Loja que mexeu: renomear o `page.tsx` dela para
  `porta.tsx` e copiar só o `page.tsx` novo.
- Página de produto: trocar o `images` do `openGraph` por `fotoNoCartao(<a foto que a loja já usava>)`. Vale também na
  loja que escreveu a própria página. Categoria: reaplicar o fim do `generateMetadata`.
- `app/opengraph-image.tsx`: copiar mantendo `SITE_NAME`, `PRIMARY` e `PRIMARY_FG` da loja. Loja que trocou a imagem por
  arquivo (`app/opengraph-image.png` ou `.jpg`) não precisa mexer aqui.
- Loja com `opengraph-image` dentro de `produto/` ou `categoria/`: apagar, ou o arquivo vence o `images` da página.
### Ambiente
nada
### Mudanças de comportamento
- O cartão do produto passa de foto crua (em geral quadrada) para a foto inteira em fundo branco, 1200×630. Manter a
  foto crua é não trocar o `images`; a prévia já melhora só com o `middleware.ts`.
- Na prévia, quem ainda não preencheu a porta passa a ver, no cartão do link, título, descrição e foto do produto ou da
  categoria. A página continua fechada. Para manter tudo fechado, não copie `app/acesso/page.tsx` e
  `lib/cartao-da-porta.ts`: o cartão volta a ser o da loja.
### Armadilhas
- `/opengraph-image` é gerada no build: trocar `public/brand/compartilhamento.jpg` só aparece no deploy seguinte, e o
  WhatsApp ainda guarda a imagem antiga de um link já enviado.
- `/acesso` passa de estática para dinâmica (lê o `?de=`): a primeira abertura do link de um produto espera a página dele.

---

## 0.34.0
### Template
+ lib/ritmo-do-build.ts
~ .env.example
~ app/llms.txt/route.ts
~ app/sitemap.ts
~ lib/api.ts
~ lib/queries.ts
~ lib/unbox.ts
~ next.config.ts
~ package.json (`@unbox-plus/sdk` ^0.6.0)
### Loja já gerada
- **Por que migrar:** o `next build` disparava o limite da API de parceiros: 600 chamadas em 60 s por api key, e a
  api key é do PARCEIRO, então o bloqueio de ~1 min derrubava também as outras lojas dele em produção. Sintoma no
  build: `Error [UnboxError]: 403 Forbidden` no prerender e `signIn: 403 Forbidden`, com credenciais certas.
  Medido com 100 produtos contra `tools/gateway-falso.mjs` (sem editor e sem kits, então é o piso de uma loja
  real): de 233 chamadas, com pico de 201 num segundo, para 119, com até 4 por segundo depois da partida
  dos workers (7 nela). O build fica ~20 a 35 s mais longo. Isso quase não cresce com o catálogo: só os 100 primeiros
  produtos nascem no build, e o sitemap e o llms.txt somam 1 chamada cada a cada 100 produtos.
- `package.json`: `@unbox-plus/sdk` em `^0.6.0` e `npm install`. A 0.6.0 reconhece o bloqueio (`UNBOX_RATE_LIMITED`),
  não o repete, fecha uma pausa de 60 s no processo e traz o teto `maxRequestsPerSecond`.
- `lib/ritmo-do-build.ts`: copiar.
- `lib/unbox.ts`: reaplicar em `connectUnboxStore` a linha `authScheme: "raw"` (tira a consulta extra antes da
  primeira mutação e a repetição de leitura recusada no outro formato do Authorization) e o bloco `...(emBuild() ?
  { maxRequestsPerSecond, maxQueueWaitMs } : {})`, com o import de `lib/ritmo-do-build.ts`.
- `next.config.ts`: reaplicar `experimental: { cpus: WORKERS_DO_BUILD, staticGenerationMaxConcurrency:
  PAGINAS_POR_WORKER }` e o import. Loja que já tinha um `experimental`: juntar as chaves, não substituir. O teto de
  cada worker é o total dividido pelos workers, e as páginas de cada um esperam na mesma fila.
- `app/sitemap.ts` e `app/llms.txt/route.ts`: trocar o `try/catch` e o `.catch(() => [])` por `mockupOr`, como nas
  páginas. Com a API indisponível, as duas rotas saíam sem produtos e ficavam assim em cache por 1 h.
- `lib/queries.ts`: reaplicar `umaEmVoo` e passá-lo DENTRO do `unstable_cache` de cada fetcher compartilhado
  (`getShopData`, `getTopTags`, `getPaymentMethods`, `getCatalog`, `getProductBySlug`, `getKit`), só em volta da
  chamada à API. Por fora do `unstable_cache` a página que espera fica sem as tags e pode sair sem ISR. Na loja que
  criou fetcher próprio de dado repetido entre páginas, passar por ele também.
- `lib/api.ts`: reaplicar o ramo `isRateLimited(e)` em `failFrom` (503 com `Retry-After: 60` e `code:
  "UNBOX_RATE_LIMITED"`).
- **Código da loja que chama a API em toda página** (exemplo real: a cotação de frete grátis no chrome) pesa no
  build tanto quanto o template inteiro. Tire da geração estática: busque no cliente, ou atrás de
  `unstable_cache` com `umaEmVoo` dentro e chave fixa. Chamada feita fora do `@unbox-plus/sdk` não passa pelo teto.
### Ambiente
- entra `UNBOX_BUILD_CHAMADAS_POR_SEGUNDO` (opcional, padrão 4): o teto do build somando os workers. Baixe para um
  parceiro que faz vários builds ao mesmo tempo. Só vale no `next build`. Medido com 1: 100 produtos em ~2 min 15 s
  a mais, sem falhar; abaixo disso, página com muitas chamadas pode passar da espera da fila.
### Mudanças de comportamento
- **Bloqueio da API em produção** (vem com o SDK 0.6.0; não há como manter o comportamento antigo sem ficar na 0.5):
  depois de um bloqueio, a função que o recebeu passa 60 s sem chamar a API, e o comprador lê "Muitos acessos à loja
  neste momento. Aguarde um minuto e tente de novo." no lugar da mensagem genérica de erro. O pedido não chega a
  ser criado (o bloqueio é na frente da API), então o botão de pagar volta a funcionar.
- Em produção, faltas de cache simultâneas do mesmo dado na mesma função viram uma chamada só; tags, frescor e ISR de
  cada página continuam os mesmos (conferido no build: toda página mantém as tags e o `revalidate` de 300 s).
- Build bloqueado mesmo assim (outro build do parceiro ao mesmo tempo): ele falha na primeira página, no sitemap ou
  no llms.txt que não conseguiu o dado, com `403 Forbidden (api key bloqueada...)`, em vez de publicar algo vazio.
  Rode de novo depois de ~1 minuto.
- **Sitemap e llms.txt com a API indisponível:** antes saíam só com as páginas fixas e ficavam 1 h assim em cache;
  agora o build falha e, em produção, o ISR mantém a versão anterior. Migrar é o recomendado; manter o antigo só se a
  loja preferir um sitemap incompleto a um build que falha.
### Armadilhas
- Nunca medir o build contra a chave de um parceiro real: a medição pode disparar o bloqueio nas lojas dele.
  Use `tools/gateway-falso.mjs` do repositório da CLI, com `NOW_BUILDER=1` no build (e `--limite N` para imitar o
  bloqueio).
- Mudar `experimental.cpus` à mão no `next.config.ts` sem mudar `lib/ritmo-do-build.ts` passa do teto.

## 0.33.1
### Template
+ `lib/acao-do-card.ts`: o que o "+" de um card de produto faz (`"carrinho"`, `"kit"` ou nada), fonte única dos
  cards que listam o catálogo; `hrefDoProduto`; `respondePor` (o card de um kit responde por qualquer opção dele).
~ `lib/format.ts`: `resolveProductPrice` lê o preço de produto KIT no agregado `product.pricing` (a variante de um
  KIT é a de um componente), e devolve `fromPrice` quando o agregado é uma faixa. Produto simples, como antes.
~ `lib/catalog-map.ts`: `umKitPorBundle` deixa de só filtrar e JUNTA as opções de um bundle num item: as `tagIds`
  de todas, a faixa de preço e o endereço da opção mais barata, ambos tirados só das opções à venda (preço 0 não
  conta), os ids e endereços de todas em `kitOpcoes`, e esgotado só com todas esgotadas (continua genérica: PDP e
  vitrine também a usam). `mapCatalogItems` leva `isKit`, `fromPrice` e `kitOpcoes`; kit sai com o preço do bundle,
  sem preço riscado e sem subtítulo. `catalogoDasVitrines` acha o kit por qualquer opção. Nova `destaqueDaPagina`.
~ `components/catalog/catalog-client.tsx`: `CatalogProductItem` ganha `isKit?`, `fromPrice?` e `kitOpcoes?`; o card em lista usa
  `acaoDoCard` e mostra "a partir de" sobre o preço de faixa; o `quickAdd` recusa kit.
~ `components/catalog/product-grid-card.tsx`: o mesmo, no card em grade (catálogo e home).
~ `components/catalog/product-grid.tsx`: o `quickAdd` recusa kit.
~ `components/home/sections/combos-carousel.tsx`: o `quickAdd` recusa kit; a vitrine escolhida no editor acha o
  card do kit por qualquer opção (`respondePor`) e não repete o card quando duas opções do mesmo kit foram escolhidas.
~ `components/product/pdp/catalog-grid.tsx` e `app/(loja)/produto/[productSlug]/page.tsx`: os relacionados da PDP
  (`CatalogItem` ganha `soldOut?`, `isKit?`, `fromPrice?`) com o preço do bundle e o "+" do kit levando à página dele.
~ `components/product/pdp/recommendations.tsx`: kit fica fora de "Compre junto", "Frequentemente comprados juntos"
  e "Leve também" (não usados no template; só importam à loja que os ligou).
~ `app/(loja)/carrinho/oferta/page.tsx`: kit fica fora da lista do seletor; `?produto=` de um kit redireciona para
  a página do kit; loja só de kits redireciona para `/produtos`.
~ `app/(loja)/checkout/page.tsx`: kit fica fora das ofertas do passo de upsell (adicionava sem a escolha dos itens).
~ `lib/cart-link.ts`: o link de carrinho por SKU ignora produto KIT.
~ `lib/llms-txt.ts`: kit de faixa sai com "a partir de" antes do preço.
~ `components/home/pagina-inicial.tsx`, `lib/paginas-dados.ts`, `components/landing/pagina-da-oferta.tsx`:
  `featured` passa por `destaqueDaPagina`.
~ `lib/enrichment/combos.ts`: produto KIT não resolve item de combo.
+ `test/kit-na-listagem.test.js` (fora do template): roda o TS de `lib/` do template pelo type stripping do Node.
### Loja já gerada
Só importa à loja que vende kit (produto do tipo KIT, "Kits (bundle)" no admin); sem kit, nada muda na tela.
- Copiar: `lib/acao-do-card.ts` (novo), `lib/format.ts`, `lib/catalog-map.ts`, `lib/cart-link.ts`, `lib/llms-txt.ts`,
  `lib/enrichment/combos.ts` (se a loja não definiu combos ali; senão reaplicar a linha do `continue`),
  `app/(loja)/carrinho/oferta/page.tsx`, `components/product/pdp/recommendations.tsx`.
- Reaplicar SEMPRE os três campos novos da interface `CatalogProductItem` (`isKit?`, `fromPrice?`, `kitOpcoes?`, em
  `components/catalog/catalog-client.tsx`): sem eles, o `lib/catalog-map.ts` copiado reprova no `tsc`.
- Reaplicar o filtro `rp.productType !== "KIT"` nas ofertas de `app/(loja)/checkout/page.tsx`, e o `respondePor` +
  `semRepetir` de `components/home/sections/combos-carousel.tsx`.
- Reaplicar (a loja costuma ter mexido na aparência): `components/catalog/product-grid-card.tsx`, o `Card` de
  `components/catalog/catalog-client.tsx`, `components/product/pdp/catalog-grid.tsx`. O que muda é o mesmo nos três:
  `acaoDoCard(p)` no lugar do `canAdd`, o `<Link href={hrefDoProduto(p.slug)} aria-label="Montar o kit">` com as
  MESMAS classes do botão quando a ação é `"kit"`, e a linha "a partir de" quando `fromPrice`.
- Reaplicar a guarda `acaoDoCard(p) !== "carrinho"` em todo `quickAdd` da loja, inclusive em seção própria que
  chame `add()` com um `CatalogProductItem`: `grep -rn "quickAdd\|add({ productId" components app`.
- Reaplicar o mapeamento dos relacionados em `app/(loja)/produto/[productSlug]/page.tsx` (o bloco `recItems`) e o
  `featured: destaqueDaPagina(combos, items)` nos três arquivos acima.
### Ambiente
nada
### Mudanças de comportamento
- O card do kit mostra o preço do kit ("a partir de R$ X" quando as opções têm preços diferentes) no lugar do preço
  e do nome de um componente, e o kit aparece no filtro da categoria cadastrada em qualquer uma das opções. É
  correção de dado errado na tela: migrar.
- O "+" do card do kit, que falhava ao adicionar ("Algo deu errado"), leva à página do kit, onde o cliente escolhe
  os itens. Mesmo botão, mesmo lugar. Migrar.
- O passo de upsell do checkout deixa de oferecer kit (a oferta falhava ao adicionar). Migrar.
- Nos relacionados da PDP (grade e `recommendations.tsx`), o "+" some também de produto esgotado ou sem preço,
  que antes aparecia e falhava no carrinho. Migrar.
- O bloco de compra (`purchase-hero`) deixa de destacar um kit quando há outro produto, e o passo
  `/carrinho/oferta` deixa de listar kits. Migrar × manter: a loja que quer o kit no bloco de compra escolhe o
  produto no editor (a vitrine do bloco); o clique então leva à página do kit, não ao seletor de quantidades.
### Armadilhas
- O preço do kit no card vem de `product.pricing` da query do catálogo (o mesmo campo que a PDP mostra em cada
  opção). Confira numa loja com kit (`npm run unbox:dump`) que o `minPrice` de cada opção bate com o admin antes de
  publicar.
- Preço riscado de kit não aparece no card: a query do catálogo não pede `minCompareAtPrice` (só a da PDP).
- O card do bundle aponta para a opção mais barata À VENDA, então o endereço dele muda quando essa opção esgota. A
  vitrine do editor acha o card por qualquer opção (`kitOpcoes`); o que fica de fora é a opção que não está entre os
  100 primeiros do catálogo que a página lê: ela cai no card mínimo, sem "+".
- A chave do bundle é o título normalizado (`kitBundleKey`, a mesma da listagem antes): dois kits DIFERENTES com o
  mesmo título viram um card só, agora com as categorias e a faixa de preço dos dois. Dê títulos distintos no admin.
- `/busca` pagina no servidor: opções de um kit em páginas diferentes viram um card em cada página, cada um com a
  faixa das opções daquela página.
- A PDP do kit mostra o preço da opção por `pricing.price`; o card usa `pricing.minPrice`. Iguais em toda opção
  conhecida; se um dia divergirem, o "a partir de" do card e a página não batem.

## 0.33.0
### Template
~ `app/api/unbox/paginas/route.ts`: campo opcional `semExemploPorque: "sem-credenciais"` nas rotas de produto e
  categoria quando a loja roda sem as três credenciais da Unbox (o exemplo dessas duas sai da API). Com
  credenciais, nada muda: falha ou prazo do catálogo continua `caminho: null` sem motivo. O editor ignora o campo.
~ `scripts/check-editable.mjs`: flag `--sem-api` (loja sem Shop): as rotas sem exemplo por falta de credenciais
  saem como "sem prova" (relatório, `rotasSemProva` no JSON e a frase de aprovação) em vez de NÃO RODOU. Sem a
  flag, o veredito, a frase "declarada(s) sem exemplo para abrir" e o `rotasSemExemplo` saem como antes, mais uma
  linha que sugere a flag. O editável fora de container numa página só chrome (`SO_CHROME` ou `[]`) ganha a dica
  certa (variante sem primitivo, ou chrome; nunca container novo), e todo editável fora de container ganha a
  "provável origem" (`arquivo:linha` pelo último segmento do `path=` e pelo `label=` perto dele; sem rótulo, a
  lista pode vir longa).
+ `app/api/previa/newsletter/route.ts`: a newsletter de vitrine. POST que, sem as credenciais da Unbox, responde
  uma página curta "Cadastro simulado" (não lê nem guarda o e-mail, `noindex`, `no-store`, link de volta) e, com
  elas, 404. Opt-in: só vale com `NEXT_PUBLIC_NEWSLETTER_ACTION=/api/previa/newsletter`.
~ `scripts/check-unbox-brand.mjs`: item 10, reprova o build que tenha as três credenciais (processo ou `.env*` que o
  `next build` lê, CRLF incluído) com a variável apontando para a rota de vitrine, e o destino de vitrine escrito
  em `app/`, `components/` ou `lib/` (código ou JSON), o mesmo alcance da verificação da esteira.
~ `lib/newsletter.ts`: comentário sobre a vitrine (o código não cai nela sozinho).
~ `.env.example`: `NEXT_PUBLIC_SITE_URL` passa a vir COMENTADA (o `create` deixa de escrever
  `http://localhost:3000` no `.env.local`); linha nova sobre a newsletter de vitrine; o bloco do editor diz que
  as quatro variáveis dele são gravadas pela Unbox na hospedagem; o comentário de `UNBOX_EDITOR_SHOP` passa a
  dizer que ela é o slug da loja na plataforma (antes: "variável própria, não é o `UNBOX_SHOP_SLUG`").
~ `lib/editable/config.ts`: só o comentário, com a mesma regra: na hospedagem o slug do editor é o da plataforma,
  e o literal vale no `next dev`.
~ `app/layout.tsx`, `app/robots.ts`, `app/sitemap.ts`, `lib/paginas-seo.ts`, `app/api/checkout/email/route.ts`,
  `app/(loja)/produto/[productSlug]/page.tsx`, `scripts/abandoned-cart.ts`: o fallback de `NEXT_PUBLIC_SITE_URL`
  passa de `??` para `||`. Com a variável definida e VAZIA, o `??` mantinha o vazio e `new URL("")` no
  `app/layout.tsx` derrubava o build; o link de recuperação de carrinho saía relativo.
~ `scripts/medir-sistema.mjs`: relatório novo (não bloqueia), todo `h1`..`h4` com tamanho, entrelinha ou peso na
  classe, que a escada de `app/globals.css` vence em silêncio.
~ `CLAUDE.md`: uma frase sobre esse relatório.
~ `app/(loja)/produto/[productSlug]/page.tsx` e `app/(loja)/conta/assinaturas/[referenceId]/page.tsx`: item `null`
  dentro de `kitComponents` (a API devolve assim quando um item do kit aponta para um produto que não existe mais,
  e o tipo do SDK não prevê) é ignorado. Antes, a PDP do kit lia `c.productId` do nulo e o prerender derrubava o
  build inteiro da loja; a página da assinatura dava erro 500 no mesmo caso.
~ `.claude/skills/migrar-loja-executar/SKILL.md` e `references/editor.md`: `--sem-api` e quem decide "sem Shop";
  newsletter de vitrine; componente da marca em página só chrome; a lista completa para tirar `/oferta`; o
  `min-w-0` do ícone portado; título portado com tamanho próprio.
### Loja já gerada
Copiar `scripts/check-editable.mjs`, `scripts/check-unbox-brand.mjs` e `scripts/medir-sistema.mjs` (os dois
primeiros são travados, byte a byte; os três mudam relatório e regra, não a loja). Sem a rota de páginas nova, o
`--sem-api` não tem efeito: o gate continua saindo 2 nas rotas de produto e categoria, que é o lado seguro.

`app/api/unbox/paginas/route.ts`: reaplicar (é arquivo da loja e pode ter `ROTULOS` e `EXEMPLOS` próprios): o
import de `hasUnboxCredentials`, o `EXEMPLO_DA_API` e o campo `semExemploPorque` no `GET`. Só faz diferença em
loja sem Shop.

Newsletter de vitrine, só em loja sem Shop que deva mostrar as faixas: copiar `app/api/previa/newsletter/route.ts`
e definir a variável. Loja que a esteira já migrou com a rota escrita à mão no mesmo caminho: ficar com a do
template (o `upgrade-template` mostra "novo nos dois"); a diferença é a régua das credenciais (as três, como o modo
mockup, e não só `UNBOX_PASS`) e o nome da loja sem reserva própria.

`NEXT_PUBLIC_SITE_URL`: nada obrigatório. Na hospedagem da Unbox o valor do `.env.local` nunca foi enviado (a
variável é gerenciada, e `.env*` não vai ao git); a linha de localhost só fazia mal em quem copiava o
`.env.local` para outra hospedagem ou prévia. Opcional: apagar a linha do `.env.local` e reaplicar os `||` nos
sete arquivos acima (são da loja).

Slug do editor: rodar `unbox provision` de novo (é seguro) com a CLI nova troca o literal de
`lib/editable/config.ts` pelo slug da loja na plataforma quando eles diferem, e a troca vai no próximo
`unbox deploy`. No ar não muda nada (a variável da Unbox já vencia o literal); muda o `next dev`, que pedia ao editor
o conteúdo de outra loja. O comentário novo do arquivo é opcional (copiar mantendo o literal).

Kit com item nulo: reaplicar o filtro nas duas páginas (são da loja). O `mapFlavors` da PDP passa a filtrar
`c != null` antes do `.map`, e o filtro de `componentes` da assinatura lê `c?.productId`. Loja cujo build cai em
`Cannot read properties of null (reading 'productId')` no prerender de `/produto/...` é este caso.

`.claude/skills/migrar-loja-*`: copiar.
### Ambiente
A variável do endereço da loja deixa de vir preenchida no `.env.local` gerado; continua existindo e continua
gerenciada pela Unbox na hospedagem. A da newsletter ganha um valor de vitrine documentado no `.env.example`.
Nenhuma entra, nenhuma sai.

CLI: o `unbox env` e o `unbox provision` passam a tratar `EDITOR_URL`, `NEXT_PUBLIC_EDITOR_ORIGIN`,
`NEXT_PUBLIC_ADMIN_ORIGIN` e `UNBOX_EDITOR_SHOP` como gerenciadas, igual ao backend, que as grava em toda loja no
provisionamento e recusa que a loja as defina. Antes, a CLI tentava enviar as três que vêm preenchidas no
`.env.local`, a API recusava e o aviso pedia "Atualize a CLI" em todo envio; agora sai uma linha só, sem chamada a
mais, e o `--unset` delas é recusado antes da API. Loja já gerada: nada a fazer, basta a CLI nova.

CLI, slug do editor: vale o da plataforma (o que o backend grava em `UNBOX_EDITOR_SHOP` e o editor usa para achar a
loja). O `unbox create` carimba o `UNBOX_SHOP_SLUG` respondido no wizard, que ganha do `--slug` (com aviso); o
`unbox provision` lê o slug do token e troca o literal de `lib/editable/config.ts` quando for outro, exceto quando o
`.env.local` traz `UNBOX_EDITOR_SHOP` (aí a variável já decide no `next dev`, o arquivo não é tocado e a árvore
fica limpa; se ela for outra que não a da plataforma, o provision avisa).
### Mudanças de comportamento
nada para o comprador nem para o lojista sem escolha: a newsletter de vitrine é opt-in, e o resto é gate,
relatório e documentação. O build passa a reprovar uma combinação que antes ia ao ar calada (credenciais da Unbox
com a newsletter apontando para a vitrine): quem tiver isso troca pelo destino real ou esvazia a variável, e o
bloco some.
### Armadilhas
- Refazer loja com `create --slug`: passe o slug da loja na PLATAFORMA (o `<slug>` de `<slug>.myunbox.com.br`), não o
  literal da loja antiga (`slug` do `analyze-version --json`) quando os dois diferem. Na hospedagem só o da
  plataforma vale, e o `provision` corrige o literal de qualquer forma; o `slug` da análise serve de conferência.
- Ícone portado que era filho direto de um flex e encolhia no celular: dentro do `Editable.Icon` ele para de
  encolher (o span tem `min-width` automático) e empurra o texto ao lado. `min-w-0` no `className` do
  `Editable.Icon` devolve o encolhimento; com `shrink-0` no SVG, não ponha (o SVG vazaria sobre o texto). Medido
  numa faixa de confiança da PDP: 4,8% de diferença em 390 px, 0% com `min-w-0`.
- Título portado com `text-[34px]` (ou `leading-*`, `font-bold`) sai no tamanho da escada sem aviso, porque h1..h4
  ficam fora de `@layer`. A saída é uma classe da loja no bloco das exceções da escada, com o tamanho do desenho
  multiplicado por `--unbox-escala-titulos` (como `.titulo-heroi-*`). `revert-layer` e `!important` tiram o
  controle de títulos do lojista; o peso fica com `--unbox-sec-peso-titulo`.
- `/busca` é só chrome (`[]`): componente da marca renderizado ali com primitivos reprova como "editável fora de
  container". Variante sem primitivo nessa página, ou o componente é do chrome; container novo não.
- Tirar `/oferta`: o build passa e o `unbox:editavel` reprova. São a rota, a rota do público
  (`app/(loja)/%5Fpublico/[publico]/oferta/`), a entrada de `CONTAINERS_POR_ROTA`, `"oferta"` em
  `DECLARACAO_DA_PERSONALIZACAO` e em `OCULTA_CHROME_EM` (lista vazia: tirar a prop `ocultaChromeEm` do
  `app/layout.tsx`) e os links. `components/landing/` fica (o catálogo das seções importa `landing-recipe.ts`), e
  `app/(loja)/carrinho/oferta/` é outra rota.
- Loja sem Shop: `npm run unbox:editavel` sai 2 por produto e categoria. É `-- --sem-api`, decidido pelo cadastro
  da loja e nunca pelo `.env.local` da máquina, que numa loja com Shop só deixaria a PDP sem medir.
- `NEXT_PUBLIC_SITE_URL=` VAZIA (em vez de ausente) derrubava o build até esta versão. Para não usar, apague a
  linha.

## 0.32.0
### Template
~ `scripts/check-editable.mjs`: as reprovações de container declarado sem rota dizem onde tirar a declaração
  (`DECLARACAO_DA_PERSONALIZACAO` em `lib/personalizacao.ts`, `OCULTA_CHROME_EM` em `lib/chrome-das-paginas.ts`).
~ `scripts/check-recipe.mjs`: as famílias de layout das seções PRÓPRIAS saem do script e passam a ser lidas de
  `components/home/sections/familias.json`, arquivo da loja (opcional; o template não o traz), mesclado por cima
  do mapa do template. O script volta a ser igual em toda loja. E passa a ler a receita com a chave entre aspas
  (`"section": "hero"`), que é como o `create` escreve a home ao aplicar o estilo: até aqui a home dessas lojas
  não era medida.
~ `agents/PADROES.md`: seção nova declara a família em `components/home/sections/familias.json`.
~ `.claude/skills/migrar-loja-analisar/SKILL.md`, `.claude/skills/migrar-loja-executar/SKILL.md` e
  `.claude/skills/migrar-loja-executar/references/editor.md`: cada decisão pedida ao usuário ganha uma chave
  estável (`caminho`, `catalogoJson`, `paginasInstitucionais`, `blog`, `textoFrequencias`, `kits`, `modoPrevia`,
  `redirects`, `assinatura029`, `checkout`, `privacidade`, `npmInstall`); a análise passa a listar como decisão as
  "Mudanças de comportamento" das fichas; a execução ganha a forma de máquina do plano (JSON dos blocos), a seção
  "Regras que nenhum bloco quebra" (arquivos travados, padrões proibidos, travessão trocado e registrado) e o
  scaffold do refazer com `--nome` e `--slug`; as duas ganham a seção "Modo esteira", que só vale quando o prompt
  disser.
~ `package.json`: `@unbox-plus/sdk` `^0.5.0` (traz `setCartRecurringFrequency`).
+ `lib/cart-frequency.ts`: a frequência de assinatura passa a morar no CARRINHO (`recurringItemsFrequencyId`,
  gravado com `setCartRecurringFrequency`), que é de onde o checkout hospedado a lê. O cookie
  `unbox_recur_freq` vira fila de pendente: pendente comum (carrinho de versão anterior, `?freq=` de link antigo)
  só preenche carrinho sem frequência; escolha do cliente cuja gravação falhou (prefixo `!`) vence o carrinho.
  Toda frequência de fora (corpo, `?freq=`, cookie) é conferida contra `allowedFrequencies` da loja.
~ `lib/session.ts`: `setRecurFreq`/`getRecurFreq` viram `setPendingRecurFreq`/`getPendingRecurFreq`, mais
  `clearPendingRecurFreq`; só `lib/cart-frequency.ts` os usa. `setCartRef` apaga o pendente quando o carrinho
  muda.
~ `app/api/cart/route.ts`: o POST grava a frequência no carrinho (corpo, escolha anterior pendente, a que o
  carrinho já tem, pendente comum e só então o padrão da loja); o GET leva ao carrinho a pendente.
~ `app/api/checkout-destination/route.ts`: com pendente no cookie, tenta levá-la ao carrinho antes de sair; a URL
  perde o `&freq=`.
~ `app/api/cart/link/route.ts`: o `?freq=` de link antigo só preenche carrinho sem frequência; o cookie só vale
  se for do mesmo carrinho.
~ `app/api/cart/items/route.ts`: saiu o último item de assinatura, a frequência sai do carrinho (`null`).
~ `app/api/checkout/route.ts`, `components/checkout/checkout-client.tsx`, `lib/schemas.ts`: o checkout interno
  lê a frequência do carrinho; o corpo do `/api/checkout` não a leva mais.
~ `lib/cart-response.ts`, `lib/cart-normalize.ts`: a frequência mostrada vem do carrinho.
~ `lib/cart-recovery.ts`, `app/api/cart/share/route.ts`, `app/api/checkout/email/route.ts`,
  `scripts/abandoned-cart.ts`, `middleware.ts`, `app/(loja)/checkout/page.tsx`: as URLs perdem o `&freq=`
  (`buildRecoveryUrl` fica com três parâmetros).
~ `components/cart/cart-provider.tsx`, `lib/checkout-nav.ts`, `lib/crm.ts`, `agents/definitions/04-pdp.md`,
  `agents/definitions/08-customer.md`, `CLAUDE.md`, `.env.example`: comentários e docs.
### Loja já gerada
Opcional: copiar `scripts/check-editable.mjs`. Só o texto das mensagens muda; o gate aprova e reprova o mesmo.

`scripts/check-recipe.mjs`: se a loja acrescentou entradas ao `FAMILIA` do script (compare com o do template da
base; são as seções próprias), passe cada uma para `components/home/sections/familias.json`, como
`{ "quiz-da-marca": "grade" }`, e copie o script do template. Sem entradas próprias, só copiar. Sem o JSON, o
medidor lista as seções sem família e mostra o exemplo; ele só mede, nunca reprova o build. `agents/PADROES.md`:
copiar.

`.claude/skills/migrar-loja-*`: copiar (são as skills de migração que a loja carrega; nada da loja depende delas).
Para quem migra com elas, duas coisas mudam no uso interativo: o travessão que o gate da marca reprova é trocado
sem perguntar (e cada troca vai listada no relatório, para o dono da loja ver), e as "Mudanças de comportamento"
de cada ficha entre a base e a atual entram na lista de decisões quando a loja é afetada.

Frequência de assinatura no carrinho (SDK 0.5.0):
- Com `UNBOX_HOSTED_CHECKOUT_URL` preenchida, obrigatório e como um bloco só: subir o SDK para `^0.5.0`; copiar
  `lib/cart-frequency.ts`; trocar os helpers em `lib/session.ts`; reaplicar `app/api/cart/route.ts` (POST e
  GET), `app/api/checkout-destination/route.ts`, `app/api/cart/link/route.ts`, `app/api/checkout/route.ts` e
  `lib/cart-response.ts`. O `setCartRef` novo de `lib/session.ts` faz parte do bloco. Sem o GET e o `checkout-destination`, os carrinhos abertos antes do deploy seguem
  sem frequência no checkout; sem o `cart-response`, o mini-carrinho e o `/carrinho` deixam de mostrar a
  frequência; os chamadores de `getRecurFreq` deixam de compilar com o rename.
- Checkout interno: funciona hoje pelo cookie. Recomendado aplicar o mesmo bloco inteiro; aplicar só parte (a
  leitura do `checkout/route.ts` sem o helper, por exemplo) faz um carrinho aberto antes do deploy cair em
  "Selecione a frequência da assinatura".
- `app/api/cart/items/route.ts`, `lib/cart-recovery.ts` e chamadores, `share`, `middleware.ts`,
  `checkout/page.tsx`, docs: copiar ou reaplicar (dependem da escolha sobre o `&freq=` abaixo).
- Loja que já tem a correção local (método `setCartRecurringFrequency` em `lib/unbox/client.ts`,
  ou a função `setCartFrequency` da 0.25.0): apagar a local e usar a do pacote. Diferença para aquela correção:
  lá a falha era engolida sem log; aqui ela fica pendente no cookie e é tentada de novo.
### Ambiente
nada
### Mudanças de comportamento
- Checkout hospedado: a assinatura passa a chegar com a frequência escolhida na loja (antes, "Frequência: Não
  selecionada" com o preço de assinante). É correção, sem escolha.
- Se o cliente troca a frequência no checkout hospedado e volta à loja, o carrinho da loja mostra a nova (antes
  mostraria a do cookie).
- Os links de checkout, compartilhar e recuperação deixam de levar `&freq=`. Escolha do dono: migrar (URLs mais
  curtas, uma fonte só) × manter (se algum CRM ou automação externa lê o `freq` da URL). Manter não é deixar o
  código como estava: sem o cookie como fonte, o valor tem de vir de `cart.recurringItemsFrequencyId`, com um
  `getCart` no `share`, no `checkout-destination` e na rota de e-mail.
- Adicionar um item de assinatura sem frequência no corpo não volta mais o carrinho ao padrão da loja: a
  frequência que o carrinho já tem fica. Frequência fora da política da loja (corpo ou `?freq=`) é ignorada.
### Armadilhas
- `scripts/check-recipe.mjs` era o único `scripts/check-*` que a loja precisava editar (uma loja do piloto tinha as seções
  próprias no mapa). Daqui em diante todos os `scripts/check-*` saem iguais ao template, e uma verificação por hash
  pode tratá-los da mesma forma.
- `lib/editable/` é igual ao template em toda loja, com duas exceções: `tokens.ts` (as cores) e o literal do
  `STORE_SLUG` em `config.ts`, que o `create` carimba (do nome da loja, ou de `--slug`). Uma comparação por hash
  normaliza esse literal antes. Ao refazer, o slug da loja nova tem de ser o da antiga (`slug` no
  `analyze-version --json`, passado ao `create --slug`), senão ela pede ao editor o publicado de outra loja.
- Frequência de assinatura: o cookie nunca sobrescreve um valor que já está no carrinho, e o cookie de um
  carrinho nunca é gravado em outro (o `setCartRef` apaga o pendente quando o carrinho muda). Um add de item recorrente sem frequência no corpo não
  troca a frequência do carrinho pelo padrão da loja.
- Um link de abandono enviado antes da mudança, no modo hospedado e de carrinho sem frequência gravada, abre
  direto no checkout da Unbox (não passa pela loja) e continua sem frequência: o cliente escolhe lá.
- `setCartRecurringFrequency`: `null` limpa; `""` não muda nada no servidor e o SDK recusa antes da rede.
- Corrida que fica: um GET em voo com pendente comum e um POST com escolha nova ao mesmo tempo. O helper relê
  o carrinho antes de gravar, o que estreita a janela para a latência de uma gravação; não a fecha.

## 0.31.1
### Template
~ `.claude/skills/migrar-loja-analisar/SKILL.md`, `.claude/skills/migrar-loja-executar/SKILL.md`: só entra no
  relatório de migração o que chega na loja (versão só de CLI fica de fora); a referência visual da loja antiga
  (capturas em 1440 e 390, `npm run unbox:qa`) é tirada na análise, antes de qualquer mudança; a execução cobre
  refatorar e refazer, começa por um plano de execução revisado por um agente adversarial e aprovado pelo
  usuário antes do primeiro arquivo, e tem fidelidade ao layout atual como restrição (o gate do editor é meta,
  o layout é restrição; só muda de aparência o que o cliente escolheu migrar). A análise fecha com a lista
  numerada das decisões do usuário (opções, o que se perde em cada uma, recomendação e efeito no plano), que a
  execução usa como pauta; as duas skills dividem o trabalho independente entre quantos subagentes forem úteis.
~ `lib/env-check.ts`: o `#` sozinho deixou de ser sinal de comentário colado como valor (senha com `#`, como a
  do próprio `.env.example`, gerava o aviso com a credencial funcionando); espaço, acento e parêntese continuam.
### Loja já gerada
Copiar `.claude/skills/` inteira (a loja não mexe nisso). `lib/env-check.ts`: copiar se a loja não o tocou (é
uma função só, `pareceProsa`, e a linha do aviso).
### Ambiente
nada
### Mudanças de comportamento
nada
### Armadilhas
nenhuma conhecida

## 0.31.0
### Template
+ `lib/cart-thumbnail.ts` (a foto da linha do carrinho, resolvida do catálogo no servidor)
~ `lib/queries.ts` (`getProductImage`), `app/api/cart/route.ts` (chama o resolvedor no lugar da validação de URI
  que estava inline), `app/api/cart/link/route.ts` (idem, antes do `createCart`), `components/cart/cart-provider.tsx`
  (para de mandar `thumbnail` no corpo do POST; o campo de `AddItemArgs` fica só para a linha otimista),
  `CLAUDE.md` (a regra ao lado da do preço)
### Loja já gerada
Copiar `lib/cart-thumbnail.ts`. `lib/queries.ts`: acrescentar o `getProductImage` (a loja costuma ter TTL e
fetchers próprios aí, então é acrescentar, não copiar o arquivo). `app/api/cart/route.ts` e
`app/api/cart/link/route.ts`: copiar direto se a loja não os tocou; se tocou, reaplicar as duas linhas (o import
e a chamada `comImagemDoCatalogo` antes do `createCart`/`addCartItems`, no lugar do `items.map` que só validava a
URI absoluta). `cart-provider.tsx` é arquivo grande e muito customizado: reaplicar à mão, tirando só
`thumbnail: item.thumbnail` do corpo do POST, e NÃO da linha otimista. Loja que adiciona ao carrinho por um
caminho próprio (landing, quiz, seção feita sob medida) não precisa de nada: a foto passa a ser decidida no
servidor, qualquer que seja a tela. Exige SDK `^0.4.1` (usa `getProductsByIds`), que a 0.29.0 já pedia.
### Ambiente
nada
### Mudanças de comportamento
A foto do item no carrinho, no checkout e no pedido passa a ser a do catálogo da Unbox, mesmo onde a tela mandava
outra. Na prática nada muda em loja de template puro (todas as telas já mandavam a do catálogo); muda para a loja
que escolheu uma imagem diferente em algum ponto de "adicionar ao carrinho", caso típico do card de combo com
arte própria. Migrar é o padrão: a foto gravada na linha é a que o cliente vê como "o que estou comprando" e ela
segue para o pedido. Manter a arte própria é decisão do dono da loja; para isso, não copie
`lib/cart-thumbnail.ts` e deixe as rotas como estão. Caminho do meio, quando o que se quer é a arte do combo:
cadastrar a imagem no produto do catálogo, que arruma PDP, vitrine, carrinho e pedido de uma vez.
### Armadilhas
Foto que não aparece no carrinho depois da migração é produto sem `imageUrls` no catálogo, não a migração:
confira com `npm run unbox:dump` antes de mexer no código. Item de kit resolve a foto pelo `productKitId`, então
o kit precisa ter imagem própria cadastrada; sem ela, a linha fica com o placeholder, mesmo com os itens
escolhidos tendo foto.

## 0.30.0
### Template
+ `.claude/skills/migrar-loja-analisar/SKILL.md`, `.claude/skills/migrar-loja-executar/SKILL.md`,
  `.claude/skills/migrar-loja-executar/references/editor.md` (as skills de migração; a CLI é chamada pelo `npx`)
+ `lib/editable/imagem-otimizada.ts`
~ `lib/editable/index.ts` (exporta `imagemOtimizada`), `lib/editable/primitives.tsx` (`Editable.Img` com `sizes`
  passa pelo otimizador do Next), `components/home/sections/hero.tsx` (as quatro variantes com imagem passam
  `sizes`; a arte do celular vai pelo `<source>`), `components/landing/product-picker.tsx` (sem a seta nos botões),
  `DEPLOY.md` e `agents/definitions/12-deploy.md` (várias chaves de deploy por loja, `unbox keys`)
O resto da versão é da CLI: o carimbo `unbox.templateVersion` no `package.json` da loja gerada, a seção Template
do `unbox status`, o aviso no `unbox deploy`, `unbox analyze-version`, `unbox upgrade-template`, `unbox keys` e
este arquivo dentro do pacote.
### Loja já gerada
Copiar `.claude/skills/` (loja não mexe nisso) e `lib/editable/imagem-otimizada.ts`; `lib/editable/index.ts` e
`primitives.tsx` são foundation do editor, copiar direto se a loja não os editou (se editou, reaplicar: uma
linha no `index.ts` e o bloco de `sizes` no `Img`). `hero.tsx`: copiar se a loja ainda usa o hero do template;
loja com hero próprio só ganha o otimizador se passar `sizes` no `Editable.Img` dela (opcional). `product-picker.tsx`:
copiar se a loja não o tocou; se tocou, tirar a seta dos dois rótulos. `DEPLOY.md` e `12-deploy.md`: docs, copiar.
`unbox upgrade-template` escreve o carimbo `unbox.templateVersion` no `package.json` da loja; sem ele, acrescentar
`"unbox": { "templateVersion": "0.30.0" }` à mão depois da migração, para o `status` e o `deploy` lerem a versão.
### Ambiente
nada
### Mudanças de comportamento
O banner da home sai pelo otimizador de imagem do Next (WebP, `srcset` por largura): a mesma arte, mais leve. Host
fora de `images.remotePatterns` do `next.config.ts`, SVG, `data:` e `blob:` continuam como estavam. Migrar é o
padrão; manter só se a loja serve o banner de um CDN já otimizado e não quer o `/_next/image` no caminho.
Os botões do seletor de pacotes perdem a seta ("Selecione mais N pacotes", "Ir pro pagamento"): migrar.
### Armadilhas
Loja gerada antes desta versão não tem o carimbo: `unbox analyze-version` a reconhece por marcadores
(`src/version-markers.json`); loja sincronizada à mão engana o marcador, e aí vale `--base <versão>`.
Banner de host que não está em `images.remotePatterns`: o `imagemOtimizada` devolve a URL como veio e nada quebra,
mas a loja não ganha a otimização; acrescentar o host ao `next.config.ts` para ganhar.
`unbox upgrade-template` aplica ao `atual/` o slug sem hífen (`cereousv2` numa loja `cereous-v2`) em
`app/api/acesso/route.ts`, e o nome técnico (`cereous-v2`) onde o template usa `NEXT_PUBLIC_SITE_NAME`: conferir o
`LOJA` do acesso contra o `middleware.ts` e o `lib/editable/config.ts` da loja antes de copiar.

## 0.29.0
### Template
+ `components/account/subscription-editor/*` (10 arquivos), `components/account/subscription-items-section.tsx`,
  `lib/subscription-draft.ts`, `lib/subscription-items.ts`, `scripts/check-subscription-draft.ts`,
  `scripts/check-subscription-items.ts`
~ `components/account/subscription-actions.tsx`, `account-shell.tsx`, `app/api/subscriptions/[id]/route.ts`,
  `app/(loja)/conta/assinaturas/[referenceId]/page.tsx`, `conta/page.tsx`, `lib/schemas.ts`, `lib/queries.ts`,
  `lib/icons.ts`, `next.config.ts`, `.env.example`, `lib/env-check.ts`, `package.json` (SDK `^0.4.0`; o HEAD
  já pede `^0.4.1`), `DEPLOY.md`, `agents/definitions/08-customer.md`, `12-deploy.md`, `COVERAGE.md`, `README.md`,
  `CLAUDE.md`, `agents/MANAGER.md`
Kits na PDP e no carrinho (UBX-5238):
+ `components/product/pdp/kit-box.tsx`, `components/cart/kit-lines.tsx`
~ `pdp-view.tsx`, `buy-box.tsx`, `quantity-stepper.tsx`, `cart-provider.tsx` (+413), `checkout-client.tsx`
  (+1298, em grande parte reformatação), `app/(loja)/produto/[productSlug]/page.tsx` (+353),
  `lib/cart-normalize.ts`, `lib/schemas.ts`, `lib/queries.ts`, `lib/catalog-map.ts`, `lib/vitrine.ts`
### Loja já gerada
(inferido) `npm install @unbox-plus/sdk@^0.4.1`; copiar a área da conta inteira (raramente customizada), a rota de
assinaturas, `lib/subscription-*.ts`, os dois scripts e a linha deles no `package.json`; `next.config.ts`
reaplicando o que a loja tinha; `.env.example`, `lib/env-check.ts`, docs. Kits: só importa para loja que vende KITS
da Unbox (`productKitId`); loja com "combo" próprio (um produto com N unidades repartidas no front) não é kit:
ignorar esses arquivos e reaplicar só os imports do SDK neles.
### Ambiente
+ `NEXT_PUBLIC_ADMIN_ORIGIN` (variável de BUILD: o painel Admin abre a loja num iframe; sem ela no
`frame-ancestors`, não abre).
### Mudanças de comportamento
O cliente passa a editar os produtos da assinatura (quantidade, remoção, variante, adição, kits), cada permissão
de `recurringOrdersPolicy.customerActions` valendo sozinha. Loja que escondia isso de propósito precisa decidir.
Kit aparece como um item só no carrinho, com os itens escolhidos; combo próprio continua como estava.
### Armadilhas
Rótulo de frequência da assinatura escrito por índice na loja (`index===0?"Todo mês":...`) em vez de `title` de
`allowedFrequencies`: a conta nova lê a policy, e as duas telas divergem. Corrigir na migração. Pergunte ao usuário
se os combos são kits antes de decidir sobre os arquivos de kit; é uma das decisões do relatório da análise.

## 0.26.0 a 0.28.0
### Template
~ `package.json` (SDK `^0.4.0`, era `^0.2.0`), `DEPLOY.md`, `agents/definitions/12-deploy.md`; entre a tag
  0.25.0 e a 0.29.0 entrou também `lib/subscription-items.ts` (é o marcador "0.26.0"; não há tag, o template-base
  usado é o da 0.25.0)
### Loja já gerada
(inferido) o bump do SDK; e a decisão de publicar pela CLI (`unbox provision/deploy`) ou não, que é processo.
### Ambiente
nada
### Mudanças de comportamento
nada na loja; o `unbox create` substitui o `create-unbox-store` (que continua).
### Armadilhas
O teste de `npm test` garante que `unbox create` e `create-unbox-store` geram o mesmo projeto, não que ele é o
da 0.25.0.

## 0.25.0
### Template
+ `lib/unbox.ts`
- `lib/unbox/{client,customer,errors,index,pedido,store,types,webhooks}.ts`, `lib/dataloader.ts`
~ `lib/config.ts` (sem `decodeJwtClaims`/`SHOP_*_CLAIM`), `lib/api.ts` (sem `invalidAddressFields`),
  `lib/customer-session.ts` (três linhas), `package.json` (`@unbox-plus/sdk`), todas as rotas de `app/api/*`,
  `app/sitemap.ts`, `app/llms.txt/route.ts`, `components/cart/cart-provider.tsx`, cinco scripts de `scripts/`
### Loja já gerada
(inferido; o CHANGELOG só diz "lojas no ar sobem com `npm install @unbox-plus/sdk`") `npm install
@unbox-plus/sdk@^0.4.1`; copiar `lib/unbox.ts`, `lib/config.ts`, `lib/api.ts`, `lib/customer-session.ts`; apagar
`lib/unbox/` e `lib/dataloader.ts`; reapontar imports: `@/lib/unbox/{client,types,errors,customer}` →
`@unbox-plus/sdk`, `@/lib/unbox/webhooks` → `@unbox-plus/sdk/webhooks`, `@/lib/unbox/store` → `@/lib/unbox`;
copiar as rotas de `app/api/*` que a loja não tocou.
### Ambiente
nada
### Mudanças de comportamento
Renovação de token cobre "No authenticated user"; erro HTTP sem `errors[]` vira erro com causa. A página
continua indo para `error.tsx`.
### Armadilhas
- Lógica da loja dentro de `lib/unbox/store.ts` ou `client.ts` (modo preview/fake, campo tirado de uma query,
  cache próprio): o arquivo deixa de existir, e o SDK NÃO tem ponto de injeção de client (`connectUnboxStore` só
  aceita `tokenStore`). O desvio é recriado em `lib/unbox.ts`, o único arquivo da fiação que é "desta loja"; o
  client falso passa a ser tipado contra `UnboxClient` do pacote.
- `lib/unbox.ts` × `lib/unbox/`: qualquer arquivo que sobre na pasta deixa `@/lib/unbox` ambíguo. Mover.
- Campo tirado à mão de uma query (`keepOrderPricingPolicy`): o SDK 0.4.1 já o exclui; conferir em
  `dist/client.js` antes de recriar um patch.
- `hasUnboxCredentials` continua exportado de `lib/config.ts`, agora pela régua do pacote.
- Teste: `tsc --noEmit` limpo, build com as mesmas rotas; `import "server-only"` quebra o build se um componente
  de cliente importar `@/lib/unbox`, e é o desejado.
- Método que a loja acrescentou ao `UnboxClient` local e que o SDK não tem: o caso conhecido é
  `setCartFrequency` (mutation `updateCart` com `recurringItemsFrequencyId`, para o checkout ler a frequência
  escolhida no carrinho), ausente do SDK 0.4.1. O `gql()` do pacote é público: recriar como função da loja que
  recebe o client (`setCartFrequency(c, cartId, cartToken, freqId)` chamando `c.gql(...)`) e trocar a chamada
  `c.setCartFrequency(...)` por ela. Listar os métodos do `client.ts` da loja que não existem em
  `dist/client.d.ts` antes de apagar a pasta. Com o SDK 0.5.0 ou mais novo esse método existe no pacote como
  `setCartRecurringFrequency(cartId, cartToken, freqId)`: em vez de recriar a função, apagar a local
  (`setCartFrequency`, `setCartRecurringFrequency` ou outro nome) e chamar a do pacote (ver a ficha da versão
  que trouxe o SDK 0.5.0).

## 0.24.0
### Template
+ `app/(loja)/%5Fpublico/[publico]/oferta`, `%5Fpublico/[publico]/paginas/[handle]`,
  `components/landing/pagina-da-oferta.tsx`, `components/landing/pedido-de-chrome.tsx`,
  `components/paginas/pagina-avulsa.tsx`, `lib/chrome-das-paginas.ts`, `components/moldura-da-loja.tsx`,
  `components/home/sections/catalogo.ts`, `tipos.ts`
~ `lib/personalizacao.ts` (`["home", "oferta", "pagina-*"]`), `components/catalog/catalog-client.tsx`
  (`layout="espelho"`), a página de categoria, `app/previa-do-editor/layout.tsx`, `lib/editable/*`
### Loja já gerada
Nada muda sozinho; as LPs por público ligam quando a loja declara `oferta` e `pagina-*` e tem as duas rotas do
público; a categoria que espelha chega com `catalog-client.tsx` e a página da categoria novos; o chrome da
oferta com `pedido-de-chrome.tsx`, `lib/chrome-das-paginas.ts`, a marca em `pagina-da-oferta.tsx` e a prop no
layout. O `check-editable` diz o que falta.
### Ambiente
nada
### Mudanças de comportamento
"+ Adicionar seção" em toda página; a categoria passa a espelhar `/produtos`; oferta e página avulsa podem
esconder cabeçalho e rodapé.
### Armadilhas
Loja que reescreveu `catalog-client.tsx` perde o espelho da categoria no editor; o template só mudou uma linha
ali depois, então a reescrita fica, mas sem o `layout="espelho"` a categoria não acompanha `/produtos`.
Loja sem a landing `/oferta` (redirecionada no `next.config.ts` ou com `app/(loja)/oferta` removida): o build passa
e o gate `unbox:editavel` reprova enquanto "oferta" estiver declarada ("a loja declara «oferta» e nenhuma rota o
renderiza", "ocultaChromeEm sem a marca"). Tirar `"oferta"` de `DECLARACAO_DA_PERSONALIZACAO` (lib/personalizacao.ts)
e `/oferta` de `CONTAINERS_POR_ROTA` (lib/rotas-editaveis.ts); no redirect, pôr `/oferta` em `ROTAS_INTERNAS`, senão
o gate mede o destino no lugar dela. Esvaziar `OCULTA_CHROME_EM` (lib/chrome-das-paginas.ts) e tirar a prop
`ocultaChromeEm` do `app/layout.tsx` (lista vazia com a prop passada reprova: "a loja declara ocultaChromeEm sem a
lista das páginas"). Na remoção, apagar também `app/(loja)/%5Fpublico/[publico]/oferta`. `lib/publicos-da-borda.ts`
não muda: a borda segue a declaração. `/carrinho/oferta` é outro fluxo (o passo 2 do bloco de compra) e fica, com
`components/landing/product-picker.tsx`.

## 0.23.0
### Template
+ `components/home/pagina-inicial.tsx`, `app/(loja)/%5Fpublico/[publico]`, `lib/publicos-da-borda.ts`,
  `lib/personalizacao.ts`, `lib/publico-do-cliente.ts`, `app/api/unbox/publicos`
~ `app/(loja)/page.tsx` (casca), `middleware.ts` (`seguir`), `app/layout.tsx` (`<PontoDePublico/>`),
  `app/(loja)/privacidade` (`<LojaPadrao/>`), `app/api/account/signin` (`publicoNoLogin`),
  `app/api/revalidate`, `lib/rotas-editaveis.ts`, `lib/editable/*`
### Loja já gerada
Nada muda sozinho; a personalização liga quando a loja tem as três peças e passa `personalizacao` ao provider.
### Ambiente
nada
### Mudanças de comportamento
A home muda por público (link do anúncio, utm, quiz, conta, referer, região), com grupo de controle.
### Armadilhas
Loja que reescreveu a home ANTES desta versão tem a home em `app/(loja)/page.tsx`; mover para `PaginaInicial` é
condição para o público e para a vitrine por público. Loja que reescreveu `pagina-inicial.tsx` depois: conferir
se manteve `catalogoDasVitrines(items, vitrines)` (o script acusa `vitrine_ignorada`).
Loja sem a landing `/oferta` (redirecionada no `next.config.ts` ou removida) não pode declarar o container `oferta`
em `lib/personalizacao.ts` (`DECLARACAO_DA_PERSONALIZACAO`): o gate `unbox:editavel` reprova com "a loja declara
personalização por público sem a página do público de «oferta»". Tirar `"oferta"` dali e `/oferta` de
`CONTAINERS_POR_ROTA`; no redirect, pôr `/oferta` em `ROTAS_INTERNAS` (lib/rotas-editaveis.ts), senão o gate mede
`/combos` (ou o destino) no lugar dela. Da 0.24.0 em diante a lista completa (com o chrome ocultável) está na ficha
0.24.0.

## 0.22.1
### Template
~ `lib/editable/document.ts` (`numeroDoWhatsapp`)
### Loja já gerada
Só trocar `document.ts` se `NEXT_PUBLIC_WHATSAPP_NUMERO` foi escrito sem o 55.
### Ambiente
nada
### Mudanças de comportamento
Número do Brasil sem 55 ganha o 55.
### Armadilhas
nenhuma conhecida

## 0.22.0
### Template
~ `lib/unbox/client.ts`, `customer.ts`, `types.ts`, `store.ts`, `lib/customer-session.ts`, `lib/config.ts`,
  `lib/env-check.ts`, `lib/orders.ts`, `lib/session.ts`, `lib/ratelimit.ts`, `app/api/payment-link/route.ts`,
  `app/api/account/otp/route.ts`, `scripts/check-unbox-brand.mjs`, `.env.example`
### Loja já gerada
Trocar os 13 arquivos acima. Quem chama `createPaymentLink` com itens de catálogo passa a mandar título,
quantidade e preço. Abaixo desta versão a régua manda refazer; refazendo, a loja já nasce no SDK.
### Ambiente
+ `UNBOX_PARTNER_API_KEY` · - `UNBOX_API_KEY`, `UNBOX_AUTH_URL`, `UNBOX_GRAPHQL_URL`, `UNBOX_CAPTCHA_BYPASS`
### Mudanças de comportamento
Tudo passa por `partners.unbox.com.br/graphql`; sem captcha do lado da loja; dez chamadas mudaram de assinatura
(`createCart`, cupons, `OrderInput`, `getInstallments`, `getAddressByPostalCode`, OTP, `hasCustomerAccount` sem
`shopId`; `orderByReferenceId` só com id; `first: Int`; endereço plano); `catalogItemProductById` não existe;
item de Payment Link é produto virtual; `PaymentInput.data` vai como `JSON.stringify`; mutação nunca repete
por erro de autenticação; posse do pedido só pelo cookie assinado.
### Armadilhas
Código próprio contra chamadas que mudaram de assinatura: `tsc --noEmit` depois da troca é o que acha cada ponto.

## 0.21.3 a 0.21.10
### Template
0.21.3: `lib/paginas-do-lojista.ts`, `lib/segredo-da-loja.ts`, escada dos títulos, gate de placeholder.
0.21.4: Next 15.5.24. 0.21.5: CSS do lojista (`document.ts`). 0.21.6: pedidos na área logada (`lerDaConta`).
0.21.7: SEO da home e do catálogo (`lib/seo-das-rotas.ts`). 0.21.8: favicon, Search Console, redirecionamentos,
dados da empresa (`lib/dados-da-loja.ts`). 0.21.9: `ldJson` sempre. 0.21.10: `textoDeDinheiro`.
### Loja já gerada
0.21.4: subir `next`, `eslint-config-next`, `@next/env` para 15.5.24. 0.21.5 e 0.21.9: `lib/editable/`. 0.21.6:
`lib/unbox/{customer,client,pedido}.ts`, `lib/customer-session.ts`, `lib/orders.ts`, `lib/format.ts`,
`lib/catalog-map.ts`, `lib/vitrine.ts`, `lib/paginas-dados.ts`, `lib/editable/rastreio-navegacao.tsx`,
`components/order-status.tsx`, `components/account/account-shell.tsx`,
`components/home/{combos-home.tsx,sections/registry.ts,sections/combos-carousel.tsx}`,
`scripts/check-unbox-brand.mjs`, as páginas de `app/(loja)/conta/`, `app/(loja)/page.tsx`,
`app/(loja)/oferta/page.tsx`, `app/api/account/me/route.ts`. 0.21.7: `lib/editable/`, `lib/seo-das-rotas.ts`,
`imagemAbsoluta`/`imagensDoCartao` em `lib/paginas-seo.ts`, `app/layout.tsx`, `app/(loja)/page.tsx`,
`app/(loja)/produtos/page.tsx`. 0.21.8: `lib/editable/`, `lib/dados-da-loja.ts`, `app/layout.tsx`,
`lib/paginas-seo.ts`, `components/site-footer.tsx`, `components/paginas/{colecao,pagina}-do-lojista.tsx`,
`app/(loja)/page.tsx`, `app/(loja)/{termos,privacidade}/page.tsx`, layouts de produto e categoria. 0.21.9: trocar
`__html: JSON.stringify(...)` por `ldJson(...)`. 0.21.10: `lib/unbox/customer.ts`, `client.ts`, `lib/orders.ts`,
`scripts/check-unbox-brand.mjs`.
### Ambiente
nada
### Mudanças de comportamento
Lojista escreve CSS, SEO, favicon, redirecionamentos e dados da empresa pelo editor.
### Armadilhas
Dez trocas encadeadas nos mesmos arquivos; fazer uma por uma é o mesmo merge dez vezes. A régua põe tudo
abaixo de 0.22.0 do lado do refazer.

## 0.21.0 a 0.21.2
### Template
+ `lib/paginas-do-lojista.ts` (coleção `blog` de fábrica), `lib/reservados.ts`, `lib/paginas-publicadas.ts`,
  `lib/paginas-seo.ts`, `lib/paginas-dados.ts`, `components/paginas/*`, as rotas `/paginas/[handle]`,
  `/[colecao]`, `/[colecao]/pagina/[n]`, `/[colecao]/[handle]`, `/previa-do-editor`
~ `app/layout.tsx` (`paginasDoLojista`, `documentoSemPaginas`), `middleware.ts` (cookie da prévia)
### Loja já gerada
O CHANGELOG diz: "dá para trazer os arquivos, mas é mais barato regerar".
### Ambiente
nada
### Mudanças de comportamento
O lojista cria páginas, artigos e coleções pelo editor.
### Armadilhas
Rota do código com o nome de uma coleção (`app/(loja)/blog/`) ganha da coleção, que nunca abre.

## 0.20.0 a 0.20.5
### Template
+ `lib/editable/*`, `app/api/unbox/{paginas,catalogo,vitrine}`, `lib/rotas-editaveis.ts`, `app/api/revalidate`
  com token do editor, `scripts/check-editable.mjs`; 0.20.3: `lib/newsletter.ts`, `captura-botao.tsx`
~ home, chrome, catálogo e PDP com primitivos; `app/layout.tsx` (`<Rastreio/>`); `next.config.ts`
  (`frame-ancestors`); `middleware.ts`
- `components/analytics/route-analytics.tsx`
### Loja já gerada
Refazer (ver 0.21.0).
### Ambiente
+ `EDITOR_URL`, `NEXT_PUBLIC_EDITOR_ORIGIN` (BUILD), `UNBOX_EDITOR_SHOP`
### Mudanças de comportamento
A loja nasce editável pelo editor da Unbox; rastreio decidido pela foundation.
### Armadilhas
nenhuma conhecida (ninguém refatora daqui)

## Antes de 0.20.0
Sem editor: não há `lib/editable/`, rotas do editor, `frame-ancestors`, `<Rastreio/>`. Refazer; o que se porta é
`public/brand/`, tokens de cor, textos (como defaults dos primitivos) e redirects.
