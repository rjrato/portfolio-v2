// A linha temporal. O scroll dá t (0 a 1), e cada faixa transforma-o num valor:
// distância percorrida, ano, era, direção do olhar, agulha e recuo da câmara.
// As faixas são escritas em páginas de scroll (uma página = a altura do ecrã).
// Assim, acrescentar páginas no fim não altera o ritmo do que já existe.
// As faixas são independentes: o ano pode avançar sem a era mudar, por exemplo.
// Não há estado guardado, por isso recuar no scroll dá sempre a mesma imagem.

import { criarFaixa } from './faixas.js';
import { CENAS, PROJETOS, RUMOS } from './lugares.js';
import {
  DEGRAU, FAMILIA, JANELA_BINOCULOS, MEDIDAS, POSTO, POSTO_OESTE, VARANDA,
  pontoDaMesa,
} from './medidas.js';
import { aPartirDaVaranda, alturaDoAngulo, distanciaNaCena } from './terreno.js';
import { limitar, suavizar } from './util.js';

const { CHAO, ANDAR1, TERRACO } = MEDIDAS;
const RAD = Math.PI / 180;

// --- Cena final ---
// Em páginas, a partir do fim do olhar a norte: a névoa do futuro acaba de
// fechar, a câmara sai dos olhos e afasta-se para trás, e fica a frase.
// A névoa começa antes, quando os binóculos acabam de baixar.
export const FINAL = { inicio: 33.55, nevoa: 0.6, afastar: 1.2, frase: 0.6 };
const NEVOA_FECHADA = FINAL.inicio + FINAL.nevoa;
const AFASTADO = NEVOA_FECHADA + FINAL.afastar;

export const PAGINAS = AFASTADO + FINAL.frase;

// A névoa calculada por Monte Carlo. Entra quando a lisa fecha, a
// partir da mesma cor, e o número de amostras duplica em passos iguais de
// página: 1 com a névoa fechada e AMOSTRAS_MAX quando a câmara acaba de se
// afastar. O erro só desce com √N, por isso a escala é logarítmica.
export const AMOSTRAS_MAX = 64;
const ENTRADA_CALCULADA = 0.3; // páginas para a névoa calculada substituir a lisa

// --- Caminho: onde estão os pés, em metros (norte = -Z, este = +X) ---
const CAMINHO = [
  ['inicio', 0.2, 0, 11],
  ['curva', 0.9, 0, 6.5],
  ['entrada', 1.75, 0, 3.6],
  ['base', 1.8, CHAO, 2.5],
  ['degrau1', 1.8, CHAO, DEGRAU.sul],
  ['topo1', 1.8, ANDAR1, DEGRAU.norte],
  ['patamar', 2.05, ANDAR1, -1.95],
  ['corredorNorte', 1.12, ANDAR1, -1.9],
  ['corredorSul', 1.1, ANDAR1, 2.25],
  ['meiaVolta', 1.8, ANDAR1, 2.35],
  ['degrau2', 1.8, ANDAR1, DEGRAU.sul],
  ['topo2', 1.8, TERRACO, DEGRAU.norte],
  ['varandaNordeste', 1.9, TERRACO, -1.85],
  ['varandaNorte', -0.9, TERRACO, -1.9],
  ['varandaNoroeste', -2.0, TERRACO, -2.0],
  // Entra-se pela porta a noroeste e fica-se em frente às gavetas.
  ['porta', -1.1, TERRACO, -1.1],
  ['mesa', POSTO[0], TERRACO, POSTO[1]],
];

// Distância desde o início até cada lugar.
const metros = {};
export const METROS = metros; // para os passos (passos.js)
const trocos = [];
let comprimento = 0;
CAMINHO.forEach(([nome, ...b], i) => {
  if (i > 0) {
    const a = CAMINHO[i - 1].slice(1);
    const tamanho = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    trocos.push({ a, b, inicio: comprimento, tamanho });
    comprimento += tamanho;
  }
  metros[nome] = comprimento;
});

function pontoExato(distancia) {
  const d = limitar(distancia, 0, comprimento);
  const troco = trocos.find((s) => d <= s.inicio + s.tamanho) ?? trocos.at(-1);
  const k = limitar((d - troco.inicio) / troco.tamanho, 0, 1);
  return troco.a.map((v, i) => v + (troco.b[i] - v) * k);
}

