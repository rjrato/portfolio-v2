// O gesto de levar os binóculos à cara e, depois, a posição e o tamanho das
// lentes no ecrã. Não usa o three.js.
// "binoculos" vai de 0 (em baixo) a 1 (nos olhos). Até 0,5, vê-se o modelo a
// aproximar-se. Em 0,5, ele tapa o ecrã todo e a câmara passa para a janela.
// A partir daí, só se veem as lentes.

import { limitar, suavizar } from './util.js';

// Corpo do modelo, em metros. Também serve para confirmar que tapa o ecrã.
export const CORPO = { meiaLargura: 0.083, meiaAltura: 0.03 };

const LONGE = 0.42;    // distância do corpo aos olhos, no início do gesto
const PERTO = 0.058;   // na troca: tapa o ecrã até 2,4:1, e as oculares ficam a 3 cm
const FIM_GESTO = 0.49; // valor de "binoculos" em que o gesto acaba
const TAN_CAMPO = Math.tan((25 * Math.PI) / 180); // metade do campo a olho nu

// O campo vertical a olho nu, em graus. São 50, mas num ecrã ao alto a imagem ficava
// com metade da largura e parecia ampliada. Aí, o campo abre até se ver em largura
// o que um ecrã quadrado mostra, com um limite, para a perspetiva não se deformar.
export const CAMPO = 50;
const CAMPO_MAXIMO = 80;
const tanOlhoNu = (proporcao) => Math.min(
  Math.max(TAN_CAMPO, TAN_CAMPO / proporcao),
  Math.tan((CAMPO_MAXIMO / 2) * (Math.PI / 180)),
);
// Durante o gesto, o campo volta aos 50 graus: é para eles que o modelo tapa o ecrã.
export function campoOlhoNu(proporcao, binoculos = 0) {
  const largo = (2 * Math.atan(tanOlhoNu(proporcao)) * 180) / Math.PI;
  return largo + (CAMPO - largo) * suavizar(0, FIM_GESTO, binoculos);
}

// A ficha fica ao lado da imagem (true) ou por baixo dela (false).
export const TEXTO = 376; // largura reservada para a ficha, quando está ao lado
export const fichaAoLado = (largura, altura) => largura > altura && largura >= 560;

// Posição no referencial da câmara, em metros: x para a direita, y para cima e
// z para trás. As inclinações estão em radianos. Só depende de "binoculos", por
// isso baixar é o mesmo gesto ao contrário.
export function gestoDosBinoculos(visita) {
  if (!visita || visita.binoculos >= 0.5) return null;
  const k = limitar(visita.binoculos / FIM_GESTO, 0, 1);
  const subir = suavizar(0, 0.7, k);
  // A distância diminui em escala logarítmica, por isso o tamanho no ecrã
  // aumenta de forma regular. O quadrado acelera o fim: assim, o ecrã fica
  // todo tapado durante menos tempo.
  const z = -LONGE * (PERTO / LONGE) ** (limitar((k - 0.35) / 0.65, 0, 1) ** 2);
  return {
    x: 0.05 * (1 - subir),
    // Proporcional à distância: o que sobe é o ângulo de visão.
    y: 1.05 * z * (1 - subir),
    z,
    inclinacao: -0.5 * (1 - subir),
    rotacao: -0.16 * (1 - subir),
    // Junto à cara, a própria cara tapa a luz.
    luz: 1 - suavizar(0.9, 1, k),
    tapado: subir >= 1 && -z * TAN_CAMPO <= CORPO.meiaAltura,
  };
}

// Campo de visão dentro de cada círculo, em graus. O scroll aproxima a imagem.
const CAMPO_INICIAL = 20;
const CAMPO_FINAL = 7.5;
// Num ecrã estreito, os círculos são pequenos e 20 graus davam uma imagem mais
// pequena do que a olho nu. Por isso, o campo inicial diminui até ampliar 1,6
// vezes. O zoom aproxima sempre pelo menos 1,3 vezes.
const AMPLIACAO_MINIMA = 1.6;
const ZOOM_MINIMO = 1.3;
const SEPARACAO = 0.6; // distância do centro de cada círculo ao meio, em raios
const FOLGA = 12;      // píxeis à volta dos círculos

// As medidas estão em píxeis da página, com a origem em cima. "livreAte" é onde
// começam as caixas do fundo, quando a ficha está por baixo: os círculos ficam ao
// centro do espaço que sobra e encolhem se não couberem.
export function calcularLentes(visita, largura, altura, livreAte = altura) {
  if (!visita || visita.binoculos < 0.5) return null;
  const { binoculos, zoom } = visita;

  const aoLado = fichaAoLado(largura, altura);
  const livre = aoLado ? largura - TEXTO : largura;
  const raioFinal = Math.min((livre - 24) / (2 + 2 * SEPARACAO), aoLado ? altura * 0.45 : Math.max(48, livreAte / 2 - FOLGA));
  const centroX = aoLado ? TEXTO + livre / 2 : largura / 2;
  const centroY = aoLado ? altura / 2 : Math.max(raioFinal + FOLGA, livreAte / 2);

  // Como nuns binóculos verdadeiros: ao encostar os olhos, o círculo de luz
  // cresce até ao tamanho final. No início cresce depressa, para o ecrã ficar
  // tapado o mínimo de tempo.
  const abrir = 1 - (1 - limitar((binoculos - 0.5) / 0.5, 0, 1)) ** 2;
  const raio = raioFinal * abrir;

  const tanMaximo = (raioFinal * tanOlhoNu(largura / altura)) / (AMPLIACAO_MINIMA * (altura / 2));
  const inicial = Math.min(CAMPO_INICIAL, (2 * Math.atan(tanMaximo) * 180) / Math.PI);
  const final = Math.min(CAMPO_FINAL, inicial / ZOOM_MINIMO);

  return {
    centroX,
    centroY,
    raio,
    raioFinal,
    separacao: Math.min(raio, raioFinal) * SEPARACAO,
    // Em escala logarítmica, o zoom parece ter sempre a mesma velocidade.
    campo: inicial * (final / inicial) ** zoom,
  };
}

// --- Névoa baixa, que se dissipa com o zoom e deixa ver os edifícios ---
export const INICIO_NEVOA = 45; // metros a partir da câmara: o chão mais perto fica nítido
const DENSIDADE_NEVOA = 0.05;   // por metro. A 112 m, só passa cerca de 3,5% da luz
const FIM_NEVOA = 0.8;          // valor do zoom em que já não há névoa

// Coeficiente de extinção, por metro. O shader usa-o na lei de Beer-Lambert. O
// quadrado faz a névoa dissipar-se aos poucos, e não toda de uma vez.
export function nevoaDosBinoculos(visita) {
  if (!visita || visita.binoculos < 0.5) return 0;
  // Segue a aproximação, e não o zoom, que na BA11 e na Salvada acaba mais cedo.
  return DENSIDADE_NEVOA * Math.max(0, 1 - (visita.aproximar ?? visita.zoom) / FIM_NEVOA) ** 2;
}
