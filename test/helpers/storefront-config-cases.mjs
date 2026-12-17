// Casos da regra de configuração do deploy: `[descrição, { files, vercelJson, packageJson }, início de cada
// mensagem esperada]`. Rodam na cópia da CLI e no passo do workflow: o de test/fixtures/deploy.yml, no
// `npm test`, e o que o backend gera hoje, em tools/conferir-regra-do-deploy.mjs.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Roda o script do passo numa pasta com os arquivos do caso e devolve `{ status, erros }`. */
export function rodaPasso(script, { files = [], vercelJson, packageJson }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "unbox-regra-"));
  for (const f of files) fs.writeFileSync(path.join(dir, f), "");
  if (vercelJson !== undefined) fs.writeFileSync(path.join(dir, "vercel.json"), vercelJson);
  if (packageJson !== undefined) fs.writeFileSync(path.join(dir, "package.json"), packageJson);
  const r = spawnSync(process.execPath, ["-e", script], { cwd: dir, encoding: "utf8" });
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: r.status, erros: r.stdout.split("\n").filter(Boolean).map((l) => l.replace(/^::error::/, "")) };
}

const json = (v) => JSON.stringify(v);
const vercel = (v) => ({ vercelJson: json(v) });
const scripts = (v) => ({ packageJson: json({ scripts: v }) });
const cron = { path: "/api/cron/estoque", schedule: "0 12 * * *" };
const comCron = (v) => vercel({ crons: [{ ...cron, ...v }] });

const CHAVES = "vercel.json com chaves não aceitas: ";
const CRONS = "crons do vercel.json";
const REGIOES = "regions do vercel.json";
const SCRIPTS = "package.json com scripts não aceitos: ";
const BUILD = "script build do package.json";
const PREBUILD = "script prebuild do package.json";

export const CASOS = [
  // Aceitos
  ["sem arquivos", {}, []],
  ["objetos vazios", { vercelJson: "{}", packageJson: "{}" }, []],
  ["todas as chaves aceitas", vercel({
    $schema: "https://openapi.vercel.sh/vercel.json", version: 2, cleanUrls: true, trailingSlash: false, headers: [],
    git: { deploymentEnabled: false }, regions: ["gru1"], crons: [cron, { ...cron, schedule: "30 */6 1,15 * 1-5" }],
  }), []],
  ["arquivos com BOM", { vercelJson: "\uFEFF{}", packageJson: "\uFEFF{}" }, []],
  ["scripts do template", scripts({ dev: "next dev", prebuild: "node scripts/a.mjs && node scripts/b-c.mjs", build: "next build" }), []],
  ["build com turbopack", scripts({ build: "next build --turbopack" }), []],
  ["build com webpack", scripts({ build: "next build --webpack" }), []],

  // Arquivos
  ["vercel.ts e vercel.toml", { files: ["vercel.toml", "vercel.ts"] }, ["vercel.ts, vercel.toml não é aceito"]],
  ["JSON inválido", { vercelJson: "{ invalido", packageJson: "[]" }, ["vercel.json precisa ser", "package.json precisa ser"]],
  ["arquivo vazio", { vercelJson: "" }, ["vercel.json precisa ser"]],
  ["vercel.json null", { vercelJson: "null" }, ["vercel.json precisa ser"]],

  // vercel.json
  ...["buildCommand", "installCommand", "framework", "functions", "routes", "rewrites", "redirects", "env", "build", "constructor", "Crons"]
    .map((k) => [`chave ${k}`, vercel({ [k]: null }), [`${CHAVES}["${k}"]`]]),
  ["chave __proto__", { vercelJson: '{"__proto__":{}}' }, [`${CHAVES}["__proto__"]`]],
  ["outra version", vercel({ version: 1 }), ["version do"]],
  ["headers fora de lista", vercel({ headers: {} }), ["headers do"]],
  ...["gru1", [], ["gru1", "iad1"], ["all"], ["gru12"], [1]].map((r) => [`regions ${json(r)}`, vercel({ regions: r }), [REGIOES]]),
  ["crons fora de lista", vercel({ crons: {} }), [CRONS]],
  ["três crons", vercel({ crons: [cron, cron, cron] }), [CRONS]],
  ["cron que não é objeto", vercel({ crons: ["x"] }), [CRONS]],
  ["cron com outro campo", comCron({ nome: "x" }), [CRONS]],
  ["cron com path externo", comCron({ path: "https://exemplo.com" }), [CRONS]],
  ["cron sem path", comCron({ path: undefined }), [CRONS]],
  ...["* * * * *", "*/5 * * * *", "0,30 * * * *", "0 * * * * *", "0 12 * * MON", "0 12 * * *\n", "60 * * * *", "@hourly"]
    .map((s) => [`schedule ${json(s)}`, comCron({ schedule: s }), [CRONS]]),

  // package.json
  ["scripts que não é objeto", scripts("x"), ["scripts do package.json"]],
  ...[
    "preinstall", "install", "postinstall", "prepublish", "preprepare", "prepare", "postprepare", "predependencies",
    "dependencies", "postdependencies", "pnpm:devPreinstall", "postbuild", "vercel-build", "now-build",
  ].map((s) => [`script ${s}`, scripts({ [s]: "x" }), [`${SCRIPTS}${s}`]]),
  ...["echo x && next build", "next build ", 1, ["next build"]].map((b) => [`build ${json(b)}`, scripts({ build: b }), [BUILD]]),
  ...["", "echo x", "node scripts/../x.mjs", "node scripts/a.mjs; echo x", "node scripts/a.mjs && echo x", "node scripts/a.mjs\necho x", ["node scripts/a.mjs"]]
    .map((p) => [`prebuild ${json(p)}`, scripts({ prebuild: p }), [PREBUILD]]),

  ["tudo de uma vez", { files: ["vercel.js"], vercelJson: '{"framework":"x","version":1}', packageJson: '{"scripts":{"build":"x"}}' },
    ["vercel.js não é aceito", CHAVES, "version do", BUILD]],
];