// A média de vários pontos próximos arredonda os cantos e o início das escadas.
// Junto aos extremos do caminho, a janela encolhe para terminar no ponto certo.
function pontoDoCaminho(d) {
  const janela = Math.min(0.3, Math.max(0, comprimento - d));
  const desvios = [-1, -0.5, 0, 0.5, 1].map((k) => k * janela);
  const soma = [0, 0, 0];
  for (const desvio of desvios) {
    pontoExato(d + desvio).forEach((v, i) => { soma[i] += v / desvios.length; });
  }
  return soma;
}

// Paragens à volta da mesa. Os rumos são reais. Estão por ordem cronológica.
// Nas que têm uma cena (CENAS), a visita demora mais. Antes da chegada, o olhar
// já está na mesa e a agulha roda. Depois, o olhar sobe, vê-se o fumo,
// levantam-se os binóculos, aproxima-se a imagem e baixam-se.
const PARAGENS = [
  { lugar: 'ba11', chegada: 16.8, saida: 19.6 },
  // As pausas antes e depois de Moura incluem 0,3 páginas cada uma para as
  // zonas do rádio (RADIO).
  { lugar: 'salvada', chegada: 20.4, saida: 23.2 },
  { lugar: 'moura', chegada: 24.3, saida: 27.1 },
  { lugar: 'grandola', chegada: 30.0, saida: 30.2 }, // a pausa do clique, já na varanda
  { lugar: 'norte', chegada: 33.45, saida: PAGINAS },
];
const ENTRADA_CUPULA = 15.9;
const PAUSA_AGULHA = 0.05;  // a agulha para antes de o olhar subir da mesa
const DESCER_OLHAR = 0.4;   // páginas para o olhar voltar do horizonte à mesa
const OLHAR_NA_MESA = -36;
const OLHAR_EM_FRENTE = -1.5;
const FUMO_NOS_BINOCULOS = ['moura'];

// Direção do meio da mesa, vista do posto (cerca de 136 graus).
const [mesaX, mesaZ] = pontoDaMesa(0, 0);
const RUMO_DA_MESA = Math.atan2(mesaX - POSTO[0], POSTO[1] - mesaZ) / RAD;

// Páginas a partir da chegada a uma paragem com cena.
const FASES = {
  emFrente: 0.4,        // o olhar já subiu da mesa para o horizonte
  // Início do gesto, troca da câmara e fim. O gesto é a parte mais longa, para
  // se ver a mão. As lentes abrem-se depressa.
  levantar: [0.6, 1.02, 1.17],
  aproximar: [1.05, 1.85],
  baixar: [2.22, 2.36, 2.75],
};

// Antes de cada paragem com cena, o olhar desce até à mesa e fica lá enquanto a
// agulha roda. "inicio" e "fim" são as páginas desta pausa. Antes de Grândola é
// igual, mas depois sai-se para a varanda.
const COM_CENA = PARAGENS.filter(({ lugar }) => CENAS[lugar]);
const ULTIMA_CENA = COM_CENA.at(-1);
const GRANDOLA = PARAGENS.find(({ lugar }) => lugar === 'grandola');
const NORTE = PARAGENS.find(({ lugar }) => lugar === 'norte');
const LER_GRANDOLA = 0.7; // pausa na mesa, com o rádio de 2019, enquanto a agulha roda até Grândola
const NA_MESA = [
  ...COM_CENA.map(({ lugar, chegada }, i) => ({
    lugar,
    inicio: i === 0 ? ENTRADA_CUPULA : COM_CENA[i - 1].saida + DESCER_OLHAR,
    fim: chegada,
  })),
  {
    lugar: 'grandola',
    inicio: ULTIMA_CENA.saida + DESCER_OLHAR,
    fim: ULTIMA_CENA.saida + DESCER_OLHAR + LER_GRANDOLA,
  },
];
// --- Rádio: os acontecimentos pessoais, com o olhar na mesa ---
// Cada um tem uma zona parada de ZONA_DO_RADIO páginas, com o ano certo. Só
// se ouve dentro da zona (main.js e sons.js). Uma por pausa entre as animações de cada
// experiência profissional:
// 2014 antes da animação da GNR-PTer Salvada, 2015 entre a Salvada e a GNR-UEPS-Moura e 2019 depois de Moura.
const ZONA_DO_RADIO = 0.3;
const MESA_SALVADA = NA_MESA.find(({ lugar }) => lugar === 'salvada');
const MESA_MOURA = NA_MESA.find(({ lugar }) => lugar === 'moura');
const MESA_GRANDOLA = NA_MESA.at(-1);
export const RADIO = [
  { chave: 'casamento', ano: 2014, inicio: MESA_SALVADA.inicio, fim: MESA_SALVADA.inicio + ZONA_DO_RADIO },
  { chave: 'filha', ano: 2015.5, inicio: MESA_MOURA.inicio, fim: MESA_MOURA.inicio + ZONA_DO_RADIO },
  { chave: 'filho', ano: 2019, inicio: MESA_GRANDOLA.inicio, fim: MESA_GRANDOLA.inicio + ZONA_DO_RADIO },
];
const [CASAMENTO, FILHA, FILHO] = RADIO;

