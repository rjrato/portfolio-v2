// Altura do terreno, a partir do Modelo Digital do Terreno LiDAR da DGT
// (terreno-dados.js, gerado por ferramentas/terreno-lidar.mjs).
// Não usa o three.js, por isso pode ser testada em Node. O percurso também
// precisa dela, para apontar os binóculos.
//
// Até 80 m da torre, as distâncias são as reais, e veem-se os aceiros. Mais
// longe, a distância é encurtada: um ponto a quilómetros fica a poucas centenas
// de metros. A altura é calculada para dar o mesmo ângulo que o terreno real,
// visto da varanda. Daí, a vista é a da serra. De outros pontos, perde-se rigor.

import { criarFaixa } from './faixas.js';
import { MEDIDAS, VARANDA } from './medidas.js';
import { NOMES_DAS_CENAS, RUMOS, posicaoDaCena } from './rumos.js';
import { LONGE, PERTO } from './terreno-dados.js';
import { suavizar } from './util.js';

const RAD = Math.PI / 180;

export const OLHOS_NA_VARANDA = MEDIDAS.TERRACO + 1.75 * 0.93;
export const FIM_DO_TERRENO = 385; // a câmara vê até 400 m
export const REAL_ATE = 80; // metros com a distância real

// --- Dados ---
function lerInt16(base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Int16Array(bytes.buffer);
}
const perto = lerInt16(PERTO.dados);
const longe = lerInt16(LONGE.dados);
const NUM_RUMOS = Math.round(360 / LONGE.passoRumo);
const NUM_DIST = LONGE.distancias.length;
const SEM_DADOS = -32768;

// Fora dos quadrados descarregados não há dados. Nesses pontos, cada direção
// mantém o ângulo do último ponto conhecido, visto à altura dos olhos. Manter a
// altura criava uma planície falsa, que de longe subia acima das cristas reais.
const OLHOS_DADOS = MEDIDAS.TERRACO + 1.75 * 0.93;
const FIM_DOS_DADOS = new Float32Array(NUM_RUMOS); // distância real em que acabam os dados
for (let r = 0; r < NUM_RUMOS; r += 1) {
  let ultimo = null;
  FIM_DOS_DADOS[r] = LONGE.distancias.at(-1);
  for (let k = 0; k < NUM_DIST; k += 1) {
    const i = r * NUM_DIST + k;
    if (longe[i] !== SEM_DADOS) { ultimo = k; continue; }
    if (FIM_DOS_DADOS[r] === LONGE.distancias.at(-1)) FIM_DOS_DADOS[r] = LONGE.distancias[k];
    const [d0, d] = [LONGE.distancias[ultimo ?? 0], LONGE.distancias[k]];
    const z0 = ultimo === null ? 0 : longe[r * NUM_DIST + ultimo] * LONGE.unidade;
    longe[i] = Math.max(-32767, Math.round((OLHOS_DADOS + ((z0 - OLHOS_DADOS) * d) / d0) / LONGE.unidade));
  }
}

// Distância real, num rumo a partir da torre, até onde há dados descarregados.
export const dadosAte = (rumo) => FIM_DOS_DADOS[Math.round((((rumo / LONGE.passoRumo) % NUM_RUMOS) + NUM_RUMOS) % NUM_RUMOS) % NUM_RUMOS];

// Altura real perto da torre (até 110 m), com interpolação bilinear.
const MEIO = (PERTO.lado - 1) / 2;
function alturaPerto(x, z) {
  const gx = Math.min(Math.max(x + MEIO, 0), PERTO.lado - 1.001);
  const gz = Math.min(Math.max(z + MEIO, 0), PERTO.lado - 1.001);
  const [i, j] = [Math.floor(gx), Math.floor(gz)];
  const [fx, fz] = [gx - i, gz - j];
  const v = (a, b) => perto[(j + b) * PERTO.lado + i + a] * PERTO.unidade;
  return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fz) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fz;
}

