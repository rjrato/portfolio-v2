// Testes da descolagem do Alpha Jet na BA11: node tests/descolagem.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import { calcularLentes } from '../../public/torre/binoculos.js';
import { ALPHA_JET, EDIFICIOS, MARCAS, PISTA, RETRATO, aviaoEm } from '../../public/torre/descolagem.js';
import { ZOOM_FINAL } from '../../public/torre/percurso.js';

const ZOOM = ZOOM_FINAL.ba11; // o fim da aproximação, na BA11

const RAD = Math.PI / 180;
const DISTANCIA = 110.5; // da câmara, já do lado de fora da janela, até à cena
const PASSO = 0.01;
const tempos = Array.from({ length: Math.round((MARCAS.fim + 2) / PASSO) }, (_, i) => i * PASSO);

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

// Metade da largura vista pelas duas lentes, à distância da cena (como em
// missao.test.mjs). Com zoom 0 é por excesso, porque o centro fica mais alto.
function meiaVista(zoom, rato) {
  const { campo, separacao, raioFinal } = calcularLentes({ binoculos: 1, zoom }, 1718, 1276);
  const raio = Math.tan((campo / 2) * RAD) * DISTANCIA;
  const desvio = Math.tan(rato * 20 * (campo / 50 / 2) * RAD) * DISTANCIA;
  return (separacao / raioFinal) * raio + raio + desvio;
}
const nariz = (a) => a.x + ALPHA_JET.frente * Math.cos(a.inclinacao);
const cauda = (a) => a.x - ALPHA_JET.tras * Math.cos(a.inclinacao);
const algumaParteDentro = (a, meia) => cauda(a) < meia && nariz(a) > -meia;
const todoDentro = (a, meia) => cauda(a) > -meia && nariz(a) < meia;

teste('começa e acaba fora da vista, em todo o zoom e com o rato no limite', () => {
  for (let zoom = 0; zoom <= 1; zoom += 0.05) {
    const meia = meiaVista(zoom, 1);
    assert.ok(!algumaParteDentro(aviaoEm(0), meia), `no início, com zoom ${zoom.toFixed(2)}`);
    assert.ok(!algumaParteDentro(aviaoEm(MARCAS.fim - PASSO), meia), `no fim, com zoom ${zoom.toFixed(2)}`);
  }
  for (const s of tempos) assert.equal(aviaoEm(s).visivel, s < MARCAS.fim, `${s.toFixed(2)} s`);
});

teste('entra pela esquerda perto do instante marcado, e não antes', () => {
  const meia = meiaVista(0, 0);
  const entrada = tempos.find((s) => nariz(aviaoEm(s)) > -meia);
  assert.ok(entrada > 0 && Math.abs(entrada - MARCAS.entra) < 0.1, `entra aos ${entrada} s`);
  assert.ok(aviaoEm(0).x < aviaoEm(PASSO).x, 'no início, já vem a rolar');
});

teste('pára 3 s no ponto de espera, todo à vista no fim do zoom, e só depois acelera', () => {
  const espera = aviaoEm(MARCAS.espera);
  assert.ok(MARCAS.acelera - MARCAS.espera >= 3);
  for (let s = MARCAS.espera; s <= MARCAS.acelera; s += PASSO) {
    assert.ok(Math.abs(aviaoEm(s).x - espera.x) < 1e-9, `${s.toFixed(2)} s: não está parado`);
    assert.ok(aviaoEm(s).motor < 0.3, `${s.toFixed(2)} s: o motor acelerou antes de tempo`);
  }
  assert.ok(todoDentro(espera, meiaVista(ZOOM, 0)), 'o ponto de espera não se vê todo no fim do zoom');
  assert.ok(aviaoEm(MARCAS.acelera + 1).motor > 0.99);
});

teste('nunca recua, e a velocidade muda sem saltos', () => {
  let antes = (aviaoEm(PASSO).x - aviaoEm(0).x) / PASSO;
  for (const s of tempos.filter((s) => s > 0 && s < MARCAS.fim)) {
    const v = (aviaoEm(s).x - aviaoEm(s - PASSO).x) / PASSO;
    assert.ok(v >= -1e-9, `${s.toFixed(2)} s: recua`);
    assert.ok(Math.abs(v - antes) < 0.15, `${s.toFixed(2)} s: a velocidade salta de ${antes.toFixed(2)} para ${v.toFixed(2)}`);
    antes = v;
  }
});

