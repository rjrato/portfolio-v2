// Posição do sol na torre, a 15 de agosto.
// São fórmulas aproximadas, declinação de Cooper e equação do tempo simplificada.

const LATITUDE = 38.10594;
const LONGITUDE = -8.4957;
const DIA_DO_ANO = 227; // 15 de agosto
const FUSO_LEGAL = 1; // hora de verão em Portugal continental (UTC+1)

export const ANO_INICIAL = 1986;
export const ANO_FINAL = 2026;

const RAD = Math.PI / 180;
const phi = LATITUDE * RAD;
const declinacao = 23.44 * RAD * Math.sin(RAD * (360 / 365) * (284 + DIA_DO_ANO));

// Diferença, em minutos, entre o sol real e um sol "médio" que andasse
// sempre à mesma velocidade.
const B = RAD * (360 / 365) * (DIA_DO_ANO - 81);
const equacaoDoTempo = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);

// A Terra roda 1 grau em 4 minutos, daí o fator 4 na longitude.
const correcao = (LONGITUDE * 4 + equacaoDoTempo) / 60;

export const MEIO_DIA_SOLAR = 12 + FUSO_LEGAL - correcao;

// Devolve a altura e o azimute em graus (0 = norte, 90 = este).
export function posicaoSol(horaLegal) {
  const H = 15 * (horaLegal - MEIO_DIA_SOLAR) * RAD; // ângulo horário
  const altura = Math.asin(
    Math.sin(phi) * Math.sin(declinacao) +
    Math.cos(phi) * Math.cos(declinacao) * Math.cos(H)
  );
  const azimute = Math.atan2(
    Math.sin(H),
    Math.cos(H) * Math.sin(phi) - Math.tan(declinacao) * Math.cos(phi)
  );
  return { altura: altura / RAD, azimute: azimute / RAD + 180 };
}

// -0,833 graus tem em conta a refração da atmosfera e o raio do disco solar.
const cosNascer =
  (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(declinacao)) /
  (Math.cos(phi) * Math.cos(declinacao));
export const NASCER = MEIO_DIA_SOLAR - Math.acos(cosNascer) / RAD / 15;

// 40 anos distribuídos por igual entre o nascer do sol e o meio-dia solar.
export function horaDoAno(ano) {
  const k = (ano - ANO_INICIAL) / (ANO_FINAL - ANO_INICIAL);
  return NASCER + k * (MEIO_DIA_SOLAR - NASCER);
}

// Convenção da cena: norte = -Z, este = +X, cima = +Y.
export function direcaoSol({ altura, azimute }) {
  const h = altura * RAD;
  const a = azimute * RAD;
  return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
}

export function formatarHora(hora) {
  const minutos = Math.round(hora * 60);
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}h${String(minutos % 60).padStart(2, '0')}`;
}