// Altura real num rumo (a partir do centro da torre) e a uma distância real.
const logD0 = Math.log(LONGE.distancias[0]);
const passoLog = (Math.log(LONGE.distancias.at(-1)) - logD0) / (NUM_DIST - 1);
function alturaLonge(rumo, distancia) {
  const gr = ((((rumo / LONGE.passoRumo) % NUM_RUMOS) + NUM_RUMOS) % NUM_RUMOS);
  const gd = Math.min(Math.max((Math.log(distancia) - logD0) / passoLog, 0), NUM_DIST - 1.001);
  const [r, k] = [Math.floor(gr), Math.floor(gd)];
  const [fr, fk] = [gr - r, gd - k];
  const r2 = (r + 1) % NUM_RUMOS;
  const v = (a, b) => longe[a * NUM_DIST + k + b] * LONGE.unidade;
  return (v(r, 0) * (1 - fk) + v(r, 1) * fk) * (1 - fr) + (v(r2, 0) * (1 - fk) + v(r2, 1) * fk) * fr;
}

// Da distância na cena para a distância real. Os 112 m das cenas
// correspondem a cerca de 1 km. O limite do terreno fica a 20 km, para lá do
// horizonte que se vê a norte (14 a 17 km).
// Até REAL_ATE, é a própria distância. O ponto a 70 m serve só para a curva
// começar com a mesma inclinação.
const DISTANCIA_REAL = criarFaixa([
  [70, 70], [REAL_ATE, REAL_ATE], [100, 300], [112, 1000], [150, 2200], [250, 5000],
  [FIM_DO_TERRENO, 20000],
]);
export const distanciaReal = (d) => (d <= REAL_ATE ? d : DISTANCIA_REAL(d));

// O inverso: a distância na cena de um ponto a uma distância real.
export function distanciaNaCena(real) {
  let [a, b] = [0, FIM_DO_TERRENO];
  for (let k = 0; k < 40; k += 1) {
    const meio = (a + b) / 2;
    if (distanciaReal(meio) < real) a = meio;
    else b = meio;
  }
  return (a + b) / 2;
}

// Altura de um ponto que se vê "angulo" graus acima (+) ou abaixo (-) do
// horizonte, a uma certa distância da varanda.
export const alturaDoAngulo = (angulo, distancia) =>
  OLHOS_NA_VARANDA + distancia * Math.tan(angulo * RAD);

// A curvatura da Terra, com a refração da atmosfera (k = 0,13), baixa o que está longe.
const queda = (distancia) => (distancia * distancia * 0.87) / (2 * 6371000);

function alturaDosDados(x, z) {
  const d = Math.hypot(x, z);
  if (d <= REAL_ATE - 2) return alturaPerto(x, z);
  const rumo = Math.atan2(x, -z) / RAD;
  const real = distanciaReal(d);
  // Mantém o ângulo do ponto real visto à altura dos olhos na varanda.
  const encurtada = OLHOS_NA_VARANDA + (d * (alturaLonge(rumo, real) - queda(real) - OLHOS_NA_VARANDA)) / real;
  if (d >= REAL_ATE + 2) return encurtada;
  const k = suavizar(REAL_ATE - 2, REAL_ATE + 2, d);
  return alturaPerto(x, z) + (encurtada - alturaPerto(x, z)) * k;
}

// Coordenadas de textura em metros reais. Onde a distância é encurtada, a
// textura ficava esticada em riscas nas encostas. Assim, longe fica tão pequena
// como seria a quilómetros, e a GPU mostra a sua cor média.
export function texturaReal(x, z) {
  const d = Math.hypot(x, z);
  const k = d <= REAL_ATE ? 1 : distanciaReal(d) / d;
  return [(x * k) / 6, (z * k) / 6];
}

// Normal do terreno para a luz. Onde a distância é encurtada, as encostas da
// cena ficam muito mais inclinadas do que as reais, e a luz fazia-as parecer
// penhascos. Por isso, a normal vem da inclinação real: ao longo do rumo, em
// metros reais, e de lado, também em metros reais (rumo x distância real).
export function normalDoTerreno(x, z) {
  const d = Math.hypot(x, z);
  if (d <= REAL_ATE) return null;
  const rumo = Math.atan2(x, -z) / RAD;
  const real = distanciaReal(d);
  const passo = Math.max(2, real * 0.01);
  const aoLongo = (alturaLonge(rumo, real + passo) - alturaLonge(rumo, real - passo)) / (2 * passo);
  const graus = (passo / real) / RAD;
  const deLado = (alturaLonge(rumo + graus, real) - alturaLonge(rumo - graus, real)) / (2 * passo);
  // Direções no mundo: para fora (ao longo do rumo) e para a direita.
  const [fx, fz] = [Math.sin(rumo * RAD), -Math.cos(rumo * RAD)];
  const [lx, lz] = [-fz, fx];
  const n = [-(aoLongo * fx + deLado * lx), 1, -(aoLongo * fz + deLado * lz)];
  const m = Math.hypot(...n);
  return n.map((v) => v / m);
}

