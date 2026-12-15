#!/usr/bin/env node
// Resume o log do tools/gateway-falso.mjs: total, por operação, pico em 60 s (a janela do WAF) e
// em 1 s, e a duração entre a primeira e a última chamada.
//   node tools/medir-chamadas.mjs /caminho/chamadas.jsonl
import fs from "node:fs";

const linhas = fs.readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
if (!linhas.length) { console.log("nenhuma chamada"); process.exit(0); }
const ts = linhas.map((l) => l.t).sort((a, b) => a - b);
const pico = (ms) => {
  let max = 0;
  for (let i = 0, j = 0; j < ts.length; j++) {
    while (ts[j] - ts[i] >= ms) i++;
    max = Math.max(max, j - i + 1);
  }
  return max;
};
const porOp = {};
for (const l of linhas) porOp[l.op] = (porOp[l.op] ?? 0) + 1;
const bloqueadas = linhas.filter((l) => l.bloqueado).length;
console.log(JSON.stringify({
  total: linhas.length,
  bloqueadas,
  pico60s: pico(60_000),
  pico1s: pico(1_000),
  duracaoS: Math.round((ts.at(-1) - ts[0]) / 100) / 10,
  porOp: Object.fromEntries(Object.entries(porOp).sort((a, b) => b[1] - a[1])),
}, null, 2));
