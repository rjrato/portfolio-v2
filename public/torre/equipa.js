// A equipa em Moura: onde está cada pessoa e em que postura, em cada instante da
// missão. Não guarda estado e não usa o three.js, por isso pode ser testada em Node.
//
// Cada pessoa tem o seu referencial: +Y para cima, -Z para a frente e +X para a
// direita. A posição e o rumo dela na cena estão em "base".
// Os pés e as mãos é que mandam: primeiro decide-se onde estão (no chão e na
// ferramenta), e depois calculam-se os joelhos e os cotovelos (cinemática inversa).

import {
  BATEDORES, BOMBITOS, CHEFE, EQUIPA, LUGARES, filaZ, noCaminho, passagemZ,
} from './formacao-equipa.js';
import { criarFaixa } from './faixas.js';
import { ATERRAGEM } from './missao.js';
import {
  ARRUMADO, AJOELHAR as AJOELHAR_DEPRESSA, BANCOS, EMBARQUES, JOELHOS, LEVANTAR, MACANETAS,
  MAO_NA_TAMPA, PAIRAR, PARA_O_HELI, RUMO_NO_CESTO, T, TROCOS,
  baldeEm, beiraDaTampa, passosDoTroco, pontaDoBalde, pousado,
} from './recolha.js';
import { limitar, suavizar } from './util.js';
import {
  dirNaCena, dirNaPessoa, durante, escalar, misturar, naCena, naPessoa, normal, rampa, soma, tamanho,
} from './vetores.js';

export { BATEDORES, BOMBITOS, CHEFE, EQUIPA, naCena, passagemZ };

const RAD = Math.PI / 180;

// --- Tempos, em segundos da missão ---
export const COMBATE = 14; // param, com o fogo apagado pela água do helicóptero
const TRAVAGEM = 1.6;      // abrandam antes de parar
const DESCANSO = 0.8;      // deixam de bater e de lançar água
const VIRAGEM = 1.7;       // duração da volta para a direita
// O chefe só se vira quando já não há chama na vista do fim do zoom (chamas.js).
export const VIRAGEM_DO_CHEFE = COMBATE + 0.5;

// Parte do caminho do combate já feita (0 a 1). Velocidade constante e travagem no fim.
function avanco(segundos) {
  const inicio = COMBATE - TRAVAGEM;
  const u = limitar(segundos - inicio, 0, TRAVAGEM);
  return (Math.min(segundos, inicio) + u - (u * u) / (2 * TRAVAGEM)) / (inicio + TRAVAGEM / 2);
}

// O último bombito ainda consolida um pouco depois de os outros pararem.
const fimDoTrabalho = (i) => COMBATE + (i === 0 ? 0.6 : 0) + DESCANSO;
export const trabalho = (i, segundos) => 1 - suavizar(fimDoTrabalho(i) - DESCANSO, fimDoTrabalho(i), segundos);

// Sem água, a agulheta é arrumada ao lado da mochila (0 = nas mãos, 1 = arrumada).
const ARRUMAR = 0.8;
export const agulhetaArrumada = (i, segundos) =>
  suavizar(fimDoTrabalho(i), fimDoTrabalho(i) + ARRUMAR, segundos);

// Os dois batedores batem ao mesmo tempo. Devolve a altura do batedor, de 0 (no
// chão, a abafar) a 1 (levantado). Levanta devagar e desce a acelerar.
export const GOLPE = 1.6;
export function batedorLevantado(segundos) {
  const t = ((((segundos + 1.1) / GOLPE) % 1) + 1) % 1;
  if (t < 0.85) return suavizar(0.32, 0.78, t);
  return 1 - ((t - 0.85) / 0.15) ** 2;
}

// Mão que bombeia: 0 atrás e 1 à frente. Cada bombito tem o seu ritmo.
const bombear = (i, segundos) => 0.5 - 0.5 * Math.cos((2 * Math.PI * segundos) / (i ? 0.95 : 1.1) + 2);

// A água sai com mais força quando a mão empurra para a frente.
export function aguaDoBombito(i, segundos) {
  const empurra = (bombear(i, segundos + 0.02) - bombear(i, segundos - 0.02)) / 0.04;
  return trabalho(i, segundos) * (0.3 + 0.7 * suavizar(0, 2.6, empurra));
}

// Cinemática inversa de dois ossos. Recebe as duas pontas e devolve a articulação
// do meio, pela lei dos cossenos. "polo" diz para que lado ela dobra. Se "fim"
// ficar longe demais, o membro estica-se e a ponta fica mais perto.
export function doisOssos(inicio, fim, l1, l2, polo) {
  const ate = soma(fim, inicio, -1);
  const d = limitar(tamanho(ate), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9995);
  const eixo = normal(ate);
  const aoLongo = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const afastado = Math.sqrt(Math.max(0, l1 * l1 - aoLongo * aoLongo));
  const lado = normal(soma(polo, eixo, -escalar(polo, eixo)));
  return {
    meio: soma(soma(inicio, eixo, aoLongo), lado, afastado),
    fim: soma(inicio, eixo, d),
  };
}

// --- Andar ---
// O chão ardido (ocorrencias.js) é um disco achatado, 8 cm acima do terreno.
// Os pés pisam o degrau. O corpo começa a descer antes, para não dar um solavanco.
const raioNoArdido = (x, z) => Math.hypot((x + 2) / 2.9, (z + 3.2) / 0.55);
const chao = (x, z) => 0.08 * (1 - suavizar(5.9, 6.2, raioNoArdido(x, z)));
const alturaDoCorpo = (x, z) => 0.08 * (1 - suavizar(4.2, 6, raioNoArdido(x, z)));

// O caminho não depende do tempo, mas dos passos: 1 é um ciclo completo, com um
// passo de cada pé. Tem três troços: o combate, a ida para a fila (o chefe não a
// faz) e a viragem para a direita, no mesmo lugar. Os dois últimos têm um número
// inteiro de ciclos, por isso todos param com os pés na mesma posição.
const APOIO = 0.6;    // parte de cada ciclo em que o pé está no chão
const MEIO_APOIO = 0.62; // onde a pessoa está sobre o pé, um pouco antes de meio do apoio
const PARADO = 0.45;  // parte do ciclo em que se para: os dois pés estão no chão
const VOLTA = 2;      // ciclos da viragem

const VELOCIDADE_ATE_A_FILA = 1.68; // andar acelerado, sem correr
const CAMINHOS = EQUIPA.map((e) => {
  const combate = (e.de - e.ate) / e.passada;
  const inicio = PARADO; // fim do combate
  if (e.papel === 'chefe') {
    const fim = inicio;
    const z = noCaminho(e, e.ate);
    return { combate, inicio, fim, ida: 0, saida: 0, duracao: 0, viragem: VIRAGEM_DO_CHEFE, x: () => e.ate, z: () => z, rumo: () => e.rumo };
  }
  // Vão até à passagem antes de chegarem ao chefe e só saem dela junto ao seu lugar.
  const ateAPassagem = Math.min(3.2, e.ate - EQUIPA[CHEFE].ate - 0.1);
  const zEm = (x) => {
    const inicial = noCaminho(e, x);
    const passar = inicial + (passagemZ - inicial) * suavizar(0, ateAPassagem, e.ate - x);
    return passar + (filaZ - passar) * (1 - suavizar(e.fila, e.fila + 1.3, x));
  };
  // Distância andada em cada ponto, para a velocidade ser igual nas curvas.
  const TROCOS = 80;
  const pontos = [[0, e.ate]];
  for (let k = 1; k <= TROCOS; k += 1) {
    const [andado, antes] = pontos[k - 1];
    const agora = e.ate + ((e.fila - e.ate) * k) / TROCOS;
    pontos.push([andado + Math.hypot(agora - antes, zEm(agora) - zEm(antes)), agora]);
  }
  const metros = pontos[TROCOS][0];
  const xEm = criarFaixa(pontos);
  const ida = Math.round(metros / 1.5);
  const fim = inicio + ida;
  const duracao = metros / VELOCIDADE_ATE_A_FILA + 0.4;
  const x = (u) => xEm(metros * rampa((u - inicio) / ida, Math.min(0.2, 1 / ida)));
  const z = (u) => zEm(x(u));
  // Viram-se para onde vão. Na parte em que se aproximam da fila, só em parte.
  const direcao = (u) => {
    const dx = x(u - 0.02) - x(u + 0.02);
    return dx > 1e-6 ? 90 + 0.5 * Math.atan2(z(u + 0.02) - z(u - 0.02), dx) / RAD : 90;
  };
  const rumo = (u) => {
    const meio = inicio + 1.2;
    const k = suavizar(inicio, meio, u) * (1 - suavizar(fim - 0.8, fim, u));
    const extremo = u < meio ? e.rumo : 90;
    return extremo + (direcao(u) - extremo) * k;
  };
  return { combate, inicio, fim, ida, saida: e.partida, duracao, viragem: e.partida + duracao, x, z, rumo };
});