// Saída para a varanda: o olhar roda cerca de 173 graus para a esquerda. Só se
// começa a andar quando ele já está virado quase para a porta.
const SAIDA = {
  olhar: [NA_MESA.at(-1).fim, NA_MESA.at(-1).fim + 1.2],
  andar: [GRANDOLA.chegada - 1, GRANDOLA.chegada],
  // O olhar vai baixo enquanto o pilar passa à frente e até à porta. Vê-se o
  // chão a encontrar o pilar, como à entrada, e ele não parece colado à cara.
  baixo: [[GRANDOLA.chegada - 1.1, -27], [GRANDOLA.chegada - 0.8, -24]],
};

// Nas paragens com cena, o olhar vai da mesa para o valor da paragem, espera e
// volta à mesa.
const olharDasCenas = (naMesa, noHorizonte) => COM_CENA.flatMap(({ lugar, chegada, saida }) => [
  [chegada, naMesa],
  [chegada + FASES.emFrente, noHorizonte(lugar)],
  [saida, noHorizonte(lugar)],
  [saida + DESCER_OLHAR, naMesa],
]);

// --- Galeria: um levantar e um baixar dos binóculos para os quatro projetos ---
// Os binóculos sobem para o brilho avistado em Grândola. Quando chegam à cara, fica tudo
// negro, sem lentes, e os painéis dos projetos passam da direita para a
// esquerda (galeria.js).
// Em páginas. Cada projeto usa pausa + passar (0,5). Limites: 0,6
// por projeto e 3,5 no total. O gesto tem a duração das outras visitas.
const RITMO = { chegar: 0.2, pausa: 0.3, passar: 0.2 };
const [, TROCA_LEVANTAR, FIM_LEVANTAR] = FASES.levantar.map((p) => GRANDOLA.saida + p - FASES.levantar[0]);
const PAUSAS = PROJETOS.map(({ nome }, i) => {
  const inicio = FIM_LEVANTAR + RITMO.chegar + i * (RITMO.pausa + RITMO.passar);
  return { nome, inicio, fim: inicio + RITMO.pausa };
});
const BAIXAR = FASES.baixar.map((p) => PAUSAS.at(-1).fim + p - FASES.baixar[0]);
export const CARROSSEL = { inicio: GRANDOLA.saida, fim: BAIXAR[2], pausas: PAUSAS };

// O brilho: um reflexo do sol num vidro de Grândola, um pouco à direita do
// depósito e abaixo do topo dele. Fica 2 m à frente das casas, para elas não o
// taparem. Só aparece no clique.
const DISTANCIA_DO_DEPOSITO = distanciaNaCena(10650);
const RUMO_DO_BRILHO = RUMOS.grandola + 0.35;
export const BRILHO = (() => {
  const d = DISTANCIA_DO_DEPOSITO - 2;
  const [x, z] = aPartirDaVaranda(RUMO_DO_BRILHO, d);
  return { x, y: alturaDoAngulo(-0.565, d), z, rumo: RUMO_DO_BRILHO, aparece: [GRANDOLA.chegada - 0.1, GRANDOLA.chegada + 0.05] };
})();

// "posicao" é o projeto ao centro (0 a 3). A -1,3 e a 4, está fora do ecrã.
const posicaoNaGaleria = criarFaixa([
  [TROCA_LEVANTAR, -1.3],
  ...PAUSAS.flatMap((p, i) => [[p.inicio, i], [p.fim, i]]),
  [BAIXAR[1] - 0.02, PAUSAS.length + 0.3], // o último já saiu antes de o ecrã voltar
]);

// --- Faixas: [página, valor] ---
const distancia = criarFaixa([
  [0, metros.inicio],
  [0.52, metros.inicio],
  [2.86, metros.entrada],
  [3.38, metros.base],
  [4.68, metros.base], // pausa: a família
  [6.3, metros.patamar],
  [7.3, metros.patamar], // pausa: os 16 bits e o início da meia-volta
  [8.2, metros.corredorNorte],
  [9.3, metros.corredorSul],
  [10.1, metros.degrau2],
  // Sem paragem no topo. Sai-se das escadas e segue-se pela varanda, de nordeste
  // para noroeste, sem parar.
  [11.9, metros.varandaNordeste],
  [14.4, metros.varandaNoroeste],
  [14.8, metros.varandaNoroeste], // vê-se a porta e o chão da entrada
  [15.9, metros.mesa],
  [PAGINAS, metros.mesa],
]);

