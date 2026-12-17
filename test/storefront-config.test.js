// A cópia da regra de configuração do deploy (src/storefront-config.js) e o template, que nasce dentro dela.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { configErrors, isKnownRule, ruleHash, ruleScript } from "../src/storefront-config.js";
import { TEMPLATE_DIR } from "../src/paths.js";
import { CASOS, rodaPasso } from "./helpers/storefront-config-cases.mjs";

const WORKFLOW = fs.readFileSync(new URL("./fixtures/deploy.yml", import.meta.url), "utf8");

for (const [descricao, entrada, esperado] of CASOS) {
  test(`configuração: ${descricao}`, () => {
    const erros = configErrors(entrada);
    assert.equal(erros.length, esperado.length, erros.join("\n"));
    esperado.forEach((inicio, i) => assert.ok(erros[i].startsWith(inicio), `${erros[i]} não começa com ${inicio}`));
    assert.deepEqual(rodaPasso(ruleScript(WORKFLOW), entrada), { status: erros.length ? 1 : 0, erros }, "o passo do workflow responde diferente");
  });
}

test("isKnownRule: reconhece o workflow com esta regra, e só ele", () => {
  assert.equal(isKnownRule(WORKFLOW), true);
  assert.equal(isKnownRule(WORKFLOW.replace('"crons"', '"crons","images"')), false);
});

const passo = (script) => `steps:\n      - name: Verificar configuração\n        run: |\n          node -e '\n${script}\n          '\n\n      - name: Outro\n        run: |\n          node -e '\n          outro\n          '\n`;

test("ruleScript: só o script do passo de conferência, com CRLF ou não; sem o passo, undefined", () => {
  assert.equal(ruleScript(passo("            a();\n            b();")), "            a();\n            b();");
  assert.equal(ruleScript(passo("            a();").replace(/\n/g, "\r\n")), "            a();");
  assert.equal(ruleScript("on: push\n"), undefined);
  assert.equal(ruleScript(undefined), undefined);
  assert.notEqual(ruleHash("a"), ruleHash("a "));
  assert.equal(isKnownRule(passo("            outra regra")), false);
  assert.equal(isKnownRule("on: push\n"), false);
});

test("o template passa na regra do deploy", () => {
  const ler = (f) => (fs.existsSync(path.join(TEMPLATE_DIR, f)) ? fs.readFileSync(path.join(TEMPLATE_DIR, f), "utf8") : undefined);
  const packageJson = ler("package.json");
  assert.deepEqual(
    configErrors({ files: fs.readdirSync(TEMPLATE_DIR), vercelJson: ler("vercel.json"), packageJson }),
    [],
    "O deploy da Unbox recusaria toda loja nova. Para mudar o formato, mude antes a regra no Core (plugin custom-storefront) " +
      "e atualize o workflow das lojas; só depois o template. Ver LEIA-ME-FONTE.md, \"A regra de configuração do deploy\".",
  );
  for (const [, script] of JSON.parse(packageJson).scripts.prebuild.matchAll(/node (\S+)/g)) {
    assert.ok(fs.existsSync(path.join(TEMPLATE_DIR, script)), `o prebuild chama ${script}, que não existe no template`);
  }
});
