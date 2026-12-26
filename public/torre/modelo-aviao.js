// O Alpha Jet da BA11, feito em código: secções ao longo do eixo, como o
// helicóptero da animação GNR-UEPS-Moura. Segue a forma real e as cores e o desenho dos Asas de
// Portugal (a partir de uma fotografia), sem matrícula, números, emblema nem insígnias.
// O movimento está em descolagem.js. A origem é o ponto em que as rodas de trás
// tocam o chão, +X é o nariz e +Z o lado direito.

import * as THREE from 'three';
import { ALPHA_JET } from './descolagem.js';
import { comGrosso, juntar, tubo } from './geometria.js';

// Cada secção: [x, centro em y, meia altura, meia largura].
const FUSELAGEM = [
  [7.6, 1.5, 0.02, 0.02],
  [7.2, 1.5, 0.12, 0.12],
  [6.4, 1.52, 0.27, 0.26],
  [5.4, 1.56, 0.45, 0.4],
  [4.4, 1.6, 0.62, 0.5],
  [3.4, 1.62, 0.72, 0.56],
  [2.2, 1.62, 0.78, 0.6],
  [1.0, 1.64, 0.78, 0.62],
  [0, 1.66, 0.76, 0.62],
  [-1.4, 1.72, 0.66, 0.56],
  [-2.8, 1.8, 0.52, 0.46],
  [-4.2, 1.88, 0.38, 0.34],
  [-5.3, 1.95, 0.26, 0.22],
  [-5.63, 1.97, 0.03, 0.03],
];
// Cabine dupla, em tandem.
const CABINE = [
  [4.3, 2.12, 0.02, 0.12],
  [3.7, 2.3, 0.26, 0.4],
  [2.6, 2.44, 0.36, 0.45],
  [1.4, 2.46, 0.36, 0.45],
  [0.6, 2.38, 0.28, 0.4],
  [0.1, 2.26, 0.03, 0.2],
];
// Entradas de ar, uma de cada lado (o centro em z está em ENTRADA_Z).
const ENTRADA = [
  [2.1, 1.5, 0.36, 0.2],
  [1.6, 1.5, 0.42, 0.26],
  [-0.6, 1.48, 0.42, 0.26],
  [-2.4, 1.46, 0.3, 0.2],
  [-3.2, 1.45, 0.26, 0.17],
];
const ENTRADA_Z = 0.66;
// As tubeiras ficam no fim das entradas (para a distorção de calor).
export const TUBEIRAS = [-1, 1].map((lado) => [-3.25, 1.45, lado * ENTRADA_Z]);

const LADOS = 24;
const entre = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

function seccaoEm(seccoes, x) {
  let i = 0;
  while (i < seccoes.length - 2 && x < seccoes[i + 1][0]) i += 1;
  const [a, b] = [seccoes[i], seccoes[i + 1]];
  const k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
}

// Ponto da superfície: ângulo a partir do topo (90° = lado direito, +Z).
function ponto(seccoes, x, angulo, folga) {
  const [cy, altura, largura] = seccoes ? seccaoEm(seccoes, x) : [0, 0, 0];
  const quadrar = (v) => Math.sign(v) * Math.abs(v) ** 0.85;
  return [x, cy + (altura + folga) * quadrar(Math.cos(angulo)), (largura + folga) * quadrar(Math.sin(angulo))];
}