const ano = criarFaixa([
  [0, 1986],
  [0.2, 1986],
  [0.4, 1987],
  [0.52, 1987],
  [2.73, 1992.95],
  [3.38, 1993],
  [4.68, 1993],
  [6.3, 1995.7],
  [6.9, 1995.7],
  [11.9, 1999],
  [13.2, 1999],
  [15.9, 2006],
  [15.95, 2006],
  [16.75, 2007.5],
  [17.9, 2007.5],
  [19.6, 2013],
  [CASAMENTO.inicio, CASAMENTO.ano],
  [CASAMENTO.fim, CASAMENTO.ano],
  [MESA_SALVADA.fim + 0.1, 2015.1],
  [21.5, 2015.1],
  [FILHA.inicio, FILHA.ano],
  [FILHA.fim, FILHA.ano],
  [24.3, 2018],
  // Durante a missão de Moura, o ano fica em 2018. 2019 chega com o olhar
  // na mesa, e 2022 enquanto a agulha dos graus roda para Grândola.
  [ULTIMA_CENA.saida, 2018],
  [FILHO.inicio, FILHO.ano],
  [FILHO.fim, FILHO.ano],
  [MESA_GRANDOLA.fim, 2022],
  [GRANDOLA.chegada, 2022],
  [GRANDOLA.chegada + 0.08, 2022.35],
  [TROCA_LEVANTAR, 2022.35],
  // Cada projeto aparece no seu ano.
  [PAUSAS[0].inicio, 2023.5],
  [PAUSAS[0].fim, 2023.5],
  [PAUSAS[1].inicio, 2025.2],
  [PAUSAS[1].fim, 2025.2],
  [PAUSAS[2].inicio, 2026],
  [PAGINAS, 2026],
]);

// A faixa da era não conta as zonas do rádio junto a Moura e a Grândola, porque a
// transição de Blinn-Phong para PBR atravessa a pausa antes de Moura. Por isso,
// conta-se a página sem o que essas zonas ocupam (dentro de uma pausa, o desconto
// é repartido por toda ela).
const PAUSAS_COM_RADIO = [MESA_MOURA, MESA_GRANDOLA];
function semRadio(pagina) {
  let antes = pagina;
  for (const { inicio, fim } of PAUSAS_COM_RADIO) {
    const antiga = fim - inicio - ZONA_DO_RADIO;
    if (pagina >= fim) antes -= ZONA_DO_RADIO;
    else if (pagina > inicio) antes -= (pagina - inicio) * (1 - antiga / (fim - inicio));
  }
  return antes;
}

// Um número por era, pela ordem de eras.js. Os valores intermédios são
// transições, que acabam quando se chega a cada piso. As páginas são as
// contadas por semRadio().
const era = criarFaixa([
  [0, 0],
  [2.3, 0],
  [3.0, 1], // Natal de 1992: a consola (8 bits)
  [5.2, 1],
  [6.2, 2], // 1.º andar: 16 bits
  [10.9, 2],
  [11.8, 3], // 2.º andar: primeiro 3D
  [13.7, 3],
  [15.5, 4], // cúpula: Blinn-Phong
  [23.2, 4],
  [28.9, 5], // PBR
  [PAGINAS, 5],
]);

// Azimute do olhar, em graus e sem saltos: -180 é sul, -360 é norte outra vez
// e -585 é sudeste (135). As meias-voltas são para a esquerda e começam no
// espaço aberto: o olhar roda antes de o corpo entrar no corredor.
const azimute = criarFaixa([
  [0, 0],
  [6.4, 0],
  [7.1, -95],
  [7.5, -138],
  [8.2, -176],
  [8.4, -180],
  [8.95, -180],
  [9.5, -262],
  [10.15, -360],
  [11.9, -360],
  // Na varanda, o olhar roda sempre para a
  // esquerda, sem parar. Passa por Grândola e chega a oeste, para onde se
  // anda. Aí deriva devagar enquanto se vai até ao canto, e só no fim roda
  // para a porta, virado para dentro da cúpula.
  [13.1, -450],
  [14.0, -475],
  [14.7, -585],
  [15.2, -585],
  [ENTRADA_CUPULA, RUMO_DA_MESA - 720],
  // Nas paragens com cena, vê-se primeiro a agulha na mesa. Depois, o olhar
  // segue o rumo que ela indica.
  ...olharDasCenas(RUMO_DA_MESA - 720, (lugar) => RUMOS[lugar] - 720),
  [SAIDA.olhar[0], RUMO_DA_MESA - 720],
  [SAIDA.olhar[1], RUMOS.grandola - 720],
  // O olhar fica no brilho até os binóculos estarem fora da cara. Depois, roda
  // para norte, onde começa a cena final.
  [TROCA_LEVANTAR, BRILHO.rumo - 720],
  [BAIXAR[1], BRILHO.rumo - 720],
  [NORTE.chegada, RUMOS.norte - 720],
  [PAGINAS, RUMOS.norte - 720],
]);

