// Testes do relógio do movimento contínuo: node tests/movimento.test.mjs
// Não precisam de browser. O ciclo do ruído do fumo, que é calculado na GPU,
// verifica-se em imagens.

import assert from 'node:assert/strict';
import { CICLO, Relogio, deslocamentoEm, faseEm, ondaEm, anguloEm } from '../../public/torre/movimento.js';

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}
      ${erro.message}`);
  }
}

const perto = (a, b, margem = 1e-6) => assert.ok(Math.abs(a - b) <= margem, `${a} e ${b}`);

teste('a fase fica sempre entre 0 e 1', () => {
  for (const s of [0, 0.5, CICLO - 1e-9, CICLO, 12345.678, 1e7, -3]) {
    const fase = faseEm(s);
    assert.ok(fase >= 0 && fase < 1, `${s}: ${fase}`);
  }
});

teste('a fase repete-se ao fim de um ciclo, mesmo depois de horas', () => {
  for (const s of [0, 1.25, 33.3]) perto(faseEm(s), faseEm(s + CICLO * 1000));
});

teste('rotores e chamas não dão um salto ao recomeçar o ciclo', () => {
  const passo = 1e-5;
  const antes = faseEm(CICLO - passo);
  const depois = faseEm(CICLO + passo);
  for (const voltas of [1, 96, 240, 400]) {
    const limite = (2 * passo * voltas * 2 * Math.PI) / CICLO + 1e-9;
    for (const f of [Math.sin, Math.cos]) {
      perto(f(anguloEm(antes, voltas)), f(anguloEm(depois, voltas)), limite);
    }
    perto(ondaEm(antes, voltas, 2.1), ondaEm(depois, voltas, 2.1), limite);
  }
});

teste('um número de voltas que não é inteiro é recusado', () => {
  assert.throws(() => anguloEm(0.5, 1.5), RangeError);
  assert.throws(() => ondaEm(0.5, 1.5), RangeError);
});

teste('o deslocamento das texturas fica entre 0 e 1 e fecha no fim do ciclo', () => {
  for (const voltas of [1, 3, 80]) {
    assert.equal(deslocamentoEm(0, voltas), 0);
    for (const fase of [0.001, 0.37, 0.99999]) {
      const d = deslocamentoEm(fase, voltas);
      assert.ok(d >= 0 && d < 1);
    }
    // Numa textura que se repete, 0,9999 e 0 são vizinhos.
    const fim = deslocamentoEm(1 - 1e-7, voltas);
    assert.ok(Math.min(fim, 1 - fim) < 1e-4, `${voltas} voltas: ${fim}`);
  }
  assert.throws(() => deslocamentoEm(0.5, 2.5), RangeError);
});

teste('o relógio avança com o tempo', () => {
  const relogio = new Relogio();
  for (let i = 0; i < 60; i += 1) relogio.avancar(1 / 60);
  perto(relogio.instante(), 1);
});

teste('parado: mostra sempre o instante dos testes e depois continua de onde estava', () => {
  const relogio = new Relogio();
  relogio.avancar(0.05);
  relogio.avancar(5, { parado: true });
  perto(relogio.instante(true), 0);
  perto(relogio.instante(), 0.05);
});

teste('instante escolhido: vale com e sem pausa, e null volta ao relógio', () => {
  const relogio = new Relogio();
  relogio.avancar(0.05);
  relogio.escolher(12);
  relogio.avancar(0.05);
  perto(relogio.instante(), 12);
  perto(relogio.instante(true), 12);
  relogio.escolher(null);
  perto(relogio.instante(), 0.05);
  assert.throws(() => relogio.escolher(NaN), RangeError);
  assert.throws(() => relogio.escolher('2'), RangeError);
});

teste('movimento reduzido: o relógio não avança', () => {
  const relogio = new Relogio();
  relogio.avancar(0.05, { reduzido: true });
  perto(relogio.instante(), 0);
});
