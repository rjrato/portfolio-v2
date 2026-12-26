// Testes da patrulha na Salvada: node tests/patrulha.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import { calcularLentes } from '../../public/torre/binoculos.js';
import {
  CASAS, MARCAS, PATROL, POSTO, RETRATO, RUA, TORRE_SINEIRA, VIRAGEM_MAXIMA, alturaDaRua, luzesEm, viaturaEm,
} from '../../public/torre/patrulha.js';
import { CENAS, RUMOS } from '../../public/torre/lugares.js';
import { ZOOM_FINAL } from '../../public/torre/percurso.js';
import { alturaTerreno } from '../../public/torre/terreno.js';

const ZOOM = ZOOM_FINAL.salvada; // o fim da aproximação, na Salvada

const RAD = Math.PI / 180;
const DISTANCIA = 110.5; // da câmara, já do lado de fora da janela, até à cena
const PASSO = 0.01;
const tempos = Array.from({ length: Math.round(MARCAS.fim / PASSO) }, (_, i) => i * PASSO);

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

// Metade da largura vista pelas duas lentes, à distância da cena (como em missao.test.mjs).
function meiaVista(zoom, rato) {
  const { campo, separacao, raioFinal } = calcularLentes({ binoculos: 1, zoom }, 1718, 1276);
  const raio = Math.tan((campo / 2) * RAD) * DISTANCIA;
  const desvio = Math.tan(rato * 20 * (campo / 50 / 2) * RAD) * DISTANCIA;
  return (separacao / raioFinal) * raio + raio + desvio;
}

// Cantos da carroçaria, vista de cima.
function cantos({ x, z, rumo }) {
  const f = [Math.sin(rumo), Math.cos(rumo)];
  const l = [Math.cos(rumo), -Math.sin(rumo)];
  const meia = PATROL.largura / 2;
  return [[-PATROL.tras, -meia], [-PATROL.tras, meia], [PATROL.eixos + PATROL.frente, meia], [PATROL.eixos + PATROL.frente, -meia]]
    .map(([a, b]) => [x + f[0] * a + l[0] * b, z + f[1] * a + l[1] * b]);
}
const retangulo = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const planta = ({ x, z, l, p }, beiral = 0) =>
  retangulo(x - l / 2 - beiral, x + l / 2 + beiral, z - p / 2 - beiral, z + p / 2 + beiral);

