// O que o `unbox deploy` confere nos arquivos antes de enviar (src/deploy-check.js), ponta a ponta: API
// falsa, git de verdade numa HOME temporária e o "servidor da Unbox" num bare local.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { runDeploy } from "../src/commands/deploy.js";
import { checkConfig, checkCredentials, isStrongPassword } from "../src/deploy-check.js";
import { createOutput } from "../src/output.js";
import { linkDeploy, repoState } from "../src/git.js";
import { loadProjectEnv } from "../src/env.js";
import { PACKAGE_ROOT } from "../src/paths.js";
import { sandbox, remotoDaUnbox, projetoComCommits, projetoSemGit, g, escreve, SSH_URL } from "./helpers/git-sandbox.mjs";

const SENHA = "Senha-forte-1";
const API_KEY = `da2-${"a1b2c".repeat(5)}z`;
const WORKFLOW = ".forgejo/workflows/deploy.yml";
/** O workflow com a regra que a CLI conhece; o do sandbox não tem o passo. */
const CONHECIDO = fs.readFileSync(new URL("./fixtures/deploy.yml", import.meta.url), "utf8");
const RUIM = '{"framework":"nextjs"}\n';

beforeEach(() => {
  for (const k of Object.keys(process.env)) if (k.startsWith("UNBOX_")) delete process.env[k];
});

/** Commit "da Unbox" na deploy do bare. */
function daUnbox({ bare, semente }, arquivos) {
  g(semente, "pull", "-q", bare, "deploy");
  for (const [rel, c] of Object.entries(arquivos)) escreve(semente, rel, c);
  g(semente, "add", "-A");
  g(semente, "commit", "-q", "-m", "da unbox");
  g(semente, "push", "-q", bare, "deploy");
}

function projeto({ regra = true, comCommits = false, env = "", senha = SENHA } = {}) {
  const sb = sandbox();
  const remoto = remotoDaUnbox(sb);
  if (regra) daUnbox(remoto, { [WORKFLOW]: CONHECIDO });
  const dir = comCommits
    ? projetoComCommits(sb, { "README.md": "# minha loja\n", "app.txt": "app\n", ".gitignore": ".env*\n" })
    : projetoSemGit(sb);
  const keyPath = path.join(sb.raiz, "loja1_ed25519");
  fs.writeFileSync(keyPath, "chave falsa\n");
  linkDeploy({ dir, sshUrl: SSH_URL, sshCommand: "ssh", shopId: "loja1", keyPath, st: repoState(dir) });
  escreve(dir, ".env.local", `UNBOX_PARTNER_API_KEY=${API_KEY}\nUNBOX_USER=api_loja\nUNBOX_PASS=${senha}\n${env}`);
  const p = { sb, dir, ...remoto };
  p.estado = () => ({ deploy: g(dir, "rev-parse", "deploy"), bare: g(remoto.bare, "rev-parse", "deploy") });
  return p;
}

async function roda(dir, { args = [], deps = {} } = {}) {
  const buf = { stdout: "", stderr: "" };
  const out = createOutput({ json: true, stdout: { write: (s) => { buf.stdout += s; } }, stderr: { write: (s) => { buf.stderr += s; } } });
  const api = {
    shopId: async () => "loja1",
    request: async (q, v) => (/customStorefrontDeployment/.test(q)
      ? { customStorefrontDeployment: { commitSha: v.commitSha, state: "SUCCESS", url: "https://x.exemplo" } }
      : { customStorefront: { previewUrl: null } }),
  };
  let erro;
  try {
    // De propósito sem out.addSecrets: o valor não pode sair nem sem o filtro.
    await runDeploy(args, { dir, json: true }, { out, interactive: false, deps: { createApi: async () => api, sleep: async () => {}, latest: async () => null, ...deps } });
  } catch (e) {
    erro = e;
    out.fail(e);
  }
  for (const s of [buf.stdout, buf.stderr]) assert.ok(!s.includes(SENHA) && !s.includes(API_KEY), "a saída mostrou uma credencial");
  return { ...buf, erro };
}

// ---------- configuração ----------

