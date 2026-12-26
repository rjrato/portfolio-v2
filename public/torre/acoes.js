// Tudo sai das mesmas funções que desenham as cenas (descolagem.js,
// patrulha.js, missao.js e recolha.js), passadas para o mundo como em
// ocorrencias.js (a cena roda -rumo em torno da vertical), e medido a partir
// dos olhos na cúpula. As distâncias das cenas são simbólicas (112 m), mas os
// movimentos são à escala real, por isso o volume e o Doppler também.

import { MARCAS as DA_BA11, aviaoEm, motorEm } from './descolagem.js';
import { CENAS, RUMOS } from './lugares.js';
import { MEDIDAS } from './medidas.js';
import { QUEDA, aguaLargada, tempoDaPassagem } from './missao.js';
import { MARCAS as DA_SALVADA, viaturaEm } from './patrulha.js';
import { T, VOLTA, vooEm } from './recolha.js';
import { DISTANCIA_CENA } from './rumos.js';
import { limitar, suavizar } from './util.js';

const RAD = Math.PI / 180;
export const SOM = 343; // m/s
export const OLHOS = [0, MEDIDAS.TERRACO + 1.6, 0];

// De coordenadas da cena para o mundo (como grupo.rotation.y = -rumo).
export function noMundo(lugar, [x, y, z]) {
  const c = CENAS[lugar];
  const a = -RUMOS[lugar] * RAD;
  return [c.x + x * Math.cos(a) + z * Math.sin(a), c.y + y, c.z - x * Math.sin(a) + z * Math.cos(a)];
}
const aosOlhos = (p) => Math.hypot(p[0] - OLHOS[0], p[1] - OLHOS[1], p[2] - OLHOS[2]);

// O volume cai com 1/distância, a partir da distância da cena.
const pelaDistancia = (r) => limitar(DISTANCIA_CENA / r, 0, 1.2);
// Panorâmica: x da cena é o horizontal da imagem pelos binóculos.
const panoramaDe = (x) => limitar(x / 55, -1, 1) * 0.75;

// --- BA11: o Alpha Jet ---
// "potencia" de 0 (estacionado) a 1 (descolagem), "brilho" de 1 (perto) a ~0,15
// (longe: perde os agudos), e "nivel" já com a distância e o afastamento.
export function jatoEm(segundos) {
  const a = aviaoEm(segundos);
  const potencia = (motorEm(segundos) - 0.25) / 0.75;
  // Depois de descolar, o som afasta-se: baixa e perde os agudos.
  const afastar = suavizar(DA_BA11.descolagem, DA_BA11.fim + 5, segundos);
  const r = aosOlhos(noMundo('ba11', [a.x, a.y, a.z]));
  return {
    potencia,
    brilho: 1 - 0.85 * afastar,
    nivel: (0.45 + 0.55 * potencia) * (1 - 0.9 * afastar) * pelaDistancia(r),
    pan: panoramaDe(a.x),
  };
}

// --- GNR-PTer Salvada: a sirene da patrulha ---
// Dois tons alternados, cada um meio segundos.
export const SIRENE = { tons: [435, 580], meio: 0.6 };

// Depois do fim da animação (fora de vista), a viatura continua pela estrada
// com a velocidade e o rumo que tinha, para a sirene se afastar.
const PERTO_DO_FIM = 0.1;
function viaturaAte(segundos) {
  const fim = DA_SALVADA.fim;
  if (segundos <= fim) return viaturaEm(segundos);
  const a = viaturaEm(fim - PERTO_DO_FIM);
  const b = viaturaEm(fim);
  const v = [(b.x - a.x) / PERTO_DO_FIM, (b.z - a.z) / PERTO_DO_FIM];
  return { ...b, x: b.x + v[0] * (segundos - fim), z: b.z + v[1] * (segundos - fim) };
}
const distanciaDaViatura = (s) => {
  const { x, y, z } = viaturaAte(s);
  return aosOlhos(noMundo('salvada', [x, y, z]));
};

