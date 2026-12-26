// Post Territorial da Salvada: a patrulha sai do posto para uma ocorrência. 
// Não guarda estado: tudo depende só dos segundos desde que se vê a cena pelos binóculos
// (relogio.missao()). Não usa o three.js, por isso pode ser testada em Node.
// Na cena, +X é a direita, +Z fica virado para a torre e y = 0 é o chão.

import { criarFaixa } from './faixas.js';
import { limitar, suavizar } from './util.js';

const RAD = Math.PI / 180;

// --- A aldeia, à escala real ---
// As casas ficam para trás, para a rua passar à frente delas. Cada casa: centro
// (x, z), largura (x), altura e profundidade (z). A planta conta com o beiral do
// telhado (testes). A primeira casa fica atrás do posto.
const AUMENTO = 1.6;
const RECUO = -4.5;
const casa = (x, z, l, a, p, faixa) => ({ x: x * AUMENTO, z: z * AUMENTO + RECUO, l: l * AUMENTO, a: a * AUMENTO, p: p * AUMENTO, faixa });
export const CASAS = [
  { ...casa(0, 0, 4, 2.4, 3, 'azul'), x: -14.5, z: -12 },
  casa(-2.2, 1, 3.6, 2.2, 3, 'amarelo'),
  casa(6.9, 0.5, 4.2, 2.5, 3, 'azul'),
  casa(3.1, -4.5, 4.4, 2.8, 3, 'amarelo'),
  casa(-4.6, -7, 4.2, 3.4, 3, 'azul'),
];
export const TORRE_SINEIRA = { x: 0.2 * AUMENTO, z: -6 * AUMENTO + RECUO, l: 2 * AUMENTO, a: 8 * AUMENTO, p: 2 * AUMENTO };
// O posto fica à esquerda, com a garagem virada para a rua (+Z). "garagem" é o
// centro da porta em x, e a sua largura.
export const POSTO = { x: -12.5, z: -4, l: 8, a: 3.6, p: 7, garagem: { x: -12.5, l: 3 } };
// A rua passa à frente das casas, do posto até à saída da cena, à direita.
export const RUA = { z: 4, largura: 6 }; // o caminho acaba aqui (testado)

// À direita, depois do chão plano da cena, a estrada sobe com o terreno. Altura,
// em metros, medida no terreno ao longo da rua (testado).
export const alturaDaRua = criarFaixa([
  [30, 0], [36, 0.8], [40, 1.2], [44, 1.75], [48, 2.63], [52, 3.68], [56, 3.94], [62, 3.95],
]);
const subidaDaRua = (x) => (alturaDaRua(x + 0.05) - alturaDaRua(x - 0.05)) / 0.1;

// --- A viatura: um Nissan Patrol de 3 portas, à escala real ---
// Medidas aproximadas (cerca de 3,6 m). A origem da viatura é o meio
// do eixo de trás, no chão, e a frente aponta para o rumo.
export const PATROL = { comprimento: 3.6, largura: 1.69, altura: 1.85, eixos: 2.35, frente: 0.55, roda: 0.38 };
PATROL.tras = PATROL.comprimento - PATROL.eixos - PATROL.frente; // de trás até ao eixo
export const VIRAGEM_MAXIMA = 35 * RAD; // das rodas da frente, como num carro real

// --- O caminho ---
// A curvatura (1/raio, positiva a virar para +X) é dada pela distância percorrida,
// com subidas suaves. Assim, as rodas da frente viram sem saltos e a viatura
// nunca roda no mesmo sítio. A posição vem de integrar o rumo.
const RAMPA = 1.5;
const RAIO = 4.5;
const ARCO = (Math.PI / 2 - RAMPA / RAIO) * RAIO; // o resto da viragem de 90°
// O eixo de trás começa dentro da garagem, encostado à parede do fundo.
const INICIO = { x: POSTO.garagem.x, z: POSTO.z - POSTO.p / 2 + 0.25 + PATROL.tras };
// Uma viragem de 90° com estas rampas avança este tanto em z (integrado à parte).
const AVANCO_DA_VIRAGEM = (() => {
  let [z, rumo] = [0, 0];
  for (let d = 0; d < 2 * RAMPA + ARCO; d += 0.001) {
    const k = (suavizar(0, RAMPA, d) - suavizar(RAMPA + ARCO, 2 * RAMPA + ARCO, d)) / RAIO;
    z += Math.cos(rumo + (k * 0.001) / 2) * 0.001;
    rumo += k * 0.001;
  }
  return z;
})();
const RECTA = RUA.z - INICIO.z - AVANCO_DA_VIRAGEM; // a direito, até a viragem acabar na rua
const curvaturaEm = (d) => {
  const sobe = suavizar(RECTA, RECTA + RAMPA, d);
  const desce = suavizar(RECTA + RAMPA + ARCO, RECTA + 2 * RAMPA + ARCO, d);
  return (sobe - desce) / RAIO;
};

