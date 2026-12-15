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

/** Teto do build inteiro, em chamadas por segundo. `UNBOX_BUILD_CHAMADAS_POR_SEGUNDO` muda o valor,
 *  por exemplo para baixar o de um parceiro que faz vários builds ao mesmo tempo. */
export function chamadasPorSegundoDoBuild(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.UNBOX_BUILD_CHAMADAS_POR_SEGUNDO);
  return Number.isFinite(n) && n > 0 ? n : 4;
}

/** Verdadeiro dentro do `next build`, inclusive nos workers da geração estática (medido: todos herdam
 *  a variável). Em produção e no `next dev` é falso, e o SDK não limita nada. */
export function emBuild(env: Record<string, string | undefined> = process.env): boolean {
  return env.NEXT_PHASE === "phase-production-build";
}
