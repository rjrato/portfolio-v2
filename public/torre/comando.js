// O comando de cada época, por cima do menu de atalhos. Desenhos
// originais em pixel art, escritos em texto, só a forma geral e as cores de
// cada época, sem logótipos, nomes nem letras. Cada carácter é um píxel:
//   .  transparente
//   U  tecla de cima
//   D  tecla de baixo
//   com U e D a acender ao avançar ou recuar
// As outras letras são cores de cada desenho (CORES).
// Não usa o three.js, e o desenho só toca no DOM quando é chamado, por isso
// a escolha do comando e a direção podem ser testadas no Node.

import { inicioDoMomento, chaveDoAno } from './textos.js';

// Comando da Nintendo Family Computer
// retangular, vermelho-escuro com placa dourada, cruz e dois botões.
const OITO_BITS = [
  '.rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.',
  'rrRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrr',
  'rRGGGGGGGGGGGGGRRRRRRRRRRRRRRRRRRr',
  'rRGGGGGGGGGGGGGRRRRRRRRRRRRRRRRRRr',
  'rRGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGRr',
  'rRGGGGGUUUGGGGGGGGGGGGGGGGGGGGGGRr',
  'rRGGGGGUUUGGGGGGGGGGGGGGGGGGGGGGRr',
  'rRGGGKKKKKKKGGGGGGGGGGGkKGGGkKGGRr',
  'rRGGGKKKKKKKGGGGGGGGGGKKKKGKKKKGRr',
  'rRGGGKKKKKKKGGkkkGkkkGGKKGGGKKGGRr',
  'rRGGGGGDDDGGGGGGGGGGGGGGGGGGGGGGRr',
  'rRGGGGGDDDGGGGGggggggggggggggggGRr',
  'rRGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGRr',
  'rrRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrr',
  '.rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.',
];

// Sega Mega Drive
// preto e curvo, cruz redonda e três botões em diagonal.
const DEZASSEIS_BITS = [
  '............oooooooooooo............',
  '.......ooooobbbbbbbbbbbbooooo.......',
  '.....oobbbbbBBBBBBBBBBBBbbbbboo.....',
  '...oobbBBBBBBBBBBBBBBBBBBBBBBbboo...',
  '..obbBBBcccBBBBBBBBBBBSSSBBBBBBbbo..',
  '.obBBBccBBBccBBBBBBBBBBBBBBBBBcBBbo.',
  '.oBBBccBUUUBccBBBBBBBBBBBBBBBcncBBo.',
  'obBBBcBBUUUBBcBBBBBBBBBBBBcBcnnncBbo',
  '.oBBcBKKKKKKKBcBBBBBBBBBBcncBcncBBo.',
  '.oBBcBKKKKKKKBcBBBBBBBcBcnnncBcBBBo.',
  '.oBBcBKKKKKKKBcBBBBBBcncBcncBBBBBBo.',
  '.oBBBcBBDDDBBcBBBBBBcnnncBcBBBBBBBo.',
  '.oBBBccBDDDBccBBooooBcncBBBBBBBBBBo.',
  '.oBBBBccBBBccBoo....oocBBBBBBBBBBBo.',
  '..oBBBBBcccBBo........oBBBBBBBBBBo..',
  '..oBBBBBBBBBo..........oBBBBBBBBBo..',
  '...oBBBBBBBBo..........oBBBBBBBBo...',
  '....ooBBBBBo............oBBBBBoo....',
  '......oooooo............oooooo......',
];

// PC
// as setas do teclado.
const TECLADO = [
  '..........eUUUUUUUe..........',
  '..........eUUUUUUUe..........',
  '..........eUUUaUUUe..........',
  '..........eUUaaaUUe..........',
  '..........eUaaaaaUe..........',
  '..........eUUUUUUUe..........',
  '..........eeeeeeeee..........',
  '..........eeeeeeeee..........',
  '.............................',
  'ekkkkkkke.eDDDDDDDe.ekkkkkkke',
  'ekkkkakke.eDDDDDDDe.ekkakkkke',
  'ekkkaakke.eDaaaaaDe.ekkaakkke',
  'ekkaaakke.eDDaaaDDe.ekkaaakke',
  'ekkkaakke.eDDDaDDDe.ekkaakkke',
  'ekkkkakke.eDDDDDDDe.ekkakkkke',
  'eeeeeeeee.eeeeeeeee.eeeeeeeee',
  'eeeeeeeee.eeeeeeeee.eeeeeeeee',
];

