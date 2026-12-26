// Painel do Agente de Procura na galeria. 
// O agente não tem página, por isso o painel é desenhado num canvas.
// As 10 instâncias de teste e os resultados replicam os dados originais do exercício:
// 64 casas, linha a linha. "p" é uma mancha de petróleo (peão preto), "P" uma
// barreira (peão branco) e T, B, C e D são os drones (torre, bispo, cavalo e
// dama). Não há jogadas inventadas: mostra-se cada tabuleiro e o que o agente
// conseguiu. As instâncias passam em ciclo com o relógio do movimento contínuo:
// 10 × 8 s = um ciclo de 80 s (movimento.js). Não usa o three.js.

import { CICLO, faseEm } from './movimento.js';
import { lingua } from './textos.js';

export const INSTANCIAS = [
  'Pp p p p  pp p  p p   pPPCP      p P              p             ',
  'p D             p       pp    p   pT          P  DD p    Pp    P',
  'T p Pp        p    B p  T   P  P P           T    p  p pp   DCD ',
  'p    C      P    p   p D Pp   p pC    P   Pppp  Pp T p   P T  p ',
  'PpP P  B p  pPCp   P p  pTpp p p pp  TPpBpp p p    p P D  p  p  ',
  '   pP PT  PPp  ppPpB p pDpppP PPpppPpPP Cpp p P PppP p  PDpp  P ',
  ' pp p P   TpPBpp pppDTp ppBP pp PpB pp P  ppP p  ppP p  ppTpppP ',
  '  pPP P P   ppTP PpPpppp  pppP  P PPTP PPP  pPPP  P  PTp  PP Ppp',
  'ppDpPPP pCPppp ppPTppp  p ppP PPp pPpPP pppp  PpPCpP  pDp pTp Pp',
  'pppPPpP PTpp PpP PTppppC pppppCpP PppPpPPPPppPPPppTppPpppTPppPpT',
];

// [algoritmo, tempo em ms, custo (null = impossível)]
export const RESULTADOS = [
  ['astar', 2, 13], ['astar', 5, 9], ['astar', 57, 14], ['astar', 11, 14], ['astar', 1117, 21],
  ['greedy', 975, 25], ['greedy', 863, 29], ['bfs', 0, null], ['greedy', 1534, 32], ['greedy', 1129, 43],
];

const TEXTO = {
  pt: {
    titulo: 'Agente de Procura',
    sub: 'Drones limpam um derrame de petróleo com o menor número de ações.',
    instancia: (n) => `Instância ${n} de 10`,
    algoritmo: { astar: 'Procura A*', greedy: 'ε-Greedy com reinícios aleatórios', bfs: 'BFS / flood-fill' },
    custo: (c) => `Custo: ${c} ações`,
    impossivel: 'Impossível: manchas isoladas por barreiras',
    tempo: (ms) => `Tempo: ${ms} ms`,
    total: 'Execução local: 9 resolvidas e 1 impossível, custo total 200, cerca de 8 s.',
    legenda: ['mancha', 'barreira', 'drone'],
  },
  en: {
    titulo: 'Search Agent',
    sub: 'Drones clean up an oil spill in the fewest possible actions.',
    instancia: (n) => `Instance ${n} of 10`,
    algoritmo: { astar: 'A* search', greedy: 'ε-Greedy with random restarts', bfs: 'BFS / flood-fill' },
    custo: (c) => `Cost: ${c} actions`,
    impossivel: 'Impossible: spills cut off by barriers',
    tempo: (ms) => `Time: ${ms} ms`,
    total: 'Local run: 9 solved and 1 impossible, total cost 200, about 8 s.',
    legenda: ['spill', 'barrier', 'drone'],
  },
};

export const SEGUNDOS_POR_INSTANCIA = CICLO / INSTANCIAS.length;
export const instanciaEm = (instante) => Math.floor(faseEm(instante) * INSTANCIAS.length) % INSTANCIAS.length;

