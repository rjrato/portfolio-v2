// Testes da missão em Moura (passagens do helicóptero e água): node tests/missao.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import { calcularLentes } from '../../public/torre/binoculos.js';
import { COMBATE } from '../../public/torre/equipa.js';
import {
  HELICOPTERO, PASSAGEM, QUEDA, RETRATO, aguaLargada, frenteDoFogo, gotaEm, helicopteroEm,
  tempoDaPassagem, valvulaEm,
} from '../../public/torre/missao.js';
import { RETRATOS, Relogio } from '../../public/torre/movimento.js';

const RAD = Math.PI / 180;
const DISTANCIA = 110.5; // da câmara, já do lado de fora da janela, até à cena
const PASSO = 0.01;

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

// Instante da missão em que a passagem vai em "tau" segundos.
const missaoEm = (tau) => tau - tempoDaPassagem(0);
const tempos = Array.from({ length: PASSAGEM / PASSO }, (_, i) => i * PASSO);

// Metade da largura vista pelas duas lentes, em metros à distância da cena. O
// rato desvia a vista como em main.js. Os ecrãs largos têm todos a mesma vista.
function meiaVista(zoom, rato, altura = 4.6) {
  const { campo, separacao, raioFinal } = calcularLentes({ binoculos: 1, zoom }, 1718, 1276);
  const tan = Math.tan((campo / 2) * RAD);
  const raio = tan * DISTANCIA;
  const acima = altura - 4.6;
  const meiaCorda = Math.sqrt(Math.max(0, raio ** 2 - acima ** 2));
  const desvio = Math.tan(rato * 20 * (campo / 50 / 2) * RAD) * DISTANCIA;
  return (separacao / raioFinal) * raio + meiaCorda + desvio;
}
// Pontas do helicóptero, incluindo o rotor e a cauda. Voa para a esquerda.
const dentro = (x, meia) =>
  x + HELICOPTERO.tras > -meia && x - HELICOPTERO.frente < meia;

teste('a passagem dura 10 s, com cerca de 6,5 em cena no fim do zoom', () => {
  assert.equal(PASSAGEM, 10);
  const emCena = tempos.filter((tau) => {
    const h = helicopteroEm(missaoEm(tau));
    return dentro(h.x, meiaVista(1, 0, h.y));
  }).length * PASSO;
  assert.ok(Math.abs(emCena - 6.5) < 0.25, `${emCena.toFixed(2)} s em cena`);
});

teste('vai sempre da direita para a esquerda, sem parar nem dar saltos', () => {
  for (const tau of tempos.slice(1)) {
    const a = helicopteroEm(missaoEm(tau - PASSO));
    const b = helicopteroEm(missaoEm(tau));
    const velocidade = (a.x - b.x) / PASSO;
    assert.ok(velocidade >= 0 && velocidade < 45, `${tau.toFixed(2)} s: ${velocidade.toFixed(1)} m/s`);
    if (dentro(b.x, meiaVista(1, 0, b.y))) assert.ok(velocidade > 2.5, `${tau.toFixed(2)} s: ${velocidade.toFixed(1)} m/s`);
    assert.ok(Math.hypot(b.y - a.y, b.z - a.z) < 0.1);
  }
});

teste('abranda a meio e acelera depois de a água acabar', () => {
  const velocidade = (tau) =>
    (helicopteroEm(missaoEm(tau - 0.05)).x - helicopteroEm(missaoEm(tau + 0.05)).x) / 0.1;
  const comAgua = tempos.filter((tau) => aguaLargada(tau) > 0.5);
  const fim = comAgua.at(-1);
  const lenta = Math.min(...comAgua.map(velocidade));
  assert.ok(velocidade(1.8) > lenta * 1.3, 'não abranda ao entrar');
  assert.ok(velocidade(8.2) > lenta * 1.5, 'não acelera ao sair');
  for (let tau = fim; tau < 9; tau += 0.1) {
    assert.ok(velocidade(tau + 0.1) >= velocidade(tau) - 1e-6, `${tau.toFixed(1)} s: abranda depois da água`);
  }
});

teste('começa e acaba fora da vista, em todo o zoom e com o rato no limite, e não se repete', () => {
  const antes = helicopteroEm(missaoEm(0));
  const depois = helicopteroEm(missaoEm(PASSAGEM));
  assert.ok(antes.x > depois.x + 50);
  for (let zoom = 0; zoom <= 1; zoom += 0.05) {
    const meia = meiaVista(zoom, 1);
    assert.ok(!dentro(antes.x, meia), `antes, com zoom ${zoom.toFixed(2)}`);
    assert.ok(!dentro(depois.x, meia), `depois, com zoom ${zoom.toFixed(2)}`);
  }
  for (let s = 0; s < 120; s += 0.1) {
    const tau = tempoDaPassagem(s);
    assert.equal(helicopteroEm(s).visivel, tau > 0 && tau < PASSAGEM, `${s.toFixed(1)} s`);
    if (tau < 0 || tau > PASSAGEM) assert.equal(aguaLargada(tau), 0);
  }
});