// --- Zonas planas ---
// A base da torre e o caminho da abertura, a sul, ficam à altura 0. Por baixo
// de cada cena, o chão também é plano.
function plataformaDaTorre(x, z) {
  const base = 1 - suavizar(9, 16, Math.hypot(x, z));
  // O caminho da abertura: de 0 a 30 m para sul, com 8 m de largura.
  const caminho = (1 - suavizar(4, 9, Math.abs(x))) * (1 - suavizar(28, 36, z)) * suavizar(-4, 2, z);
  return Math.max(base, caminho);
}

// A BA11 e Moura ficam a 16 m uma da outra. Por isso, as três cenas ficam à
// mesma altura: a média do terreno por baixo delas. O chão plano de cada cena é
// um disco (CHAO_DAS_CENAS) que só aparece com a cena, pelos binóculos. O terreno
// nunca é levantado: entre os 70 e os 100 m, a direito para este, ele está até
// 15 m mais abaixo, e uma zona plana levantada fazia um monte que não existe.
// Só se baixa o pouco terreno que ficaria acima do disco.
const CENTROS_DAS_CENAS = NOMES_DAS_CENAS.map(posicaoDaCena);
export const ALTURA_DAS_CENAS = CENTROS_DAS_CENAS.reduce((s, [x, z]) => s + alturaDosDados(x, z), 0) / CENTROS_DAS_CENAS.length;
export const CHAO_DAS_CENAS = { raio: 30, folga: 0.15 };
const PLATAFORMAS_DAS_CENAS = CENTROS_DAS_CENAS.map(([x, z]) => ({ x, z, raio: CHAO_DAS_CENAS.raio + 1, margem: 5 }));

// À escala real, a BA11 precisa de mais chão: a pista e o hangar, 50 m
// atrás dela. É um retângulo de cantos redondos, em coordenadas da cena (+Z para
// a torre). Plano até "margem" metros da borda, e depois desce até ao terreno.
export const CHAO_DA_BA11 = { cx: 0, cz: -37, hx: 64, hz: 49, canto: 10, margem: 6 };
const [BA11_X, BA11_Z] = posicaoDaCena('ba11');
const BA11_ANGULO = -RUMOS.ba11 * RAD; // a rotação do grupo da cena

// Do mundo para a cena da BA11, e ao contrário.
export function naCenaDaBA11(x, z) {
  const [dx, dz] = [x - BA11_X, z - BA11_Z];
  const [c, s] = [Math.cos(BA11_ANGULO), Math.sin(BA11_ANGULO)];
  return [dx * c - dz * s, dx * s + dz * c];
}
export function daCenaDaBA11(x, z) {
  const [c, s] = [Math.cos(BA11_ANGULO), Math.sin(BA11_ANGULO)];
  return [BA11_X + x * c + z * s, BA11_Z - x * s + z * c];
}

// Distância com sinal à borda do chão da BA11 (negativa dentro), na cena.
export function bordaDoChaoDaBA11(xc, zc) {
  const { cx, cz, hx, hz, canto } = CHAO_DA_BA11;
  const qx = Math.abs(xc - cx) - (hx - canto);
  const qz = Math.abs(zc - cz) - (hz - canto);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - canto;
}