// Uma mancha irregular, sempre igual para a mesma casa.
function mancha(ctx, x, y, lado, semente) {
  ctx.beginPath();
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * Math.PI * 2;
    const r = lado * (0.3 + 0.08 * Math.sin(semente * 7.1 + k * 2.3));
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

// Um drone visto de cima: corpo, quatro rotores e a letra da peça.
function drone(ctx, x, y, lado, letra) {
  ctx.fillStyle = '#ffd27a';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(x + dx * lado * 0.24, y + dy * lado * 0.24, lado * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, lado * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#f2a33a';
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = `bold ${Math.round(lado * 0.28)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letra, x, y + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

let desenhada = -1;

// Desenha a instância do instante dado. Devolve true se o canvas mudou.
export function desenharAgente(ctx, instante) {
  const n = instanciaEm(instante);
  if (n === desenhada) return false;
  desenhada = n;
  const t = TEXTO[lingua] ?? TEXTO.pt;
  const { width: w, height: h } = ctx.canvas;
  const fundo = ctx.createLinearGradient(0, 0, 0, h);
  fundo.addColorStop(0, '#0d1b2a');
  fundo.addColorStop(1, '#08111c');
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, w, h);

  // O tabuleiro: o mar, com as manchas, as barreiras e os drones.
  const lado = 92, x0 = 800, y0 = 132;
  const casas = INSTANCIAS[n];
  for (let i = 0; i < 64; i += 1) {
    const [linha, coluna] = [Math.floor(i / 8), i % 8];
    const [x, y] = [x0 + coluna * lado, y0 + linha * lado];
    ctx.fillStyle = (linha + coluna) % 2 ? '#123049' : '#164061';
    ctx.fillRect(x, y, lado, lado);
    const c = casas[i];
    const [cx, cy] = [x + lado / 2, y + lado / 2];
    if (c === 'p') {
      ctx.fillStyle = '#05080b';
      mancha(ctx, cx, cy, lado, i + n * 64);
    } else if (c === 'P') {
      ctx.fillStyle = '#8fa3b3';
      ctx.fillRect(x + lado * 0.2, y + lado * 0.2, lado * 0.6, lado * 0.6);
    } else if ('TBCD'.includes(c)) {
      drone(ctx, cx, cy, lado, c);
    }
  }
  ctx.strokeStyle = '#3c6e91';
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, 8 * lado, 8 * lado);

  const [algoritmo, ms, custo] = RESULTADOS[n];
  ctx.fillStyle = '#f2f5f8';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText(t.titulo, 90, 190);
  ctx.fillStyle = '#9fb7c9';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(t.sub, 90, 240, 660);
  ctx.fillStyle = '#f2a33a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(t.instancia(n + 1), 90, 360);
  ctx.fillStyle = '#dce6ee';
  ctx.font = '32px system-ui, sans-serif';
  ctx.fillText(t.algoritmo[algoritmo], 90, 420, 660);
  ctx.fillStyle = custo === null ? '#ff9a7a' : '#7fd1ae';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText(custo === null ? t.impossivel : t.custo(custo), 90, 490, 660);
  ctx.fillStyle = '#dce6ee';
  ctx.font = '32px system-ui, sans-serif';
  ctx.fillText(t.tempo(ms), 90, 545);

  // Legenda e as dez instâncias, com a atual destacada.
  ctx.font = '24px system-ui, sans-serif';
  const legenda = [['#05080b', t.legenda[0]], ['#8fa3b3', t.legenda[1]], ['#f2a33a', t.legenda[2]]];
  legenda.forEach(([cor, texto], k) => {
    ctx.fillStyle = cor;
    ctx.fillRect(90, 620 + k * 44, 26, 26);
    ctx.fillStyle = '#9fb7c9';
    ctx.fillText(texto, 130, 642 + k * 44);
  });
  for (let k = 0; k < 10; k += 1) {
    ctx.beginPath();
    ctx.arc(104 + k * 40, 810, k === n ? 11 : 7, 0, Math.PI * 2);
    ctx.fillStyle = k === n ? '#f2a33a' : '#3c5468';
    ctx.fill();
  }
  ctx.fillStyle = '#9fb7c9';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(t.total, 90, 890, 680);
  return true;
}
