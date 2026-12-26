// FAP-BA11: um Alpha Jet rola até ao ponto de espera e descola. Não guarda
// estado, tudo depende só dos segundos desde que se vê a cena pelos binóculos
// (relogio.missao()). Não usa o three.js, por isso pode ser testado em Node.
// Na cena, +X é a direita, +Z fica virado para a torre e y = 0 é o chão.

import { criarFaixa } from './faixas.js';
import { limitar, suavizar } from './util.js';

const RAD = Math.PI / 180;

// Medidas do Alpha Jet, em metros reais e aproximadas: a cena está à escala real. 
// A origem é o ponto em que as rodas de trás tocam o chão, e o nariz
// aponta para +X. "frente" e "tras" vão da origem às pontas, "eixos" é a
// distância das rodas de trás à roda do nariz e "cauda" é a altura do ponto
// mais baixo da cauda.
export const ALPHA_JET = { frente: 7.6, tras: 5.63, envergadura: 9.11, altura: 4.19, eixos: 4.7, cauda: 1.1, rodaTras: 0.31, rodaNariz: 0.19 };

// A linha da pista. À frente dela (+Z), o terreno desce depressa.
export const PISTA = { z: -3, largura: 18 };

// Edifícios da cena: centro (x, z), largura (x), profundidade (z) e altura. O
// hangar fica 50 m atrás da pista.
export const EDIFICIOS = {
  hangar: { x: -30, z: -65.5, l: 70, p: 25, a: 11 },
  torre: { x: 18, z: -40, l: 5, p: 5, a: 16 },
  anexo: { x: 24, z: -40, l: 12, p: 8, a: 4.5 },
};

// Instantes, em segundos.
// "entra": o nariz entra na vista mais larga. "espera": pára no ponto de espera.
// "acelera": 3 s depois, o motor acelera. "rotacao": o nariz começa a subir.
// "descolagem": as rodas de trás largam a pista. "fim": já fora de vista.
export const MARCAS = { motor: 0, entra: 1.5, espera: 6, acelera: 9, rotacao: 12, descolagem: 12.7, fim: 15 };

// Imagem parada
export const RETRATO = 11;

// Rola a 6 m/s e trava até parar no ponto de espera, todo à vista. Os pontos
// antes do início fazem-no já vir a rolar a velocidade constante. Depois, acelera
// com 4,5 m/s², roda o nariz por volta de x = 2 e descola por volta de x = 13.
const ESPERA_X = -18;
const posicaoX = criarFaixa([
  [-6, -83.6], [-3, -65.6], [MARCAS.entra, -38.6], [3.5, -26.6], [MARCAS.espera, ESPERA_X], [MARCAS.acelera, ESPERA_X],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((tau) => [MARCAS.acelera + tau, ESPERA_X + 2.25 * tau * tau]),
]);
// O nariz sobe 9°, rodando sobre as rodas de trás, antes de estas largarem a pista.
const inclinacao = criarFaixa([[MARCAS.rotacao, 0], [MARCAS.rotacao + 0.8, 9], [MARCAS.fim, 9]]);
// Depois, sobe com um ângulo de subida menor do que o do nariz.
const altura = criarFaixa([
  [MARCAS.descolagem, 0], [MARCAS.descolagem + 0.7, 0.3], [MARCAS.descolagem + 1.7, 1.5], [MARCAS.descolagem + 2.7, 3.6],
]);

// Potência do motor, de 0,25 (a rolar) a 1. Serve para a distorção de calor e o som.
export const motorEm = (segundos) => 0.25 + 0.75 * suavizar(MARCAS.acelera, MARCAS.acelera + 1, segundos);

// Posição da origem do avião, inclinação do nariz (radianos, positiva a subir),
// ângulo de cada roda (radianos, a distância rolada a dividir pelo raio) e se se desenha.
export function aviaoEm(segundos) {
  const s = limitar(segundos, 0, MARCAS.fim);
  const x = posicaoX(s);
  const x0 = posicaoX(0);
  // Cada roda só gira enquanto toca o chão. A do nariz larga-o na rotação.
  const noChao = (fim) => Math.min(x, posicaoX(fim)) - x0;
  return {
    x,
    y: altura(s),
    z: PISTA.z,
    inclinacao: inclinacao(s) * RAD,
    rodas: {
      tras: noChao(MARCAS.descolagem) / ALPHA_JET.rodaTras,
      nariz: noChao(MARCAS.rotacao) / ALPHA_JET.rodaNariz,
    },
    motor: motorEm(s),
    visivel: segundos < MARCAS.fim,
  };
}

// --- Movimento contínuo (fase do relógio, de 0 a 1 por CICLO de 80 s) ---
// Cada movimento dá um número inteiro de voltas por ciclo, para o ciclo
// recomeçar sem salto. Não usa ondaEm(), de movimento.js, porque movimento.js
// importa este módulo (RETRATOS).
const onda = (fase, voltas, desvio = 0) => Math.sin(2 * Math.PI * voltas * fase + desvio);

// Manga de vento: o vento vem da direita (o avião descola contra ele), por isso
// aponta para a esquerda. Abana um pouco e desce quando o vento acalma.
// Ângulos em radianos: "rumo" em torno da vertical, "queda" abaixo da horizontal.
export const MANGA = { x: 22, z: -17, altura: 6, comprimento: 3.6 };
export function mangaEm(fase) {
  return {
    rumo: (5 * onda(fase, 31) + 2 * onda(fase, 73, 1)) * RAD,
    queda: (10 + 4 * onda(fase, 23, 2) + 1.5 * onda(fase, 89)) * RAD,
  };
}

// Farol rotativo da torre de controlo: um feixe branco e um verde, opostos, a
// 15 voltas por minuto. Brilho de 0 a 1 de cada um, visto da torre de vigia.
export const VOLTAS_DO_FAROL = 20; // por CICLO
export function farolEm(fase) {
  const feixe = (desvio) => Math.max(0, Math.cos(2 * Math.PI * VOLTAS_DO_FAROL * fase + desvio)) ** 8;
  return [feixe(0), feixe(Math.PI)];
}

// Fases das ondas da distorção de calor (pos.js), de 0 a 1.
export const VOLTAS_DO_CALOR = [160, 230, 290];
export const ondasDoCalor = (fase) => VOLTAS_DO_CALOR.map((v) => (fase * v) % 1);