function semPlataformas(x, z) {
  let y = alturaDosDados(x, z);
  const torre = plataformaDaTorre(x, z);
  if (torre > 0) y *= 1 - torre;
  // Debaixo do disco de uma cena, o terreno fica um pouco abaixo dele.
  const naBA11 = 1 - suavizar(1, 6, bordaDoChaoDaBA11(...naCenaDaBA11(x, z)));
  const k = Math.max(naBA11, ...PLATAFORMAS_DAS_CENAS.map((p) => 1 - suavizar(p.raio, p.raio + p.margem, Math.hypot(x - p.x, z - p.z))));
  const teto = ALTURA_DAS_CENAS - CHAO_DAS_CENAS.folga;
  if (k > 0 && y > teto) y += (teto - y) * k;
  return y;
}

// Rumo e distância de um ponto, vistos da varanda.
export function daVaranda(x, z) {
  const [dx, dz] = [x - VARANDA[0], z - VARANDA[1]];
  return { rumo: Math.atan2(dx, -dz) / RAD, distancia: Math.hypot(dx, dz) };
}

// O contrário: um ponto do mundo a partir do rumo e da distância.
export const aPartirDaVaranda = (rumo, distancia) => [
  VARANDA[0] + Math.sin(rumo * RAD) * distancia,
  VARANDA[1] - Math.cos(rumo * RAD) * distancia,
];

// Clareiras a norte que a vegetação evita (vegetacao.js). O terreno não muda aí.
const DISTANCIA_PROJETOS = 112;
const ELEVACAO_DOS_PROJETOS = [0, 0.8, 0, 0];
export const LUGARES_DOS_PROJETOS = [-33, -25, -17, -9].map((rumo, i) => {
  const x = Math.sin(rumo * RAD) * DISTANCIA_PROJETOS;
  const z = -Math.cos(rumo * RAD) * DISTANCIA_PROJETOS;
  return { rumo, x, y: semPlataformas(x, z) + ELEVACAO_DOS_PROJETOS[i], z };
});

export function alturaTerreno(x, z) {
  return semPlataformas(x, z);
}

// --- Lugares vistos na fotografia do norte ---
// O ajuste ao relevo LiDAR deu a orientação da fotografia: distância focal de
// 2534 px (na versão de 2212 px), rumo do centro -21,15 graus e horizonte
// visível 0,35 graus abaixo do horizontal.
export const FOTO = { focal: 2534, centro: -21.15, horizonte: 743, descida: 0.35 };
export const naFoto = (x, y) => [
  FOTO.centro + Math.atan((x - 1106) / FOTO.focal) / RAD,
  Math.atan((FOTO.horizonte - y) / FOTO.focal) / RAD - FOTO.descida,
];

// O ponto do terreno que se vê da varanda num rumo e num ângulo: o primeiro em
// que a linha de visão chega ao chão. Null se não chegar.
export function pontoVisto(rumo, angulo, de = 40) {
  for (let d = de; d < FIM_DO_TERRENO; d += 0.5) {
    const [x, z] = aPartirDaVaranda(rumo, d);
    if (alturaTerreno(x, z) >= alturaDoAngulo(angulo, d)) return [x, z, d];
  }
  return null;
}

// --- Aceiros ---
// Um aceiro é uma parte quase plana no meio de uma encosta. "plano" e "encosta"
// vão de 0 a 1. Só há dados finos até 110 m da torre.
function declive(x, z, h) {
  return Math.hypot(
    alturaTerreno(x + h, z) - alturaTerreno(x - h, z),
    alturaTerreno(x, z + h) - alturaTerreno(x, z - h)
  ) / (2 * h);
}
export function aceiroEm(x, z) {
  const d = Math.hypot(x, z);
  if (d < 10 || d > REAL_ATE) return { plano: 0, encosta: 0 };
  const encosta = suavizar(0.1, 0.22, declive(x, z, 4));
  return { plano: (1 - suavizar(0.07, 0.18, declive(x, z, 0.5))) * encosta, encosta };
}

// --- Malha fina ---
// A malha do terreno tem vértices de 2 em 2 m, e um aceiro tem 4 a 6 m. Por isso,
// até REAL_ATE há uma malha própria, em leque, e a do terreno passa por baixo dela.
export const MALHA_FINA = { de: 5, ate: REAL_ATE };

// Distância, em metros, de um ponto à margem da malha fina (negativa se estiver fora).
export function dentroDaMalhaFina(x, z) {
  const d = Math.hypot(x, z);
  return Math.min(d - MALHA_FINA.de, MALHA_FINA.ate - d);
}

