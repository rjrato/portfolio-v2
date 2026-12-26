// Relógio do movimento contínuo (fumo, chamas, rotores e água) e das cenas
// vistas pelos binóculos.
// A história depende só do scroll. Este movimento depende só deste relógio.
// Não usa o three.js, por isso pode ser testado em Node.

import { RETRATO as RETRATO_DA_BA11 } from './descolagem.js';
import { RETRATO as RETRATO_DE_MOURA } from './missao.js';
import { RETRATO as RETRATO_DA_SALVADA } from './patrulha.js';

// Instante mostrado em cada cena quando a imagem está parada (testes e
// movimento reduzido). As chaves são as cenas que têm relógio.
export const RETRATOS = { ba11: RETRATO_DA_BA11, salvada: RETRATO_DA_SALVADA, moura: RETRATO_DE_MOURA };

// Duração do ciclo, em segundos. Todos os movimentos fazem um número inteiro de
// voltas neste tempo, por isso o ciclo recomeça sem um salto.
export const CICLO = 80;

// Instante usado nos testes, para as imagens serem sempre iguais.
const INSTANTE_TESTES = 0;

// Posição no ciclo, de 0 a 1 (exclusive). A conta é feita em JavaScript, com 64
// bits. Na GPU, que usa 32, um tempo cada vez maior perdia precisão no ruído.
export function faseEm(segundos) {
  return (((segundos % CICLO) + CICLO) % CICLO) / CICLO;
}

function exigirInteiro(voltas) {
  if (!Number.isInteger(voltas)) throw new RangeError('O número de voltas por ciclo tem de ser inteiro.');
}

// Ângulo em radianos, para os rotores.
export function anguloEm(fase, voltas) {
  exigirInteiro(voltas);
  return 2 * Math.PI * voltas * fase;
}

// Oscilação entre -1 e 1. O desvio evita que tudo se mexa ao mesmo tempo.
export function ondaEm(fase, voltas, desvio = 0) {
  return Math.sin(anguloEm(fase, voltas) + desvio);
}

// Deslocamento de uma textura que se repete, de 0 a 1 (exclusive). Como a
// textura é periódica, só conta a parte decimal. Assim, a GPU recebe sempre um
// número pequeno, mesmo com muitas voltas.
export function deslocamentoEm(fase, voltas) {
  exigirInteiro(voltas);
  return (fase * voltas) % 1;
}

export class Relogio {
  #segundos = 0;
  #escolhido = null; // se não for null, substitui o relógio (para testes)
  #inicioDaMissao = null;
  #lugarDaMissao = null;

  // Parado (nos testes) ou com movimento reduzido, o tempo não avança.
  avancar(dt, { parado = false, reduzido = false } = {}) {
    if (!parado && !reduzido && this.#escolhido === null) this.#segundos += dt;
  }

  instante(parado = false) {
    return this.#escolhido ?? (parado ? INSTANTE_TESTES : this.#segundos);
  }

  // Segundos desde que se vê a cena "lugar" pelos binóculos (null se não se vê
  // nenhuma). Ao sair, ou ao passar para outra cena, volta a 0. Com a imagem
  // parada, é o instante escolhido ou o "retrato" da cena, e a cena em curso
  // não se perde.
  missao(lugar, parado = false) {
    if (this.#escolhido !== null) return this.#escolhido;
    if (parado) return RETRATOS[lugar] ?? RETRATO_DE_MOURA;
    if (!(lugar in RETRATOS)) {
      this.#inicioDaMissao = null;
      this.#lugarDaMissao = null;
      return 0;
    }
    if (lugar !== this.#lugarDaMissao) {
      this.#inicioDaMissao = this.#segundos;
      this.#lugarDaMissao = lugar;
    }
    return this.#segundos - this.#inicioDaMissao;
  }

  escolher(segundos) {
    if (segundos !== null && !Number.isFinite(segundos)) {
      throw new RangeError('O instante tem de ser um número de segundos ou null.');
    }
    this.#escolhido = segundos;
  }
}