// Cada eixo conta o caminho que fez, também a subir, para as rodas não deslizarem.
const PASSO = 0.005;
const TABELA = (() => {
  const linhas = [];
  let [x, z, rumo, tras, frente] = [INICIO.x, INICIO.z, 0, 0, 0];
  for (let d = 0; d <= 100; d += PASSO) {
    const k = curvaturaEm(d);
    linhas.push({ x, z, rumo, tras, frente });
    const meio = rumo + (k * PASSO) / 2;
    const declive = subidaDaRua(x) * Math.sin(meio);
    x += Math.sin(meio) * PASSO;
    z += Math.cos(meio) * PASSO;
    rumo += k * PASSO;
    tras += PASSO * Math.hypot(1, declive);
    // As rodas da frente fazem um caminho mais longo, na curva.
    frente += (PASSO / Math.cos(Math.atan(PATROL.eixos * k))) * Math.hypot(1, subidaDaRua(x + PATROL.eixos) * Math.sin(meio));
  }
  return linhas;
})();

function caminhoEm(d) {
  const i = limitar(d / PASSO, 0, TABELA.length - 1.001);
  const [a, b] = [TABELA[Math.floor(i)], TABELA[Math.floor(i) + 1]];
  const f = i - Math.floor(i);
  const mistura = (k) => a[k] + (b[k] - a[k]) * f;
  return { x: mistura('x'), z: mistura('z'), rumo: mistura('rumo'), tras: mistura('tras'), frente: mistura('frente') };
}

// --- O tempo ---
// Parada 1 s, sai devagar e vira a menos de 4 m/s, e depois acelera até sair.
const distancia = criarFaixa([
  [0, 0], [1, 0], [2, 1.2], [3, 3.6], [4, 6.8], [5, 10.3], [6, 14], [7, 18.6], [8, 24.6], [9, 32], [10, 40.6],
  [11, 50.2], [12, 61], [13, 73], [14, 85.5], [15, 98],
]);
// Distância ao longo do caminho em que o centro da viatura entra na rua.
const naRua = (() => {
  for (let d = 0; ; d += PASSO) {
    const { z, rumo } = caminhoEm(d);
    if (z + Math.cos(rumo) * (PATROL.eixos / 2) > RUA.z - RUA.largura / 2) return d;
  }
})();
const instanteEm = (d) => {
  let s = 1;
  while (distancia(s) < d) s += 0.001;
  return s;
};

// "parte": começa a andar. "luzes": entra na rua e liga as luzes azuis.
// "fim": já fora de vista, à direita.
export const MARCAS = { parte: 1, luzes: instanteEm(naRua), fim: 12 };

// Imagem parada (testes e movimento reduzido): na rua, já com as luzes.
export const RETRATO = 6;

// Inclinações da carroçaria, em radianos: para fora da curva, proporcional à
// aceleração lateral (curvatura × velocidade²), e a traseira a baixar ao arrancar.
// As velocidades e a aceleração são medidas numa janela larga, para não abanar.
const ROLAMENTO = 0.8 * RAD; // por m/s²
const AFUNDAMENTO = 0.6 * RAD; // por m/s²
const velocidadeEm = (s, j) => (distancia(s + j) - distancia(s - j)) / (2 * j);

// Posição do eixo de trás (no chão), rumo (radianos, 0 = +Z, positivo para +X), viragem das
// rodas da frente, ângulo de cada roda, inclinações e se se desenha.
export function viaturaEm(segundos) {
  const s = limitar(segundos, 0, MARCAS.fim);
  const d = distancia(s);
  const { x, z, rumo, tras, frente } = caminhoEm(d);
  const xFrente = x + Math.sin(rumo) * PATROL.eixos;
  const k = curvaturaEm(d);
  const a = (velocidadeEm(s + 0.2, 0.1) - velocidadeEm(s - 0.2, 0.1)) / 0.4;
  // A carroçaria demora a inclinar: média da aceleração lateral em 0,3 s.
  let lateral = 0;
  for (let i = -3; i <= 3; i += 1) {
    const t = s + i * 0.05;
    lateral += (curvaturaEm(distancia(t)) * velocidadeEm(t, 0.05) ** 2) / 7;
  }
  return {
    x, y: alturaDaRua(x), z, rumo,
    // Nariz para cima a subir: a diferença de altura entre os dois eixos.
    subida: Math.asin(limitar((alturaDaRua(xFrente) - alturaDaRua(x)) / PATROL.eixos, -1, 1)),
    viragem: Math.atan(PATROL.eixos * k),
    rodas: { tras: tras / PATROL.roda, frente: frente / PATROL.roda },
    rolamento: limitar(ROLAMENTO * lateral, -3 * RAD, 3 * RAD),
    arfagem: limitar(AFUNDAMENTO * a, -2 * RAD, 2 * RAD),
    luzes: segundos >= MARCAS.luzes,
    visivel: segundos < MARCAS.fim,
  };
}

// Brilho de cada luz azul, de 0 a 1, em alternância. Depende da fase do
// movimento contínuo, com um número inteiro de voltas por ciclo. Na fase 0
// (imagens paradas) só a da esquerda está acesa. Não usa ondaEm(), de
// movimento.js, porque movimento.js importa este módulo (RETRATOS).
export const PISCAS = 120; // por CICLO (80 s): 1,5 por segundo
export function luzesEm(segundos, fase) {
  if (segundos < MARCAS.luzes) return [0, 0];
  const onda = Math.cos(2 * Math.PI * PISCAS * fase);
  return [suavizar(0, 0.3, onda), suavizar(0, 0.3, -onda)];
}