// Onde se está a partir da cúpula: azimute e distância ao centro. Fica-se
// no posto até Moura. Aí, enquanto o olhar sobe, passa-se para a lateral oeste,
// de onde nenhum pilar tapa o fumo. Depois, volta-se ao posto com o olhar a descer
// para a mesa. Por fim, sai-se pela porta até à varanda.
const naVolta = ([x, z]) => [Math.atan2(x, -z) / RAD + 360, Math.hypot(x, z)];
const [LADO_POSTO, RAIO_POSTO] = naVolta(POSTO);
const [LADO_OESTE, RAIO_OESTE] = naVolta(POSTO_OESTE);
const [LADO_VARANDA, RAIO_VARANDA] = naVolta(VARANDA);
const CHEGADA_OESTE = ULTIMA_CENA.chegada + FASES.emFrente;
const lado = criarFaixa([
  [ULTIMA_CENA.chegada, LADO_POSTO],
  [CHEGADA_OESTE, LADO_OESTE],
  [ULTIMA_CENA.saida, LADO_OESTE],
  [ULTIMA_CENA.saida + DESCER_OLHAR, LADO_POSTO],
  [SAIDA.andar[0], LADO_POSTO],
  [SAIDA.andar[1], LADO_VARANDA],
]);
const raio = criarFaixa([
  [ULTIMA_CENA.chegada, RAIO_POSTO],
  [CHEGADA_OESTE, RAIO_OESTE],
  [ULTIMA_CENA.saida, RAIO_OESTE],
  [ULTIMA_CENA.saida + DESCER_OLHAR, RAIO_POSTO],
  [SAIDA.andar[0], RAIO_POSTO],
  [SAIDA.andar[1], RAIO_VARANDA],
]);

// Até Grândola, a agulha só roda durante a pausa do olhar na mesa. Na varanda,
// está fora da vista e acompanha o olhar até ao norte.
const chegadaDaAgulha = ({ lugar, chegada }) =>
  (NA_MESA.find((pausa) => pausa.lugar === lugar)?.fim ?? chegada + PAUSA_AGULHA) - PAUSA_AGULHA;
const agulha = criarFaixa([
  [ENTRADA_CUPULA, 135],
  ...COM_CENA.flatMap((paragem) => [
    [chegadaDaAgulha(paragem), RUMOS[paragem.lugar]],
    [paragem.saida + DESCER_OLHAR, RUMOS[paragem.lugar]],
  ]),
  [chegadaDaAgulha(GRANDOLA), RUMOS.grandola],
  [BAIXAR[1], RUMOS.grandola],
  [NORTE.chegada, RUMOS.norte],
]);

// A altura da pessoa cresce com o ano (valores aproximados).
const estatura = criarFaixa([
  [1987, 0.78],
  [1990, 1.0],
  [1993, 1.22],
  [1999, 1.55],
  [2004, 1.75],
  [2026, 1.75],
]);

// O depósito de Grândola na cena: rumo e distância reais (10,6 km), e o topo a
// -0,45 graus, como na fotografia (horizonte.js).
const DEPOSITO_DE_GRANDOLA = (() => {
  const [x, z] = aPartirDaVaranda(RUMOS.grandola, DISTANCIA_DO_DEPOSITO);
  return [x, alturaDoAngulo(-0.45, DISTANCIA_DO_DEPOSITO), z];
})();

