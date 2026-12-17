// Máscara de telefone (template/lib/format.ts), usada na porta da prévia (/acesso) e no checkout.
// O preenchimento automático costuma mandar +55, e a máscara guardava só os 11 primeiros dígitos: o 55 ocupava o
// lugar do DDD e os dois últimos números se perdiam. Números daqui são inventados.
import { test as teste } from "node:test";
import assert from "node:assert/strict";

// o TS do template roda sem build só com o type stripping do Node (22.18+, 23.6+; o CI usa 24)
const semTS = !process.features.typescript && "este Node não roda .ts sem flag";
const { maskPhone } = semTS ? {} : await import(new URL("../template/lib/format.ts", import.meta.url).href);
const test = (nome, fn) => teste(nome, { skip: semTS }, fn);

// como o campo recebe cada tecla: a máscara roda sobre o que já estava mascarado mais o caractere novo
const digitar = (texto) => [...texto].reduce((valor, tecla) => maskPhone(valor + tecla), "");

test("colado ou preenchido pelo celular com +55, o número fica inteiro", () => {
  for (const s of ["+55 11 99999-8888", "+5511999998888", "5511999998888", "005511999998888", "+55 011 99999-8888"])
    assert.equal(maskPhone(s), "(11) 99999-8888", s);
  assert.equal(maskPhone("+55 11 3333-8888"), "(11) 3333-8888", "fixo");
  assert.equal(maskPhone("+55 91 99999-8888"), "(91) 99999-8888", "DDD que começa com 9");
  assert.equal(maskPhone("+55 91 3333-8888"), "(91) 3333-8888", "fixo com DDD que começa com 9");
});

test("o zero antes do DDD sai", () => {
  assert.equal(maskPhone("011999998888"), "(11) 99999-8888");
  assert.equal(digitar("011999998888"), "(11) 99999-8888");
});

test("digitado tecla por tecla", () => {
  assert.equal(digitar("11999998888"), "(11) 99999-8888");
  assert.equal(digitar("1133338888"), "(11) 3333-8888");
  assert.equal(digitar("+5511999998888"), "(11) 99999-8888");
  assert.equal(digitar("119"), "(11) 9");
  assert.equal(maskPhone(""), "");
});

test("55 também é DDD: o número de lá não perde o começo", () => {
  assert.equal(digitar("55999998888"), "(55) 99999-8888");
  assert.equal(digitar("5533338888"), "(55) 3333-8888");
  assert.equal(digitar("559999988889"), "(55) 99999-8888", "uma tecla a mais é ignorada, como antes");
  assert.equal(maskPhone("+55 55 99999-8888"), "(55) 99999-8888");
});