// Doppler, a partir da velocidade com que a viatura se afasta dos
// olhos: f' = f × c / (c + v). "nivel" com a distância e a saída de vista.
export function sireneEm(segundos) {
  const s = Math.max(0, segundos);
  const r = distanciaDaViatura(s);
  const v = (distanciaDaViatura(s + 0.05) - distanciaDaViatura(s - 0.05)) / 0.1;
  const { x } = viaturaAte(s);
  return {
    ligada: segundos >= DA_SALVADA.luzes,
    cents: 1200 * Math.log2(SOM / (SOM + v)),
    // Fora de vista, atrás das casas e a afastar-se, baixa mais depressa.
    nivel: pelaDistancia(r) * (1 - 0.85 * suavizar(DA_SALVADA.fim, DA_SALVADA.fim + 6, segundos)),
    pan: panoramaDe(x),
  };
}

// O tom da sirene num instante (0 ou 1), a contar de quando liga.
export const tomDaSirene = (segundos) => Math.floor(Math.max(0, segundos - DA_SALVADA.luzes) / SIRENE.meio) % 2;

// --- GNR-UEPS-Moura: o rotor e a água ---
// O helicóptero chega da direita (ouve-se antes de se ver), passa, volta para
// aterrar, espera com o rotor a rodar e parte. Entre a passagem e a volta não
// se vê, mas anda perto, por isso fica a meio.
const CHEGADA = tempoDaPassagem(0) * -1; // a passagem começa aqui (missao.js)
const FIM_DA_PASSAGEM = CHEGADA + 10;
export function rotorEm(segundos) {
  const h = vooEm(segundos);
  const r = aosOlhos(noMundo('moura', [h.x, h.y, h.z]));
  let presenca = suavizar(CHEGADA - 3.5, CHEGADA + 0.5, segundos);
  if (segundos > FIM_DA_PASSAGEM && segundos < VOLTA.inicio + 1) {
    const meio = (FIM_DA_PASSAGEM + VOLTA.inicio + 1) / 2;
    presenca = 1 - 0.5 * (suavizar(FIM_DA_PASSAGEM - 0.5, meio, segundos) - suavizar(meio, VOLTA.inicio + 1, segundos));
  }
  presenca *= 1 - suavizar(T.fim - 1, T.fim + 4, segundos);
  return { nivel: presenca * pelaDistancia(r), pan: panoramaDe(h.x) };
}

// A água do balde
export function aguaEm(segundos) {
  const tau = tempoDaPassagem(segundos);
  return { queda: aguaLargada(tau), impacto: aguaLargada(tau - QUEDA) };
}

// --- O rotor, num buffer de um segundo que se repete ---
// Três pás a cerca de 6,5 voltas por segundo dão as batidas (perto de 20 Hz),
// num ruído grave. Por cima, o assobio da turbina. Tudo com um número inteiro
// de ciclos por segundo, por isso o loop não tem emenda.
export const ROTOR = { batidas: 20, turbina: 1320 };
export function cicloDoRotor(taxa) {
  const n = taxa; // 1 s
  const canal = new Float32Array(n);
  // Ruído grave: um passa-baixo de um polo corrido duas vezes, como em ambiente.js.
  let x = 7;
  const ruido = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    ruido[i] = x / 2147483648 - 1;
  }
  const k = 1 - Math.exp((-2 * Math.PI * 420) / taxa);
  let y = 0;
  const grave = new Float32Array(n);
  for (let volta = 0; volta < 2; volta += 1) {
    for (let i = 0; i < n; i += 1) {
      y += k * (ruido[i] - y);
      grave[i] = y;
    }
  }
  for (let i = 0; i < n; i += 1) {
    const s = i / taxa;
    // Cada batida é um estalo curto do ar na pá (cosseno elevado a 8).
    const meio = 0.5 + 0.5 * Math.cos(2 * Math.PI * ROTOR.batidas * s);
    const m2 = meio * meio;
    const batida = m2 * m2 * m2 * m2;
    const pancada = Math.sin(2 * Math.PI * ROTOR.batidas * 2 * s) * batida;
    const turbina = Math.sin(2 * Math.PI * ROTOR.turbina * s) + 0.4 * Math.sin(2 * Math.PI * ROTOR.turbina * 2 * s);
    canal[i] = 1.6 * grave[i] * (0.2 + 0.8 * batida) + 0.25 * pancada + 0.025 * turbina;
  }
  return canal;
}