const elevacao = criarFaixa([
  [0, 4],
  [1.04, 4],
  [1.82, -5], // para a criança continuar no ecrã
  [2.86, 4],
  [3.38, 2],
  [4.68, 2],
  [5.2, 12], // a subir
  [6.3, 0],
  [7.0, -38], // meia-volta: vê-se o chão a encontrar a parede
  [7.3, -36],
  [8.1, -16],
  [8.7, -8],
  [9.3, -20],
  [10.0, -10],
  [10.6, 12], // a subir
  [11.8, 0],
  // No topo das escadas, o olhar desce um pouco para dar perspetiva. Depois, a
  // andar e a rodar, sobe ao horizonte e desce de novo para a porta, sem parar.
  [12.4, -9],
  [13.0, OLHAR_EM_FRENTE],
  [14.7, -27], // a porta e o chão da entrada
  [15.2, -27],
  [15.9, OLHAR_NA_MESA], // a mesa, com o mapa e a peça dos graus
  ...olharDasCenas(OLHAR_NA_MESA, () => OLHAR_EM_FRENTE),
  [SAIDA.olhar[0], OLHAR_NA_MESA],
  ...SAIDA.baixo,
  [SAIDA.andar[1] - 0.2, OLHAR_EM_FRENTE],
  [NEVOA_FECHADA, OLHAR_EM_FRENTE],
  [AFASTADO, 4], // o olhar do início da abertura
  [PAGINAS, 4],
]);

// Com o olhar na mesa, o rato quase não conta (15%, como nos olhares forçados).
// Sem isto, via-se parte do fumo a trocar com o rato no limite.
const pesoDaMesa = criarFaixa(NA_MESA.flatMap(({ inicio, fim }) => [
  [inicio - 0.3, 0],
  [inicio, 1],
  [fim, 1],
  [fim + 0.3, 0],
]));

// Só há um fumo de cada vez: a BA11 e Moura têm rumos quase iguais. Troca a meio
// da pausa na mesa, quando está fora da vista. Na última, o fumo de Moura
// apaga-se.
const TROCAS_FUMO = NA_MESA.map(({ inicio, fim }) => (inicio + fim) / 2);


// Marcos usados pelos atalhos (saltos.js), em páginas.
export const MARCOS = {
  entradaCupula: ENTRADA_CUPULA,
  descerOlhar: DESCER_OLHAR,
  pausaAgulha: PAUSA_AGULHA,
  fases: FASES,
  // Visitas com cena, por ordem: chegada, saída e a pausa na mesa antes delas.
  visitas: COM_CENA.map(({ lugar, chegada, saida }, i) => ({ lugar, chegada, saida, mesa: NA_MESA[i] })),
  mesaGrandola: NA_MESA.at(-1),
  saida: SAIDA,
  carrossel: { ...CARROSSEL, levantado: FIM_LEVANTAR, baixar: BAIXAR[0] },
  final: { ...FINAL, nevoaFechada: NEVOA_FECHADA, afastado: AFASTADO },
};

// Zoom no fim da aproximação, em cada cena. A BA11 e a Salvada estão à
// escala real e precisam de uma vista mais larga para a animação caber.
export const ZOOM_FINAL = { ba11: 0.1, salvada: 0.45, moura: 1 };

// Uma visita por cena. "binoculos" vai de 0 (a olho nu) a 1 (nos olhos).
// "aproximar" vai de 0 a 1 e leva a névoa e o olhar. O zoom é uma parte dele.
const VISITAS = COM_CENA.map(({ lugar, chegada }, i) => {
  const [l0, troca1, l1] = FASES.levantar.map((p) => chegada + p);
  const [a0, a1] = FASES.aproximar.map((p) => chegada + p);
  const [b0, troca2, b1] = FASES.baixar.map((p) => chegada + p);
  return {
    lugar,
    fumo: [TROCAS_FUMO[i], TROCAS_FUMO[i + 1]],
    binoculos: criarFaixa([[l0, 0], [troca1, 0.5], [l1, 1], [b0, 1], [troca2, 0.5], [b1, 0]]),
    aproximar: criarFaixa([[a0, 0], [a1, 1]]),
    zoomFinal: ZOOM_FINAL[lugar],
  };
});

const binoculosDoCarrossel = criarFaixa([
  [CARROSSEL.inicio, 0], [TROCA_LEVANTAR, 0.5], [FIM_LEVANTAR, 1],
  [BAIXAR[0], 1], [BAIXAR[1], 0.5], [BAIXAR[2], 0],
]);

// Distância da câmara atrás da pessoa. Com 0, estamos em primeira pessoa.
const recuo = criarFaixa([
  [0, 6.5],
  [1.04, 6.5],
  [2.6, 0],
  // No final, o mesmo movimento ao contrário: sai dos olhos e afasta-se para
  // trás até ao enquadramento do início. Só começa com a névoa fechada.
  [NEVOA_FECHADA, 0],
  [AFASTADO, 6.5],
  [PAGINAS, 6.5],
]);