const AMBAR = '#ffb454';

export const DESENHOS = {
  oitoBits: {
    linhas: OITO_BITS,
    cores: { r: '#5a1414', R: '#8e1c1f', G: '#c9b27a', g: '#8e7a4c', K: '#1d1b1a', k: '#4a4542', U: '#1d1b1a', D: '#1d1b1a' },
  },
  dezasseisBits: {
    linhas: DEZASSEIS_BITS,
    cores: { o: '#0e0e10', b: '#4b4b52', B: '#26262a', c: '#5c5c63', K: '#77777e', n: '#141416', S: '#c8402c', U: '#77777e', D: '#77777e' },
  },
  teclado: {
    linhas: TECLADO,
    cores: { e: '#8d8a82', k: '#d6d2c8', a: '#3a3833', U: '#d6d2c8', D: '#d6d2c8' },
  },
};

// O comando muda nos mesmos anos que os textos da cronologia (textos.js).
const MARGEM = 1e-6;
export const MUDANCAS = [
  [inicioDoMomento('consola'), 'oitoBits'],
  [inicioDoMomento('megadrive'), 'dezasseisBits'],
  [inicioDoMomento('pc'), 'teclado'],
  [inicioDoMomento('recruta'), null],
];

export function comandoDoAno(ano) {
  return MUDANCAS.findLast(([inicio]) => ano + MARGEM >= inicio)?.[1] ?? null;
}

// Os acontecimentos assinalados
const ASSINALADOS = ['consola', 'megadrive', 'pc'];
export const assinaladoNoAno = (ano) => ASSINALADOS.includes(chaveDoAno(ano));

// A direção premida: 'cima' ao avançar, 'baixo' ao recuar, null parado. É só
// um sinal visual, por isso depende do movimento e não apenas de t. Larga ao
// fim de SOLTAR ms sem movimento. Recebe a página e o instante em ms.
// O scroll é amortecido (main.js): a câmara aproxima-se do destino sem nunca
// chegar. Por isso, conta como parado abaixo de MINIMO páginas por segundo.
// Com 0,05, um scroll de uma página larga cerca de 0,8 s depois de acabar,
// quando a câmara já quase não mexe.
export const SOLTAR = 150;
export const MINIMO = 0.05;

export function criarDirecao() {
  let anterior = null;
  let direcao = null;
  let ultimoMovimento = -Infinity;
  return (pagina, agora) => {
    const dt = anterior ? (agora - anterior.agora) / 1000 : 0;
    const velocidade = dt > 0 ? (pagina - anterior.pagina) / dt : 0;
    if (Math.abs(velocidade) > MINIMO) {
      direcao = velocidade > 0 ? 'cima' : 'baixo';
      ultimoMovimento = agora;
    } else if (agora - ultimoMovimento > SOLTAR) {
      direcao = null;
    }
    anterior = { pagina, agora };
    return direcao;
  };
}

// Desenha num canvas, com um píxel do canvas por carácter. O CSS aumenta-o
// sem suavizar (image-rendering: pixelated).
export function desenharComando(canvas, nome, direcao) {
  const desenho = DESENHOS[nome];
  if (!desenho) return;
  const { linhas, cores } = desenho;
  canvas.width = linhas[0].length;
  canvas.height = linhas.length;
  canvas.style.width = `calc(${canvas.width} * var(--pixel))`;
  canvas.style.height = `calc(${canvas.height} * var(--pixel))`;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  linhas.forEach((linha, y) => {
    [...linha].forEach((c, x) => {
      if (c === '.') return;
      const premido = (c === 'U' && direcao === 'cima') || (c === 'D' && direcao === 'baixo');
      ctx.fillStyle = premido ? AMBAR : cores[c];
      ctx.fillRect(x, y, 1, 1);
    });
  });
}
