// O que o `unbox deploy` confere nos ARQUIVOS da loja antes de enviar: a configuração que a Unbox recusa
// e credencial que iria para o repositório. Só lê, e lê o que o `git add -A` levaria: quem responde isso é
// o git, não o .gitignore (um arquivo rastreado vai mesmo estando ignorado).
import fs from "node:fs";
import path from "node:path";
import { CliError } from "./errors.js";
import { git } from "./git.js";
import { REFUSED_CONFIG_FILES, configErrors, isKnownRule } from "./storefront-config.js";

const WORKFLOW = "refs/remotes/unbox/deploy:.forgejo/workflows/deploy.yml";
const ARQUIVOS = [...REFUSED_CONFIG_FILES, "vercel.json", "package.json"];
const LINK = "120000";

/** `git` que precisa dar certo: falha não pode virar "nada encontrado". */
function le(args, dir, opts) {
  const r = git(args, { cwd: dir, ...opts });
  if (r.status !== 0) {
    throw new CliError(`git ${args[0]} falhou: ${r.stderr.trim().split("\n").slice(-2).join(" ")}`, "GIT_FALHOU");
  }
  return r.stdout;
}

const porNul = (s) => s.split("\0").filter(Boolean);

/**
 * Os arquivos de configuração da raiz, `{ nome: texto }`: os da pasta, como o próximo commit os
 * levaria, ou os de `ref`. O nome é comparado como o git o guarda, porque no Mac e no Windows o disco
 * responderia `Vercel.ts` por `vercel.ts`. Link simbólico não conta: o deploy o apaga antes de conferir.
 */