// Instante em que cada um acaba de se virar.
export const viradoEm = (i) => CAMINHOS[i].viragem + VIRAGEM;

// Passos dados até este instante.
export function passosEm(i, segundos) {
  const c = CAMINHOS[i];
  const ida = c.ida && c.ida * rampa((segundos - c.saida) / c.duracao, 0.06);
  return c.inicio - c.combate * (1 - avanco(segundos)) + ida
    + VOLTA * rampa((segundos - c.viragem) / VIRAGEM)
    + TROCOS[i].reduce((total, t) => total + t.ciclos * passosDoTroco(t, segundos), 0);
}

// Posição e rumo (em graus) em função dos passos.
function lugarEm(i, u) {
  const e = EQUIPA[i];
  const c = CAMINHOS[i];
  if (u < c.inicio) {
    const x = e.ate + (c.inicio - u) * e.passada;
    return { x, z: noCaminho(e, x), rumo: e.rumo };
  }
  if (u < c.fim) return { x: c.x(u), z: c.z(u), rumo: c.rumo(u) };
  // Recolha (recolha.js): os troços vêm a seguir à viragem, sem interrupções.
  let depois = u - c.fim - VOLTA;
  if (depois > 0) {
    for (const t of TROCOS[i]) {
      if (depois < t.ciclos) return t.lugar(depois / t.ciclos);
      depois -= t.ciclos;
    }
    return TROCOS[i].at(-1).lugar(1);
  }
  // Vira-se pelo lado do fogo (a passar por 0), de costas para quem vê.
  const de = c.rumo(c.fim);
  return { x: c.x(c.fim), z: c.z(c.fim), rumo: de + (-90 - de) * suavizar(0, 1, (u - c.fim) / VOLTA) };
}

// Só a posição, sem a postura.
export const posicaoDe = (i, segundos) => lugarEm(i, passosEm(i, segundos));

function baseEm(i, segundos) {
  const { x, z, rumo } = posicaoDe(i, segundos);
  const base = { x, y: alturaDoCorpo(x, z), z, rumo: rumo * RAD, escala: EQUIPA[i].escala };
  const k = aEmbarcar(i, segundos);
  if (k === 0) return base;
  // Sobe da porta para dentro do helicóptero, numa curva.
  const { porta } = EMBARQUES[i];
  const banco = pousado(BANCOS[porta]);
  const aPorta = pousado([porta === 'tras' ? -0.15 : 0.72, 0, -1.3]); // em frente ao vão
  const anda = suavizar(0.3, 0.95, k);
  const curva = (de, meio, ate) => misturar([de], [meio], anda)[0] * (1 - anda) + misturar([meio], [ate], anda)[0] * anda;
  return {
    ...base,
    x: curva(x, aPorta[0], banco[0]),
    y: base.y + (banco[1] - base.y) * suavizar(0.25, 0.9, k),
    z: curva(z, aPorta[2], banco[2]),
  };
}

// De 0 a 1, enquanto sobe para o helicóptero. No fim, deixa de se desenhar.
function aEmbarcar(i, segundos) {
  const e = EMBARQUES[i];
  return limitar((segundos - e.inicio) / (e.fim - e.inicio), 0, 1);
}
export const estaADentro = (i, segundos) => aEmbarcar(i, segundos) === 1;

// Joelho direito em terra: primeiro avança o pé esquerdo e depois recua o direito,
// que fica apoiado na ponta. "k" vai de 0 a 1.
const AJOELHAR = 0.9; // segundos
function ajoelhar(i, segundos) {
  if (i === CHEFE) return 0;
  const periodo = (desce, dura, sobe) => Math.min(
    limitar((segundos - desce) / dura, 0, 1),
    1 - limitar((segundos - sobe) / AJOELHAR_DEPRESSA, 0, 1)
  );
  return Math.max(
    periodo(ESPERA[i].joelho, AJOELHAR, LEVANTAR[i]),
    ...JOELHOS[i].map(({ desce, sobe }) => periodo(desce, AJOELHAR_DEPRESSA, sobe))
  );
}
export const joelhoEmTerra = (i, segundos) => ajoelhar(i, segundos) === 1;
const PES_AJOELHADO = [[-0.13, 0, -0.4], [0.1, 0.11, 0.41]];

export function peEm(i, qual, segundos) {
  const pe = peAAndar(i, qual, segundos);
  const embarca = aEmbarcar(i, segundos);
  if (embarca > 0) {
    // Sobe primeiro o pé direito e depois o esquerdo, e os dois acompanham o corpo.
    const k = suavizar(qual ? 0.05 : 0.3, qual ? 0.35 : 0.6, embarca);
    const ponto = misturar(pe.ponto, naCena(baseEm(i, segundos), [qual ? 0.1 : -0.1, 0, 0]), k);
    ponto[1] += 0.2 * Math.sin(Math.PI * k);
    return { ponto, rumo: pe.rumo + (PARA_O_HELI * RAD - pe.rumo) * k, apoiado: k === 0 || k === 1 };
  }
  const passo = suavizar(qual ? 0.42 : 0, qual ? 0.9 : 0.4, ajoelhar(i, segundos));
  if (passo === 0) return pe;
  const base = baseEm(i, segundos);
  const ponto = naCena(base, misturar(naPessoa(base, pe.ponto), PES_AJOELHADO[qual], passo));
  ponto[1] += 0.06 * Math.sin(Math.PI * passo);
  return {
    ponto,
    rumo: pe.rumo + (base.rumo - pe.rumo) * passo,
    ponta: qual ? 1.15 * passo : 0, // quanto o pé fica em bicos, em radianos
    apoiado: passo === 1,
  };
}

// Cada pé assenta no lugar e com o rumo que a pessoa tem quase a meio do apoio. Durante
// o apoio, não se mexe nem roda, mesmo quando a pessoa abranda, curva ou se vira.
function peAAndar(i, qual, segundos) {
  const u = passosEm(i, segundos) + qual * 0.5;
  const n = Math.floor(u);
  const noChao = (passo) => {
    const lugar = lugarEm(i, passo + MEIO_APOIO - qual * 0.5);
    const rumo = lugar.rumo * RAD;
    const ponto = naCena({ ...lugar, y: 0, rumo, escala: EQUIPA[i].escala }, [qual ? 0.12 : -0.12, 0, 0]);
    return { ponto, rumo };
  };
  const k = (u - n) / (1 - APOIO);
  const assente = noChao(n);
  const [ax, , az] = assente.ponto;
  if (k >= 1) return { ponto: [ax, chao(ax, az), az], rumo: assente.rumo, apoiado: true };
  const antes = noChao(n - 1);
  const passo = suavizar(0, 1, k);
  const [x, , z] = misturar(antes.ponto, assente.ponto, passo);
  return {
    ponto: [x, chao(x, z) + 0.1 * Math.sin(Math.PI * k), z],
    rumo: antes.rumo + (assente.rumo - antes.rumo) * passo,
    apoiado: false,
  };
}

