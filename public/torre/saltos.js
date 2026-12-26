// Atalhos: ir de onde se está até uma ocorrência ou um
// projeto, sem passar pelas que estão no meio. Não usa o three.js.
//
// Um salto é uma lista de trechos do próprio percurso, tocados depressa, com
// cortes pelo meio. Durante o salto, o estado depende do tempo, e não só do
// scroll. No fim, fica-se no mesmo sítio a que o scroll levaria.
//
// Há dois tipos de corte:
// - escondido: os dois lados mostram a mesa com o mesmo olhar e quase a mesma
//   era. A agulha e o sol (a hora vem do ano) seriam diferentes, por isso os dois
//   ficam como estavam e passam para os do destino enquanto o olhar está na mesa;
// - em negro: nos outros casos, um negro curto tapa a mudança.

import { RUMOS } from './lugares.js';
import { MARCOS, PAGINAS, percursoEm } from './percurso.js';
import { limitar, suavizar } from './util.js';

const { visitas: VISITAS, carrossel: CARROSSEL, mesaGrandola: MESA_GRANDOLA } = MARCOS;

// Páginas por segundo nos trechos. Se o salto passar dos 3 s, acelera.
export const VELOCIDADE = 2.6;
export const DURACAO_MAXIMA = 3;
const NEGRO = 0.45; // segundos: metade a escurecer, metade a clarear
const DIFERENCA_DE_ERA = 0.1; // acima disto, a mudança da imagem via-se na mesa

// Destinos, pela ordem das teclas 1 a 7. A página é a de uma imagem parada:
// nas ocorrências, já com a imagem aproximada; nos projetos, a meio da pausa.
export const DESTINOS = [
  ...VISITAS.map(({ lugar, chegada }) => ({
    nome: lugar, grupo: 'carreira', pagina: chegada + MARCOS.fases.aproximar[1] + 0.05,
  })),
  ...CARROSSEL.pausas.map(({ nome, inicio, fim }) => ({
    nome, grupo: 'projetos', pagina: (inicio + fim) / 2,
  })),
];

const eraEm = (pagina) => percursoEm(pagina / PAGINAS).era;

// A pausa na mesa que contém a página, se houver (o olhar está na mesa).
const MESAS = [...VISITAS.map((v) => v.mesa), MESA_GRANDOLA];
const naMesa = (p) => MESAS.find(({ inicio, fim }) => p >= inicio && p <= fim) ?? null;

// A visita da carreira em que se está, desde que o olhar sai da mesa até voltar.
const naVisita = (p) => VISITAS.findIndex(({ chegada, saida }) => p > chegada && p < saida + MARCOS.descerOlhar);

// De dentro de uma visita, a mesa para onde se sai. Antes de os binóculos subirem,
// volta-se para trás; depois de descerem, segue-se em frente. Com eles levantados,
// vai-se no sentido do destino: para trás, a era fica igual à da mesa seguinte.
function saidaDaVisita(i, p, paraTras) {
  const { chegada, saida } = VISITAS[i];
  if (p <= chegada + MARCOS.fases.levantar[0]) return chegada;
  if (p >= chegada + MARCOS.fases.baixar[2]) return saida + MARCOS.descerOlhar;
  return paraTras ? chegada : saida + MARCOS.descerOlhar;
}

function zona(p) {
  if (p < MARCOS.entradaCupula) return 'fora';
  if (p < MARCOS.saida.olhar[0]) return 'cupula';
  if (p < CARROSSEL.inicio) return 'saida';
  if (p <= CARROSSEL.fim) return 'carrossel';
  return 'fim';
}