// Teorema do eixo separador, para dois polígonos convexos.
function tocam(a, b) {
  for (const poligono of [a, b]) {
    for (let i = 0; i < poligono.length; i += 1) {
      const [p, q] = [poligono[i], poligono[(i + 1) % poligono.length]];
      const eixo = [q[1] - p[1], p[0] - q[0]];
      const projetar = (pol) => pol.map(([x, z]) => x * eixo[0] + z * eixo[1]);
      const [pa, pb] = [projetar(a), projetar(b)];
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}

// O posto, sem a garagem: as paredes dos lados e a do fundo.
const { garagem } = POSTO;
const [fundo, frente] = [POSTO.z - POSTO.p / 2, POSTO.z + POSTO.p / 2];
const PAREDES_DO_POSTO = [
  retangulo(POSTO.x - POSTO.l / 2, garagem.x - garagem.l / 2, fundo, frente),
  retangulo(garagem.x + garagem.l / 2, POSTO.x + POSTO.l / 2, fundo, frente),
  retangulo(garagem.x - garagem.l / 2, garagem.x + garagem.l / 2, fundo, fundo + 0.2),
];
const OBSTACULOS = [
  ...CASAS.map((c, i) => [`casa ${i}`, planta(c, 0.2)]),
  ['torre sineira', planta(TORRE_SINEIRA)],
  ...PAREDES_DO_POSTO.map((r, i) => [`parede ${i} do posto`, r]),
];

teste('o posto não se sobrepõe às casas, e fica à esquerda', () => {
  for (const [i, casa] of CASAS.entries()) assert.ok(!tocam(planta(POSTO), planta(casa, 0.2)), `casa ${i}`);
  assert.ok(POSTO.x < 0);
});

teste('parte da garagem ao fim de 1 s, e não atravessa casas nem paredes', () => {
  for (const chave of ['x', 'z', 'rumo']) assert.equal(viaturaEm(0)[chave], viaturaEm(MARCAS.parte)[chave]);
  assert.ok(viaturaEm(MARCAS.parte + 0.1).z > viaturaEm(MARCAS.parte).z);
  for (const s of tempos) {
    for (const [nome, obstaculo] of OBSTACULOS) {
      assert.ok(!tocam(cantos(viaturaEm(s)), obstaculo), `${s.toFixed(2)} s: toca em ${nome}`);
    }
  }
});

teste('sai pelo lado mais longe do posto, para fora da vista mais larga, e não volta atrás', () => {
  const fim = viaturaEm(MARCAS.fim - PASSO);
  const traseira = Math.min(...cantos(fim).map(([x]) => x));
  assert.ok(traseira > meiaVista(0, 1), `a traseira fica em x = ${traseira.toFixed(1)}`);
  for (const s of tempos) assert.equal(viaturaEm(s).visivel, true);
  assert.equal(viaturaEm(MARCAS.fim).visivel, false);
  for (const s of tempos.filter((s) => s > 5)) assert.ok(viaturaEm(s).x > viaturaEm(s - PASSO).x, `${s.toFixed(2)} s`);
});

teste('as rodas da frente viram sem saltos e nunca mais do que 35°', () => {
  let antes = 0;
  for (const s of tempos) {
    const { viragem } = viaturaEm(s);
    assert.ok(Math.abs(viragem) <= VIRAGEM_MAXIMA, `${s.toFixed(2)} s: ${(viragem / RAD).toFixed(1)}°`);
    assert.ok(Math.abs(viragem - antes) < 1.5 * RAD, `${s.toFixed(2)} s: salta ${((viragem - antes) / RAD).toFixed(1)}°`);
    antes = viragem;
  }
});

teste('as rodas não deslizam: a rotação bate com o caminho de cada eixo', () => {
  const eixoDaFrente = (v) => {
    const x = v.x + Math.sin(v.rumo) * PATROL.eixos;
    return [x, alturaDaRua(x), v.z + Math.cos(v.rumo) * PATROL.eixos];
  };
  for (const s of tempos.slice(1)) {
    const [a, b] = [viaturaEm(s - PASSO), viaturaEm(s)];
    const tras = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const [fa, fb] = [eixoDaFrente(a), eixoDaFrente(b)];
    const frente = Math.hypot(fb[0] - fa[0], fb[1] - fa[1], fb[2] - fa[2]);
    assert.ok(Math.abs((b.rodas.tras - a.rodas.tras) * PATROL.roda - tras) < 1e-3, `${s.toFixed(2)} s: rodas de trás`);
    assert.ok(Math.abs((b.rodas.frente - a.rodas.frente) * PATROL.roda - frente) < 1e-3, `${s.toFixed(2)} s: rodas da frente`);
  }
});

teste('o eixo de trás segue a viatura: nunca anda de lado', () => {
  for (const s of tempos.slice(1)) {
    const [a, b] = [viaturaEm(s - PASSO), viaturaEm(s)];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const deLado = Math.abs(dx * Math.cos(b.rumo) - dz * Math.sin(b.rumo));
    assert.ok(deLado < 1e-3, `${s.toFixed(2)} s: anda ${deLado.toFixed(4)} m de lado`);
  }
});

teste('vira devagar: a aceleração lateral fica abaixo de 0,45 g', () => {
  for (const s of tempos.slice(1, -1)) {
    const [a, b, c] = [viaturaEm(s - PASSO), viaturaEm(s), viaturaEm(s + PASSO)];
    const v = Math.hypot(c.x - a.x, c.z - a.z) / (2 * PASSO);
    const k = Math.tan(b.viragem) / PATROL.eixos;
    assert.ok(Math.abs(k) * v * v < 0.45 * 9.81, `${s.toFixed(2)} s: ${(k * v * v).toFixed(2)} m/s²`);
  }
});

teste('as luzes azuis só se ligam quando a viatura entra na rua', () => {
  const noCentro = (v) => v.z + Math.cos(v.rumo) * (PATROL.eixos / 2);
  for (const s of tempos) {
    const v = viaturaEm(s);
    assert.equal(v.luzes, s >= MARCAS.luzes, `${s.toFixed(2)} s`);
    if (Math.abs(s - MARCAS.luzes) > 0.02) {
      assert.equal(noCentro(v) > RUA.z - RUA.largura / 2, s >= MARCAS.luzes, `${s.toFixed(2)} s: fora da rua`);
    }
    if (!v.luzes) assert.deepEqual(luzesEm(s, 0.3), [0, 0]);
  }
  assert.ok(MARCAS.luzes > 2 && MARCAS.luzes < 4);
});

teste('as luzes alternam, uma de cada vez, e na imagem parada só uma está acesa', () => {
  assert.deepEqual(luzesEm(RETRATO, 0), [1, 0]);
  for (let fase = 0; fase < 1; fase += 0.0007) {
    const [e, d] = luzesEm(RETRATO, fase);
    assert.ok(e + d <= 1 + 1e-9 && Math.min(e, d) < 1e-9, `fase ${fase.toFixed(4)}`);
  }
  // O ciclo fecha sem salto: a fase 0,999999 é quase igual à 0.
  const [a, b] = [luzesEm(RETRATO, 0.999999), luzesEm(RETRATO, 0)];
  assert.ok(Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3);
});

teste('a carroçaria inclina pouco e sem saltos', () => {
  for (const s of tempos.slice(1)) {
    const [a, b] = [viaturaEm(s - PASSO), viaturaEm(s)];
    assert.ok(Math.abs(b.rolamento) <= 3 * RAD && Math.abs(b.arfagem) <= 2 * RAD);
    assert.ok(Math.abs(b.rolamento - a.rolamento) < 0.1 * RAD, `${s.toFixed(2)} s: rolamento`);
    assert.ok(Math.abs(b.arfagem - a.arfagem) < 0.1 * RAD, `${s.toFixed(2)} s: arfagem`);
  }
  assert.ok(viaturaEm(1.5).arfagem > 0, 'a traseira não baixa ao arrancar');
});

teste('o retrato mostra a viatura na rua, toda à vista no fim do zoom, com as luzes', () => {
  const v = viaturaEm(RETRATO);
  assert.ok(v.luzes && Math.abs(v.z - RUA.z) < 0.05);
  const xs = cantos(v).map(([x]) => x);
  const meia = meiaVista(ZOOM, 0);
  assert.ok(Math.min(...xs) > -meia && Math.max(...xs) < meia);
});

teste('à direita, a rua sobe com o terreno, sem ficar enterrada nem a flutuar', () => {
  const c = CENAS.salvada;
  const a = -RUMOS.salvada * RAD;
  for (let x = 30; x <= 60; x += 0.5) {
    const [wx, wz] = [c.x + x * Math.cos(a) + RUA.z * Math.sin(a), c.z - x * Math.sin(a) + RUA.z * Math.cos(a)];
    const terreno = alturaTerreno(wx, wz) - c.y;
    assert.ok(Math.abs(alturaDaRua(x) - terreno) < 0.45, `x = ${x}: rua a ${alturaDaRua(x).toFixed(2)}, terreno a ${terreno.toFixed(2)}`);
  }
  for (const s of tempos) {
    const v = viaturaEm(s);
    assert.ok(Math.abs(v.subida) < 12 * RAD, `${s.toFixed(2)} s: subida de ${(v.subida / RAD).toFixed(1)}°`);
  }
});