// --- Corpo ---
export const OSSOS = { coxa: 0.42, perna: 0.41, braco: 0.32, antebraco: 0.33 };
const BACIA = 0.85;
const TORNOZELO = 0.09;
const PONTA = 0.18; // do tornozelo à ponta do pé

// Sempre um pouco abaixo do menor valor, mas sem mudar de repente de um para outro.
const minimoSuave = (valores) => {
  const menor = Math.min(...valores);
  return menor - Math.log(valores.reduce((total, v) => total + Math.exp((menor - v) * 35), 0)) / 35;
};

// Passa um ponto do tronco (a partir da bacia) para o referencial da pessoa.
export function noTronco({ bacia, torcao, inclinacao }, [a, b, c]) {
  const y = b * Math.cos(inclinacao) + c * Math.sin(inclinacao);
  const z = c * Math.cos(inclinacao) - b * Math.sin(inclinacao);
  return soma(bacia, [a * Math.cos(torcao) + z * Math.sin(torcao), y, z * Math.cos(torcao) - a * Math.sin(torcao)]);
}

// --- Mãos ---
// Braços ao andar: cada mão vai para trás quando o pé do mesmo lado vai à frente.
const aoAndar = (i, lado, segundos) => Math.cos(2 * Math.PI * (passosEm(i, segundos) - 0.4 + lado * 0.5));

// Mãos livres: ao lado do corpo e, de joelho em terra, uma em cima do joelho.
function maoLivre(i, lado, segundos) {
  const { saida, viragem } = CAMINHOS[i];
  const andar = Math.max(
    i === CHEFE ? 0 : durante(segundos, saida, saida + 0.4, viragem - 0.2, viragem + 0.2),
    ...TROCOS[i].map((t) => Math.min(1, t.metros / 3) * durante(segundos, t.inicio, t.inicio + 0.25, t.fim - 0.25, t.fim))
  );
  // Baixados, os ombros vão para a frente e as mãos acompanham-nos.
  const balanco = 0.2 * andar * aoAndar(i, lado, segundos);
  const emPe = misturar(
    [lado ? 0.31 : -0.31, 0.82, -0.08 + balanco],
    [lado ? 0.28 : -0.28, 0.7, -0.5 + 0.6 * balanco],
    silhueta(i, segundos)
  );
  return misturar(emPe, lado ? [0.28, 0.52, -0.18] : [-0.15, 0.62, -0.38], suavizar(0.1, 1, ajoelhar(i, segundos)));
}

// --- Batedores ---
// O primeiro leva os dois bombitos, e o segundo (ULTIMO, por ser o último da
// fila) leva as ferramentas, sempre na horizontal.
const [ULTIMO, PRIMEIRO] = [1, 2];
const CABO = 1.7; // da mão de trás até à ponta do cabo
const PUNHO = 0.12; // cabo que sobra atrás da mão
export const COMPRIMENTO_DO_BATEDOR = CABO + PUNHO;
const ENTRE_MAOS = 0.36;
const PEGA_DO_BATEDOR = 0.95; // do fim do cabo até à mão: fica equilibrado
const POUSAR = 0.6; // segundos a pousar
const CAIR = 0.25; // segundos que cai depois de largado, a uns 27 cm do chão
const LARGAR_A = 0.27;
// Fim do cabo no chão, no referencial do último: lado e para trás.
const NO_CHAO = { 1: [0.36, 0.85], 2: [0.46, 0.85] };
// No cesto, os cabos ficam ao longo do helicóptero, com a ponta para trás.
const dirDoCesto = normal(soma(pousado([-1, 0, 0]), pousado([0, 0, 0]), -1));
// Logo depois do combate, o primeiro passa o batedor dele para trás.
export const PASSAR_BATEDOR = 15.9;

// No referencial de "i", enquanto é ele que o leva. A combater, segura-o com as
// duas mãos. A andar, leva-o na mão direita, na horizontal.
function batedorNaMao(i, segundos) {
  const t = trabalho(i, segundos);
  const g = batedorLevantado(segundos) * t;
  const angulo = (-33 + 66 * g) * t * RAD;
  const dir = [0.05 * t, Math.sin(angulo), -Math.cos(angulo)];
  let pega = PUNHO + (PEGA_DO_BATEDOR - PUNHO) * (1 - t);
  let mao = misturar(aoLado(i, 1, segundos, 0.75), misturar([0.1, 1.04, -0.2], [0.14, 1.1, -0.16], g), t);
  if (i === PRIMEIRO) {
    // Levanta-o um pouco e deixa-o escorregar para trás, até ao alcance do outro.
    mao = soma(mao, [0, 0.2, 0], suavizar(PASSAR_BATEDOR - 0.6, PASSAR_BATEDOR, segundos));
    pega += 0.65 * suavizar(PASSAR_BATEDOR - 0.6, PASSAR_BATEDOR, segundos);
  } else {
    // Estende a mão para o receber e volta com os dois.
    mao = soma(mao, [0, 0.25, -0.42], durante(segundos, PASSAR_BATEDOR - 0.5, PASSAR_BATEDOR, PASSAR_BATEDOR, PASSAR_BATEDOR + 0.7));
  }
  const pendem = [0, -0.9, -0.45];
  const aTrabalhar = misturar([0, -0.06, -1], pendem, g);
  // A bater, as tiras deitam-se no chão. Levantadas, pendem.
  return { mao, dir, cabo: soma(mao, dir, -pega), tiras: misturar(pendem, aTrabalhar, t), levantado: g };
}

// Em toda a missão: devolve, na cena, o fim do cabo, a direção até à ponta, a
// direção das tiras e onde a mão direita de quem o leva lhe pega.
export function batedorNaCena(i, segundos) {
  const paraCena = (quem, { cabo, dir, tiras, mao }) => {
    const base = baseEm(quem, segundos);
    return {
      cabo: naCena(base, cabo), mao: naCena(base, mao),
      dir: dirNaCena(base, dir), tiras: dirNaCena(base, tiras),
    };
  };
  let { cabo, dir, tiras, mao } = paraCena(i, batedorNaMao(i, segundos));
  if (segundos <= PASSAR_BATEDOR) return { cabo, dir, tiras, mao };

  const juntos = batedorNaMao(ULTIMO, segundos);
  if (i === PRIMEIRO) {
    // Passa para a mão do último, ao lado do dele.
    const desvio = [0.07, 0.03, 0];
    const doUltimo = paraCena(ULTIMO, {
      ...juntos, cabo: soma(juntos.cabo, desvio), mao: soma(juntos.mao, desvio),
    });
    const k = suavizar(PASSAR_BATEDOR, PASSAR_BATEDOR + 0.8, segundos);
    cabo = misturar(cabo, doUltimo.cabo, k);
    dir = normal(misturar(dir, doUltimo.dir, k));
    tiras = misturar(tiras, doUltimo.tiras, k);
    mao = doUltimo.mao;
  }

  const base = baseEm(ULTIMO, segundos);
  const { ferramenta } = ESPERA[ULTIMO];
  if (segundos > ferramenta) {
    // Pousa os dois: baixa-os na horizontal, larga-os, e caem. Depois, apanha-os.
    const q = durante(segundos, ferramenta, ferramenta + POUSAR, T.apanhar, T.apanhado);
    const cair = limitar((segundos - ferramenta - POUSAR) / CAIR, 0, 1) ** 2;
    const [lado, atras] = NO_CHAO[i];
    const noChao = [lado, LARGAR_A + (0.03 - LARGAR_A) * cair, atras];
    cabo = misturar(cabo, naCena(base, noChao), q);
    tiras = misturar(tiras, dirNaCena(base, [0, -0.03, -1]), q);
    // Baixado, a mão pega mais à frente, para chegar ao chão.
    mao = soma(cabo, dir, PEGA_DO_BATEDOR + 0.35 * q);
  }

  // Ao chegar ao cesto, rodam na horizontal, pelo lado mais curto, até ficarem ao
  // longo do helicóptero. A mão pega mais perto da ponta, para não tocarem no outro.
  const { fim } = TROCOS[ULTIMO][0];
  const virados = suavizar(fim - 1.2, fim - 0.1, segundos);
  if (virados > 0) {
    const [a, b] = [dirNaCena(base, [0, 0, -1]), dirDoCesto].map((v) => Math.atan2(v[2], v[0]));
    const angulo = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * virados;
    dir = [Math.cos(angulo), 0, Math.sin(angulo)];
    const aFrente = naCena(base, [0.2, 0.66, -0.5 - (i === PRIMEIRO ? 0.06 : 0)]);
    mao = misturar(mao, aFrente, virados);
    cabo = soma(mao, dir, -PEGA_DO_BATEDOR - 0.35 * virados);
    tiras = soma([0, -0.9, 0], dir, 0.45);
  }
  const arrumar = suavizar(T.guardar, T.guardado, segundos);
  if (arrumar > 0) {
    // Vai para o cesto, deitado e com as tiras dobradas para trás.
    cabo = misturar(cabo, pousado(ARRUMADO.batedor[i]), arrumar);
    cabo[1] += 0.35 * Math.sin(Math.PI * arrumar);
    dir = normal(misturar(dir, dirDoCesto, arrumar));
    tiras = misturar(tiras, dirDoCesto.map((v) => -v), arrumar);
    mao = soma(cabo, dir, PEGA_DO_BATEDOR + 0.35);
  }
  return { cabo, dir, tiras, mao };
}

