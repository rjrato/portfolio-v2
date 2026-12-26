// O fogo e o fumo da animação GNR-UEPS-Moura: quanto arde e quanto fumo há em cada ponto
// da linha de fogo, em cada instante.
//
// - Chamas: cada elemento da equipa tira-lhes uma parte e a água apaga o que sobra.
// - Fumo: onde as chamas se apagam, levanta do chão. Depois de tudo apagado,
//   desfaz-se.
//
// A equipa e a água avançam sempre para a esquerda (-X), por isso uma chama que
// baixou não volta a subir. Basta saber onde vai cada uma nesse instante, não é
// preciso guardar estado.
//
// Os shaders repetem estas contas, por isso mudam-se
// sempre em conjunto. Não usa o three.js, para se poder testar em Node.

import { COMBATE, EQUIPA, posicaoDe } from './equipa.js';
import { CHEGADAS, tempoDaPassagem } from './missao.js';
import { limitar, suavizar } from './util.js';

// Por onde começa e acaba a linha de fogo (incendio.js).
export const LINHA = { de: -21, ate: 17 };

// Quem baixa as chamas, pela ordem em que passa, a parte que tira e a distância da
// pessoa ao ponto onde a água ou o batedor atuam. O leque deixa tudo apagado.
export const EFEITOS = [
  { quem: 3, tira: 0.4, alcance: 1.6 },   // o jato baixa as chamas
  { quem: 2, tira: 0.2, alcance: 0.95 },  // os batedores tiram-lhes o oxigénio
  { quem: 1, tira: 0.2, alcance: 0.85 },  // 2º batedor
  { quem: 0, tira: 0.2, alcance: 1.4 },   // o leque consolida
];
const MEIA_FRENTE = 0.8; // metros em que cada efeito aparece, para cada lado

// A Frente da água é o lugar mais à esquerda onde ela já caiu. Antes de cair, vem da
// direita, onde já não há chamas. Depois de acabar, o fogo que sobra para lá da
// vista do fim do zoom apaga-se logo a seguir.
const COM_AGUA = CHEGADAS.filter((c) => c.agua > 0.3);
const ULTIMA = COM_AGUA[0];
const PRIMEIRA = COM_AGUA.at(-1);
const VELOCIDADE_ANTES = 5;   // m/s
const VELOCIDADE_DEPOIS = 9;
export const APAGAR = 2.2;    // metros atrás da frente da água em que a chama se apaga

export function frenteDaAgua(segundos) {
  const tau = tempoDaPassagem(segundos);
  if (tau <= PRIMEIRA.instante) return Math.min(60, PRIMEIRA.x + (PRIMEIRA.instante - tau) * VELOCIDADE_ANTES);
  if (tau >= ULTIMA.instante) return Math.max(-60, ULTIMA.x - (tau - ULTIMA.instante) * VELOCIDADE_DEPOIS);
  // Os instantes diminuem quando x aumenta.
  const i = COM_AGUA.findIndex((c) => c.instante <= tau);
  const a = COM_AGUA[i - 1];
  const b = COM_AGUA[i];
  return a.x + (b.x - a.x) * ((tau - a.instante) / (b.instante - a.instante));
}

// Frentes neste instante, para o shader, uma por efeito, e a da água.
export function frentesEm(segundos) {
  const combate = Math.min(segundos, COMBATE);
  return {
    equipa: EFEITOS.map(({ quem, alcance }) => posicaoDe(quem, combate).x - alcance * EQUIPA[quem].escala),
    agua: frenteDaAgua(segundos),
  };
}

// Quanto arde em x, de 0 a 1. O shader faz a mesma conta (chamaEm, em CHAMA_GLSL).
export function chamaEm(x, { equipa, agua }) {
  let arde = 1;
  EFEITOS.forEach(({ tira }, i) => {
    arde -= tira * suavizar(equipa[i] - MEIA_FRENTE, equipa[i] + MEIA_FRENTE, x);
  });
  return limitar(arde, 0, 1) * (1 - suavizar(agua, agua + APAGAR, x));
}

