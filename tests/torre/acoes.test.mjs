// Testes dos sons das cenas: node tests/acoes.test.mjs

import assert from 'node:assert/strict';

globalThis.location ??= { search: '' };
const {
  OLHOS, ROTOR, SIRENE, SOM, aguaEm, cicloDoRotor, jatoEm, noMundo, rotorEm, sireneEm, tomDaSirene,
} = await import('../../public/torre/acoes.js');
const { MARCAS: DA_BA11 } = await import('../../public/torre/descolagem.js');
const { MARCAS: DA_SALVADA } = await import('../../public/torre/patrulha.js');
const { QUEDA, aguaLargada, tempoDaPassagem } = await import('../../public/torre/missao.js');
const { T, vooEm } = await import('../../public/torre/recolha.js');
const { CENAS } = await import('../../public/torre/lugares.js');
const { DISTANCIA_CENA } = await import('../../public/torre/rumos.js');

let falhas = 0;
function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    falhas += 1;
    console.log(`FALHA ${nome}\n      ${erro.message.split('\n').join('\n      ')}`);
  }
}

teste('o centro de cada cena fica no sítio dela, a cerca de 112 m dos olhos', () => {
  for (const lugar of ['ba11', 'salvada', 'moura']) {
    const p = noMundo(lugar, [0, 0, 0]);
    const c = CENAS[lugar];
    assert.deepEqual(p.map((v) => +v.toFixed(9)), [c.x, c.y, c.z].map((v) => +v.toFixed(9)));
    assert.ok(Math.abs(Math.hypot(p[0], p[2]) - DISTANCIA_CENA) < 0.5, lugar);
  }
  // A cena roda -rumo: o seu +z aponta para a torre (fica mais perto dos olhos).
  const perto = noMundo('ba11', [0, 0, 10]);
  assert.ok(Math.hypot(perto[0] - OLHOS[0], perto[2] - OLHOS[2]) < DISTANCIA_CENA - 9);
});

teste('BA11: ralenti até acelerar, depois a descolagem afasta-se e perde os agudos', () => {
  for (const s of [0, 3, 6, DA_BA11.acelera]) assert.equal(jatoEm(s).potencia, 0, `ralenti aos ${s} s`);
  assert.equal(jatoEm(DA_BA11.acelera + 1).potencia, 1);
  assert.ok(jatoEm(DA_BA11.acelera + 1).nivel > 2 * jatoEm(DA_BA11.espera).nivel, 'acelera mais forte');
  let antes = { nivel: Infinity, brilho: Infinity };
  for (let s = DA_BA11.descolagem; s <= DA_BA11.fim + 6; s += 0.25) {
    const j = jatoEm(s);
    assert.ok(j.brilho <= antes.brilho + 1e-12 && j.nivel <= antes.nivel * 1.02, `aos ${s} s`);
    antes = j;
  }
  assert.ok(antes.nivel < 0.15 && antes.brilho < 0.2, 'longe');
  assert.ok(jatoEm(0).pan < -0.4 && jatoEm(DA_BA11.fim).pan > 0.4, 'da esquerda para a direita');
});

teste('Salvada: a sirene liga com as luzes, alterna dois tons e desce de tom a afastar-se', () => {
  assert.equal(sireneEm(DA_SALVADA.luzes - 0.01).ligada, false);
  assert.equal(sireneEm(DA_SALVADA.luzes).ligada, true);
  // A meio de cada tom, longe das fronteiras (arredondamentos).
  for (let k = 0; k < 6; k += 1) assert.equal(tomDaSirene(DA_SALVADA.luzes + (k + 0.5) * SIRENE.meio), k % 2);
  // A sair pela direita, afasta-se cada vez mais depressa dos olhos: o tom desce.
  let antes = Infinity;
  for (let s = 8; s <= 18; s += 0.5) {
    const { cents } = sireneEm(s);
    assert.ok(cents < 0 && cents <= antes + 0.5, `aos ${s} s: ${cents.toFixed(1)} cents`);
    antes = cents;
  }
  assert.ok(antes < -30 && antes > -60, `no fim: ${antes.toFixed(1)} cents`);
  // Doppler: f' = f × c / (c + v), com v positivo a afastar-se.
  assert.ok(Math.abs(1200 * Math.log2(SOM / (SOM + 14)) + 69) < 1, '14 m/s a afastar: −69 cents');
  assert.ok(sireneEm(DA_SALVADA.fim + 6).nivel < 0.2 * sireneEm(DA_SALVADA.fim).nivel, 'baixa fora de vista');
});

teste('Moura: o rotor ouve-se antes de se ver, fica a meio entre voltas e cala-se no fim', () => {
  assert.equal(rotorEm(0).nivel, 0, 'no início ainda está longe');
  const chegada = -tempoDaPassagem(0);
  assert.equal(vooEm(chegada - 1).visivel, false);
  assert.ok(rotorEm(chegada - 1).nivel > 0.3, 'ouve-se a chegar');
  assert.ok(rotorEm(chegada + 4).nivel > 0.9, 'a passar');
  assert.ok(rotorEm(40).nivel > 0.9, 'pousado, com o rotor a rodar');
  assert.ok(rotorEm(T.fim + 4).nivel < 0.05, 'já partiu');
  assert.ok(rotorEm(chegada + 3).pan > rotorEm(chegada + 8).pan, 'da direita para a esquerda');
});

teste('Moura: a água ouve-se ao cair e no impacto, QUEDA s depois', () => {
  for (let s = 0; s < 30; s += 0.1) {
    const tau = tempoDaPassagem(s);
    const { queda, impacto } = aguaEm(s);
    assert.equal(queda, aguaLargada(tau));
    assert.equal(impacto, aguaLargada(tau - QUEDA));
  }
  assert.ok(Math.max(...Array.from({ length: 300 }, (_, i) => aguaEm(i / 10).queda)) === 1);
});

teste('o rotor repete-se sem emenda, sem saturar', () => {
  const taxa = 22050;
  const c = cicloDoRotor(taxa);
  assert.equal(c.length, taxa);
  assert.ok(Number.isInteger(ROTOR.batidas) && Number.isInteger(ROTOR.turbina));
  let dentro = 0;
  let pico = 0;
  for (let i = 1; i < c.length; i += 1) {
    dentro = Math.max(dentro, Math.abs(c[i] - c[i - 1]));
    pico = Math.max(pico, Math.abs(c[i]));
  }
  assert.ok(Math.abs(c[0] - c[c.length - 1]) <= dentro, 'emenda');
  assert.ok(pico < 1, `pico ${pico}`);
});

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exitCode = 1;
}