// Trechos: { de, ate } em páginas, ou { corte: 'escondido' | 'negro' }.
export function planearSalto(paginaAtual, destino) {
  const p = limitar(paginaAtual, 0, PAGINAS);
  const alvo = destino.pagina;
  const trechos = [];
  const tocar = (de, ate) => { if (Math.abs(ate - de) > 1e-9) trechos.push({ de, ate }); };
  const onde = zona(p);

  if (destino.grupo === 'carreira') {
    const d = VISITAS.findIndex((v) => v.lugar === destino.nome);
    const entrada = VISITAS[d].mesa.inicio;
    if (onde === 'cupula') {
      const i = naVisita(p);
      if (i === d) {
        tocar(p, alvo); // na mesma visita, basta andar no percurso
        return completar(trechos, p);
      }
      // Sai-se para a mesa mais próxima no sentido do destino.
      let saida = p;
      if (i >= 0) saida = saidaDaVisita(i, p, d < i);
      tocar(p, saida);
      if (Math.abs(saida - entrada) > 1e-9) {
        const escondido = naMesa(saida) && Math.abs(eraEm(saida) - eraEm(entrada)) < DIFERENCA_DE_ERA;
        const antes = percursoEm(saida / PAGINAS);
        trechos.push({ corte: escondido ? 'escondido' : 'negro', agulhaAntes: antes.agulha, anoAntes: antes.ano, destino: d });
      }
      tocar(entrada, alvo);
      return completar(trechos, p);
    }
    if (onde === 'carrossel') {
      // Os binóculos saem da cara: volta-se ao início da galeria, ou, se já
      // estão a descer depois do último projeto, segue-se até ao fim.
      tocar(p, p >= CARROSSEL.baixar ? CARROSSEL.fim : CARROSSEL.inicio);
    }
    // Da abertura, da saída, da galeria ou do fim: um negro e já se está na
    // cúpula, virado para o rumo, com o fumo do destino.
    const virado = VISITAS[d].chegada + MARCOS.fases.emFrente;
    trechos.push({ corte: 'negro' });
    tocar(virado, alvo);
    return completar(trechos, p);
  }

  // Projetos.
  if (onde === 'carrossel' || onde === 'fim' || onde === 'saida') {
    tocar(p, alvo); // entre projetos, os binóculos ficam levantados
    return completar(trechos, p);
  }
  if (onde === 'cupula') {
    // Os binóculos baixam e o olhar volta à mesa. Depois, sai-se para a varanda.
    const i = naVisita(p);
    const mesa = i >= 0 ? saidaDaVisita(i, p, false) : p;
    tocar(p, mesa);
    trechos.push({ corte: 'negro' });
    tocar(MARCOS.saida.andar[0], alvo);
    return completar(trechos, p);
  }
  // Da abertura: um negro e já se está na varanda, virado para Grândola.
  trechos.push({ corte: 'negro' });
  tocar(CARROSSEL.inicio, alvo);
  return completar(trechos, p);
}

// Durações: a velocidade é igual em todos os trechos e acelera se for preciso.
function completar(trechos, inicio) {
  const paginas = trechos.reduce((s, t) => s + (t.corte ? 0 : Math.abs(t.ate - t.de)), 0);
  const negros = trechos.filter((t) => t.corte === 'negro').length * NEGRO;
  const velocidade = Math.max(VELOCIDADE, paginas / Math.max(0.5, DURACAO_MAXIMA - negros));
  let tempo = 0;
  for (const t of trechos) {
    t.inicio = tempo;
    t.duracao = t.corte === 'negro' ? NEGRO : t.corte ? 0 : Math.abs(t.ate - t.de) / velocidade;
    tempo += t.duracao;
  }
  const ultimo = trechos.findLast((t) => !t.corte);
  return { trechos, duracao: tempo, inicio, fim: ultimo ? ultimo.ate : inicio };
}

// O salto no instante s (segundos): a página, a agulha e o ano do sol forçados
// (ou null) e o negro.
export function saltoEm(plano, s) {
  const { trechos } = plano;
  let pagina = plano.inicio;
  let agulha = null;
  let anoDoSol = null;
  let preto = 0;
  let forcar = null; // depois de um corte escondido, a agulha roda até ao destino
  for (const t of trechos) {
    if (t.corte === 'escondido') { forcar = t; continue; }
    if (t.corte === 'negro') {
      if (s < t.inicio) break;
      const k = (s - t.inicio) / t.duracao;
      if (k < 1) preto = k < 0.5 ? suavizar(0, 0.5, k) : 1 - suavizar(0.5, 1, k);
      forcar = null;
      continue;
    }
    if (s < t.inicio) break;
    const k = t.duracao > 0 ? limitar((s - t.inicio) / t.duracao, 0, 1) : 1;
    // Cada trecho começa e acaba devagar.
    const e = k * k * (3 - 2 * k);
    pagina = t.de + (t.ate - t.de) * e;
    // Antes do corte negro, a página fica no fim do trecho; depois, no início do seguinte.
    agulha = null;
    anoDoSol = null;
    if (forcar) {
      const { mesa } = VISITAS[forcar.destino];
      const roda = suavizar(mesa.inicio, mesa.fim - MARCOS.pausaAgulha, pagina);
      const destino = RUMOS[VISITAS[forcar.destino].lugar];
      agulha = forcar.agulhaAntes + (destino - forcar.agulhaAntes) * roda;
      // O sol muda devagar, só enquanto o olhar está na mesa.
      const anoReal = percursoEm(pagina / PAGINAS).ano;
      anoDoSol = forcar.anoAntes + (anoReal - forcar.anoAntes) * suavizar(mesa.inicio, mesa.fim, pagina);
    }
  }
  // Durante o negro, depois do meio, já se mostra o início do trecho seguinte.
  const negro = trechos.find((t) => t.corte === 'negro' && s >= t.inicio && s < t.inicio + t.duracao);
  if (negro && s >= negro.inicio + negro.duracao / 2) {
    const seguinte = trechos[trechos.indexOf(negro) + 1];
    if (seguinte && !seguinte.corte) pagina = seguinte.de;
  }
  return { pagina, agulha, anoDoSol, preto, acabou: s >= plano.duracao };
}

// O destino que se está a ver, para o assinalar no menu (ou null).
export function destinoAtual(percurso) {
  const v = percurso.comBinoculos;
  if (!v) return null;
  return DESTINOS.find((d) => d.nome === v.lugar) ?? null;
}