export const CHAMA_GLSL = /* glsl */ `
  uniform vec4 uEquipa; // frentes da equipa, pela ordem em que passam
  uniform float uAgua;  // frente da água
  float chamaEm(float x) {
    vec4 passou = smoothstep(uEquipa - ${MEIA_FRENTE.toFixed(2)}, uEquipa + ${MEIA_FRENTE.toFixed(2)}, vec4(x));
    float arde = 1.0 - dot(passou, vec4(${EFEITOS.map((e) => e.tira.toFixed(2)).join(', ')}));
    return clamp(arde, 0.0, 1.0) * (1.0 - smoothstep(uAgua, uAgua + ${APAGAR.toFixed(2)}, x));
  }
`;

// Instante em que x fica apagado. Pode ser negativo: a ponta direita já começa apagada.
export function apagadoEm(x) {
  const arde = (s) => chamaEm(x, frentesEm(s)) > 0.02;
  if (!arde(0)) return -1;
  let [a, b] = [0, 40];
  while (b - a > 0.01) {
    const meio = (a + b) / 2;
    if (arde(meio)) a = meio;
    else b = meio;
  }
  return b;
}

// --- Fumo ---
// Sem fogo, o fumo deixa de nascer. Levanta do chão, da direita para a esquerda,
// e depois desfaz-se. Em cada ponto, só começa a levantar depois de a chama se
// apagar. Esse instante segue uma linha reta, um pouco depois de apagadoEm(x),
// por isso o shader só precisa de dois números.
const SUBIDA = 1.9;        // m/s
const VELOCIDADE = 4.35;   // m/s a que o início avança para a esquerda, perto da velocidade da água
const FOLGA = 0.3;         // segundos depois de a chama se apagar
export const DESFAZER = 12; // segundos, depois de tudo apagado

const pontosDaLinha = Array.from({ length: 4 * (LINHA.ate - LINHA.de) + 1 }, (_, i) => LINHA.de + i / 4);
const INICIO_EM_ZERO = FOLGA + Math.max(
  ...pontosDaLinha.filter((x) => chamaEm(x, frentesEm(0)) > 0.02).map((x) => apagadoEm(x) + x / VELOCIDADE)
);
export const TUDO_APAGADO = Math.max(...pontosDaLinha.map(apagadoEm));

// "subiu" são os metros que o fumo já levantou em x = 0 (negativo antes de
// começar). Por cada metro para a direita, são mais DECLIVE. "resta" vai de 1
// (todo) a 0.
export const DECLIVE = SUBIDA / VELOCIDADE;
export function fumoEm(segundos) {
  return {
    subiu: SUBIDA * (segundos - INICIO_EM_ZERO),
    resta: 1 - suavizar(TUDO_APAGADO, TUDO_APAGADO + DESFAZER, segundos),
  };
}

// Quanto fumo há à altura "y", de 0 a 1. O "ruido" vai de -0,5 a 0,5 e torna a
// borda irregular. Enquanto não levanta, é sempre 1. O shader faz a mesma conta.
const BORDA = 14; // metros
export const levantouEm = (x, y, ruido, { subiu }) =>
  suavizar(-BORDA, 0, Math.max(0, y + 3) + 8 * (ruido + 0.5) - (subiu + DECLIVE * x));

export const FUMO_GLSL = /* glsl */ `
  uniform vec2 uFumo; // metros que já levantou em x = 0 e quanto resta
  float levantouEm(vec2 p, float ruido) {
    return smoothstep(${(-BORDA).toFixed(1)}, 0.0,
      max(0.0, p.y + 3.0) + 8.0 * (ruido + 0.5) - uFumo.x - ${DECLIVE.toFixed(4)} * p.x);
  }
`;
