// Onde ficam os eucaliptos e o mato. Não usa o three.js, por isso pode ser
// testado em Node. As posições são sempre iguais, porque os sorteios têm semente.

import { PROJETOS, tapaUmaCena } from './lugares.js';
import {
  OLHOS_NA_VARANDA, REAL_ATE, aPartirDaVaranda, aceiroEm, aoCaminho, alturaTerreno, bordaDoChaoDaBA11, daVaranda,
  naCenaDaBA11,
} from './terreno.js';
import { aleatorio, suavizar } from './util.js';

const RAD = Math.PI / 180;
export const ALTURA_DA_ARVORE = 6.7; // com escala 1
// Zona com plantação própria (rumos vistos da varanda). Fora dela, ficam as árvores de base.
export const ZONA = { de: -95, ate: 36 };
const naZona = (x, z) => {
  const { rumo } = daVaranda(x, z);
  return rumo > ZONA.de && rumo < ZONA.ate;
};

const anguloDe = (y, distancia) => Math.atan((y - OLHOS_NA_VARANDA) / distancia) / RAD;

// O que tem de se ver da varanda: [primeiro rumo, último rumo, ângulo]. Nestes
// rumos, as copas ficam abaixo do ângulo.
const VISTAS = [
  [-41, -31.5, -1.1], // Grândola e o depósito
  [-23, -14.5, -3.6], // a mina do canal caveira
  [-7.6, -3.2, -3.1], // Canal Caveira
  [-5, 5, -0.9],     // o horizonte a norte
  [2.6, 5.2, -2.9],  // os dois montes
];

// Diz se uma copa tapa, da varanda, uma clareira a norte ou um lugar que se reconhece.
// "raio" é metade da largura da copa, em metros.
export function tapaAVista(x, z, altura, raio) {
  const { rumo, distancia } = daVaranda(x, z);
  const topo = anguloDe(alturaTerreno(x, z) + altura, distancia);
  const meia = Math.atan(raio / distancia) / RAD;
  if (VISTAS.some(([de, ate, limite]) => rumo + meia > de && rumo - meia < ate && topo > limite)) return true;
  return PROJETOS.some((p) => {
    if (distancia > p.longe + 5) return false;
    const lado = Math.abs(rumo - p.rumoVisto);
    const largura = meia + Math.atan(3.6 / p.longe) / RAD;
    return lado < largura && topo > anguloDe(p.y, p.longe) - 0.6;
  }) || PROJETOS.some((p) => Math.hypot(x - p.x, z - p.z) < 7);
}

// As árvores de base, sem as que tapam as cenas a este nem as que ficam no chão
// da BA11, que tem a pista, a placa e o hangar.
function arvoresAntigas() {
  const rnd = aleatorio(1986);
  const lugares = [];
  let tentativas = 0;
  while (lugares.length < 220 && tentativas < 5000) {
    tentativas += 1;
    const ang = rnd() * Math.PI * 2;
    const d = 14 + Math.sqrt(rnd()) * 125;
    const x = Math.cos(ang) * d;
    const z = Math.sin(ang) * d;
    // Clareira a sul, para a primeira imagem mostrar a torre inteira.
    const noCorredor = z > 0 && Math.abs(x) < 9 && d < 34;
    const perto = lugares.some((l) => Math.hypot(l.x - x, l.z - z) < 5);
    if (!noCorredor && !perto) lugares.push({ x, z, s: 0.8 + rnd() * 0.6, r: rnd() * 6.28 });
  }
  return lugares.filter(({ x, z }) => !tapaUmaCena(x, z) && bordaDoChaoDaBA11(...naCenaDaBA11(x, z)) > 3);
}

// Densidade dos eucaliptos, de 0 a 1.
function densidade(rumo, distancia) {
  const encosta = 1 - suavizar(80, 96, distancia);
  if (rumo > -24) return 0.9; // o arvoredo do dorso e da descida a norte
  if (distancia < 98) return 0.15 + 0.75 * encosta;
  if (rumo < -42) return 0.04; // vale e montes de mato, quase sem árvores
  return distancia > 140 ? 0.7 : 0.15; // a crista da mina é arborizada
}

