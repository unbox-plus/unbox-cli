// O RITMO DO `next build` diante do limite da API de parceiros da Unbox.
//
// O limite é por api key, e a api key é do PARCEIRO: vale para todas as lojas dele. Passou de 600
// chamadas em 60 s, a chave fica bloqueada por cerca de 1 minuto, e com ela as lojas do parceiro em
// produção. O build não pode gastar esse orçamento sozinho: outros builds do mesmo parceiro e o tráfego
// das lojas no ar dividem a mesma janela. Ele fica com até 4 chamadas por segundo, somando os workers.
//
// O teto do SDK (`maxRequestsPerSecond`) é por PROCESSO, e o `next build` gera as páginas em vários
// processos ao mesmo tempo. Por isso o número de workers é fixado aqui (`experimental.cpus` no
// next.config.ts) e o teto de cada um é o total dividido por ele. Sem fixar, o Next usa um worker por
// núcleo menos um, e o total passaria do combinado numa máquina com mais núcleos.
//
// Sem import de servidor: o next.config.ts lê este arquivo.
import os from "node:os";

/** No máximo 4 workers, e nunca mais que os núcleos da máquina menos um (o padrão do Next). */
export const WORKERS_DO_BUILD = Math.max(1, Math.min(4, os.cpus().length - 1));

/** Páginas que cada worker gera ao mesmo tempo (`experimental.staticGenerationMaxConcurrency`; o padrão
 *  do Next é 8). Com o teto, as chamadas de todas as páginas em andamento esperam na MESMA fila do
 *  worker: oito páginas de várias chamadas cada, a 1 chamada por segundo, passariam da espera máxima da
 *  fila (`maxQueueWaitMs`) e derrubariam a página. Com duas, a fila fica curta e o tempo do build não
 *  muda, porque quem dita o ritmo é o teto. */
export const PAGINAS_POR_WORKER = 2;

/** Espera máxima de uma chamada na fila do teto. Abaixo dos 60 s do `staticPageGenerationTimeout`: passado
 *  esse prazo o Next gera a página de novo sem cancelar a anterior, e as chamadas dobram. */
export const ESPERA_MAXIMA_NA_FILA_MS = 50_000;

/** Teto do build inteiro, em chamadas por segundo. `UNBOX_BUILD_CHAMADAS_POR_SEGUNDO` muda o valor,
 *  por exemplo para baixar o de um parceiro que faz vários builds ao mesmo tempo. Abaixo de 1 por
 *  segundo, uma página com muitas chamadas pode passar da espera máxima da fila e derrubar o build. */
export function chamadasPorSegundoDoBuild(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.UNBOX_BUILD_CHAMADAS_POR_SEGUNDO);
  return Number.isFinite(n) && n > 0 ? n : 4;
}

/** Verdadeiro dentro do `next build`, inclusive nos workers da geração estática (medido: todos herdam
 *  a variável). Em produção e no `next dev` é falso, e o SDK não limita nada. */
export function emBuild(env: Record<string, string | undefined> = process.env): boolean {
  return env.NEXT_PHASE === "phase-production-build";
}
