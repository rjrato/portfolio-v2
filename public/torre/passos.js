// Os passos: quando toca um passo e em que chão. Não usa
// o three.js nem o Web Audio, por isso pode ser testado no Node. O som está em
// sons.js (passo).
//
// Regras:
//   - toca um passo cada vez que os pés passam uma passada, a avançar ou a
//     recuar. Na abertura, é a passada dos fotogramas da criança (sprites.js),
//     por isso o som bate certo com a imagem. Nas escadas, 0,32 m ao longo do
//     caminho é quase um degrau (0,25 m em planta e 0,19 m de altura);
//   - nas pausas, os pés não se mexem, por isso não há passos;
//   - no máximo MAXIMO_POR_SEGUNDO, para o scroll rápido não virar uma metralhadora;
//   - num salto dos atalhos, ou quando a página muda de repente (R, vigia), não há passos.

import { MARCOS, METROS, PAGINAS, pesEm } from './percurso.js';
import { limitar } from './util.js';

export const PASSADA = { abertura: 0.32, adulto: 0.65 }; // metros por passo
export const MAXIMO_POR_SEGUNDO = 8;
// Mais passadas do que isto num só frame é um salto, e não um passo.
export const MAXIMO_POR_FRAME = 4;

const ENTRADA = MARCOS.entradaCupula;

// Dentro da cúpula, a distância andada à volta da mesa (em planta), numa tabela
// feita uma vez: ao entrar na cúpula, os pés já estão no posto (METROS.mesa).
const PASSO_DA_TABELA = 0.005; // páginas
const TABELA = (() => {
  const n = Math.ceil((PAGINAS - ENTRADA) / PASSO_DA_TABELA) + 1;
  const metros = new Float64Array(n);
  let [x0, , z0] = pesEm(ENTRADA);
  for (let i = 1; i < n; i += 1) {
    const [x, , z] = pesEm(Math.min(PAGINAS, ENTRADA + i * PASSO_DA_TABELA));
    metros[i] = metros[i - 1] + Math.hypot(x - x0, z - z0);
    [x0, z0] = [x, z];
  }
  return metros;
})();

function andadoNaCupula(pagina) {
  const k = limitar((pagina - ENTRADA) / PASSO_DA_TABELA, 0, TABELA.length - 1);
  const i = Math.min(Math.floor(k), TABELA.length - 2);
  return TABELA[i] + (TABELA[i + 1] - TABELA[i]) * (k - i);
}

// O número do passo: muda de um cada vez que se passa uma passada. É contínuo
// na entrada da cúpula, onde a passada muda.
export function passoEm({ pagina, distancia }) {
  if (pagina < ENTRADA) return Math.floor(distancia / PASSADA.abertura);
  return Math.floor(METROS.mesa / PASSADA.abertura) + Math.floor(andadoNaCupula(pagina) / PASSADA.adulto);
}

// O chão debaixo dos pés: terra batida no caminho de entrada, degraus de betão
// nas escadas e, fora delas, o patamar. O 2.º andar (varanda e cúpula) usa o
// mesmo som do 1.º.
export function chaoEm({ pagina, distancia: d }) {
  if (pagina >= ENTRADA) return 'patamar';
  if (d < METROS.entrada) return 'terra';
  if ((d >= METROS.degrau1 && d <= METROS.topo1) || (d >= METROS.degrau2 && d <= METROS.topo2)) return 'degrau';
  return 'patamar';
}

// Nas escadas, o som é mais agudo nos degraus mais altos de cada vão.
// "subida" vai de 0 no primeiro degrau a 1 no último.
export function subidaNoVao({ distancia: d }) {
  for (const [a, b] of [[METROS.degrau1, METROS.topo1], [METROS.degrau2, METROS.topo2]]) {
    if (d >= a && d <= b) return (d - a) / (b - a);
  }
  return 0;
}

// Devolve uma função chamada em cada imagem com { percurso, agora (s), salto }.
// Responde null, ou o passo a tocar: { chao, subida, forca, descer }.
export function criarControloDosPassos() {
  let anterior = null;
  let ultimo = -Infinity;
  return ({ percurso, agora, salto }) => {
    const indice = passoEm(percurso);
    const antes = anterior;
    anterior = indice;
    if (antes === null || salto || indice === antes) return null;
    if (Math.abs(indice - antes) > MAXIMO_POR_FRAME) return null;
    if (agora - ultimo < 1 / MAXIMO_POR_SEGUNDO) return null;
    ultimo = agora;
    return {
      chao: chaoEm(percurso),
      subida: subidaNoVao(percurso),
      forca: limitar(percurso.altura / 1.75, 0.4, 1),
      descer: indice < antes,
    };
  };
}
