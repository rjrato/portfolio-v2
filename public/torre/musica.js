// A música do final: quando entra, a que volume e que
// troço se repete. Não usa o three.js nem o Web Audio, por isso pode ser testado
// no Node. O som está em som-da-visita.js.
//
// Regras:
//   - começa a entrar devagar quando se sai para a varanda;
//   - fica em fundo na galeria dos projetos;
//   - sobe quando os binóculos baixam, até a frase surgir, e fica depois fixa;
//   - toca uma vez desde o início e depois repete só um troço, sem falhas.

import { criarFaixa } from './faixas.js';
import { MARCOS } from './percurso.js';

// O ficheiro e o troço que se repete, em segundos do ficheiro. Saem de
// ferramentas/ciclo-da-musica.mjs (12 compassos a 71,75 BPM, à procura entre 68
// e 146 s). A emenda já está cozida no ficheiro: em "fim", a onda é igual à de
// "inicio", por isso o salto não se ouve.
export const MUSICA_FINAL = {
  ficheiro: 'sons/musica-final.mp3',
  ciclo: { inicio: 96.4093, fim: 136.5454 },
};

export const ENTRADA = MARCOS.saida.andar[0]; // começa a sair para a varanda
export const FUNDO = 10 ** (-18 / 20); // na galeria, cerca de -18 dB

// O volume, de 0 a 1, em páginas. Segue t nos dois sentidos.
export const volumeDaMusicaEm = criarFaixa([
  [ENTRADA, 0],
  [MARCOS.carrossel.inicio, FUNDO],
  [MARCOS.carrossel.baixar, FUNDO], // os binóculos baixam depois do último projeto
  [MARCOS.final.afastado, 1], // a frase surge
]);
