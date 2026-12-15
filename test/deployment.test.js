// A espera do deploy (src/deployment.js), com API falsa e relógio injetado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { waitDeployment } from "../src/deployment.js";

const SHA = "b".repeat(40);

/** `leituras`: deployments ou Errors, um por consulta (repete o último). */
function roda(leituras) {
  let i = 0;
  let t = 0;
  const api = {
    async request() {
      const r = leituras[Math.min(i++, leituras.length - 1)];
      if (r instanceof Error) throw r;
      return { customStorefrontDeployment: r };
    },
  };
  const p = waitDeployment({ api, commitSha: SHA, out: { progress() {} }, sleep: async (ms) => { t += ms; }, now: () => t });
  return { p, leituras: () => i, tempo: () => t };
}

test("limite de chamadas da api key: as leituras bloqueadas não esgotam as tentativas", async () => {
  const bloqueio = () => Object.assign(new Error("bloqueada"), { code: "UNBOX_RATE_LIMITED" });
  const r = roda([...Array.from({ length: 8 }, bloqueio), { commitSha: SHA, state: "SUCCESS", url: "https://x" }]);
  const fim = await r.p;
  assert.equal(fim.state, "SUCCESS");
  assert.equal(r.leituras(), 9);
});

test("leituras falhando por rede seguidas: desiste dizendo que o deploy segue", async () => {
  const r = roda([Object.assign(new Error("caiu"), { code: "NETWORK" })]);
  await assert.rejects(r.p, (e) => e.code === "NETWORK" && /segue na Unbox/.test(e.message));
  assert.equal(r.leituras(), 6);
});