test("regra conhecida: CONFIG_RECUSADA com todos os motivos, sem commit nem push", async () => {
  const p = projeto();
  escreve(p.dir, "vercel.json", RUIM);
  escreve(p.dir, "vercel.ts", "export default {}\n");
  escreve(p.dir, "package.json", '{"scripts":{"postinstall":"x"}}\n');
  const antes = p.estado();
  const r = await roda(p.dir);
  assert.equal(r.erro?.code, "CONFIG_RECUSADA");
  for (const re of [/vercel\.ts não é aceito/, /\["framework"\]/, /postinstall/, /Nada foi commitado nem enviado/]) assert.match(r.erro.message, re);
  assert.deepEqual(p.estado(), antes);
  assert.equal(JSON.parse(r.stdout).error.code, "CONFIG_RECUSADA");
});

test("workflow sem a regra, ou com outra: avisa e envia", async () => {
  const p = projeto({ regra: false });
  escreve(p.dir, "vercel.json", RUIM);
  const r = await roda(p.dir);
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.match(r.stderr, /pode recusar este deploy[\s\S]*framework/);
  assert.equal(p.estado().bare, p.estado().deploy);
});

test("com --build o aviso sai uma vez só", async () => {
  const p = projeto({ regra: false });
  escreve(p.dir, "vercel.json", RUIM);
  const r = await roda(p.dir, { args: ["--build"], deps: { build: () => {} } });
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.equal(r.stderr.match(/pode recusar este deploy/g).length, 1);
});

test("configuração ruim: com --build, nem chega a rodar o build; mudada pelo build, também para", async () => {
  const p = projeto();
  escreve(p.dir, "vercel.json", RUIM);
  let rodou = false;
  assert.equal((await roda(p.dir, { args: ["--build"], deps: { build: () => { rodou = true; } } })).erro?.code, "CONFIG_RECUSADA");
  assert.equal(rodou, false);

  escreve(p.dir, "vercel.json", "{}\n");
  const antes = p.estado();
  const r = await roda(p.dir, { args: ["--build"], deps: { build: () => escreve(p.dir, "vercel.json", RUIM) } });
  assert.equal(r.erro?.code, "CONFIG_RECUSADA");
  assert.deepEqual(p.estado(), antes);
});

test("nada a enviar com configuração ruim: sai sem erro", async () => {
  const p = projeto({ regra: false });
  escreve(p.dir, "vercel.json", RUIM);
  assert.equal((await roda(p.dir)).erro, undefined);
  daUnbox(p, { [WORKFLOW]: CONHECIDO });
  g(p.dir, "pull", "-q", "--ff-only", p.bare, "deploy");
  g(p.dir, "update-ref", "refs/remotes/unbox/deploy", "HEAD");
  const r = await roda(p.dir);
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.equal(JSON.parse(r.stdout).data.state, null);
});

test("commit local ainda não enviado com configuração ruim: para", async () => {
  const p = projeto();
  escreve(p.dir, "vercel.json", RUIM);
  g(p.dir, "add", "-A");
  g(p.dir, "commit", "-q", "-m", "meu");
  assert.equal((await roda(p.dir)).erro?.code, "CONFIG_RECUSADA");
});

test("Unbox à frente com a correção: o rebase a traz e o envio segue", async () => {
  const p = projeto({ regra: false });
  escreve(p.dir, "vercel.json", RUIM);
  assert.equal((await roda(p.dir)).erro, undefined);
  daUnbox(p, { "vercel.json": "{}\n", [WORKFLOW]: CONHECIDO });
  escreve(p.dir, "app.txt", "mudou\n");
  const r = await roda(p.dir);
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.equal(g(p.bare, "show", "deploy:vercel.json"), "{}");
  assert.equal(p.estado().bare, p.estado().deploy);
});