teste('o retrato está a meio da corrida, todo à vista no fim do zoom e com o motor no máximo', () => {
  const a = aviaoEm(RETRATO);
  assert.ok(RETRATO > MARCAS.acelera && RETRATO < MARCAS.rotacao);
  assert.ok(todoDentro(a, meiaVista(ZOOM, 0)));
  assert.ok(a.motor > 0.99 && a.y === 0);
});

teste('na rotação, o nariz sobe antes de as rodas de trás largarem a pista, e a cauda não toca no chão', () => {
  for (const s of tempos) {
    const a = aviaoEm(s);
    if (s < MARCAS.descolagem) assert.equal(a.y, 0, `${s.toFixed(2)} s: as rodas de trás largaram cedo`);
    if (s < MARCAS.rotacao) assert.equal(a.inclinacao, 0, `${s.toFixed(2)} s: o nariz subiu cedo`);
    const alturaDaCauda = a.y - ALPHA_JET.tras * Math.sin(a.inclinacao) + ALPHA_JET.cauda * Math.cos(a.inclinacao);
    assert.ok(alturaDaCauda > 0.1, `${s.toFixed(2)} s: a cauda fica a ${alturaDaCauda.toFixed(2)} m`);
  }
  const naDescolagem = aviaoEm(MARCAS.descolagem);
  assert.ok(naDescolagem.inclinacao * ALPHA_JET.eixos > 0.3, 'a roda do nariz não está no ar na descolagem');
  assert.ok(aviaoEm(MARCAS.descolagem + 0.2).y > 0);
});

teste('depois de descolar, sobe sempre com o nariz acima do caminho', () => {
  for (const s of tempos.filter((s) => s > MARCAS.descolagem + 0.1 && s < MARCAS.fim - 0.1)) {
    const [a, b] = [aviaoEm(s - 0.05), aviaoEm(s + 0.05)];
    const caminho = Math.atan2(b.y - a.y, b.x - a.x);
    assert.ok(b.y > a.y, `${s.toFixed(2)} s: desce`);
    assert.ok(aviaoEm(s).inclinacao >= caminho, `${s.toFixed(2)} s: o nariz fica abaixo do caminho`);
  }
});

teste('a rotação e a descolagem veem-se no fim do zoom', () => {
  const meia = meiaVista(ZOOM, 0);
  for (const s of [MARCAS.rotacao, MARCAS.descolagem]) assert.ok(todoDentro(aviaoEm(s), meia), `${s} s`);
});

teste('as rodas giram com a distância rolada, só enquanto tocam o chão', () => {
  for (const s of tempos.slice(1)) {
    const [a, b] = [aviaoEm(s - PASSO), aviaoEm(s)];
    const rolou = b.x - a.x;
    const tras = (b.rodas.tras - a.rodas.tras) * ALPHA_JET.rodaTras;
    const nariz = (b.rodas.nariz - a.rodas.nariz) * ALPHA_JET.rodaNariz;
    assert.ok(Math.abs(tras - (a.y === 0 ? rolou : 0)) < 1e-6 || (a.y === 0) !== (b.y === 0), `${s.toFixed(2)} s: rodas de trás`);
    if (b.inclinacao === 0) assert.ok(Math.abs(nariz - rolou) < 1e-6, `${s.toFixed(2)} s: roda do nariz`);
    if (a.inclinacao > 0) assert.equal(nariz, 0, `${s.toFixed(2)} s: a roda do nariz gira no ar`);
  }
});

teste('as asas e a cauda nunca tocam nos edifícios', () => {
  const meiaAsa = ALPHA_JET.envergadura / 2;
  for (const s of tempos) {
    const a = aviaoEm(s);
    for (const [nome, e] of Object.entries(EDIFICIOS)) {
      const emX = nariz(a) > e.x - e.l / 2 && cauda(a) < e.x + e.l / 2;
      const emZ = PISTA.z - meiaAsa < e.z + e.p / 2 + 0.3 && PISTA.z + meiaAsa > e.z - e.p / 2 - 0.3;
      assert.ok(!(emX && emZ), `${s.toFixed(2)} s: toca em ${nome}`);
    }
  }
});
