#!/usr/bin/env node
// A REGRA DE CONFIGURAÇÃO DO DEPLOY NOS DOIS LADOS: node tools/conferir-regra-do-deploy.mjs <deploy.yml>
//
// src/storefront-config.js é uma cópia da regra que o workflow de deploy do backend aplica, e nada neste
// repositório percebe sozinho quando ela muda lá. Rode isto antes de fechar uma versão, com o workflow que
// o backend gera hoje (o .forgejo/workflows/deploy.yml de uma loja já atualizada serve). Ele roda os casos
// do teste no passo de verdade e na cópia, compara as mensagens e mostra o RULE_SHA256.
//
// Executa o script do arquivo: passe só um workflow gerado pelo backend.
import fs from "node:fs";
import { RULE_SHA256, configErrors, ruleHash, ruleScript } from "../src/storefront-config.js";
import { CASOS, rodaPasso } from "../test/helpers/storefront-config-cases.mjs";

const arquivo = process.argv[2];
if (!arquivo) {
  console.error("Uso: node tools/conferir-regra-do-deploy.mjs <deploy.yml>");
  process.exit(2);
}
const script = ruleScript(fs.readFileSync(arquivo, "utf8"));
if (!script) {
  console.error(`${arquivo} não tem o passo "Verificar configuração".`);
  process.exit(1);
}

let diferentes = 0;
for (const [descricao, entrada] of CASOS) {
  const passo = rodaPasso(script, entrada);
  const copia = configErrors(entrada);
  if (passo.status === (copia.length ? 1 : 0) && JSON.stringify(passo.erros) === JSON.stringify(copia)) continue;
  diferentes++;
  console.error(`✗ ${descricao}\n    passo: ${JSON.stringify(passo.erros)} (saída ${passo.status})\n    cópia: ${JSON.stringify(copia)}`);
}

const hash = ruleHash(script);
if (hash !== RULE_SHA256) console.error(`✗ o passo mudou. Confira a diferença e atualize RULE_SHA256 para ${hash}`);
if (diferentes || hash !== RULE_SHA256) process.exit(1);
console.log(`✓ ${CASOS.length} casos iguais nos dois lados, e o RULE_SHA256 é o deste workflow.`);