for (const comCommits of [false, true]) {
  test(`Unbox à frente com configuração ruim (${comCommits ? "merge" : "rebase"}): para depois de integrar, sem enviar, e a execução seguinte para antes`, async () => {
    const p = projeto({ comCommits });
    daUnbox(p, { "vercel.json": RUIM });
    const { bare } = p.estado();
    escreve(p.dir, "app.txt", "mudou\n");
    const r = await roda(p.dir);
    assert.equal(r.erro?.code, "CONFIG_RECUSADA");
    assert.match(r.erro.message, /já estão commitadas/);
    assert.equal(p.estado().bare, bare);
    assert.equal(g(p.dir, "status", "--porcelain"), "");

    assert.match((await roda(p.dir)).erro.message, /Nada foi commitado/);
    escreve(p.dir, "vercel.json", "{}\n");
    assert.equal((await roda(p.dir)).erro, undefined);
    assert.equal(p.estado().bare, p.estado().deploy);
  });
}

test("só conta o que o git levaria: ignorado, apagado, link, subpasta e outra caixa ficam de fora; rastreado e ignorado conta", () => {
  const { dir } = projeto();
  const erros = () => checkConfig(dir)?.erros ?? [];
  escreve(dir, "vercel.ts", "x\n");
  assert.equal(erros().length, 1);
  escreve(dir, ".gitignore", ".env*\nvercel.ts\n");
  assert.deepEqual(erros(), []);
  g(dir, "add", "-f", "vercel.ts");
  assert.equal(erros().length, 1);
  fs.rmSync(path.join(dir, "vercel.ts"));
  assert.deepEqual(erros(), []);
  escreve(dir, "Vercel.js", "x\n");
  escreve(dir, "app/vercel.json", RUIM);
  assert.deepEqual(erros(), []);
});

test("link simbólico não conta, na pasta nem no commit", { skip: process.platform === "win32" }, () => {
  const { dir } = projeto();
  escreve(dir, "outro.json", RUIM);
  fs.symlinkSync("outro.json", path.join(dir, "vercel.json"));
  assert.equal(checkConfig(dir), null);
  g(dir, "add", "-A");
  g(dir, "commit", "-q", "-m", "link");
  assert.equal(checkConfig(dir, { ref: "refs/heads/deploy" }), null);
});

// ---------- credenciais ----------

test("credencial em arquivo novo, rastreado, com acento e criado pelo build: CREDENCIAL_NO_CODIGO, sem commit", async () => {
  const p = projeto({ env: "REVALIDATE_SECRET=0123456789abcdef0123\n" });
  escreve(p.dir, "app.txt", "0123456789abcdef0123\n");
  escreve(p.dir, "lib/ação nova.ts", `const k = "${API_KEY}";\n`);
  const antes = p.estado();
  const r = await roda(p.dir, { args: ["--build"], deps: { build: () => escreve(p.dir, "gerado.js", `x("${SENHA}")\n`) } });
  assert.equal(r.erro?.code, "CREDENCIAL_NO_CODIGO");
  for (const re of [/app\.txt: REVALIDATE_SECRET/, /lib\/ação nova\.ts: UNBOX_PARTNER_API_KEY/, /gerado\.js: UNBOX_PASS/]) assert.match(r.erro.message, re);
  assert.ok(!r.stdout.includes("0123456789abcdef0123"));
  assert.deepEqual(p.estado(), antes);
});

test("api key de outra loja bloqueia; .env.local sem .gitignore também", () => {
  const { dir } = projeto();
  const env = { UNBOX_PASS: SENHA, UNBOX_PARTNER_API_KEY: API_KEY };
  assert.deepEqual(checkCredentials(dir, env), { bloqueia: [], avisa: [] });
  escreve(dir, "x.ts", `"da2-${"z9".repeat(13)}"\n`);
  assert.deepEqual(checkCredentials(dir, env).bloqueia, [{ key: "UNBOX_PARTNER_API_KEY", files: ["x.ts"] }]);
  fs.rmSync(path.join(dir, "x.ts"));
  fs.rmSync(path.join(dir, ".gitignore"));
  assert.deepEqual(checkCredentials(dir, env).bloqueia, [
    { key: "UNBOX_PARTNER_API_KEY", files: [".env.local"] },
    { key: "UNBOX_PASS", files: [".env.local"] },
  ]);
});