// Malha numa parte da superfície: x de x0 a x1 e ângulo de a0 a a1 (radianos).
// "inclinar" desloca x com o ângulo (metros por radiano), para as faixas oblíquas.
function superficie(seccoes, x0, x1, a0, a1, { folga = 0, inclinar = 0, nx = 10, na = LADOS } = {}) {
  const posicoes = [];
  const uvs = [];
  const indices = [];
  const xs = entre(x0, x1, nx);
  const angulos = entre(a0, a1, na);
  xs.forEach((x, i) => angulos.forEach((a, j) => {
    posicoes.push(...ponto(seccoes, x + inclinar * Math.abs(a), a, folga));
    uvs.push(x / 3, a / 3);
    if (i < nx && j < na) {
      const p = i * (na + 1) + j;
      indices.push(p, p + 1, p + na + 1, p + 1, p + na + 2, p + na + 1);
    }
  }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const corpo = (seccoes) =>
  superficie(seccoes, seccoes[0][0], seccoes.at(-1)[0], -Math.PI, Math.PI, { nx: seccoes.length * 3 });

// Uma superfície fina (asa, deriva) entre duas cordas: [x do bordo de ataque, x do
// bordo de fuga, y, z] na raiz e na ponta, com a espessura de cada uma.
function placa(raiz, ponta, espRaiz, espPonta, vertical = false) {
  const cantos = [];
  for (const [[ataque, fuga, y, z], esp] of [[raiz, espRaiz], [ponta, espPonta]]) {
    for (const x of [ataque, fuga]) {
      // A espessura é maior a um terço da corda, mas aqui chega uma cunha.
      const e = x === ataque ? esp : esp * 0.3;
      for (const s of [-1, 1]) cantos.push(vertical ? [x, y, z + (s * e) / 2] : [x, y + (s * e) / 2, z]);
    }
  }
  // 0-3 na raiz (ataque -, ataque +, fuga -, fuga +), 4-7 na ponta.
  const faces = [
    [0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6],
  ];
  const posicoes = [];
  for (const [a, b, c, d] of faces) for (const i of [a, b, c, a, c, d]) posicoes.push(...cantos[i]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(posicoes.map((v) => v / 3).filter((_, i) => i % 3 !== 2), 2));
  geo.computeVertexNormals();
  return geo;
}
// As faces da placa saem com o sentido trocado num dos lados: desenha-se dos dois.
const DOS_DOIS_LADOS = (m) => { m.side = THREE.DoubleSide; return m; };

// Folga das pinturas por cima da fuselagem: a 110 m, um passo da profundidade
// vale cerca de 1,5 cm (ver FOLGA_VIDRO em intervencao.js).
const TINTA = 0.05;

export function criarAlphaJet(material) {
  const M = {
    branco: material('#e9eaec', { rugosidade: 0.35, contraste: 0.05 }),
    vermelho: material('#c3241e', { rugosidade: 0.35, contraste: 0.05 }),
    verde: material('#1f5a3a', { rugosidade: 0.4, contraste: 0.05 }),
    preto: material('#16181a', { rugosidade: 0.4, contraste: 0.05 }),
    vidro: material('#1d2a33', { rugosidade: 0.1, contraste: 0 }),
    metal: material('#5d6266', { rugosidade: 0.45 }),
    pneu: material('#1b1b1b', { rugosidade: 0.9 }),
    jante: material('#9aa0a4', { rugosidade: 0.5 }),
  };
  for (const m of [M.branco, M.vermelho, M.verde, M.preto, M.vidro]) DOS_DOIS_LADOS(m);

  const aviao = new THREE.Group();
  const malha = (pai, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(comGrosso(geo), mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };
  const PI = Math.PI;

  // --- Fuselagem, cabine e entradas de ar ---
  malha(aviao, corpo(FUSELAGEM), M.branco);
  malha(aviao, corpo(CABINE), M.vidro);
  for (const lado of [-1, 1]) {
    malha(aviao, corpo(ENTRADA), M.branco, 0, 0, lado * ENTRADA_Z);
    // A boca da entrada e a tubeira, escuras.
    malha(aviao, new THREE.CircleGeometry(0.3, 16).rotateY(PI / 2).scale(1, 1.35, 0.8), M.preto, 2.12, 1.5, lado * ENTRADA_Z);
    malha(aviao, tubo([-3.0, 1.45, 0], [-3.35, 1.45, 0], 0.2, 0.17, 14), M.metal, 0, 0, lado * ENTRADA_Z);
  }

  // --- Pintura ---
  const pinturas = { preto: [], vermelho: [], verde: [] };
  // Nariz preto, e a parte de cima do nariz até à cabine.
  pinturas.preto.push(superficie(FUSELAGEM, 7.6, 6.7, -PI, PI, { folga: TINTA * 0.6 }));
  pinturas.preto.push(superficie(FUSELAGEM, 6.7, 3.9, -0.7, 0.7, { folga: TINTA }));
  // Xadrez a toda a volta, em duas filas, à frente da cabine.
  const QUADRADOS = 16;
  for (let fila = 0; fila < 2; fila += 1) {
    for (let q = 0; q < QUADRADOS; q += 1) {
      if ((q + fila) % 2) continue;
      const a0 = -PI + (2 * PI * q) / QUADRADOS;
      const x0 = 5.9 - fila * 0.22;
      pinturas.preto.push(superficie(FUSELAGEM, x0, x0 - 0.22, a0, a0 + (2 * PI) / QUADRADOS, { folga: TINTA, nx: 1, na: 2 }));
    }
  }
  // Faixas vermelhas oblíquas atrás das asas, dos dois lados, e por baixo.
  for (const [x0, x1] of [[0.2, -0.9], [-1.8, -2.8], [-3.6, -4.4]]) {
    pinturas.vermelho.push(superficie(FUSELAGEM, x0, x1, -PI, PI, { folga: TINTA, inclinar: -0.35 }));
  }
  // Lombada verde, da cabine à deriva.
  pinturas.verde.push(superficie(FUSELAGEM, 0.2, -5.4, -0.45, 0.45, { folga: TINTA * 1.4 }));
  for (const [cor, geos] of Object.entries(pinturas)) malha(aviao, juntar(geos), M[cor]);

  // --- Asas: altas, em flecha, a descer para as pontas ---
  for (const lado of [-1, 1]) {
    malha(aviao, placa([1.0, -1.9, 2.28, lado * 0.5], [-1.1, -2.4, 1.86, lado * ALPHA_JET.envergadura / 2], 0.16, 0.06), M.branco);
    // A ponta da asa e o bordo de ataque, vermelhos.
    malha(aviao, placa([-0.75, -2.3, 1.9, lado * 4.0], [-1.1, -2.4, 1.86, lado * 4.56], 0.08, 0.07), M.vermelho);
    // Estabilizadores, em flecha, com a ponta verde.
    malha(aviao, placa([-4.1, -5.4, 2.05, lado * 0.25], [-5.0, -5.75, 1.92, lado * 2.15], 0.1, 0.04), M.verde);
  }
  // Deriva verde, com o canto de cima, à frente, vermelho.
  malha(aviao, placa([-3.2, -5.62, 2.1, 0], [-4.95, -5.85, ALPHA_JET.altura, 0], 0.14, 0.06, true), M.verde);
  malha(aviao, placa([-4.45, -5.2, 3.55, 0], [-4.95, -5.45, ALPHA_JET.altura - 0.02, 0], 0.13, 0.08, true), M.vermelho);

  // --- Trem de aterragem: triciclo, sempre em baixo ---
  const roda = (raio, largura, x, z) => {
    const eixo = new THREE.Group();
    eixo.position.set(x, raio, z);
    aviao.add(eixo);
    malha(eixo, new THREE.CylinderGeometry(raio, raio, largura, 16).rotateX(PI / 2), M.pneu);
    // Um raio da jante, para se ver a roda a girar.
    malha(eixo, new THREE.BoxGeometry(raio * 1.1, raio * 0.25, largura * 1.04), M.jante);
    return eixo;
  };
  const rodasTras = [-1, 1].map((lado) => {
    malha(aviao, tubo([0, ALPHA_JET.rodaTras, lado * 1.25], [0.15, 1.15, lado * 0.95], 0.07), M.metal);
    return roda(ALPHA_JET.rodaTras, 0.22, 0, lado * 1.35);
  });
  malha(aviao, tubo([ALPHA_JET.eixos, ALPHA_JET.rodaNariz, 0], [ALPHA_JET.eixos - 0.2, 1.0, 0], 0.06), M.metal);
  const rodaNariz = roda(ALPHA_JET.rodaNariz, 0.14, ALPHA_JET.eixos, 0);

  // Estado em cada instante (descolagem.js): roda sobre as rodas de trás.
  const atualizar = ({ x, y, z, inclinacao, rodas, visivel }) => {
    aviao.visible = visivel;
    aviao.position.set(x, y, z);
    aviao.rotation.z = inclinacao;
    // Para a frente (+X), as rodas giram para trás em torno de +Z.
    for (const r of rodasTras) r.rotation.z = -rodas.tras;
    rodaNariz.rotation.z = -rodas.nariz;
  };
  return { aviao, atualizar };
}