// O modelo é desenhado com estes ângulos, no seu referencial, em que +X é o
// nariz. Repetem-se aqui as mesmas rotações, para ver o resultado na cena.
teste('o nariz aponta para onde voa e desce ao acelerar, e o balde fica para trás', () => {
  const rumo = HELICOPTERO.rumo * RAD;
  assert.ok(Math.cos(rumo) < -0.9, 'o nariz não aponta para a esquerda');
  // O lado esquerdo do helicóptero (-Z no modelo), onde está o cesto, fica para a torre (+Z).
  assert.ok(-Math.cos(rumo) > 0.9, 'o cesto não está do lado da torre');
  for (const tau of tempos) {
    const { x, y, inclinacao, balanco } = helicopteroEm(missaoEm(tau));
    const valvula = valvulaEm(tau);
    assert.ok(valvula.x > x - 0.6 && valvula.y < y - 2, `${tau.toFixed(2)} s`);
    if (tau > 8 && tau < 9.3) {
      assert.ok(Math.sin(inclinacao) < -0.05, `${tau.toFixed(2)} s: o nariz não desce`);
      assert.ok(balanco < 0 && valvula.x > x, `${tau.toFixed(2)} s: o balde vai à frente`);
    }
  }
});

teste('a água só sai em cena, e na imagem parada já está a sair', () => {
  for (const tau of tempos) {
    if (aguaLargada(tau) > 0) {
      const { x } = valvulaEm(tau);
      assert.ok(Math.abs(x) < 13.5, `${tau.toFixed(2)} s: x = ${x.toFixed(1)}`);
    }
  }
  assert.equal(aguaLargada(tempoDaPassagem(RETRATO)), 1);
  const { x, y } = helicopteroEm(RETRATO);
  assert.ok(dentro(x, meiaVista(1, 0, y)) && Math.abs(x) < 6, `x = ${x}`);
});

teste('a última água chega ao chão quando a equipa para', () => {
  const ultima = tempos.filter((tau) => aguaLargada(tau) > 0.05).at(-1);
  const instante = missaoEm(ultima) + QUEDA;
  assert.ok(Math.abs(instante - COMBATE) < 0.6, `${instante.toFixed(2)} s`);
});

teste('a água começa na válvula, cai sempre e chega ao chão perto do fogo', () => {
  for (let tau = 2.8; tau < 6.5; tau += 0.1) {
    const valvula = valvulaEm(tau);
    const inicio = gotaEm(tau, 0);
    assert.ok(Math.hypot(inicio.x - valvula.x, inicio.y - valvula.y, inicio.z - valvula.z) < 1e-9);
    let anterior = inicio.y;
    for (let k = 1; k <= 20; k += 1) {
      const { y } = gotaEm(tau, (QUEDA * k) / 20);
      assert.ok(y < anterior);
      anterior = y;
    }
    const fim = gotaEm(tau, QUEDA);
    assert.ok(Math.abs(fim.y) < 0.5, `chega a ${fim.y.toFixed(2)} m do chão`);
    assert.ok(Math.abs(fim.z - frenteDoFogo(fim.x)) < 1.6, `cai a ${(fim.z - frenteDoFogo(fim.x)).toFixed(2)} m do fogo`);
  }
});

teste('relógio da missão: começa em 0 ao entrar e recomeça ao voltar a entrar', () => {
  const relogio = new Relogio();
  relogio.avancar(5);
  assert.equal(relogio.missao(null), 0);
  assert.equal(relogio.missao('moura'), 0);
  relogio.avancar(2);
  assert.equal(relogio.missao('moura'), 2);
  relogio.avancar(1);
  assert.equal(relogio.missao(null), 0);
  relogio.avancar(1);
  assert.equal(relogio.missao('moura'), 0);
  relogio.avancar(0.5);
  assert.equal(relogio.missao('moura'), 0.5);
});

teste('relógio da missão nas três cenas: recomeça ao mudar de cena, e a galeria não tem relógio', () => {
  const relogio = new Relogio();
  assert.equal(relogio.missao('ba11'), 0);
  relogio.avancar(4);
  assert.equal(relogio.missao('ba11'), 4);
  assert.equal(relogio.missao('salvada'), 0); // mesmo sem passar por null
  relogio.avancar(1);
  assert.equal(relogio.missao('salvada'), 1);
  assert.equal(relogio.missao('portefolio'), 0);
  relogio.avancar(1);
  assert.equal(relogio.missao('salvada'), 0);
});

teste('relógio da missão nos testes: parado, usa o retrato de cada cena, ou o escolhido', () => {
  const relogio = new Relogio();
  relogio.missao('moura');
  relogio.avancar(3);
  assert.equal(relogio.missao('moura', true), RETRATO);
  for (const [lugar, retrato] of Object.entries(RETRATOS)) assert.equal(relogio.missao(lugar, true), retrato);
  assert.equal(RETRATOS.moura, RETRATO);
  relogio.escolher(42);
  for (const lugar of ['moura', 'ba11', 'salvada', null]) {
    assert.equal(relogio.missao(lugar, true), 42);
    assert.equal(relogio.missao(lugar), 42);
  }
  relogio.escolher(null);
  assert.equal(relogio.missao('moura'), 3); // continua de onde estava
});
