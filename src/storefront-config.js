// O que o deploy da Unbox aceita no `vercel.json` e no `package.json` da loja. Puro: recebe o conteúdo
// dos arquivos e devolve as mensagens.
//
// É uma CÓPIA da regra do backend (plugin custom-storefront: `customStorefrontConfig.ts` e o passo
// "Verificar configuração" do workflow de deploy), com as mesmas mensagens na mesma ordem. A regra muda
// primeiro lá. Depois de copiar a mudança para cá, `node tools/conferir-regra-do-deploy.mjs <deploy.yml>`
// compara os dois lados e dá o RULE_SHA256 novo.
import crypto from "node:crypto";

/** O script do passo do workflow que esta cópia reproduz. Workflow com outro script tem outra regra. */
export const RULE_SHA256 = "943f0734649aa99bcce006cc7b5cde0222289ab10fb6e7eb7aaa22203774cff4";

export const REFUSED_CONFIG_FILES = ["vercel.ts", "vercel.mts", "vercel.js", "vercel.mjs", "vercel.cjs", "vercel.toml"];

const ALLOWED_VERCEL_JSON_KEYS = ["$schema", "version", "cleanUrls", "trailingSlash", "headers", "git", "regions", "crons"];
const CRONS_LIMIT = 2;
const REGION_RE = /^[a-z]{3}\d$/;
/** Cinco campos com o minuto fixo: no máximo uma execução por hora. */
const CRON_SCHEDULE_RE = /^[0-5]?\d( [\d*,/-]+){4}$/;
const BUILD_RE = /^next build( --(turbopack|webpack))?$/;
const PREBUILD_RE = /^node scripts\/[\w-]+\.mjs( && node scripts\/[\w-]+\.mjs)*$/;
const REFUSED_SCRIPTS = [
  "preinstall", "install", "postinstall", "prepublish", "preprepare", "prepare", "postprepare",
  "predependencies", "dependencies", "postdependencies", "pnpm:devPreinstall",
  "postbuild", "vercel-build", "now-build",
];

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const matches = (v, re) => typeof v === "string" && re.test(v);

/**
 * O que o deploy recusaria, uma mensagem por problema. `files` são os nomes presentes na raiz;
 * `vercelJson` e `packageJson`, o texto de cada arquivo (`undefined` se não existe).
 *
 * Lista vazia não quer dizer que o deploy vai dar certo: a regra não confere tudo o que a hospedagem
 * exige (uma região que não existe passa, por exemplo).
 */
export function configErrors({ files = [], vercelJson, packageJson } = {}) {
  const refused = REFUSED_CONFIG_FILES.filter((f) => files.includes(f));
  return [
    ...(refused.length ? [`${refused.join(", ")} não é aceito: use vercel.json`] : []),
    ...fileErrors("vercel.json", vercelJson, vercelJsonErrors),
    ...fileErrors("package.json", packageJson, packageJsonErrors),
  ];
}

function fileErrors(name, text, errorsOf) {
  if (text === undefined) return [];
  let content;
  try {
    content = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch { /* cai na mensagem abaixo */ }
  return isObject(content) ? errorsOf(content) : [`${name} precisa ser um objeto JSON válido`];
}

function vercelJsonErrors({ version, headers, regions, crons, ...rest }) {
  const keys = Object.keys(rest).filter((k) => !ALLOWED_VERCEL_JSON_KEYS.includes(k));
  const regionsOk = regions === undefined || (Array.isArray(regions) && regions.length === 1 && matches(regions[0], REGION_RE));
  const cronsOk = crons === undefined || (Array.isArray(crons) && crons.length <= CRONS_LIMIT && crons.every(isCron));
  return [
    keys.length > 0 &&
      `vercel.json com chaves não aceitas: ${JSON.stringify(keys)}. Aceitas: ${ALLOWED_VERCEL_JSON_KEYS.join(", ")}. Redirects e rewrites vão no next.config; variáveis, no comando unbox env`,
    version !== undefined && version !== 2 && "version do vercel.json precisa ser 2",
    headers !== undefined && !Array.isArray(headers) && "headers do vercel.json precisa ser uma lista",
    !regionsOk && "regions do vercel.json aceita uma só região, como gru1",
    !cronsOk && `crons do vercel.json aceita até ${CRONS_LIMIT}, só com path e schedule, e minuto fixo (no máximo uma execução por hora)`,
  ].filter(Boolean);
}

const isCron = (cron) =>
  isObject(cron) &&
  Object.keys(cron).every((k) => k === "path" || k === "schedule") &&
  typeof cron.path === "string" && cron.path.startsWith("/") &&
  matches(cron.schedule, CRON_SCHEDULE_RE);

function packageJsonErrors(manifest) {
  const scripts = manifest.scripts ?? {};
  if (!isObject(scripts)) return ["scripts do package.json precisa ser um objeto"];
  const refused = REFUSED_SCRIPTS.filter((s) => Object.hasOwn(scripts, s));
  return [
    refused.length > 0 && `package.json com scripts não aceitos: ${refused.join(", ")}`,
    scripts.build !== undefined && !matches(scripts.build, BUILD_RE) && "script build do package.json precisa ser next build",
    scripts.prebuild !== undefined && !matches(scripts.prebuild, PREBUILD_RE) &&
      "script prebuild do package.json só aceita node scripts/<arquivo>.mjs, encadeado com &&",
  ].filter(Boolean);
}

/** O script do passo de conferência de um workflow de deploy, ou `undefined` se ele não tem o passo. */
export function ruleScript(workflow) {
  return (workflow ?? "").replace(/\r\n/g, "\n").match(/- name: Verificar configuração\n\s+run: \|\n\s+node -e '\n([\s\S]*?)\n\s+'/)?.[1];
}

export const ruleHash = (script) => crypto.createHash("sha256").update(script).digest("hex");

/** O workflow da loja aplica exatamente a regra desta cópia? */
export function isKnownRule(workflow) {
  const script = ruleScript(workflow);
  return script !== undefined && ruleHash(script) === RULE_SHA256;
}