// No referencial de "i", que é de quem era o batedor, mesmo quando outro o leva.
function batedorEm(i, segundos) {
  const base = baseEm(i, segundos);
  let { cabo, dir, tiras, mao, levantado } = batedorNaMao(i, segundos);
  if (segundos > PASSAR_BATEDOR) {
    const naCenaToda = batedorNaCena(i, segundos);
    cabo = naPessoa(base, naCenaToda.cabo);
    mao = naPessoa(base, naCenaToda.mao);
    dir = dirNaPessoa(base, naCenaToda.dir);
    tiras = dirNaPessoa(base, naCenaToda.tiras);
  }
  return {
    tras: cabo,
    ponta: soma(cabo, dir, CABO + PUNHO),
    tiras: normal(tiras),
    maos: [soma(cabo, dir, PUNHO + ENTRE_MAOS), mao], // esquerda e direita
    levantado,
  };
}

// --- Agulhetas ---
const AGULHETA = 0.42;

// A agulheta varre devagar para os lados. A mão da frente segura a ponta, e a de
// trás bombeia ao longo do tubo. Sem água, a mão para.
function agulhetaEm(i, segundos) {
  const t = trabalho(i, segundos);
  const varrer = t * 11 * RAD * Math.sin(segundos * 1.3 + i);
  const descer = (-7 - 14 * (1 - t)) * RAD;
  const dir = [Math.sin(varrer) * Math.cos(descer), Math.sin(descer), -Math.cos(varrer) * Math.cos(descer)];
  const tras = [0.12, 1.08, -0.17];
  const bomba = 0.5 + (bombear(i, segundos) - 0.5) * t;
  return {
    tras,
    dir,
    ponta: soma(tras, dir, AGULHETA),
    maos: [soma(tras, dir, AGULHETA - 0.07), soma(tras, dir, 0.05 + 0.17 * bomba)],
  };
}

// A agulheta a ser arrumada, ao alto, do lado direito da mochila. "daMochila"
// passa um ponto da mochila para o referencial da pessoa.
function agulhetaNaMochila(i, segundos, daMochila) {
  const g = agulhetaArrumada(i, segundos);
  const nasMaos = agulhetaEm(i, segundos);
  if (g === 0) return nasMaos;
  const baixo = daMochila([0.22, 0.12, 0.21]);
  const cima = daMochila([0.22, 0.12 + AGULHETA, 0.21]);
  // Dá a volta ao corpo pela direita.
  const tras = soma(misturar(nasMaos.tras, baixo, g), [1, 0, 0], 0.16 * Math.sin(Math.PI * g));
  const dir = normal(misturar(nasMaos.dir, normal(soma(cima, baixo, -1)), g));
  return { tras, dir, ponta: soma(tras, dir, AGULHETA), maos: [nasMaos.maos[0], soma(tras, dir, 0.14 + 0.16 * g)] };
}

// A mangueira sai do fundo do bombito, dá a volta pela direita e liga à agulheta.
function mangueiraEm(daMochila, { tras }, arrumada) {
  const inicio = daMochila([0.1, 0.1, 0.22]);
  const desvio = misturar([0.5, 0.72, 0.1], daMochila([0.3, 0.02, 0.22]), arrumada);
  return Array.from({ length: 7 }, (_, j) => {
    const k = j / 6;
    return misturar(misturar(inicio, desvio, k), misturar(desvio, tras, k), k);
  });
}

// --- Espera na fila ---
// Instantes de cada um: "joelho" (começa a ajoelhar-se) e, no último,
// "ferramenta" (começa a pousar as ferramentas).
// As duas mochilas ficam com o primeiro batedor. Cada uma é tirada
// ("tirar"), passa para ele ("entrega") e fica no chão ("pousada"). "mao" é a de
// quem a entrega e "outra" a de quem a recebe (0 = esquerda, 1 = direita). Os
// pontos são os da pega, no referencial de quem a segura. O jato entrega a dele
// quando o primeiro passa por ele, ainda a virar-se. O leque entrega a dele na
// fila, a quem está atrás.
const TIRAR = 0.8;
const PEGA = [0, 0.62, 0.21]; // na mochila: em cima, ao meio
const PEGA_NO_CHAO = 0.54;    // altura da pega com a mochila pousada
const ESPERA = {};
export const MOCHILAS = {};

{
  const [xDoJato, zDaFila] = LUGARES[3];
  let entrega = CAMINHOS[PRIMEIRO].saida;
  while (baseEm(PRIMEIRO, entrega).x > xDoJato) entrega += 0.005;
  MOCHILAS[3] = {
    tirar: entrega - TIRAR - 0.1, entrega, mao: 1, outra: 0, recebe: PRIMEIRO,
    // Do lado da passagem. O jato ainda se está a virar, por isso depende do rumo dele.
    pega: naPessoa(baseEm(3, entrega), [xDoJato, 0.95, zDaFila - 0.62]),
    chao: [-0.62, -0.62],
  };
  ESPERA[3] = { joelho: Math.max(viradoEm(3), entrega + 0.3) };
  ESPERA[PRIMEIRO] = { joelho: viradoEm(PRIMEIRO) };
  MOCHILAS[3].pousar = viradoEm(PRIMEIRO) + 0.6;
  MOCHILAS[3].pousada = MOCHILAS[3].pousar + 0.6;

  ESPERA[ULTIMO] = { joelho: viradoEm(ULTIMO), ferramenta: viradoEm(ULTIMO) + 0.6 };
  const tirar = Math.max(viradoEm(0) - 0.7, MOCHILAS[3].pousada - 0.3);
  MOCHILAS[0] = {
    tirar, entrega: tirar + TIRAR + 0.1, mao: 1, outra: 1, recebe: PRIMEIRO,
    pega: [0.33, 0.92, 0.42], chao: [0.64, -0.62],
  };
  MOCHILAS[0].pousar = MOCHILAS[0].entrega;
  MOCHILAS[0].pousada = MOCHILAS[0].entrega + 0.7;
  ESPERA[0] = { joelho: MOCHILAS[0].entrega + 0.15 };
}

