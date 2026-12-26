// A personagem da cena final: eu em 2026, de costas, na névoa.
// O corpo é feito de "anéis", elipses ao longo de um eixo, ligadas por
// triângulos (loft). Assim, o tronco, os ombros e os braços são superfícies
// contínuas, sem esferas soltas nas juntas.

import * as THREE from 'three';
import { SEM_SOMBRA } from './futuro.js';
import { comGrosso, juntar } from './geometria.js';
import { criarMaterial } from './material.js';

export const ALTURA_DA_PERSONAGEM = 1.78;

// Só para verificar os lados: ?rodar=45 roda a personagem (em graus).
const RODAR = Number(new URLSearchParams(location.search).get('rodar')) || 0;

const v3 = (a) => new THREE.Vector3(...a);

// Superfície que passa por uma lista de anéis. Cada anel tem o centro "c" e os
// raios [para o lado, para a frente, para trás]. "frente" é a direção da
// frente do corpo, que não pode ser paralela ao eixo. O expoente "forma" abaixo
// de 1 torna a secção mais quadrada (o tronco). As pontas podem ser fechadas.
function loft(aneis, { lados = 20, frente = [0, 0, -1], forma = 1, fechar = [false, false] } = {}) {
  const f = v3(frente);
  const posicoes = [];
  const uvs = [];
  aneis.forEach(({ c, r }, i) => {
    const centro = v3(c);
    const antes = v3(aneis[Math.max(0, i - 1)].c);
    const depois = v3(aneis[Math.min(aneis.length - 1, i + 1)].c);
    const eixo = depois.sub(antes).normalize();
    const lado = new THREE.Vector3().crossVectors(f, eixo).normalize();
    const paraFrente = new THREE.Vector3().crossVectors(eixo, lado).normalize();
    for (let k = 0; k <= lados; k += 1) {
      const a = (k / lados) * Math.PI * 2;
      const [co, si] = [Math.cos(a), Math.sin(a)];
      const x = Math.sign(co) * Math.abs(co) ** forma * r[0];
      const y = Math.sign(si) * Math.abs(si) ** forma * (si > 0 ? r[1] : r[2] ?? r[1]);
      posicoes.push(...centro.clone().addScaledVector(lado, x).addScaledVector(paraFrente, y).toArray());
      uvs.push(k / lados, i / (aneis.length - 1));
    }
  });
  const indices = [];
  const n = lados + 1;
  for (let i = 0; i < aneis.length - 1; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const [a, b, c, d] = [i * n + k, i * n + k + 1, (i + 1) * n + k, (i + 1) * n + k + 1];
      indices.push(a, b, c, b, d, c);
    }
  }
  // Pontas fechadas: um vértice no centro do anel e um leque de triângulos.
  fechar.forEach((fechada, ponta) => {
    if (!fechada) return;
    const i = ponta === 0 ? 0 : aneis.length - 1;
    const centro = posicoes.length / 3;
    posicoes.push(...aneis[i].c);
    uvs.push(0.5, ponta);
    for (let k = 0; k < lados; k += 1) {
      if (ponta === 0) indices.push(centro, i * n + k, i * n + k + 1);
      else indices.push(centro, i * n + k + 1, i * n + k);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Os dois lados do corpo: a mesma forma, com x ao espelho.
const espelho = (criar) => [criar(1), criar(-1)];

// --- Cabeça, cabelo e barba ---
// A cabeça é um elipsoide. O cabelo e a barba são cascas por cima dele,
// definidas pelo ângulo à volta da cabeça (phi: 0 é a frente, 180 a nuca) e
// pelo ângulo a partir do topo (theta).
const CABECA = { c: [0, 1.665, 0.005], r: [0.077, 0.115, 0.1] };
const RAD = Math.PI / 180;

function pontoDaCabeca(theta, phi, espessura) {
  const [cx, cy, cz] = CABECA.c;
  const [a, b, c] = CABECA.r;
  return [
    cx + (a + espessura) * Math.sin(theta) * Math.sin(phi),
    cy + (b + espessura) * Math.cos(theta),
    cz - (c + espessura) * Math.sin(theta) * Math.cos(phi),
  ];
}

// Interpolação linear numa tabela [x, y], ordenada por x.
function tabela(pontos, x) {
  const depois = pontos.findIndex(([px]) => px > x);
  const i = depois < 0 ? pontos.length - 2 : Math.max(0, depois - 1);
  const [x0, y0] = pontos[i];
  const [x1, y1] = pontos[Math.min(i + 1, pontos.length - 1)];
  return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// Uma casca sobre a cabeça, entre theta0(phi) e theta1(phi), com uma espessura
// que pode mudar ao longo dela.
function casca({ phi0, phi1, theta0, theta1, espessura, colunas = 48, linhas = 14 }) {
  const posicoes = [];
  const uvs = [];
  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i <= colunas; i += 1) {
      const phi = phi0 + ((phi1 - phi0) * i) / colunas;
      const t = j / linhas;
      const theta = theta0(phi) + (theta1(phi) - theta0(phi)) * t;
      posicoes.push(...pontoDaCabeca(theta, phi, espessura(theta, phi, t)));
      uvs.push(i / colunas, t);
    }
  }
  const indices = [];
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const a = j * (colunas + 1) + i;
      const c = a + colunas + 1;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Linha do cabelo: theta máximo para cada |phi| (em graus). Na testa, sobe;
// por cima das orelhas, fica alta; a patilha desce à frente da orelha para se
// juntar à barba; atrás, desce até à nuca.
const LINHA_DO_CABELO = [
  [0, 0.78], [35, 0.9], [62, 1.2], [70, 1.62], [80, 1.66], [88, 1.3], [104, 1.42],
  [125, 2.0], [150, 2.38], [180, 2.5], // atrás, desce até ao pescoço
].map(([graus, theta]) => [graus * RAD, theta]);

function cabelo() {
  return casca({
    phi0: -Math.PI, phi1: Math.PI, colunas: 72, linhas: 16,
    theta0: () => 0,
    theta1: (phi) => tabela(LINHA_DO_CABELO, Math.abs(phi)),
    // Curto dos lados e atrás (1 cm). Em cima, até 3,5 cm, com mais volume para
    // a frente, como se estivesse penteado para cima e para trás. Na borda,
    // a espessura desce até quase zero, para não haver um degrau.
    espessura: (theta, phi, t) => {
      const emCima = Math.max(0, Math.cos(theta)) ** 1.5;
      const frente = 0.5 + 0.5 * Math.cos(phi);
      return (0.007 + emCima * (0.022 + 0.012 * frente)) * Math.min(1, (1 - t) * 6 + 0.15);
    },
  });
}

// Barba: curta e cheia, das patilhas ao queixo e por baixo dele. Só à frente
// das orelhas: atrás, a nuca fica com o cabelo e a pele.
function barba() {
  return casca({
    phi0: -76 * RAD, phi1: 76 * RAD, colunas: 36, linhas: 10,
    theta0: (phi) => tabela([[0, 1.95], [30 * RAD, 1.82], [60 * RAD, 1.68], [76 * RAD, 1.62]], Math.abs(phi)),
    theta1: (phi) => tabela([[0, 2.75], [40 * RAD, 2.6], [76 * RAD, 2.05]], Math.abs(phi)),
    espessura: (theta, phi, t) => 0.008 * Math.min(1, t * 5 + 0.2, (1 - t) * 5 + 0.2),
  });
}

// --- Corpo ---
const tronco = () => loft([
  { c: [0, 0.93, 0], r: [0.178, 0.105, 0.118] },  // bainha da t-shirt, por fora da ganga
  { c: [0, 1.02, 0.005], r: [0.168, 0.1, 0.104] }, // cintura
  { c: [0, 1.14, 0], r: [0.172, 0.112, 0.1] },
  { c: [0, 1.25, -0.005], r: [0.186, 0.126, 0.104] }, // peito
  { c: [0, 1.34, -0.005], r: [0.205, 0.122, 0.112] }, // dorsais
  { c: [0, 1.4, 0], r: [0.212, 0.108, 0.108] },     // à altura dos ombros
  { c: [0, 1.43, 0.003], r: [0.195, 0.098, 0.1] },   // os ombros arredondam
  { c: [0, 1.46, 0.006], r: [0.15, 0.078, 0.082] },  // trapézios
  { c: [0, 1.5, 0.01], r: [0.085, 0.06, 0.065] },
  { c: [0, 1.52, 0.01], r: [0.06, 0.05, 0.055] },   // a gola
], { forma: 0.85, lados: 28 });

const manga = (s) => loft([
  { c: [s * 0.15, 1.4, 0.005], r: [0.045, 0.055] },
  { c: [s * 0.2, 1.385, 0.005], r: [0.064, 0.068] },
  { c: [s * 0.226, 1.32, 0.008], r: [0.068, 0.068] },
  { c: [s * 0.24, 1.25, 0.012], r: [0.064, 0.062] },
], { fechar: [true, false] });

const braco = (s) => loft([
  { c: [s * 0.205, 1.37, 0.005], r: [0.05, 0.055] },  // dentro da manga
  { c: [s * 0.228, 1.31, 0.008], r: [0.054, 0.058] }, // bíceps
  { c: [s * 0.242, 1.2, 0.012], r: [0.046, 0.048] },
  { c: [s * 0.25, 1.13, 0.01], r: [0.042, 0.043] },   // cotovelo
  { c: [s * 0.256, 1.05, 0.0], r: [0.046, 0.044] },   // antebraço
  { c: [s * 0.262, 0.95, -0.008], r: [0.034, 0.03] },
  { c: [s * 0.265, 0.885, -0.01], r: [0.026, 0.022] }, // pulso
], { fechar: [true, true] });

const mao = (s) => loft([
  { c: [s * 0.265, 0.89, -0.01], r: [0.02, 0.028] },
  { c: [s * 0.268, 0.83, -0.012], r: [0.024, 0.045] },
  { c: [s * 0.266, 0.77, -0.008], r: [0.019, 0.04] },
  { c: [s * 0.262, 0.72, -0.004], r: [0.012, 0.024] },
], { fechar: [true, true], lados: 14 });

const pescoco = () => loft([
  { c: [0, 1.47, 0.012], r: [0.058, 0.055] },
  { c: [0, 1.56, 0.01], r: [0.055, 0.052] },
  { c: [0, 1.61, 0.0], r: [0.05, 0.05] },
]);

const orelha = (s) => new THREE.SphereGeometry(1, 10, 8).scale(0.012, 0.03, 0.019).translate(s * 0.077, 1.66, 0.012);

const anca = () => loft([
  { c: [0, 0.76, 0.0], r: [0.12, 0.07, 0.055] },
  { c: [0, 0.82, 0.0], r: [0.16, 0.088, 0.09] },
  { c: [0, 0.89, 0.0], r: [0.172, 0.096, 0.104] }, // glúteos
  { c: [0, 0.98, 0.003], r: [0.164, 0.096, 0.1] },
], { forma: 0.9, lados: 24, fechar: [true, false] });

const perna = (s) => loft([
  { c: [s * 0.092, 0.86, 0.0], r: [0.085, 0.09] },
  { c: [s * 0.1, 0.72, 0.0], r: [0.08, 0.085] },   // coxa
  { c: [s * 0.102, 0.52, 0.002], r: [0.06, 0.062] }, // joelho
  { c: [s * 0.102, 0.36, 0.008], r: [0.058, 0.06] },
  { c: [s * 0.102, 0.08, 0.01], r: [0.054, 0.056] }, // bainha
], { fechar: [false, true] });

const sapato = (s) => loft([
  { c: [s * 0.102, 0.045, 0.06], r: [0.045, 0.042] },
  { c: [s * 0.104, 0.045, -0.04], r: [0.05, 0.045] },
  { c: [s * 0.106, 0.035, -0.16], r: [0.044, 0.032] },
  { c: [s * 0.107, 0.03, -0.2], r: [0.03, 0.022] },
], { frente: [0, 1, 0], fechar: [true, true], lados: 14 });

const PECAS = {
  ganga: () => [anca(), ...espelho(perna)],
  sapatos: () => espelho(sapato),
  tshirt: () => [tronco(), ...espelho(manga)],
  pele: () => [
    ...espelho(braco), ...espelho(mao), pescoco(), ...espelho(orelha),
    new THREE.SphereGeometry(1, 32, 20).scale(...CABECA.r).translate(...CABECA.c),
  ],
  cabelo: () => [cabelo(), barba()],
};

const CORES = {
  ganga: { cor: '#2b3447', rugosidade: 0.9, contraste: 0.35 },
  sapatos: { cor: '#2a2420', rugosidade: 0.7, contraste: 0.2 },
  tshirt: { cor: '#3f7d4c', rugosidade: 0.95, contraste: 0.25 },
  pele: { cor: '#c49a7e', rugosidade: 0.6, contraste: 0.1 },
  cabelo: { cor: '#1d1815', rugosidade: 0.75, contraste: 0.4 },
};

export function criarPersonagem(cena, detalhe) {
  const presenca = { value: 0 };
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  corpo.rotation.y = -RODAR * RAD;
  for (const [nome, pecas] of Object.entries(PECAS)) {
    const material = criarMaterial({ detalhe, relevo: 0, personagem: presenca, ...CORES[nome] });
    corpo.add(new THREE.Mesh(comGrosso(juntar(pecas())), material));
  }
  grupo.add(corpo);
  // Sem chão, a personagem não tem onde fazer sombra. O disco aos pés é a
  // própria cor da névoa, mais escura onde há sombra.
  // Fica 60 cm a norte, porque a sombra aponta para norte.
  const disco = new THREE.CircleGeometry(1.6, 48).rotateX(-Math.PI / 2).translate(0, 0.002, -0.6);
  const chao = new THREE.Mesh(comGrosso(disco), criarMaterial({ detalhe, relevo: 0, cor: '#ffffff', chaoDoFuturo: true }));
  chao.layers.set(SEM_SOMBRA);
  grupo.add(chao);
  grupo.visible = false;
  cena.add(grupo);

  // Como a criança da abertura, só aparece com a câmara a mais de 0,6m dos
  // olhos, e completa a partir de 1,8 m.
  return ({ futuro, recuo, pes }) => {
    grupo.visible = futuro >= 1 && recuo > 0.6;
    presenca.value = Math.min(1, Math.max(0, (recuo - 0.6) / 1.2));
    if (grupo.visible) grupo.position.set(...pes);
  };
}
