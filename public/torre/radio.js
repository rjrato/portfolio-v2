// O rádio da cúpula, quando começa e quando pÁra a comunicação. Não
// usa o three.js nem o Web Audio, por isso pode ser testado no Node. O som
// está em sons.js (tocarRadio), e as zonas em percurso.js (RADIO).
//
// Regras:
//   - só se ouve dentro da zona do acontecimento; ao sair, a voz desvanece;
//   - só começa com o scroll quase parado (abaixo de LENTO páginas por segundo),
//     para quem passa depressa não ouvir meio bip;
//   - mexer o scroll dentro da zona não recomeça a frase: só ao sair e voltar;
//   - durante um salto dos atalhos, não toca.

export const LENTO = 0.3; // páginas por segundo

// As gravações da voz, por língua: chave -> ficheiro em sons/, feito por
// ferramentas/preparar-vozes.py. Se faltar um ficheiro, ouvem-se só os bips.
export const GRAVACOES = {
  pt: { casamento: 'radio-casamento-pt.mp3', filha: 'radio-filha-pt.mp3', filho: 'radio-filho-pt.mp3' },
  en: { casamento: 'radio-casamento-en.mp3', filha: 'radio-filha-en.mp3', filho: 'radio-filho-en.mp3' },
};
export const ficheiroDaVoz = (chave, lingua) => {
  const nome = GRAVACOES[lingua]?.[chave];
  return nome ? `sons/${nome}` : null;
};

// Devolve uma função chamada em cada imagem com { zona, velocidade, salto }.
// Responde com o que fazer: { parar } e/ou { tocar }, com a chave da zona.
// terminou() avisa que a comunicação acabou sozinha.
export function criarControloDoRadio() {
  let aTocar = null;
  let ouvida = null; // a zona já ouvida nesta entrada
  let zonaAnterior = null;
  const passo = ({ zona, velocidade, salto }) => {
    const acoes = {};
    if (zona !== zonaAnterior) ouvida = null;
    zonaAnterior = zona;
    if (aTocar && (salto || zona !== aTocar)) {
      acoes.parar = aTocar;
      aTocar = null;
    }
    if (zona && !salto && !aTocar && ouvida !== zona && Math.abs(velocidade) < LENTO) {
      acoes.tocar = zona;
      aTocar = zona;
      ouvida = zona;
    }
    return acoes;
  };
  passo.terminou = () => { aTocar = null; };
  passo.aTocar = () => aTocar;
  return passo;
}