// --- Ferramenta do chefe ---
// Tal como as mochilas, tem posição própria na cena, porque muda de mãos. Depois
// de se virar, o chefe passa-a da mão direita para a esquerda e estende-a com o
// cabo à frente. O último leva-a quando passa e pousa-a com os batedores. Vai
// sempre na horizontal, na mão esquerda.
export const COMPRIMENTO_DA_FERRAMENTA = 0.9;
const CENTRO = 0.45;       // do fim do cabo até onde a mão esquerda do chefe a segura
const PEGA_DO_CABO = 0.1;  // do fim do cabo até onde o batedor a agarra
const CABO_DO_CHEFE = [0.31, 0.95, -0.12];
const DIR_DO_CHEFE = normal([0.11, -0.89, -0.08]);
const ESTENDIDA = [-0.6, 1.12, -0.3];
const A_FRENTE = [0, 1.02, -0.36];
export const ENTREGA_DA_FERRAMENTA = (() => {
  const recebe = ULTIMO;
  const [x] = naCena(baseEm(CHEFE, viradoEm(CHEFE)), ESTENDIDA);
  let entrega = CAMINHOS[recebe].saida;
  while (baseEm(recebe, entrega).x > x) entrega += 0.005;
  const { ferramenta } = ESPERA[recebe];
  return {
    recebe, mudar: entrega - 1.4, estender: entrega - 0.8, entrega,
    pousar: ferramenta, pousada: ferramenta + POUSAR,
  };
})();

// Devolve, na cena, o fim do cabo e a direção até à lâmina.
export function ferramentaEm(segundos) {
  const { recebe, mudar, estender, entrega, pousar, pousada } = ENTREGA_DA_FERRAMENTA;
  if (segundos < entrega) {
    const base = baseEm(CHEFE, segundos);
    const k = suavizar(mudar, estender, segundos);
    const dir = normal(misturar(DIR_DO_CHEFE, [1, 0, 0], k));
    const nasMaos = misturar(soma(CABO_DO_CHEFE, DIR_DO_CHEFE, CENTRO), A_FRENTE, k);
    const centro = misturar(nasMaos, ESTENDIDA, suavizar(estender, entrega - 0.1, segundos));
    return { cabo: naCena(base, soma(centro, dir, -CENTRO)), dir: dirNaCena(base, dir) };
  }
  // Pega-lhe pela ponta do cabo, e a mão escorrega até meio.
  const antes = ferramentaEm(entrega - 1e-9);
  const naEntrega = baseEm(recebe, entrega);
  const agarrada = naPessoa(naEntrega, soma(antes.cabo, antes.dir, PEGA_DO_CABO));
  const base = baseEm(recebe, segundos);
  const levar = suavizar(entrega, entrega + 0.8, segundos);
  const q = durante(segundos, pousar, pousada, T.apanhar, T.apanhado);
  const cair = limitar((segundos - pousada) / CAIR, 0, 1) ** 2;
  const noChao = [-0.4, 0.3 + (0.03 - 0.3) * cair, -0.4];
  const mao = misturar(misturar(agarrada, aoLado(recebe, 0, segundos, 0.74), levar), noChao, q);
  // Roda sempre na horizontal.
  let dir = dirNaCena(base, normal(misturar(dirNaPessoa(naEntrega, antes.dir), [0, 0, -1], levar)));
  let cabo = soma(naCena(base, mao), dir, -pegaDaFerramenta(segundos));
  const arrumar = suavizar(T.guardar, T.guardado, segundos);
  if (arrumar > 0) {
    cabo = misturar(cabo, pousado(ARRUMADO.ferramenta), arrumar);
    cabo[1] += 0.35 * Math.sin(Math.PI * arrumar);
    dir = normal(misturar(dir, dirDoCesto, arrumar));
  }
  return { cabo, dir };
}
// Do fim do cabo até à mão do último.
export const pegaDaFerramenta = (segundos) => PEGA_DO_CABO
  + (CENTRO - PEGA_DO_CABO) * suavizar(ENTREGA_DA_FERRAMENTA.entrega, ENTREGA_DA_FERRAMENTA.entrega + 0.8, segundos);

// Instante em que a fila fica pronta, à espera da ordem do chefe.
export const FILA_PRONTA = Math.max(
  ...Object.values(ESPERA).map((e) => Math.max(e.joelho + AJOELHAR, (e.ferramenta ?? 0) + POUSAR + 0.6)),
  ...Object.values(MOCHILAS).map((m) => m.pousada + 0.4),
);

// Ponto da ferramenta do chefe, a "distancia" do fim do cabo, no referencial de "quem".
function naFerramenta(quem, segundos, distancia) {
  const { cabo, dir } = ferramentaEm(segundos);
  return naPessoa(baseEm(quem, segundos), soma(cabo, dir, distancia));
}

// Passa um ponto da mochila para a cena. A mochila tem o seu referencial na cena,
// porque muda de mãos: é como "base", mas também se inclina.
export function naMochila(mochila, ponto) {
  return naCena(mochila, noTronco({ bacia: [0, 0, 0], torcao: 0, inclinacao: mochila.inclinacao }, ponto));
}

// Quando cada mochila é guardada no cesto, na recolha.
const NA_RECOLHA = {
  3: { guardar: T.guardar, guardada: T.guardado },
  0: { guardar: T.guardarMochila, guardada: T.tudoGuardado },
};
const MEIO_DA_MOCHILA = [0, 0.33, 0.21];

// Pega, na cena, depois de entregue. Fica na mão do primeiro batedor até ele a
// pousar, e volta à mesma mão na recolha.
function pegaDeQuemRecebe(i, segundos) {
  const { entrega, pousar, pousada, chao: [lado, frente], recebe, pega, outra } = MOCHILAS[i];
  const noInicio = naPessoa(baseEm(recebe, entrega), naCena(baseEm(i, entrega), pega));
  const aoLadoDele = aoLado(recebe, outra, segundos, 0.84);
  // A do leque vai logo para o chão.
  const levada = misturar(noInicio, aoLadoDele, pousar > entrega ? suavizar(entrega, entrega + 0.5, segundos) : 0);
  const noChao = [lado, (PEGA_NO_CHAO * EQUIPA[i].escala) / EQUIPA[recebe].escala, frente];
  const pousadaNoChao = misturar(levada, noChao, suavizar(pousar, pousada, segundos));
  return naCena(baseEm(recebe, segundos),
    misturar(pousadaNoChao, aoLadoDele, suavizar(T.apanhar, T.apanhado, segundos)));
}

const entreMochilas = (a, b, k) => Object.fromEntries(Object.keys(a).map((c) => [c, a[c] + (b[c] - a[c]) * k]));

// Onde está a mochila do bombito "i". "nasCostas" é o lugar dela enquanto a leva.
function mochilaEm(i, segundos, nasCostas) {
  const { tirar, entrega, recebe, pega } = MOCHILAS[i];
  if (segundos <= tirar) return nasCostas;
  const { escala } = EQUIPA[i];
  const base = baseEm(i, Math.min(segundos, entrega));
  const pelaPega = (ponto, rumo) => {
    const livre = { x: 0, y: 0, z: 0, rumo, escala, inclinacao: 0 };
    const [a, b, c] = naMochila(livre, PEGA);
    return { ...livre, x: ponto[0] - a, y: ponto[1] - b, z: ponto[2] - c };
  };
  if (segundos >= entrega) {
    // Não roda quando muda de mãos. Depois, acompanha quem a recebeu.
    const rodou = baseEm(recebe, segundos).rumo - baseEm(recebe, entrega).rumo;
    const naMao = pelaPega(pegaDeQuemRecebe(i, segundos), base.rumo + rodou);
    const { guardar, guardada } = NA_RECOLHA[i];
    const k = suavizar(guardar, guardada, segundos);
    if (k === 0) return naMao;
    // No cesto, fica deitada. Roda pelo lado mais curto.
    const voltas = Math.round((naMao.rumo - RUMO_NO_CESTO) / (2 * Math.PI));
    const deitada = { x: 0, y: 0, z: 0, rumo: RUMO_NO_CESTO + voltas * 2 * Math.PI, escala, inclinacao: Math.PI / 2 };
    const meio = naMochila(deitada, MEIO_DA_MOCHILA);
    [deitada.x, deitada.y, deitada.z] = soma(pousado(ARRUMADO.mochila[i]), meio, -1);
    const aCaminho = entreMochilas(naMao, deitada, k);
    return { ...aCaminho, y: aCaminho.y + 0.3 * Math.sin(Math.PI * k) };
  }
  const naMao = pelaPega(naCena(base, pega), base.rumo);
  const k = suavizar(tirar, tirar + TIRAR, segundos);
  return entreMochilas(nasCostas, naMao, k);
}