// A frase aparece quando a câmara acaba de se afastar.
const frase = criarFaixa([
  [AFASTADO - 0.15, 0],
  [AFASTADO + 0.25, 1],
]);

// Com movimento reduzido, não há afastamento: um corte em negro a meio dele.
const MEIO_DO_AFASTAMENTO = (NEVOA_FECHADA + AFASTADO) / 2;
const NEGRO_DO_CORTE = 0.12; // páginas para cada lado do corte

// A névoa do futuro: 0 sem névoa, 1 fechada. Começa quando os binóculos
// acabam de baixar, depois do último projeto.
const futuro = criarFaixa([
  [BAIXAR[2], 0],
  [NEVOA_FECHADA, 1],
]);

// Pelos binóculos, o olhar fica no brilho.
const ELEVACAO_DO_BRILHO = Math.atan2(
  BRILHO.y - (TERRACO + estatura(2026) * 0.93),
  Math.hypot(BRILHO.x - VARANDA[0], BRILHO.z - VARANDA[1]),
) / RAD;

// --- Olhares forçados ---
// O peso puxa o olhar para o alvo e reduz o efeito do rato.
const OLHARES = [
  {
    nome: 'familia',
    alvo: [FAMILIA.x, CHAO + 0.95, FAMILIA.z],
    peso: criarFaixa([[3.25, 0], [3.705, 1], [4.29, 1], [4.68, 0]]),
  },
  {
    // O clique: um olhar curto para o depósito de Grândola, antes dos binóculos.
    nome: 'clique',
    alvo: DEPOSITO_DE_GRANDOLA,
    peso: criarFaixa([[GRANDOLA.chegada - 0.15, 0], [GRANDOLA.chegada, 1], [GRANDOLA.saida, 1], [GRANDOLA.saida + 0.15, 0]]),
  },
];

// Diferença entre dois ângulos pelo lado mais curto.
const maisCurto = (graus) => ((((graus + 180) % 360) + 360) % 360) - 180;

// "reduzido" é o movimento reduzido do sistema: só muda o afastamento final.
// Onde estão os pés, numa página. Fora da cúpula, seguem o caminho. Dentro,
// andam à volta da mesa (lado e raio). Os passos (passos.js) usam-na sozinha,
// sem calcular o resto do percurso.
export function pesEm(pagina) {
  if (pagina < ENTRADA_CUPULA) return pontoDoCaminho(distancia(pagina));
  const l = lado(pagina) * RAD;
  return [Math.sin(l) * raio(pagina), TERRACO, -Math.cos(l) * raio(pagina)];
}

