// Quem é quem na equipa em GNR-UEPS-Moura e onde cada um fica na fila. Não usa o three.js.

import { linhaDoFogo } from './missao.js';

// Da direita para a esquerda, por onde avançam. Cada um vai de x = "de" até "ate",
// a "distancia" metros da linha do fogo. "passada" são os metros por ciclo de
// passos, e "rumo" é para onde está virado (0 = fogo, 90 = esquerda, -90 = direita).
// Depois, sai em "partida" e fica em x = "fila", nas costas do chefe.
export const EQUIPA = [
  { papel: 'bombito', leque: true, de: 8.4, ate: 3.4, distancia: 2, rumo: 42, passada: 0.6, escala: 1, partida: 15.4, fila: -6.23 }, // consolida
  { papel: 'batedor', de: 6.7, ate: 1.7, distancia: 1.45, rumo: 36, passada: 0.63, escala: 1.03, partida: 14.6, fila: -8.78 },
  { papel: 'batedor', de: 5.1, ate: 0.1, distancia: 1.4, rumo: 40, passada: 0.57, escala: 0.98, partida: 14.5, fila: -7.39 },
  { papel: 'bombito', de: 3.5, ate: -1.5, distancia: 2.7, rumo: 30, passada: 0.61, escala: 1.01, partida: 14.5, fila: -4.85 }, // baixa as chamas
  { papel: 'chefe', de: 1.4, ate: -3.6, distancia: 3.6, rumo: 62, passada: 0.64, escala: 1 }, // vai à frente
];
export const BOMBITOS = [0, 3];
export const BATEDORES = [1, 2];
export const CHEFE = 4;

export const noCaminho = ({ distancia }, x) => linhaDoFogo(x) + distancia;

export const filaZ = noCaminho(EQUIPA[CHEFE], EQUIPA[CHEFE].ate) - 0.25;
// Passam pelo lado do fogo. Esta passagem tem de ficar livre até passar o último.
export const passagemZ = filaZ - 1.25;

// Lugar de cada um quando a fila está formada: [x, z].
export const LUGARES = EQUIPA.map((e) =>
  (e.papel === 'chefe' ? [e.ate, noCaminho(e, e.ate)] : [e.fila, filaZ]));