// --- Recolha: corpo e mãos ---
// Aproximam-se sempre com a silhueta reduzida, por segurança. Baixam-se ao
// entrar na zona das pás e um pouco mais por baixo do helicóptero e ao entrar nele.
const SILHUETA = 0.8;
export const ZONA_DAS_PAS = ATERRAGEM.rotor + 0.6;
function agachar(i, segundos) {
  if (segundos < PAIRAR) return 0;
  const { x, z } = posicaoDe(i, segundos);
  const aoMastro = Math.hypot(x - ATERRAGEM.x, z - ATERRAGEM.z);
  const naZona = SILHUETA * suavizar(ZONA_DAS_PAS + 1.2, ZONA_DAS_PAS, aoMastro);
  const embarca = suavizar(0.1, 0.5, aEmbarcar(i, segundos));
  if (!BOMBITOS.includes(i)) return Math.max(naZona, embarca);
  const { fim } = TROCOS[i][0];
  return Math.max(naZona, embarca, durante(segundos, fim - 1.9, fim - 1.2, T.puxado - 0.3, T.puxado));
}

// O mesmo, mas menos quando está de joelho em terra.
const silhueta = (i, segundos) =>
  agachar(i, segundos) * (1 - 0.6 * suavizar(0.2, 1, ajoelhar(i, segundos)));

// Onde leva na mão, ao lado do corpo, um objeto à altura "y". Avança com os ombros.
function aoLado(i, lado, segundos, y) {
  const k = silhueta(i, segundos);
  return [lado ? 0.37 : -0.37, y - 0.1 * k, -0.05 - 0.36 * k];
}

// Quanto se inclina para a frente e roda o tronco nos gestos da recolha.
function gestosDoTronco(i, segundos) {
  const s = segundos;
  const tampa = i === 3 ? [T.abrirCesto, T.cestoAberto]
    : i === ULTIMO ? [T.fecharCesto, T.cestoFechado]
      : i === CHEFE ? [T.verCesto, T.visto] : null;
  let inclinar = tampa ? 0.5 * durante(s, tampa[0] - 0.25, tampa[0], tampa[1], tampa[1] + 0.25) : 0;
  let rodar = 0;
  if (BOMBITOS.includes(i)) {
    inclinar = Math.max(
      inclinar,
      0.25 * durante(s, T.levantarBalde - 0.2, T.levantarBalde, T.aLevar, T.aLevar + 0.3),
      0.4 * durante(s, T.juntoAoCesto - 0.4, T.juntoAoCesto, T.largarBalde, T.baldeNoCesto + 0.1)
    );
  } else if (i !== CHEFE) {
    inclinar = Math.max(
      inclinar,
      0.95 * durante(s, T.apanhar - 0.25, T.apanhar, T.apanhar + 0.15, T.apanhado),
      0.45 * durante(s, T.guardar - 0.2, T.guardar + 0.1, T.tudoGuardado - 0.1, T.tudoGuardado + 0.2)
    );
  }
  return { inclinar, rodar };
}

// Sinais do chefe ao piloto, em relação ao tronco. Vira o
// tronco um pouco para o fogo: de perfil, os braços esticados mal se viam.
const SINAIS = { inicio: PAIRAR - 4.8, fim: T.pousado + 1.6 };
const VIRAR_SINAIS = 0.8;
const virarNosSinais = (s) => VIRAR_SINAIS * durante(s, SINAIS.inicio - 0.5, SINAIS.inicio, SINAIS.fim, SINAIS.fim + 0.6);
// Roda a cabeça pelo lado do fogo, para dar a ordem a quem está atrás dele.
const olharParaTras = (s) => Math.max(
  durante(s, PAIRAR - 0.1, T.mandaAoBalde, T.mandaAoBalde + 0.6, T.mandaAoBalde + 1.1),
  durante(s, T.mandaBatedores - 0.4, T.mandaBatedores, T.mandaBatedores + 0.7, T.mandaBatedores + 1.2)
);

function sinaisDoChefe(segundos, maos, tronco) {
  const s = segundos;
  const pose = (lado, esquerda, direita) => noTronco(tronco, lado ? direita : esquerda);
  const espelhar = ([a, b, c]) => [[-a, b, c], [a, b, c]];
  // Mandar avançar: os dois antebraços vêm da frente para os ombros, repetidamente.
  const puxa = suavizar(-0.6, 0.8, Math.sin((2 * Math.PI * s) / 0.85));
  const avancar = espelhar(misturar([0.42, 0.66, -0.48], [0.4, 0.95, -0.12], puxa));
  const esticados = espelhar([0.85, 0.54, -0.04]);
  // Mandar descer: dos braços esticados para baixo, repetidamente.
  const desce = suavizar(-0.7, 0.7, -Math.cos((2 * Math.PI * Math.max(0, s - T.mandaPousar)) / 0.8));
  const descer = espelhar(misturar([0.85, 0.54, -0.04], [0.74, 0.18, -0.06], desce));
  // Fim: o pulso direito por baixo do esquerdo, à frente da cintura.
  const cruzados = [[0.06, 0.08, -0.34], [-0.06, 0, -0.34]];
  const passos = [
    [avancar, SINAIS.inicio, SINAIS.inicio + 0.5],
    [esticados, PAIRAR - 0.5, PAIRAR],
    [descer, T.mandaPousar - 0.1, T.mandaPousar + 0.1],
    [cruzados, T.pousado, T.pousado + 0.4],
  ];
  const feitas = maos.map((livre, lado) => {
    const ponto = passos.reduce((antes, [sinal, a, b]) =>
      misturar(antes, pose(lado, ...sinal), suavizar(a, b, s)), livre);
    return misturar(ponto, livre, suavizar(SINAIS.fim, SINAIS.fim + 0.5, s));
  });
  // Mandar avançar os batedores: o braço direito vem de trás para a frente.
  const chamar = durante(s, T.mandaBatedores - 0.4, T.mandaBatedores - 0.1, T.mandaBatedores + 0.8, T.mandaBatedores + 1.2);
  const vem = suavizar(T.mandaBatedores - 0.1, T.mandaBatedores + 0.6, s);
  feitas[1] = misturar(feitas[1], noTronco(tronco, misturar([0.62, 0.82, 0.22], [0.5, 0.62, -0.5], vem)), chamar);
  return feitas;
}

