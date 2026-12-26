// Modelo da equipa da animação GNR-UEPS-Moura. São figuras genéricas, de costas, sem rosto nem
// insígnias. As posturas vêm de equipa.js.
//
// As peças com a mesma cor estão todas na mesma geometria, e cada vértice sabe a
// que peça pertence. As matrizes das peças ficam numa textura ("bone texture"),
// lida no vertex shader. Assim, há um só envio para a GPU por frame. Com
// InstancedMesh, seriam 20, e o frame demoraria vários ms a mais.

import * as THREE from 'three';
import {
  BATEDORES, BOMBITOS, CHEFE, COMPRIMENTO_DA_FERRAMENTA, EQUIPA, OSSOS, posturaEm,
} from './equipa.js';
import { comGrosso, juntar, tubo } from './geometria.js';
import { criarMaterial } from './material.js';

const TODOS = EQUIPA.map((_, i) => i);

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();

// Matriz de uma peça que nasce em "a" e cresce ao longo de "dir" (+Y na peça). O
// X da peça fica o mais perto possível do lado direito da pessoa.
function aoLongo(matriz, a, dir, comprimento = 1) {
  Y.set(...dir).normalize();
  X.set(1, 0, 0);
  if (Math.abs(Y.x) > 0.95) X.set(0, 0, 1);
  X.addScaledVector(Y, -X.dot(Y)).normalize();
  Z.crossVectors(X, Y);
  return matriz.makeBasis(X, Y.multiplyScalar(comprimento), Z).setPosition(...a);
}
const menos = (a, b) => a.map((v, i) => v - b[i]);
const entrePontos = (matriz, a, b) => aoLongo(matriz, a, menos(b, a));

const CORES = {
  areia: ['#b89a6a', { contraste: 0.35 }],
  preto: ['#1c1d1e'],
  mochila: ['#26282b'],
  laranja: ['#de4a20', { rugosidade: 0.6 }],
  amarelo: ['#e8bb25', { rugosidade: 0.4 }],
  madeira: ['#a8794a', { contraste: 0.5 }],
  cabo: ['#5a4a3c', { contraste: 0.9 }],
  metal: ['#6c7377', { rugosidade: 0.45 }],
};