function arquivosDeConfig(dir, ref) {
  const lidos = {};
  if (ref) {
    for (const linha of porNul(le(["ls-tree", "-z", ref, "--", ...ARQUIVOS], dir))) {
      const [meta, nome] = linha.split("\t");
      if (!meta.startsWith(LINK)) lidos[nome] = le(["show", `${ref}:${nome}`], dir);
    }
    return lidos;
  }
  const nomes = new Set(porNul(le(["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...ARQUIVOS], dir)));
  for (const nome of ARQUIVOS) {
    if (!nomes.has(nome)) continue;
    const st = fs.lstatSync(path.join(dir, nome), { throwIfNoEntry: false });
    if (st?.isFile()) lidos[nome] = fs.readFileSync(path.join(dir, nome), "utf8");
  }
  return lidos;
}

/**
 * Confere a configuração da loja. Devolve `null` ou `{ bloqueia, erros }`.
 *
 * `bloqueia` só quando o workflow DESTA loja (o da deploy da Unbox, depois do fetch) aplica a regra que a
 * CLI conhece. As lojas recebem o workflow novo uma a uma, e a regra pode mudar depois desta versão: nos
 * dois casos, travar aqui poderia barrar um deploy que a Unbox aceita.
 */
export function checkConfig(dir, { ref } = {}) {
  const lidos = arquivosDeConfig(dir, ref);
  const erros = configErrors({ files: Object.keys(lidos), vercelJson: lidos["vercel.json"], packageJson: lidos["package.json"] });
  if (!erros.length) return null;
  const workflow = git(["show", WORKFLOW], { cwd: dir });
  return { bloqueia: workflow.status === 0 && isKnownRule(workflow.stdout), erros };
}

const listaDe = (itens) => itens.map((i) => `    - ${i}`).join("\n");

export function configError({ erros }, { commitado = false } = {}) {
  return new CliError(
    `A Unbox recusaria este deploy pela configuração do projeto:\n${listaDe(erros)}\n` +
      (commitado
        ? "Nada foi enviado; as suas mudanças já estão commitadas na deploy local, junto com o que a Unbox tinha de novo. "
        : "Nada foi commitado nem enviado. ") +
      "Corrija e rode unbox deploy de novo. O que é aceito: unbox deploy --help.",
    "CONFIG_RECUSADA",
  );
}

export const configWarning = ({ erros }) =>
  `  Aviso: a Unbox pode recusar este deploy pela configuração do projeto:\n${listaDe(erros)}\n  O que é aceito: unbox deploy --help.`;

/**
 * As variáveis cujo valor não pode estar no código. De fora, de propósito: SESSION_SECRET, que o create
 * grava em lib/segredo-da-loja.ts, versionado; e PREVIEW_PASSWORD, que só abre a prévia.
 */
const SEGREDOS = [
  "UNBOX_WEBHOOK_SECRET", "REVALIDATE_SECRET", "CRON_SECRET", "META_CAPI_TOKEN", "PIPEDRIVE_API_TOKEN",
  "CRM_WEBHOOK_URL", "PREVIEW_WEBHOOK_URL",
];
const SEGREDO_MIN = 16;
/** A api key é do PARCEIRO e vale para todas as lojas dele: o formato basta, seja de que loja for. */
const API_KEY = "(^|[^A-Za-z0-9])da2-[a-z0-9]{26}($|[^A-Za-z0-9])";

/** Senha que não se confunde com texto comum: 8 caracteres, com número e mais dois tipos. */
export function isStrongPassword(v) {
  return v.length >= 8 && /\d/.test(v) && [/[a-z]/, /[A-Z]/, /[^A-Za-z0-9]/].filter((re) => re.test(v)).length >= 2;
}

/** Como o valor aparece num arquivo: cru, com o `$` escapado do .env (ver envValue) e escapado em JSON. */
const formas = (v) => [...new Set([v, v.replaceAll("$", "\\$"), JSON.stringify(v).slice(1, -1)])];

/** O arquivo atribui a senha a um campo de senha? (`password: "x"`, `UNBOX_PASS=x`) Ilegível conta como não. */
function temCampoDeSenha(arquivo, senha) {
  const valor = formas(senha).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const re = new RegExp(`(pass|password|senha|pwd)["'\`]?\\s*[:=]\\s*["'\`]?(${valor})(?!\\w)`, "i");
  try {
    return re.test(fs.readFileSync(arquivo, "utf8"));
  } catch {
    return false;
  }
}

/**
 * Arquivos que o próximo commit levaria e que casam com um dos `padroes`, que vão por stdin: em argumento,
 * o valor apareceria na lista de processos da máquina. São duas buscas porque `--untracked` pula o arquivo
 * rastreado que está no .gitignore. As flags explícitas anulam a config de quem usa (cor e submódulos
 * mudariam a saída ou fariam o git falhar).
 */
function arquivosCom(dir, tipo, padroes) {
  const base = ["grep", "-l", "-z", tipo, "--no-color", "--no-recurse-submodules"];
  const achados = new Set();
  for (const extra of [[], ["--untracked"]]) {
    const args = [...base, ...extra, "-f", "-"];
    const r = git(args, { cwd: dir, input: `${padroes.join("\n")}\n` });
    if (r.status > 1 || r.status === null) {
      throw new CliError(`Não consegui conferir se há credencial nos arquivos: git grep falhou (${r.stderr.trim().split("\n").pop()}). Nada foi enviado.`, "GIT_FALHOU");
    }
    for (const f of porNul(r.stdout)) achados.add(f);
  }
  return [...achados].sort();
}

/**
 * Credencial nos arquivos que iriam para o repositório: `{ bloqueia, avisa }`, listas de
 * `{ key, files }`. Só nomes: o valor nunca sai daqui.
 */
export function checkCredentials(dir, env) {
  const bloqueia = [];
  const avisa = [];
  const poe = (lista, key, files) => { if (files.length) lista.push({ key, files }); };

  poe(bloqueia, "UNBOX_PARTNER_API_KEY", arquivosCom(dir, "-E", [API_KEY]));

  const valorDe = (k) => (env[k] && !/[\r\n]/.test(env[k]) ? env[k] : undefined);
  for (const key of SEGREDOS) {
    // UNBOX_WEBHOOK_SECRET aceita vários, separados por vírgula: cada um é um segredo.
    const valores = (key === "UNBOX_WEBHOOK_SECRET" ? (valorDe(key) ?? "").split(",") : [valorDe(key) ?? ""]).map((v) => v.trim()).filter(Boolean);
    const procura = (lista, vs) => { if (vs.length) poe(lista, key, arquivosCom(dir, "-F", vs.flatMap(formas))); };
    procura(bloqueia, valores.filter((v) => v.length >= SEGREDO_MIN));
    procura(avisa, valores.filter((v) => v.length < SEGREDO_MIN));
  }

  const senha = valorDe("UNBOX_PASS");
  if (senha) {
    const files = arquivosCom(dir, "-F", formas(senha));
    const certos = isStrongPassword(senha)
      ? files
      : files.filter((f) => temCampoDeSenha(path.join(dir, f), senha));
    poe(bloqueia, "UNBOX_PASS", certos);
    poe(avisa, "UNBOX_PASS", files.filter((f) => !certos.includes(f)));
  }
  return { bloqueia, avisa };
}

const MAX_NO_AVISO = 3;

export function credentialError(achados) {
  return new CliError(
    `Estes arquivos levariam credenciais para o repositório da loja:\n${listaDe(achados.flatMap(({ key, files }) => files.map((f) => `${f}: ${key}`)))}\n` +
      "Nada foi commitado nem enviado. Tire o valor do arquivo e leia a variável do ambiente (process.env). Arquivo que é só " +
      "desta máquina vai no .gitignore e, se o git já o rastreia, sai com git rm --cached <arquivo>. Se ele já foi enviado " +
      "ou publicado antes, troque a credencial.",
    "CREDENCIAL_NO_CODIGO",
  );
}

export function credentialWarning({ key, files }) {
  const resto = files.length - MAX_NO_AVISO;
  return `  Aviso: o valor de ${key} aparece em ${files.slice(0, MAX_NO_AVISO).join(", ")}${resto > 0 ? ` e mais ${resto}` : ""}. ` +
    "Ele é curto ou comum, e pode ser coincidência; se for a credencial, tire do arquivo.";
}
