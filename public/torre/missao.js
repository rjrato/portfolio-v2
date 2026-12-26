// A missão em GNR-UEPS-Moura: onde está cada coisa em cada instante. Não guarda estado:
// tudo depende só dos segundos desde o início da missão (relogio.missao()).
// Não usa o three.js, por isso pode ser testada em Node.
// Na cena, +X é a direita, +Z fica virado para a torre e y = 0 é o chão.

import { criarFaixa } from './faixas.js';
import { limitar, suavizar } from './util.js';

// --- Medidas do helicóptero, usadas também no modelo (intervencao.js) ---
// "frente" e "tras" são os metros do centro até às pontas (rotor e cauda), já
// com a escala aplicada. Servem para saber se está fora da vista. Voa para a
// esquerda (-X). Assim, vê-se o lado esquerdo, onde está o cesto.
export const HELICOPTERO = { escala: 0.8, rumo: 192, frente: 4.4, tras: 6.1 };
// Em metros do modelo: onde prende o cabo e tamanho do cabo e do balde.
export const BALDE = { prisao: 1.2, cabo: 2.2, altura: 1.35 };

const RAD = Math.PI / 180;

// Linha do fogo, na diagonal. O helicóptero e a equipa seguem a linha direita,
// sem as ondas da frente.
export const linhaDoFogo = (x) => 1.2 - 0.17 * (x + 17);
export const frenteDoFogo = (x) => linhaDoFogo(x) + 0.5 * Math.sin(x * 0.6);

// --- Lugares no terreno ---
// Onde o helicóptero pousa (recolha.js). O rotor é o raio das pás.
export const ATERRAGEM = { x: 3.7, z: 3, rotor: 4.3 };
// Cada oliveira: x, z, rumo em graus e escala. Ficam à frente das chamas, fora do
// caminho da equipa e da zona de aterragem. "COPA" é o raio para escala 1.
export const OLIVEIRAS = [
  [-19.5, 4, 40, 0.95], [-14.6, 2.6, 200, 0.85], [-11.6, 4.4, 95, 0.9], [-16.9, 5.6, 310, 0.8],
  [-12.6, 1.6, 15, 0.7], [15.4, 0.8, 160, 0.78], [13.4, 4.6, 250, 0.95], [17, 2.2, 60, 0.9],
];
export const COPA = 1.9;

// --- Passagem do helicóptero ---
// Há uma só, perto do fim do combate. A segunda volta, para aterrar, está em recolha.js.
export const PASSAGEM = 10; // segundos: cerca de 6,5 em cena, no fim do zoom
const CHEGADA = 6.5;        // instante da missão em que a passagem começa

// Segundos desde o início da passagem. É negativo antes dela e não se repete.
export const tempoDaPassagem = (segundos) => segundos - CHEGADA;

// Instante mostrado quando a imagem está parada (testes e movimento reduzido): o
// helicóptero larga água e a equipa combate.
export const RETRATO = CHEGADA + 4;

// Entra depressa, abranda enquanto larga a água e acelera para sair. As pontas
// ficam fora da vista mais larga (zoom no início e rato no limite).
const posicaoX = criarFaixa([
  [0, 47], [1.5, 14.6], [3.2, 5.2], [5.2, -3.6], [6.9, -11], [8.6, -22.5], [10, -49],
]);
const posicaoY = criarFaixa([[0, 9.8], [1.5, 9], [3.2, 8.55], [7, 8.6], [8.5, 9.4], [10, 11.2]]);

const entre = (tau) => limitar(tau, 0, PASSAGEM);
const velocidadeX = (tau) => (posicaoX(entre(tau + 0.05)) - posicaoX(entre(tau - 0.05))) / 0.1;

function posicaoNaPassagem(tau) {
  const x = posicaoX(tau);
  // Velocidade e aceleração no sentido em que voa (-X), porque os ângulos são no
  // referencial do helicóptero. A aceleração é medida numa janela larga, para o
  // balde não abanar de repente.
  const v = -velocidadeX(tau);
  const a = (velocidadeX(tau - 0.4) - velocidadeX(tau + 0.4)) / 0.8;
  return {
    x,
    y: posicaoY(tau),
    z: linhaDoFogo(x), // por cima da frente do fogo
    inclinacao: -limitar(0.012 * (v - 3.5) + 0.012 * a, -0.05, 0.2), // nariz para baixo ao acelerar
    balanco: -limitar(0.02 * v + 0.03 * a, -0.1, 0.32), // o balde fica para trás
  };
}

// Posição, inclinação do helicóptero e ângulo do balde, em radianos. O ângulo do
// balde é em relação à vertical, e não ao helicóptero. Fora da passagem, não se desenha.
export function helicopteroEm(segundos) {
  const tau = tempoDaPassagem(segundos);
  return { ...posicaoNaPassagem(entre(tau)), visivel: tau > 0 && tau < PASSAGEM };
}

// --- Água ---
// Quantidade que sai do balde, de 0 a 1. Acaba antes de o helicóptero acelerar.
export const aguaLargada = (tau) => suavizar(2.5, 2.9, tau) * (1 - suavizar(6.5, 7.1, tau));

// Saída do balde, na cena.
export function valvulaEm(tau) {
  const { x, y, z, inclinacao, balanco } = posicaoNaPassagem(entre(tau));
  const e = HELICOPTERO.escala;
  const comprimento = BALDE.cabo + BALDE.altura;
  const lado = e * (BALDE.prisao * Math.sin(inclinacao) + comprimento * Math.sin(balanco));
  const abaixo = e * (BALDE.prisao * Math.cos(inclinacao) + comprimento * Math.cos(balanco));
  const rumo = HELICOPTERO.rumo * RAD;
  return { x: x + lado * Math.cos(rumo), y: y - abaixo, z: z - lado * Math.sin(rumo) };
}

export const QUEDA = 0.68; // segundos da válvula ao chão

// Onde está, "idade" segundos depois, a água que saiu do balde em "tau". Leva a
// velocidade do helicóptero, mas o ar trava-a depressa. Por isso, fica para trás.
export function gotaEm(tau, idade) {
  const { x, y, z } = valvulaEm(tau);
  const arrasto = 0.3;
  const avanco = velocidadeX(tau) * arrasto * (1 - Math.exp(-idade / arrasto));
  return { x: x + avanco, y: y - 5 * idade - 2.9 * idade * idade, z };
}

// Instante da passagem e lugar em que cada porção de água chega ao chão, por
// ordem de x. A "agua" é a quantidade, de 0 a 1.
export const CHEGADAS = [];
for (let largada = 2.3; largada <= 7.4; largada += 0.02) {
  CHEGADAS.push({ x: gotaEm(largada, QUEDA).x, instante: largada + QUEDA, agua: aguaLargada(largada) });
}
CHEGADAS.sort((a, b) => a.x - b.x);

// Metade da largura da água quando chega ao chão.
export const MEIA_AGUA = 1.85;