export function percursoEm(tPedido, { reduzido = false } = {}) {
  const t = limitar(tPedido, 0, 1);
  const pagina = t * PAGINAS;
  const d = distancia(pagina);
  const anoAtual = ano(pagina);
  const altura = estatura(anoAtual);
  let az = azimute(pagina);
  let el = elevacao(pagina);
  // Com movimento reduzido, o afastamento final é um corte: antes do meio,
  // está-se nos olhos; depois, já no plano final.
  const cortar = reduzido && pagina > NEVOA_FECHADA && pagina < AFASTADO;
  if (cortar) el = elevacao(pagina < MEIO_DO_AFASTAMENTO ? NEVOA_FECHADA : AFASTADO);

  const naCupula = pagina >= ENTRADA_CUPULA;
  const pes = pesEm(pagina);
  const olhos = [pes[0], pes[1] + altura * 0.93, pes[2]];

  let pesoOlhar = 0;
  for (const olhar of OLHARES) {
    const peso = olhar.peso(pagina);
    if (peso > 0) {
      const [x, y, z] = olhar.alvo.map((v, i) => v - olhos[i]);
      az += maisCurto(Math.atan2(x, -z) / RAD - az) * peso;
      el += (Math.atan2(y, Math.hypot(x, z)) / RAD - el) * peso;
      pesoOlhar = Math.max(pesoOlhar, peso);
    }
  }

  pesoOlhar = Math.max(pesoOlhar, pesoDaMesa(pagina));

  // A olho nu, só se vê o fumo. Pelos binóculos, só se vê a cena, e só a de
  // Moura tem fumo. A troca faz-se com o ecrã tapado.
  const visitas = VISITAS.map((v) => {
    const binoculos = v.binoculos(pagina);
    const cena = binoculos >= 0.5;
    const aproximar = v.aproximar(pagina);
    return {
      lugar: v.lugar,
      binoculos,
      aproximar,
      zoom: aproximar * v.zoomFinal,
      cena,
      fumo: pagina >= v.fumo[0] && pagina < v.fumo[1] && (!cena || FUMO_NOS_BINOCULOS.includes(v.lugar)),
    };
  });
  // Na galeria, o lugar é o projeto mais próximo do centro. A ficha apaga-se
  // entre dois projetos, por isso o texto muda quando já não se vê.
  const binoculosNoCarrossel = binoculosDoCarrossel(pagina);
  const posicao = posicaoNaGaleria(pagina);
  const indice = limitar(Math.round(posicao), 0, PAUSAS.length - 1);
  // Com os binóculos na cara, a paisagem não se vê: só a galeria.
  const negro = binoculosNoCarrossel >= 0.5 ? 1 : 0;
  visitas.push({
    lugar: PAUSAS[indice].nome,
    carrossel: true,
    binoculos: binoculosNoCarrossel,
    aproximar: 1,
    zoom: 1,
    ficha: negro * (1 - suavizar(0.18, 0.4, Math.abs(posicao - indice))),
    cena: binoculosNoCarrossel >= 0.5,
    fumo: false,
    galeria: { negro, posicao },
  });
  const comBinoculos = visitas.find((v) => v.binoculos > 0) ?? null;

  // Na terceira pessoa, a câmara fica para trás e a 1,9 m do chão,
  // para se ver a criança inteira e a torre. Desce até aos olhos dela.
  const r = cortar ? recuo(pagina < MEIO_DO_AFASTAMENTO ? NEVOA_FECHADA : AFASTADO) : recuo(pagina);
  const a = az * RAD;
  const afastamento = suavizar(0, 6.5, r);
  let camara = [
    olhos[0] - Math.sin(a) * r,
    olhos[1] + (pes[1] + 1.9 - olhos[1]) * afastamento,
    olhos[2] + Math.cos(a) * r,
  ];

  // A meio, o corpo dos binóculos tapa o ecrã todo. É nesse instante que a
  // câmara passa para a janela, por isso o salto não se vê.
  const pelosBinoculos = comBinoculos !== null && comBinoculos.cena;
  if (pelosBinoculos && comBinoculos.carrossel) {
    // Na varanda não há vidro à frente, por isso a câmara não muda de sítio.
    el = ELEVACAO_DO_BRILHO;
  } else if (pelosBinoculos) {
    const cena = CENAS[comBinoculos.lugar];
    camara = [Math.sin(a) * JANELA_BINOCULOS, olhos[1], -Math.cos(a) * JANELA_BINOCULOS];
    // Começa no meio da coluna de fumo e desce até à cena.
    const alvo = cena.y + 11 + (4.6 - 11) * comBinoculos.aproximar;
    el = Math.atan2(alvo - camara[1], Math.hypot(cena.x - camara[0], cena.z - camara[2])) / RAD;
  }

  return {
    t, ano: anoAtual, era: era(semRadio(pagina)), distancia: d, naCupula,
    agulha: agulha(pagina),
    lugar: PARAGENS.findLast((p) => pagina >= chegadaDaAgulha(p) && pagina <= p.saida)?.lugar ?? null,
    pagina, visitas, comBinoculos, pelosBinoculos,
    // A olho nu, há um só brilho, desde o clique.
    brilho: suavizar(BRILHO.aparece[0], BRILHO.aparece[1], pagina),
    pes, altura, recuo: r, camara, azimute: az, elevacao: el, pesoOlhar,
    // Com a névoa a 1, o cenário já não existe: só a personagem.
    futuro: futuro(pagina),
    frase: frase(pagina),
    // A névoa calculada: quanto já substituiu a lisa, e o N pedido.
    calculada: suavizar(NEVOA_FECHADA, NEVOA_FECHADA + ENTRADA_CALCULADA, pagina),
    amostras: 2 ** (Math.log2(AMOSTRAS_MAX) * limitar((pagina - NEVOA_FECHADA) / (AFASTADO - NEVOA_FECHADA), 0, 1)),
    // O negro do corte com movimento reduzido (0 sem negro).
    negro: cortar ? 1 - suavizar(0, NEGRO_DO_CORTE, Math.abs(pagina - MEIO_DO_AFASTAMENTO)) : 0,
    // A criança em píxeis só existe na abertura. No final, a câmara também recua.
    abertura: pagina < ENTRADA_CUPULA,
    // A zona do rádio em que se está, ou null.
    radio: RADIO.find(({ inicio, fim }) => pagina >= inicio && pagina <= fim)?.chave ?? null,
  };
}