// --- Cores do chão ---
// Cada cor é um fator que multiplica a cor do terreno, em sRGB. A geometria
// guarda a diferença para 1 (material.js explica porquê).
export const COR_DO_TERRENO = '#c2a262';
const fator = (r, g, b) => [r / 0xc2, g / 0xa2, b / 0x62];
const CORES = {
  terra: fator(0xbe, 0x90, 0x68),
  aceiro: fator(0xc4, 0x99, 0x6c),
  erva: fator(0xae, 0x9c, 0x5e),
  mato: fator(0x6f, 0x72, 0x42),
  monte: fator(0x56, 0x62, 0x3a),
  arvoredo: fator(0x74, 0x7f, 0x58),
  seara: fator(0xbc, 0xa2, 0x70),
};
const misturar = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// A estrada de acesso: sai do terreiro, segue para norte pelo dorso e, a cerca
// de 96 m, passa a lomba e desce até um cruzamento. Da varanda, deixa de se ver na
// lomba. Traçada no LiDAR (as partes lisas e pouco inclinadas do chão), em metros
// reais a partir do centro da torre: [x, z].
const ESTRADA = [
  [-2.3, 6], [-7, -2], [-12, -10], [-14.5, -22], [-15.5, -34], [-17, -46], [-17, -62],
  [-18, -78], [-17.5, -92], [-16, -104], [-17, -120], [-22, -140], [-30, -152], [-36, -168], [-40, -188],
];
const MEIO_CAMINHO = 3.9;
const FIM_DA_ESTRADA = 200; // metros reais
// Distância ao eixo da estrada, em metros reais. Para lá de REAL_ATE, o ponto da
// cena é levado à distância real no mesmo rumo.
export function aoCaminho(x, z) {
  const d = Math.hypot(x, z);
  if (d < 4) return Infinity;
  const k = d <= REAL_ATE ? 1 : distanciaReal(d) / d;
  if (d * k > FIM_DA_ESTRADA) return Infinity;
  const [px, pz] = [x * k, z * k];
  let menor = Infinity;
  for (let i = 1; i < ESTRADA.length; i += 1) {
    const [ax, az] = ESTRADA[i - 1];
    const [bx, bz] = ESTRADA[i];
    const [ux, uz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz)));
    menor = Math.min(menor, Math.hypot(px - ax - ux * t, pz - az - uz * t));
  }
  return menor;
}

export function corDoTerreno(x, z) {
  const { rumo, distancia } = daVaranda(x, z);
  if (distancia < 4) return [1, 1, 1];
  const mancha = 0.5 + 0.5 * Math.sin(x * 0.13 + 2 * Math.sin(z * 0.07)) * Math.cos(z * 0.11 - x * 0.03);
  // Perto: erva seca no que é plano e mato nas encostas. Nos aceiros, terra.
  const { plano, encosta } = aceiroEm(x, z);
  let cor = misturar(CORES.erva, CORES.mato, Math.min(1, 0.8 * encosta + 0.4 * mancha));
  cor = misturar(cor, CORES.aceiro, (0.85 - 0.4 * mancha) * plano);
  // Longe: o mato dos montes e, depois, a planície arborizada com searas.
  cor = misturar(cor, CORES.monte, suavizar(REAL_ATE, 100, distancia));
  // Três ondas sem um múltiplo comum: as searas ficam irregulares e não se repetem.
  const ondas = Math.sin(rumo * 0.31 + 1.7 * Math.sin(distancia * 0.041)) +
    0.8 * Math.sin(distancia * 0.113 + rumo * 0.17) + 0.6 * Math.sin(rumo * 0.83 - distancia * 0.057);
  const seara = suavizar(1.1, 1.7, ondas);
  cor = misturar(cor, misturar(CORES.arvoredo, CORES.seara, 0.8 * seara), suavizar(150, 200, distancia));
  cor = misturar(CORES.terra, cor, suavizar(MEIO_CAMINHO - 0.8, MEIO_CAMINHO + 1.4, aoCaminho(x, z)));
  // O terreiro à volta da torre também é de terra batida.
  return misturar(CORES.terra, cor, suavizar(9, 16, Math.hypot(x, z)));
}