// Mãos nos objetos da recolha. Cada pega: [mão, ponto na cena, quatro instantes].
function maosNaRecolha(i, segundos, base) {
  const s = segundos;
  const pegas = [];
  const pegar = (mao, ponto, a, b, c, d) => {
    if (s > a && s < d) pegas.push([mao, naPessoa(base, ponto(limitar(s, b, c))), durante(s, a, b, c, d)]);
  };
  const tampa = { 3: [T.abrirCesto, T.cestoAberto], 1: [T.fecharCesto, T.cestoFechado], 4: [T.verCesto, T.visto] }[i];
  if (tampa) {
    pegar(1, (q) => beiraDaTampa(MAO_NA_TAMPA[i], q), tampa[0] - 0.25, tampa[0], tampa[1], tampa[1] + 0.25);
  }
  if (BOMBITOS.includes(i)) {
    const lado = i === 0 ? -1 : 1; // o leque fica à esquerda do balde e o jato à direita
    for (const mao of [0, 1]) {
      const afastada = (mao === 0) === (i === 0) ? -0.13 : 0.13;
      const noBalde = (altura, raio) => (q) => {
        const { fundo } = baldeEm(q);
        return soma(fundo, [lado * raio, altura, afastada]);
      };
      pegar(mao, noBalde(1.34, 0.28), T.noBalde - 0.2, T.noBalde + 0.1, T.solto - 0.1, T.solto + 0.1);
      pegar(mao, noBalde(1.04, 0.4), T.solto, T.solto + 0.2, T.puxado - 0.1, T.puxado + 0.2);
      pegar(mao, (q) => soma(pontaDoBalde(i, q), [0, 0, afastada]),
        T.levantarBalde - 0.1, T.aLevar, T.largarBalde, T.largarBalde + 0.25);
    }
    if (i === 0) {
      // Arruma os cabos, com as mãos a enrolar.
      for (const mao of [0, 1]) {
        const sinal = mao ? 1 : -1;
        pegar(mao, (q) => naCena(base, [sinal * 0.15 + 0.07 * Math.cos(q * 9 * sinal), 1.06 + 0.07 * Math.sin(q * 9 * sinal), -0.46]),
          T.arrumar, T.arrumar + 0.3, T.arrumado - 0.5, T.arrumado - 0.2);
      }
      pegar(0, () => pousado(MACANETAS.tras), T.abrirTras - 0.3, T.abrirTras + 0.05, T.abrirTras + 0.1, T.trasAberta + 0.2);
    }
  } else if (i === CHEFE) {
    pegar(0, () => pousado(MACANETAS.frente), T.abrirFrente - 0.3, T.abrirFrente + 0.05, T.abrirFrente + 0.1, T.frenteAberta + 0.2);
  } else {
    const naMochilaDe = (dona) => (q) => naMochila(mochilaEm(dona, q), PEGA);
    if (i === ULTIMO) {
      pegar(1, (q) => batedorNaCena(ULTIMO, q).mao, T.apanhar - 0.3, T.apanhar, T.guardar + 0.25, T.guardar + 0.5);
      pegar(0, (q) => soma(ferramentaEm(q).cabo, ferramentaEm(q).dir, pegaDaFerramenta(q)),
        T.apanhar - 0.3, T.apanhar, T.guardar + 0.3, T.guardar + 0.6);
    } else {
      pegar(0, naMochilaDe(3), T.apanhar - 0.3, T.apanhar, T.guardar + 0.3, T.guardar + 0.55);
      pegar(1, naMochilaDe(0), T.apanhar - 0.3, T.apanhar, T.guardarMochila + 0.3, T.guardarMochila + 0.55);
    }
  }
  return pegas;
}

// Se o ponto ficar fora do alcance, a mão fica o mais perto possível.
function aoAlcance(ombro, ponto) {
  const ate = soma(ponto, ombro, -1);
  const maximo = (OSSOS.braco + OSSOS.antebraco) * 0.998;
  return tamanho(ate) > maximo ? soma(ombro, normal(ate), maximo) : ponto;
}