// Eucalipto junto ao Canal Caveira, na fotografia do norte. Fica um pouco mais
// baixo do que na fotografia, para não tapar o horizonte a norte. O outro fica
// no intervalo entre duas das clareiras a norte.
const ESCOLHIDOS = [[-0.3, 25, 0.95], [-29, 38, 0.8]];

const podePlantar = (lugares, x, z, s, espaco) =>
  Math.hypot(x, z) >= 15 && aoCaminho(x, z) >= 6 &&
  !lugares.some((l) => Math.hypot(l.x - x, l.z - z) < espaco) &&
  !tapaAVista(x, z, ALTURA_DA_ARVORE * s, 1.3 * s);

// Nos aceiros que o LiDAR mostra, os eucaliptos ficam em fila: só se planta
// onde o chão é quase plano no meio de uma encosta, com cerca de 3 m entre eles.
function plantarNosAceiros(lugares, rnd) {
  for (let i = 0; i < 30000 && lugares.length < 380; i += 1) {
    const rumo = ZONA.de + (ZONA.ate - ZONA.de) * rnd();
    const distancia = 13 + (REAL_ATE - 13) * rnd();
    const [x, z] = aPartirDaVaranda(rumo, distancia);
    const s = 0.7 + rnd() * 0.3;
    const r = rnd() * 6.28;
    if (aceiroEm(x, z).plano < 0.6) continue;
    if (podePlantar(lugares, x, z, s, 2.8)) lugares.push({ x, z, s, r, naFila: true });
  }
}

const ARVORES_NOVAS = 560;
function arvoresNovas() {
  const rnd = aleatorio(2004);
  const lugares = ESCOLHIDOS.map(([rumo, distancia, s]) => {
    const [x, z] = aPartirDaVaranda(rumo, distancia);
    return { x, z, s, r: rumo };
  });
  plantarNosAceiros(lugares, rnd);
  for (let i = 0; i < 12000 && lugares.length < ARVORES_NOVAS; i += 1) {
    const rumo = ZONA.de + (ZONA.ate - ZONA.de) * rnd();
    // Mais árvores perto do que se fossem espalhadas por igual pela área.
    const distancia = 14 + 186 * rnd() ** 1.15;
    const [x, z] = aPartirDaVaranda(rumo, distancia);
    const s = 0.65 + rnd() * 0.45;
    const r = rnd() * 6.28;
    // Na encosta, os eucaliptos só ficam nas filas.
    if (rnd() > densidade(rumo, distancia) || aceiroEm(x, z).encosta > 0.3) continue;
    if (!podePlantar(lugares, x, z, s, 2.6)) continue;
    lugares.push({ x, z, s, r });
  }
  return lugares;
}

export function criarListaDeArvores() {
  return {
    antigas: arvoresAntigas().filter(({ x, z }) => !naZona(x, z)),
    novas: arvoresNovas(),
  };
}

// Moitas baixas nos taludes e à beira do caminho.
export function criarListaDeMato() {
  const rnd = aleatorio(2012);
  const moitas = [];
  for (let i = 0; i < 14000 && moitas.length < 480; i += 1) {
    const rumo = ZONA.de + (ZONA.ate - ZONA.de) * rnd();
    const distancia = 14 + 62 * rnd();
    const [x, z] = aPartirDaVaranda(rumo, distancia);
    const s = 0.35 + rnd() * 0.5;
    const r = rnd() * 6.28;
    if (Math.hypot(x, z) < 13.5 || aoCaminho(x, z) < 5) continue;
    // Os aceiros ficam livres, como uma estrada.
    if (aceiroEm(x, z).plano > 0.4) continue;
    if (moitas.some((m) => Math.hypot(m.x - x, m.z - z) < 1.3)) continue;
    if (tapaAVista(x, z, 1.2 * s, 1.2 * s)) continue;
    moitas.push({ x, z, s, r });
  }
  return moitas;
}
