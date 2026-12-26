// Medidas da torre, em metros. São estimadas, as proporções vêm das fotografias.
// São usadas no modelo (torre.js) e no caminho da câmara (percurso.js).

export const MEDIDAS = {
  LADO: 2.6,      // meia largura do corpo da torre
  FUNDO: 2.7,     // meia profundidade (norte a sul)
  PAREDE: 0.65,   // parede interior: a oeste ficam os quartos, a este as escadas
  CORREDOR: 1.4,  // limite entre o corredor e as escadas
  ESCADA: 2.2,    // lado de fora das escadas
  CHAO: 0.12,
  ANDAR1: 2.8,
  TERRACO: 5.5,
};

// Onde está a família, no quarto do rés do chão (x e z). Fica alinhada com
// a porta aberta, vista da base das escadas.
export const FAMILIA = { x: -1.63, z: -0.25 };

// Os dois vãos são iguais. Começam a sul e sobem para norte.
export const DEGRAU = { numero: 14, sul: 1.95, norte: -1.5 };

// Cúpula octogonal. O apótema é a distância do centro ao meio de uma face.
export const CUPULA = { APOTEMA: 1.4, PEITORIL: 0.8, LINTEL: 2.2 };

// Mesa da cúpula. "rumo" é o azimute para onde ficam viradas as gavetas.
// Os dois cantos do lado oposto apontam para o pilar direito da janela este
// (112,5 graus) e para o da janela sul (202,5), vistos do centro da cúpula.
// Como estão a 90 graus um do outro, a mesa fica recuada (largura - fundo) / 2.
export const MESA = { largura: 1.1, fundo: 0.7, altura: 0.88, rumo: 337.5 };

const RAD = Math.PI / 180;
const FRENTE = [Math.sin(MESA.rumo * RAD), -Math.cos(MESA.rumo * RAD)];
const LADO = [-FRENTE[1], FRENTE[0]]; // 90 graus para a direita: o lado este
const RECUO_MESA = (MESA.largura - MESA.fundo) / 2;

// Passa do referencial da mesa para x e z do mundo. "lado" aumenta para este
// e "frente" aumenta para o lado das gavetas.
export function pontoDaMesa(lado, frente) {
  return [0, 1].map((i) => LADO[i] * lado + FRENTE[i] * (frente - RECUO_MESA));
}

// Fica-se em frente da mesa em frente às gavetas, um pouco para o lado da porta.
export const POSTO = pontoDaMesa(-0.35, MESA.fundo / 2 + 0.52);

// De onde se vê o fumo de Moura: na lateral oeste da mesa, a 35 cm do tampo.
// Do posto, um pilar da janela tapava-o quase todo.
export const POSTO_OESTE = pontoDaMesa(-MESA.largura / 2 - 0.35, 0.25);

// Com os binóculos, o observador encosta-se à janela. A câmara fica logo a
// seguir ao vidro, para os caixilhos não taparem a vista.
export const JANELA_BINOCULOS = 1.5;

// Onde se fica na varanda (x e z), junto ao corrimão, desde o clique até ao
// final. Está 35 cm a sul do canto noroeste: em 2026, fica-se ao sol e a
// sombra, que aponta para norte, cabe na laje.
export const VARANDA = [-2.25, -2];