// --- Postura completa ---
export function posturaEm(i, segundos) {
  const { papel } = EQUIPA[i];
  const base = baseEm(i, segundos);
  const t = trabalho(i, segundos);
  const ajoelhado = suavizar(0.2, 1, ajoelhar(i, segundos));
  const batedor = papel === 'batedor' ? batedorEm(i, segundos) : null;
  const recebidas = [3, 0].filter((dona) => MOCHILAS[dona].recebe === i);
  let torcao = 0;
  let inclinacao = 0.02;
  let olhar = [0, 0]; // da cabeça, em relação ao tronco: para os lados e para baixo
  let baixar = 0;

  if (batedor) {
    torcao = -0.35 * t;
    inclinacao = 0.08 + (0.26 - 0.2 * batedor.levantado) * t;
    baixar = 0.035 * (1 - batedor.levantado) * t;
    olhar = [0.3 * t, 0.15 * t];
    // Debruça-se para pousar o que leva e para receber a mochila do leque.
    const { ferramenta } = ESPERA[i];
    inclinacao += Math.max(
      ferramenta ? 0.75 * durante(segundos, ferramenta - 0.1, ferramenta + POUSAR - 0.1, ferramenta + POUSAR + 0.05, ferramenta + POUSAR + 0.6) : 0,
      ...recebidas.map((dona) => {
        const { entrega, pousar, pousada } = MOCHILAS[dona];
        return Math.max(
          pousar === entrega ? 0.45 * durante(segundos, entrega - 0.4, entrega, entrega + 0.1, pousada) : 0,
          0.65 * durante(segundos, pousada - 0.5, pousada - 0.1, pousada, pousada + 0.4)
        );
      })
    );
  } else if (papel === 'bombito') {
    const nasMaos = 1 - agulhetaArrumada(i, segundos);
    torcao = (-0.36 + 0.04 * Math.sin(segundos * 1.3 + i) * t) * nasMaos;
    inclinacao = 0.1 + 0.07 * t;
    olhar = [0.2 * nasMaos, 0.1 * nasMaos];
    const { tirar, entrega, mao } = MOCHILAS[i];
    // Vira o tronco para o lado para onde entrega a mochila.
    torcao += (i === 0 ? -0.35 : -0.15) * durante(segundos, tirar, tirar + TIRAR, entrega, entrega + 0.4);
  } else {
    // Enquanto lidera, o chefe olha para trás de vez em quando.
    const paraTras = (1 - suavizar(COMBATE - 1, COMBATE, segundos))
      * suavizar(0.35, 0.8, Math.sin((2 * Math.PI * segundos) / 5.2 - 0.9));
    torcao = -0.3 * paraTras;
    olhar = [-0.95 * paraTras, 0];
    inclinacao += 0.012 * Math.sin(segundos * 1.5); // respiração
  }

  const baixo = silhueta(i, segundos);
  const gestos = gestosDoTronco(i, segundos);
  // Para entrar, baixam-se mais do que para passar por baixo.
  const aEntrar = suavizar(0.1, 0.5, aEmbarcar(i, segundos));
  baixar += 0.27 * baixo + 0.1 * aEntrar;
  const curvar = Math.max(0.55 * baixo + 0.2 * aEntrar, gestos.inclinar);
  inclinacao += curvar;
  torcao += gestos.rodar;
  if (i === CHEFE) {
    const virar = virarNosSinais(segundos);
    torcao += virar;
    olhar = [olhar[0] - virar + 1.2 * olharParaTras(segundos), olhar[1]];
  }

  const passos = [0, 1].map((qual) => peEm(i, qual, segundos));
  const pes = passos.map(({ ponto }) => naPessoa(base, ponto));
  // Quando fica para trás, o pé levanta o calcanhar e roda sobre a ponta, que não
  // sai do lugar. Sem isto, nos passos largos, a perna não chegava ao chão.
  const rodar = passos.map((passo) => passo.rumo - base.rumo);
  const calcanhar = passos.map(({ ponta = 0 }, j) =>
    limitar((pes[j][2] - 0.12) * 1.8, 0, 0.75) * (1 - limitar(ponta, 0, 1)));
  const tornozelos = pes.map((pe, j) => {
    const c = calcanhar[j];
    const frente = PONTA * (1 - Math.cos(c)) + TORNOZELO * Math.sin(c);
    const cima = PONTA * Math.sin(c) + TORNOZELO * Math.cos(c);
    return soma(pe, [-frente * Math.sin(rodar[j]), cima, -frente * Math.cos(rodar[j])]);
  });
  // A bacia desce quando os pés estão afastados e o que for preciso para as duas
  // pernas chegarem aos pés. O mínimo é suave, para não haver solavancos.
  const abertura = Math.hypot(pes[0][0] - pes[1][0], pes[0][2] - pes[1][2]);
  const perna = (OSSOS.coxa + OSSOS.perna) * 0.999;
  const alcance = tornozelos.map(([x, y, z], j) =>
    y + Math.sqrt(Math.max(0, perna ** 2 - (x - (j ? 0.1 : -0.1)) ** 2 - z ** 2)));
  const emPe = minimoSuave([BACIA - baixar - 0.1 * abertura ** 2, ...alcance]);
  const tronco = { bacia: [0, emPe + (0.49 - emPe) * ajoelhado, 0], torcao, inclinacao };

  let agulheta = null;
  let mangueira = null;
  let mochila = null;        // na cena
  let mochilaNaPessoa = null; // a mesma, no referencial da pessoa, como "tronco"
  let maos = [0, 1].map((lado) => maoLivre(i, lado, segundos));
  if (papel === 'bombito') {
    const [x, y, z] = naCena(base, tronco.bacia);
    mochila = mochilaEm(i, segundos, { x, y, z, rumo: base.rumo + torcao, escala: base.escala, inclinacao });
    mochilaNaPessoa = {
      bacia: naPessoa(base, [mochila.x, mochila.y, mochila.z]),
      torcao: mochila.rumo - base.rumo,
      inclinacao: mochila.inclinacao,
    };
    const daMochila = (ponto) => noTronco(mochilaNaPessoa, ponto);
    const g = agulhetaArrumada(i, segundos);
    agulheta = agulhetaNaMochila(i, segundos, daMochila);
    mangueira = mangueiraEm(daMochila, agulheta, g);
    const arrumada = fimDoTrabalho(i) + ARRUMAR;
    const livres = [g > 0 ? suavizar(0, 0.4, g) : 0, suavizar(arrumada, arrumada + 0.35, segundos)];
    maos = maos.map((livre, lado) => (livres[lado] === 1 ? livre : misturar(agulheta.maos[lado], livre, livres[lado])));
    // Pega na mochila, tira-a e entrega-a.
    const { tirar, entrega, mao } = MOCHILAS[i];
    const pega = segundos < entrega
      ? noTronco(mochilaNaPessoa, PEGA)
      : MOCHILAS[i].pega;
    maos[mao] = misturar(maos[mao], pega, durante(segundos, tirar - 0.35, tirar, entrega, entrega + 0.35));
  } else if (batedor) {
    maos[0] = misturar(maos[0], batedor.maos[0], suavizar(0.4, 1, t));
    // O primeiro larga o batedor quando o passa, e o último, quando o pousa. A mão
    // parte do ponto onde o largou.
    const solta = i === PRIMEIRO ? PASSAR_BATEDOR : ESPERA[i].ferramenta + POUSAR;
    const largou = suavizar(solta, solta + 0.5, segundos);
    maos[1] = misturar(batedorEm(i, Math.min(segundos, solta)).maos[1], maos[1], largou);
    for (const dona of recebidas) {
      const { entrega, pousada, outra } = MOCHILAS[dona];
      const quando = limitar(segundos, entrega, pousada);
      const pega = naPessoa(baseEm(i, quando), pegaDeQuemRecebe(dona, quando));
      maos[outra] = misturar(maos[outra], pega, durante(segundos, entrega - 0.4, entrega, pousada, pousada + 0.4));
    }
    const doChefe = ENTREGA_DA_FERRAMENTA;
    if (i === doChefe.recebe) {
      const quando = limitar(segundos, doChefe.entrega, doChefe.pousada);
      const cabo = naFerramenta(i, quando, pegaDaFerramenta(quando));
      maos[0] = misturar(maos[0], cabo,
        durante(segundos, doChefe.entrega - 0.4, doChefe.entrega, doChefe.pousada, doChefe.pousada + 0.4));
    }
  } else {
    // O braço livre do chefe acompanha os passos. O outro leva a ferramenta, que
    // depois passa para a mão esquerda e é entregue.
    const aLiderar = 1 - suavizar(COMBATE - 1, COMBATE, segundos);
    maos = [[-0.31, 0.84, -0.1 + 0.13 * aLiderar * aoAndar(i, 0, segundos)], [0.31, 0.86, -0.11]];
    const { mudar, estender, entrega } = ENTREGA_DA_FERRAMENTA;
    // Enquanto muda de mão, a direita escorrega ao longo do cabo.
    const naDireita = Math.min(segundos, estender);
    const ondePega = 0.09 + 0.56 * suavizar(mudar, estender, naDireita);
    maos[1] = misturar(maos[1], naFerramenta(CHEFE, naDireita, ondePega),
      durante(segundos, mudar - 0.2, mudar, estender, estender + 0.4));
    maos[0] = misturar(maos[0], naFerramenta(CHEFE, Math.min(segundos, entrega - 1e-9), CENTRO),
      durante(segundos, estender - 0.35, estender, entrega, entrega + 0.4));
    // Já sem a ferramenta, as duas mãos ficam livres.
    const semFerramenta = suavizar(SINAIS.inicio - 1, SINAIS.inicio, segundos);
    maos = maos.map((mao, lado) => misturar(mao, maoLivre(i, lado, segundos), semFerramenta));
    maos = sinaisDoChefe(segundos, maos, tronco);
  }
  if (segundos > PAIRAR - 5) {
    for (const [mao, ponto, peso] of maosNaRecolha(i, segundos, base)) maos[mao] = misturar(maos[mao], ponto, peso);
    maos = maos.map((mao, j) => aoAlcance(noTronco(tronco, [(j ? 1 : -1) * 0.215, 0.53, 0]), mao));
  }

  const pernas = [-1, 1].map((s, j) => {
    const anca = soma(tronco.bacia, [s * 0.1, 0, 0]);
    const { meio, fim } = doisOssos(anca, tornozelos[j], OSSOS.coxa, OSSOS.perna, [s * 0.15, 0, -1]);
    return { anca, joelho: meio, tornozelo: fim, alvo: tornozelos[j], rodar: rodar[j], ponta: calcanhar[j] + (passos[j].ponta ?? 0) };
  });
  const bracos = [-1, 1].map((s, j) => {
    const ombro = noTronco(tronco, [s * 0.215, 0.53, 0]);
    // Curvado, o cotovelo dobra para trás. Com o polo de quem está de pé, que
    // aponta sobretudo para baixo, dobrava para a frente, e as mãos ficavam para trás.
    const polo = misturar([s * 0.7, -1, 0.35], [s * 0.8, -0.6, 0.8], suavizar(0.05, 0.3, curvar));
    const { meio, fim } = doisOssos(ombro, maos[j], OSSOS.braco, OSSOS.antebraco, polo);
    return { ombro, cotovelo: meio, mao: fim };
  });

  let ferramenta = null; // a do chefe, no referencial dele
  if (i === CHEFE) {
    const { cabo, dir } = ferramentaEm(segundos);
    ferramenta = { cabo: naPessoa(base, cabo), dir: dirNaPessoa(base, dir) };
  }

  return {
    base, tronco, pernas, bracos, maos, olhar, batedor, agulheta, mangueira, mochila, mochilaNaPessoa,
    ferramenta,
    escondida: estaADentro(i, segundos), // já dentro do helicóptero
    materialEscondido: segundos >= T.cestoFechado, // no cesto, com a tampa fechada
  };
}

// --- Água dos bombitos ---
export const VOO = 0.42; // segundos da agulheta ao chão
const VELOCIDADE = { jato: 7, leque: 5 };

// Onde está, "idade" segundos depois, a água que saiu da agulheta em "largada".
export function jatoEm(i, largada, idade) {
  const base = baseEm(i, largada);
  const { ponta, dir } = agulhetaEm(i, largada);
  const [x, y, z] = naCena(base, soma(ponta, dir, VELOCIDADE[EQUIPA[i].leque ? 'leque' : 'jato'] * idade));
  return [x, y - 4.9 * idade * idade, z];
}
