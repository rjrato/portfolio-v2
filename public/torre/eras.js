// O motor de eras: cada era é apenas um conjunto de números.
// Há um só shader de material e um só pós-processamento, que leem estes números.
// A faixa "era" de percurso.js diz em que era estamos: 0, 1, 2... Os valores
// intermédios são transições.

import { limitar, suavizar } from './util.js';

export const ERAS = [
  {
    pagina: 0,     // página do percurso usada nas teclas e nas medições (com a era parada)
    chave: 'umBit', // os textos de cada era estão em textos.js
    p: {
      linhas: 120,    // resolução vertical interna (Infinity = a do ecrã)
      niveis: 4,      // níveis por canal de cor
      paleta: 1,      // fração de células presas à paleta de 4 cores
      atributos: 1,   // fração de blocos de 8 x 8 limitados a 2 tons
      dither: 0.7,    // força da matriz de Bayer, em níveis
      malha: 1,       // 1 = terreno com poucos polígonos, 0 = malha fina
      planas: 1,      // 1 = uma normal por triângulo
      snap: 0,        // vértices presos à grelha de píxeis
      afim: 0,        // UV sem correção de perspetiva
      texel: 1,       // 1 = textura pequena sem filtragem
      modelo: 0,      // 0 = Gouraud, 1 = Blinn-Phong, 2 = GGX
      degraus: 0,     // 1 = luz arredondada a 4 níveis, como na pixel art
      linear: 0,      // 1 = contas em cor linear, com conversão final para sRGB
      toneMap: 0,     // 1 = curva ACES, 0 = corte em 1.0
      sombra: 0,      // shadow map
      atmosfera: 0,   // perspetiva aérea
      vidro: 0,       // 0 = vidro opaco, 1 = transparente com Fresnel
      luzFixa: 1,     // 1 = luz e cores fixas, escolhidas à mão; 0 = luz do sol
      corFixa: 0,     // luz fixa: 0 = tons para 4 cores, 1 = céu azul e mais cores
      coresChao: 0,   // cores do chão por vértice: 0 = uma só cor, 1 = todas
    },
  },
  {
    pagina: 4,  //RC 
    chave: 'oitoBits',
    p: {
      linhas: 120, niveis: 4, paleta: 1, atributos: 0, dither: 0.7, malha: 1,
      planas: 1, snap: 0, afim: 0, texel: 1, modelo: 0, degraus: 0, linear: 0,
      toneMap: 0, sombra: 0, atmosfera: 0, vidro: 0, luzFixa: 1, corFixa: 0,
      coresChao: 0,
    },
  },
  {
    pagina: 6.35, // 1º andar
    chave: 'dezasseisBits',
    p: {
      linhas: 224, niveis: 8, paleta: 0, atributos: 0, dither: 0.6, malha: 1,
      planas: 0, snap: 0, afim: 0, texel: 1, modelo: 0, degraus: 1, linear: 0,
      toneMap: 0, sombra: 0, atmosfera: 0, vidro: 0, luzFixa: 1, corFixa: 1,
      coresChao: 0.6,
    },
  },
  {
    pagina: 11.9, // 2º andar
    chave: 'primeiro3D',
    p: {
      linhas: 240, niveis: 32, paleta: 0, atributos: 0, dither: 1, malha: 1,
      planas: 0, snap: 1, afim: 1, texel: 1, modelo: 0, degraus: 0, linear: 0,
      toneMap: 0, sombra: 0, atmosfera: 0, vidro: 0, luzFixa: 0, corFixa: 1,
      coresChao: 1,
    },
  },
  {
    pagina: 17.3, // Entrada na cúpula
    chave: 'blinnPhong',
    p: {
      linhas: 720, niveis: 256, paleta: 0, atributos: 0, dither: 1, malha: 0,
      planas: 0, snap: 0, afim: 0, texel: 0, modelo: 1, degraus: 0, linear: 0,
      toneMap: 0, sombra: 0, atmosfera: 0, vidro: 1, luzFixa: 0, corFixa: 1,
      coresChao: 1,
    },
  },
  {
    pagina: 33.55,  // Saída da cúpula
    chave: 'pbr',
    p: {
      linhas: Infinity, niveis: 256, paleta: 0, atributos: 0, dither: 1, malha: 0,
      planas: 0, snap: 0, afim: 0, texel: 0, modelo: 2, degraus: 0, linear: 1,
      toneMap: 1, sombra: 1, atmosfera: 1, vidro: 1, luzFixa: 0, corFixa: 1,
      coresChao: 1,
    },
  },
];

// Janela em que cada parâmetro muda dentro da transição (0 a 1).
// Se mudassem todos ao mesmo tempo, o resultado seria um simples "fade".
// Assim, a geometria, a luz e a imagem evoluem por etapas.
const JANELAS = {
  paleta: [0.0, 1.0],
  niveis: [0.15, 0.6],
  malha: [0.0, 0.5],
  planas: [0.1, 0.5],
  snap: [0.0, 0.4],
  afim: [0.1, 0.5],
  texel: [0.2, 0.6],
  linhas: [0.3, 1.0],
  modelo: [0.3, 0.9],
  linear: [0.4, 0.9],
  toneMap: [0.4, 0.9],
  sombra: [0.6, 1.0],
  atmosfera: [0.5, 1.0],
  dither: [0.0, 1.0],
  luzFixa: [0.1, 0.6],
  corFixa: [0.2, 0.8],
  coresChao: [0.2, 0.8],
  degraus: [0.2, 0.7],
  atributos: [0.0, 1.0],
  vidro: [0.0, 0.4],
};

// Estes valores variam em escala logarítmica, passar de 120 para 240 linhas
// nota-se tanto como passar de 540 para 1080.
const LOGARITMICOS = new Set(['linhas', 'niveis']);

// Devolve todos os parâmetros para uma posição na sequência de eras.
// "posicao" vai de 0 (a primeira era) a ERAS.length - 1 (a última).
export function estadoEm(posicao, linhasDoEcra) {
  const x = limitar(posicao, 0, ERAS.length - 1);
  const i = Math.min(Math.floor(x), ERAS.length - 2);
  const a = ERAS[i];
  const b = ERAS[i + 1];
  const k = x - i;

  const p = {};
  for (const chave of Object.keys(a.p)) {
    const [inicio, fim] = JANELAS[chave];
    const f = suavizar(inicio, fim, k);
    let va = a.p[chave];
    let vb = b.p[chave];
    if (chave === 'linhas') {
      va = Math.min(va, linhasDoEcra);
      vb = Math.min(vb, linhasDoEcra);
    }
    p[chave] = LOGARITMICOS.has(chave)
      ? Math.exp(Math.log(va) * (1 - f) + Math.log(vb) * f)
      : va * (1 - f) + vb * f;
  }
  p.linhas = Math.max(1, Math.round(p.linhas));

  return {
    p,
    era: k < 0.5 ? a : b,
    emTransicao: k > 0 && k < 1,
  };
}