test("rastreado e listado no .gitignore conta; apagado não; config de cor e de submódulo não atrapalha", () => {
  const { dir } = projeto();
  g(dir, "config", "color.ui", "always");
  g(dir, "config", "submodule.recurse", "true");
  escreve(dir, "chaves.txt", `${API_KEY}\n`);
  escreve(dir, ".gitignore", ".env*\nchaves.txt\n");
  assert.deepEqual(checkCredentials(dir, {}).bloqueia, []);
  g(dir, "add", "-f", "chaves.txt");
  assert.deepEqual(checkCredentials(dir, {}).bloqueia, [{ key: "UNBOX_PARTNER_API_KEY", files: ["chaves.txt"] }]);
  fs.rmSync(path.join(dir, "chaves.txt"));
  assert.deepEqual(checkCredentials(dir, {}).bloqueia, []);
});

test("senha comum: igual ao nome da loja só avisa; num campo de senha bloqueia", async () => {
  const p = projeto({ senha: "minhaloja" });
  for (const n of [1, 2, 3, 4]) escreve(p.dir, `a${n}.ts`, 'const slug = "minhaloja";\n');
  const r = await roda(p.dir);
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.match(r.stderr, /UNBOX_PASS aparece em a1\.ts, a2\.ts, a3\.ts e mais 1\./);

  for (const linha of ['password: "minhaloja"', "UNBOX_PASS=minhaloja", '"x-unbox-password": "minhaloja"', "const senha = 'minhaloja';"]) {
    escreve(p.dir, "b.ts", `${linha}\n`);
    assert.deepEqual(checkCredentials(p.dir, { UNBOX_PASS: "minhaloja" }).bloqueia, [{ key: "UNBOX_PASS", files: ["b.ts"] }], linha);
  }
});

test("cada segredo conferido: com 16 caracteres bloqueia, com 15 só avisa", () => {
  const { dir } = projeto();
  const v = "a.b*c(d$e\"f[g]hi";
  assert.equal(v.length, 16);
  escreve(dir, "x.ts", `'${v}'\n`);
  for (const key of ["UNBOX_WEBHOOK_SECRET", "REVALIDATE_SECRET", "CRON_SECRET", "META_CAPI_TOKEN", "PIPEDRIVE_API_TOKEN", "CRM_WEBHOOK_URL", "PREVIEW_WEBHOOK_URL"]) {
    const achado = [{ key, files: ["x.ts"] }];
    assert.deepEqual(checkCredentials(dir, { [key]: v }), { bloqueia: achado, avisa: [] }, key);
    assert.deepEqual(checkCredentials(dir, { [key]: v.slice(0, 15) }), { bloqueia: [], avisa: achado }, key);
  }
  assert.deepEqual(checkCredentials(dir, { SESSION_SECRET: v, PREVIEW_PASSWORD: v }), { bloqueia: [], avisa: [] });
});

test("UNBOX_WEBHOOK_SECRET com vários valores: cada um é procurado", () => {
  const { dir } = projeto();
  escreve(dir, "x.ts", '"segundo-0123456789"\n');
  const env = { UNBOX_WEBHOOK_SECRET: "primeiro-0123456789, segundo-0123456789," };
  assert.deepEqual(checkCredentials(dir, env), { bloqueia: [{ key: "UNBOX_WEBHOOK_SECRET", files: ["x.ts"] }], avisa: [] });
});

test("senha com caracteres especiais: achada crua, com o $ escapado do .env e em JSON", () => {
  const { dir } = projeto();
  for (const senha of ["Ab1.*[x](9$z", 'Ab1\\"cd$ef', "-Ab1çd`e'f"]) {
    for (const texto of [senha, senha.replaceAll("$", "\\$"), JSON.stringify(senha)]) {
      escreve(dir, "x.txt", `${texto}\n`);
      assert.deepEqual(checkCredentials(dir, { UNBOX_PASS: senha }).bloqueia, [{ key: "UNBOX_PASS", files: ["x.txt"] }], texto);
    }
  }
  // Fraca com metacaractere: casa só o texto exato, e não um valor maior que começa igual.
  const bloqueia = (texto) => { escreve(dir, "x.txt", `${texto}\n`); return checkCredentials(dir, { UNBOX_PASS: "a.*b(c" }).bloqueia.length; };
  assert.equal(bloqueia("senha=a.*b(c"), 1);
  assert.equal(bloqueia("senha=aXXb(c e a.*b(c"), 0);
  assert.equal(bloqueia("senha=a.*b(cde"), 0);
});