export function criarEquipa(cena, detalhe) {
  const M = Object.fromEntries(Object.keys(CORES).map((cor) => [cor, []]));
  const ossos = []; // um por peça e por pessoa, pela ordem das linhas da textura
  // "lugar" recebe a matriz, a postura e o número da peça (0 = esquerda, 1 =
  // direita), e põe na matriz a posição da peça em relação à pessoa.
  // "material" são as peças que a pessoa larga: não se escondem com ela.
  let material = false;
  const peca = (geometria, grupo, quem, lugar, quantas = 1) => {
    for (const i of quem) {
      for (let k = 0; k < quantas; k += 1) {
        const parte = geometria.clone();
        const n = parte.getAttribute('position').count;
        parte.setAttribute('aOsso', new THREE.BufferAttribute(new Float32Array(n).fill(ossos.length), 1));
        grupo.push(parte);
        ossos.push({ i, k, lugar, material });
      }
    }
  };

  const rotacao = new THREE.Matrix4();

  // --- Pernas e braços: um osso em cada peça, com a ponta de baixo arredondada ---
  const osso = (comprimento, raioA, raioB) => juntar([
    tubo([0, 0, 0], [0, comprimento, 0], raioA, raioB, 10),
    new THREE.SphereGeometry(raioB, 10, 6).translate(0, comprimento, 0),
  ]);
  const deOsso = (grupo, de, ate) => (m, p, k) => entrePontos(m, p[grupo][k][de], p[grupo][k][ate]);
  peca(osso(OSSOS.coxa, 0.115, 0.095), M.areia, TODOS, deOsso('pernas', 'anca', 'joelho'), 2);
  peca(osso(OSSOS.perna, 0.095, 0.075), M.areia, TODOS, deOsso('pernas', 'joelho', 'tornozelo'), 2);
  peca(osso(OSSOS.braco, 0.08, 0.066), M.areia, TODOS, deOsso('bracos', 'ombro', 'cotovelo'), 2);
  peca(osso(OSSOS.antebraco - 0.04, 0.066, 0.052), M.areia, TODOS, deOsso('bracos', 'cotovelo', 'mao'), 2);
  peca(new THREE.SphereGeometry(0.058, 8, 6), M.preto, TODOS,
    (m, p, k) => m.makeTranslation(...p.bracos[k].mao), 2);
  peca(new THREE.BoxGeometry(0.13, 0.16, 0.28).translate(0, -0.01, -0.04), M.preto, TODOS,
    (m, p, k) => m.makeRotationY(p.pernas[k].rodar)
      .multiply(rotacao.makeRotationX(-p.pernas[k].ponta)).setPosition(...p.pernas[k].tornozelo), 2);

  // --- Tronco ---
  const tronco = (m, { tronco: { bacia, torcao, inclinacao } }) => m.makeRotationY(torcao)
    .multiply(rotacao.makeRotationX(-inclinacao)).setPosition(...bacia);
  const esticar = (geo, [x, y, z], [l, a, f]) => geo.scale(l, a, f).translate(x, y, z);
  peca(juntar([
    esticar(new THREE.SphereGeometry(1, 14, 10), [0, 0.3, 0], [0.24, 0.38, 0.16]),
    esticar(new THREE.SphereGeometry(1, 12, 8), [0, 0.03, 0], [0.2, 0.15, 0.15]),
  ]), M.areia, TODOS, tronco);
  // Às costas: o bombito (20 litros de água, com uma faixa laranja e sem
  // símbolos) ou o colete preto do chefe. Os batedores não levam nada.
  // A mochila dos bombitos muda de mãos, por isso não acompanha sempre o tronco.
  const mochila = (m, p) => tronco(m, { tronco: p.mochilaNaPessoa });
  const bolsa = new THREE.BoxGeometry(0.34, 0.5, 0.17).translate(0, 0.33, 0.21);
  peca(bolsa, M.mochila, [CHEFE], tronco);
  material = true;
  peca(bolsa, M.mochila, BOMBITOS, mochila);
  peca(new THREE.BoxGeometry(0.36, 0.32, 0.11).translate(0, 0.35, 0.26), M.laranja, BOMBITOS, mochila);
  material = false;

  // Capacete com aba e proteção do pescoço: tapam a cabeça toda, vista de trás.
  // Roda a partir do pescoço e fica mais direito do que o tronco.
  const pescoco = new THREE.Matrix4();
  const cabeca = (m, p) => {
    const [lado, baixo] = p.olhar;
    return tronco(m, p).multiply(pescoco.makeTranslation(0, 0.56, 0))
      .multiply(rotacao.makeRotationY(lado))
      .multiply(rotacao.makeRotationX(p.tronco.inclinacao * 0.6 - baixo));
  };
  peca(juntar([
    tubo([0, 0.03, 0.03], [0, 0.25, 0.01], 0.17, 0.125, 14),
    new THREE.SphereGeometry(0.15, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 1.05, 1.15)
      .translate(0, 0.24, 0),
    new THREE.CylinderGeometry(0.19, 0.2, 0.02, 18).scale(1, 1, 1.15).translate(0, 0.24, 0),
  ]), M.amarelo, TODOS, cabeca);

  // --- Ferramentas ---
  material = true;
  // A do chefe: cabo e lâmina. Muda de mãos, por isso não acompanha sempre o chefe.
  const doChefe = (m, { ferramenta: f }) => aoLongo(m, f.cabo, f.dir);
  peca(tubo([0, 0, 0], [0, COMPRIMENTO_DA_FERRAMENTA, 0], 0.017, 0.017, 6), M.cabo, [CHEFE], doChefe);
  peca(new THREE.BoxGeometry(0.24, 0.03, 0.12).translate(0, COMPRIMENTO_DA_FERRAMENTA + 0.01, 0),
    M.metal, [CHEFE], doChefe);

  // Batedor: cabo de madeira, com tiras de borracha em leque na ponta.
  peca(tubo([0, 0, 0], [0, 1, 0], 0.021, 0.021, 6), M.madeira, BATEDORES, (m, { batedor: b }) => {
    const cabo = menos(b.ponta, b.tras);
    return aoLongo(m, b.tras, cabo, Math.hypot(...cabo));
  });
  peca(juntar([-2, -1, 0, 1, 2].map((i) =>
    new THREE.BoxGeometry(0.06, 0.44, 0.016).translate(0, 0.21, 0).rotateZ(i * 0.17))),
  M.preto, BATEDORES, (m, { batedor: b }) => aoLongo(m, b.ponta, b.tiras));

  // Bombito: agulheta em forma de tubo e mangueira, em seis troços.
  peca(juntar([
    tubo([0, 0, 0], [0, 0.42, 0], 0.024, 0.024, 8),
    tubo([0, 0.36, 0], [0, 0.43, 0], 0.034, 0.028, 8),
  ]), M.metal, BOMBITOS, (m, { agulheta: a }) => aoLongo(m, a.tras, a.dir));
  peca(tubo([0, 0, 0], [0, 1, 0], 0.02, 0.02, 6), M.preto, BOMBITOS, (m, { mangueira }, k) => {
    const troco = menos(mangueira[k + 1], mangueira[k]);
    return aoLongo(m, mangueira[k], troco, Math.hypot(...troco));
  }, 6);

  const matrizes = new Float32Array(ossos.length * 16);
  const textura = new THREE.DataTexture(matrizes, 4, ossos.length, THREE.RGBAFormat, THREE.FloatType);
  // As geometrias não dizem onde a equipa está, por isso indica-se uma esfera que
  // envolve todo o caminho. Se não, o three.js podia escondê-la à vista.
  const esfera = new THREE.Sphere(new THREE.Vector3(0, 1, 2), 16);
  for (const [cor, [tom, opcoes]] of Object.entries(CORES)) {
    const geo = comGrosso(juntar(M[cor]));
    geo.boundingSphere = esfera;
    cena.add(new THREE.Mesh(geo, criarMaterial({
      cor: tom, detalhe, rugosidade: 0.85, contraste: 0.2, relevo: 0, ...opcoes, ossos: textura,
    })));
  }

  const bases = TODOS.map(() => new THREE.Matrix4());
  const escala = new THREE.Vector3();
  const local = new THREE.Matrix4();
  return (segundos) => {
    const posturas = TODOS.map((i) => posturaEm(i, segundos));
    posturas.forEach(({ base: b }, i) =>
      bases[i].makeRotationY(b.rumo).scale(escala.setScalar(b.escala)).setPosition(b.x, b.y, b.z));
    ossos.forEach(({ i, k, lugar, material: doMaterial }, linha) => {
      const { escondida, materialEscondido } = posturas[i];
      if (doMaterial ? materialEscondido : escondida) local.makeScale(0, 0, 0);
      else {
        lugar(local, posturas[i], k);
        local.premultiply(bases[i]);
      }
      local.toArray(matrizes, linha * 16);
    });
    textura.needsUpdate = true;
  };
}