test("texto parecido com a api key, dentro de um maior, não conta", () => {
  const { dir } = projeto();
  escreve(dir, "x.txt", `abc${API_KEY}\n${API_KEY}0\n`);
  assert.deepEqual(checkCredentials(dir, {}).bloqueia, []);
});

test("credencial em commit feito à mão para o envio; já enviada e sem nada novo, não", async () => {
  const p = projeto();
  assert.equal((await roda(p.dir)).erro, undefined);
  escreve(p.dir, "x.ts", `"${API_KEY}"\n`);
  g(p.dir, "add", "-A");
  g(p.dir, "commit", "-q", "-m", "meu");
  assert.equal((await roda(p.dir)).erro?.code, "CREDENCIAL_NO_CODIGO");

  g(p.dir, "push", "-q", p.bare, "deploy");
  const r = await roda(p.dir);
  assert.equal(r.erro, undefined, r.erro?.message);
  assert.equal(JSON.parse(r.stdout).data.state, null);
});

test("arquivo novo é conferido mesmo com status.showUntrackedFiles=no", async () => {
  const p = projeto();
  assert.equal((await roda(p.dir)).erro, undefined);
  g(p.dir, "config", "status.showUntrackedFiles", "no");
  escreve(p.dir, "x.ts", `"${API_KEY}"\n`);
  assert.equal((await roda(p.dir)).erro?.code, "CREDENCIAL_NO_CODIGO");
});

test("arquivo que o git acha e o disco não tem vira aviso", () => {
  const { dir } = projeto();
  escreve(dir, "x.txt", "senha=minhaloja\n");
  g(dir, "add", "-A");
  g(dir, "commit", "-q", "-m", "x");
  g(dir, "update-index", "--assume-unchanged", "x.txt");
  fs.rmSync(path.join(dir, "x.txt"));
  assert.deepEqual(checkCredentials(dir, { UNBOX_PASS: "minhaloja" }), { bloqueia: [], avisa: [{ key: "UNBOX_PASS", files: ["x.txt"] }] });
});

test("loja recém-saída do create, com credenciais, passa sem erro nem aviso", () => {
  const { raiz } = sandbox();
  execFileSync(process.execPath, [path.join(PACKAGE_ROOT, "bin/unbox.js"), "create", "loja", "--yes", "--no-install"], { cwd: raiz, stdio: "ignore" });
  const dir = path.join(raiz, "loja");
  g(raiz, "init", "-q", "-b", "deploy", dir);
  const arquivo = path.join(dir, ".env.local");
  fs.writeFileSync(arquivo, fs.readFileSync(arquivo, "utf8").replace(/^UNBOX_PASS=.*$/m, `UNBOX_PASS=${SENHA}`).replace(/^UNBOX_PARTNER_API_KEY=.*$/m, `UNBOX_PARTNER_API_KEY=${API_KEY}`));
  const { env } = loadProjectEnv({ dir });
  assert.ok(env.UNBOX_PASS === SENHA && env.REVALIDATE_SECRET && env.SESSION_SECRET);
  assert.deepEqual(checkCredentials(dir, env), { bloqueia: [], avisa: [] });
  assert.equal(checkConfig(dir), null);
});

test("isStrongPassword", () => {
  for (const s of ["Loja@2026", "Senha-forte-1", "aB3aB3aB3"]) assert.equal(isStrongPassword(s), true, s);
  for (const s of ["minhaloja", "Minha Loja", "loja2026", "aB3$"]) assert.equal(isStrongPassword(s), false, s);
});

test("falha do git na busca é erro, nunca \"nada encontrado\"", () => {
  const { sb } = projeto();
  const fora = path.join(sb.raiz, "quebrado");
  escreve(fora, ".git", "gitdir: /nao/existe\n");
  assert.throws(() => checkCredentials(fora, {}), (e) => e.code === "GIT_FALHOU");
});
