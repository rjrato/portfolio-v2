// A recolha da equipa em GNR-UEPS-Moura (segunda volta do helicóptero): tempos, percursos,
// voo, balde, cesto e portas. Não guarda estado e não usa o three.js.
// As posturas da equipa estão em equipa.js.

import { CHEFE, LUGARES } from './formacao-equipa.js';
import { criarFaixa } from './faixas.js';
import { ATERRAGEM, BALDE, HELICOPTERO, helicopteroEm } from './missao.js';
import { limitar, suavizar } from './util.js';
import { misturar, rampa, soma } from './vetores.js';

const RAD = Math.PI / 180;
const RUMO = HELICOPTERO.rumo * RAD;
const E = HELICOPTERO.escala;

// --- Medidas do helicóptero, no referencial dele (+X é o nariz e -Z o lado esquerdo) ---
// Usadas também no modelo (intervencao.js).
export const PATINS = { y: -1.675, lado: 1.08 }; // parte de baixo dos tubos
// O cesto fica atrás da porta, com um espaço livre para a equipa entrar.
export const CESTO = { de: -3.5, ate: -0.95, raio: 0.36, dobradica: -0.98, y: -0.94 };
const noCesto = (atras) => CESTO.ate - atras; // x, a contar da ponta da frente do cesto
export const PORTAS = {
  // De correr, para trás. Afasta-se o suficiente para passar por fora da tampa do cesto aberta.
  tras: { de: -0.58, ate: 0.14, corre: 0.74, afasta: 0.4 },
  frente: { de: 0.2, ate: 1.08 },   // roda na dobradiça da frente
};
const CHAO = -0.72;                 // chão da cabina
const NO_CHAO = -PATINS.y * E;      // altura do centro com os patins pousados
export const ALTURA_PAIRAR = 1.5;   // dos patins ao solo

// Passa um ponto do helicóptero para a cena, com a posição e a inclinação do voo.
export function doHelicoptero({ x, y, z, inclinacao }, [a, b, c]) {
  const px = a * Math.cos(inclinacao) - b * Math.sin(inclinacao);
  const py = a * Math.sin(inclinacao) + b * Math.cos(inclinacao);
  return [
    x + E * (px * Math.cos(RUMO) + c * Math.sin(RUMO)),
    y + E * py,
    z + E * (c * Math.cos(RUMO) - px * Math.sin(RUMO)),
  ];
}
export const POUSADO = { x: ATERRAGEM.x, y: NO_CHAO, z: ATERRAGEM.z, inclinacao: 0 };
export const pousado = (ponto) => doHelicoptero(POUSADO, ponto);
// Lugar no chão, [x, z], ao lado do helicóptero pousado.
const junto = (a, c) => [0, 2].map((j) => pousado([a, 0, c])[j]);
export const PARA_O_HELI = 12; // rumo de quem está do lado esquerdo, virado para ele

// --- Ritmo ---
// "Rápido, sem correr". Há sempre um pé no chão.
export const RITMO = 2.2;     // m/s
const PASSADA = 1.6;         // metros por ciclo de dois passos
export const AJOELHAR = 0.5; // segundos a ajoelhar-se ou a levantar-se

const ESPERA = 0.18; // ciclos

// Troço de um percurso por pontos [x, z], com curvas suaves. Se for "fixo", como nos
// percursos curtos, a pessoa não se vira para onde anda: passa do rumo inicial para o final.
function troco(inicio, pontos, rumos, { fixo, ritmo = RITMO, passada = PASSADA, duracao } = {}) {
  const [de, ate] = rumos;
  // Curva de Catmull-Rom pelos pontos.
  const P = (i) => pontos[limitar(i, 0, pontos.length - 1)];
  const curva = [];
  const PARTES = 24;
  for (let i = 0; i < pontos.length - 1; i += 1) {
    for (let k = i ? 1 : 0; k <= PARTES; k += 1) {
      const t = k / PARTES;
      curva.push([0, 1].map((j) => 0.5 * (2 * P(i)[j] + (P(i + 1)[j] - P(i - 1)[j]) * t
        + (2 * P(i - 1)[j] - 5 * P(i)[j] + 4 * P(i + 1)[j] - P(i + 2)[j]) * t * t
        + (3 * P(i)[j] - P(i - 1)[j] - 3 * P(i + 1)[j] + P(i + 2)[j]) * t ** 3)));
    }
  }
  const andado = [0];
  for (let i = 1; i < curva.length; i += 1) {
    andado.push(andado[i - 1] + Math.hypot(curva[i][0] - curva[i - 1][0], curva[i][1] - curva[i - 1][1]));
  }
  const metros = andado.at(-1);
  const em = (d) => {
    const x = limitar(d, 0, metros);
    let i = 1;
    while (i < curva.length - 1 && andado[i] < x) i += 1;
    const k = (x - andado[i - 1]) / Math.max(1e-9, andado[i] - andado[i - 1]);
    return misturar(curva[i - 1], curva[i], k);
  };
  const ciclos = Math.max(1, Math.ceil(metros / passada - 0.15));
  const margem = Math.min(0.9, metros / 2);
  const rumoDe = (d) => {
    if (fixo ?? metros < 2.5) return de + (ate - de) * suavizar(0, metros, d);
    const [a, b] = [em(d - 0.3), em(d + 0.3)];
    let r = Math.atan2(a[0] - b[0], a[1] - b[1]) / RAD;
    while (r > 90) r -= 360;   // fica perto de -90 (virado para a direita)
    while (r < -270) r += 360;
    r = de + (r - de) * suavizar(0, margem, d);
    return r + (ate - r) * suavizar(metros - margem, metros, d);
  };
  const tempo = duracao ?? metros / ritmo + 0.25;
  const lugar = (k) => {
    // No início, espera um pouco. Ao parar, um dos pés assenta já um pouco à frente
    // nos ciclos, e não pode mudar de lugar por causa do troço que vem a seguir.
    const espera = ESPERA / ciclos;
    const d = metros * rampa((k - espera) / (1 - espera), Math.min(0.2, 0.7 / ciclos));
    const [x, z] = em(d);
    return { x, z, rumo: rumoDe(d) };
  };
  return { inicio, fim: inicio + tempo, ciclos, metros, lugar };
}
// Parte dos passos de um troço já dada neste instante, de 0 a 1.
export const passosDoTroco = (t, segundos) => rampa((segundos - t.inicio) / (t.fim - t.inicio), 0.06);
const noTroco = (t, segundos) => t.lugar(passosDoTroco(t, segundos));

// --- Lugares ---
const [LEQUE, ULTIMO, PRIMEIRO, JATO] = [0, 1, 2, 3]; // os dois do meio são os batedores
const { x: AX, z: AZ } = ATERRAGEM;
const AO_LADO = 0.86; // de quem pega no balde ao centro dele
const ALTO_DO_BALDE = BALDE.altura * E;
// Às 9 h do piloto, à frente do cesto, para não o tapar.
const AS_9H = [AX - 0.25, AZ + 2.55];
const junto9h = { [LEQUE]: [AS_9H[0] - AO_LADO, AS_9H[1]], [JATO]: [AS_9H[0] + AO_LADO, AS_9H[1]] };
const porBaixo = { [LEQUE]: [AX - AO_LADO, AZ], [JATO]: [AX + AO_LADO, AZ] };
// x do helicóptero onde cada um põe a mão na tampa.
export const MAO_NA_TAMPA = { 3: noCesto(0.5), 1: noCesto(0.7), 4: noCesto(0.5) };
const juntoAoCesto = {
  [JATO]: junto(noCesto(1.85), -2.2), [LEQUE]: junto(noCesto(-0.25), -2.3),
  [PRIMEIRO]: junto(noCesto(2.3), -2.35), [ULTIMO]: junto(noCesto(0.7), -2.35),
};
const PORTA_TRAS = junto(-0.1, -1.85); // em frente ao vão, sem passar por cima do cesto
const PORTA_FRENTE = junto(1.2, -1.75);

// --- Tempos, em segundos da missão, e percursos, pela ordem em que acontecem ---
export const PAIRAR = 25.6; // chega ao voo estacionário, com a fila já pronta
export const VOLTA = { inicio: PAIRAR - 7, emCima: PAIRAR - 1 };
export const T = { pairar: PAIRAR };
export const TROCOS = [[], [], [], [], []];   // um por pessoa, pela ordem de EQUIPA
export const JOELHOS = [[], [], [], [], []];  // depois da fila: { desce, sobe }
export const LEVANTAR = [];                   // quando cada um se levanta da fila
const andar = (quem, ...resto) => {
  const t = troco(...resto);
  TROCOS[quem].push(t);
  return t;
};

// 2. O chefe roda a cabeça, e os dois bombitos vão por baixo do helicóptero.
T.mandaAoBalde = PAIRAR + 0.2;
LEVANTAR[JATO] = T.mandaAoBalde + 0.2;
LEVANTAR[LEQUE] = T.mandaAoBalde + 0.2;
{
  const inicio = LEVANTAR[JATO] + AJOELHAR;
  const passar = [LUGARES[CHEFE][0] + 0.1, LUGARES[CHEFE][1] + 1.5];
  const jato = andar(JATO, inicio,
    [LUGARES[JATO], passar, [0.4, 5], [3.2, 5.1], porBaixo[JATO]], [-90, 90]);
  const leque = andar(LEQUE, inicio,
    [LUGARES[LEQUE], passar, [0.2, 4.9], porBaixo[LEQUE]], [-90, -90]);
  T.noBalde = Math.max(jato.fim, leque.fim);
}
T.solto = T.noBalde + 0.5;
{
  const opcoes = { fixo: true, passada: 1.3, duracao: 1.6 };
  T.puxado = andar(LEQUE, T.solto, [porBaixo[LEQUE], junto9h[LEQUE]], [-90, -90], opcoes).fim;
  andar(JATO, T.solto, [porBaixo[JATO], junto9h[JATO]], [90, 90], opcoes);
}
// 3. O chefe manda pousar, e eles ficam com o joelho em terra junto do balde.
T.mandaPousar = T.puxado - 0.2;
T.descer = T.puxado + 0.1;
T.pousado = T.descer + 1.4;
// 4. O jato abre o cesto, e o leque arruma os cabos e dobra o balde.
JOELHOS[JATO].push({ desce: T.puxado, sobe: T.pousado });
{
  const ida = andar(JATO, T.pousado + AJOELHAR, [junto9h[JATO], junto(MAO_NA_TAMPA[JATO], -2.25)], [90, PARA_O_HELI]);
  T.abrirCesto = ida.fim;
  T.cestoAberto = T.abrirCesto + 0.4;
  const volta = andar(JATO, T.cestoAberto, [junto(MAO_NA_TAMPA[JATO], -2.25), junto9h[JATO]], [PARA_O_HELI, 90]);
  T.arrumar = T.pousado + 0.1;
  T.arrumado = volta.fim - 0.4;
  JOELHOS[LEQUE].push({ desce: T.puxado, sobe: T.arrumado - 0.2 });
  T.levantarBalde = volta.fim;
}
T.aLevar = T.levantarBalde + 0.55;
const VIRADOS = { [LEQUE]: PARA_O_HELI - 55, [JATO]: PARA_O_HELI + 55 }; // rumos, ao largar o balde
{
  // Levam-no os dois: andam ao mesmo tempo, com o balde deitado entre eles. Ficam
  // meio virados um para o outro, para a ponta do balde não lhes ficar ao lado.
  const opcoes = { fixo: true, passada: 1, duracao: 1.8 };
  T.juntoAoCesto = andar(LEQUE, T.aLevar, [junto9h[LEQUE], juntoAoCesto[LEQUE]], [-90, VIRADOS[LEQUE]], opcoes).fim;
  andar(JATO, T.aLevar, [junto9h[JATO], juntoAoCesto[JATO]], [90, VIRADOS[JATO]], opcoes);
}
T.largarBalde = T.juntoAoCesto + 0.1;
T.baldeNoCesto = T.largarBalde + 0.3;
// Embarque: cada um sobe da porta para dentro do helicóptero.
const EMBARCAR = 1;
const SEGUIDOS = 0.3; // quem entra a seguir começa antes de o outro acabar
export const EMBARQUES = [];
const embarcar = (quem, inicio, de, porta) => {
  EMBARQUES[quem] = { inicio, fim: inicio + EMBARCAR, de, porta };
  return inicio + EMBARCAR;
};
T.abrirTras = andar(LEQUE, T.baldeNoCesto, [juntoAoCesto[LEQUE], PORTA_TRAS], [VIRADOS[LEQUE], PARA_O_HELI], { ritmo: 1.4 }).fim;
T.trasAberta = T.abrirTras + 0.35;
embarcar(LEQUE, T.trasAberta, PORTA_TRAS, 'tras');
{
  const atras = junto(noCesto(0.5), -2.6); // espera que o leque suba
  const ida = andar(JATO, T.baldeNoCesto, [juntoAoCesto[JATO], atras], [VIRADOS[JATO], PARA_O_HELI], { passada: 1.2, ritmo: 1.6 });
  const livre = EMBARQUES[LEQUE].inicio + 0.3;
  const porta = andar(JATO, Math.max(ida.fim, livre), [atras, PORTA_TRAS], [PARA_O_HELI, PARA_O_HELI]);
  T.bombitosADentro = embarcar(JATO, Math.max(porta.fim, EMBARQUES[LEQUE].fim - SEGUIDOS), PORTA_TRAS, 'tras');
}
// 5. O chefe manda avançar os batedores, que levam o material para o cesto.
T.mandaBatedores = T.bombitosADentro - 0.3;
// Cada um apanha o que já tem ao lado: o primeiro, as duas mochilas, e o último, os
// dois batedores e a ferramenta do chefe.
T.apanhar = T.mandaBatedores + 0.3;
T.apanhado = T.apanhar + 0.5;
LEVANTAR[PRIMEIRO] = T.apanhado - 0.1;
LEVANTAR[ULTIMO] = T.apanhado - 0.1;
{
  const passar = [LUGARES[CHEFE][0] - 0.2, LUGARES[CHEFE][1] + 1.6];
  // O primeiro vai até ao fundo do cesto. O último fica mais perto da porta, por isso
  // não se cruzam. Sai meio segundo depois, porque leva as ferramentas apontadas
  // para a frente.
  const primeiro = andar(PRIMEIRO, LEVANTAR[PRIMEIRO] + AJOELHAR,
    [LUGARES[PRIMEIRO], passar, [0.6, 5.5], [4.2, 5.4], juntoAoCesto[PRIMEIRO]], [-90, PARA_O_HELI]);
  const ultimo = andar(ULTIMO, LEVANTAR[ULTIMO] + AJOELHAR + 0.5,
    [LUGARES[ULTIMO], passar, [0.6, 5.4], juntoAoCesto[ULTIMO]], [-90, PARA_O_HELI]);
  T.noCesto = Math.max(primeiro.fim, ultimo.fim);
}
T.guardar = T.noCesto;                  // ferramentas e mochila do jato
T.guardado = T.guardar + 0.6;
T.guardarMochila = T.guardar + 0.3;     // mochila do leque
T.tudoGuardado = T.guardarMochila + 0.6;
T.fecharCesto = T.tudoGuardado - 0.1;
T.cestoFechado = T.fecharCesto + 0.4;
{
  const sai = T.cestoFechado;
  const porta = andar(ULTIMO, sai, [juntoAoCesto[ULTIMO], PORTA_TRAS], [PARA_O_HELI, PARA_O_HELI]);
  const subiu = embarcar(ULTIMO, porta.fim, PORTA_TRAS, 'tras');
  const espera = junto(noCesto(0.6), -2.6);
  const ida = andar(PRIMEIRO, sai, [juntoAoCesto[PRIMEIRO], espera], [PARA_O_HELI, PARA_O_HELI]);
  const ultimaPorta = andar(PRIMEIRO, Math.max(ida.fim, porta.fim + 0.3), [espera, PORTA_TRAS], [PARA_O_HELI, PARA_O_HELI]);
  T.batedoresADentro = embarcar(PRIMEIRO, Math.max(ultimaPorta.fim, subiu - SEGUIDOS), PORTA_TRAS, 'tras');
}
// 6. O chefe confirma que o cesto está fechado e entra para o banco da frente.
{
  const ver = junto(MAO_NA_TAMPA[CHEFE], -2.3);
  const ida = troco(0, [LUGARES[CHEFE], [0, 4.9], ver], [-90, PARA_O_HELI]);
  // Sai quando os batedores fecham o cesto. Só chega lá depois de o último
  // ter saído dali.
  const saiu = TROCOS[PRIMEIRO].at(-1).fim;
  const inicio = Math.max(T.fecharCesto, saiu - ida.fim);
  TROCOS[CHEFE].push({ ...ida, inicio, fim: inicio + ida.fim });
  T.verCesto = inicio + ida.fim;
  T.visto = T.verCesto + 0.5;
  T.abrirFrente = andar(CHEFE, Math.max(T.visto, T.batedoresADentro - 0.5),
    [ver, PORTA_FRENTE], [PARA_O_HELI, PARA_O_HELI], { passada: 1.1, ritmo: 2 }).fim;
  T.frenteAberta = T.abrirFrente + 0.35;
  T.todosADentro = embarcar(CHEFE, T.frenteAberta, PORTA_FRENTE, 'frente');
}
// 7. As duas portas fecham-se ao mesmo tempo. 8. O helicóptero descola.
T.fecharPortas = T.todosADentro;
T.portasFechadas = T.fecharPortas + 0.4;
T.descolar = T.portasFechadas + 0.2;
T.fim = T.descolar + 7;

// --- Cesto e portas, de 0 (fechado) a 1 (aberto) ---
const abrirEFechar = (a, b, c, d) => (s) => suavizar(a, b, s) * (1 - suavizar(c, d, s));
export const cestoEm = abrirEFechar(T.abrirCesto, T.cestoAberto, T.fecharCesto, T.cestoFechado);
export const portasEm = {
  tras: abrirEFechar(T.abrirTras, T.trasAberta, T.fecharPortas, T.portasFechadas),
  frente: abrirEFechar(T.abrirFrente, T.frenteAberta, T.fecharPortas, T.portasFechadas),
};
export const ANGULO_DA_TAMPA = 75 * RAD;
// Beira da tampa, na cena, em "a" (x do helicóptero).
export function beiraDaTampa(a, segundos) {
  const angulo = cestoEm(segundos) * ANGULO_DA_TAMPA;
  return pousado([a, CESTO.y + 2 * CESTO.raio * Math.sin(angulo), CESTO.dobradica - 2 * CESTO.raio * Math.cos(angulo)]);
}

// --- Voo ---
// Vem da direita por cima das oliveiras e desce a pique no lugar. O balde toca no
// chão nessa descida, por isso não é arrastado.
const chegadaX = criarFaixa([[-7, 47], [-5.2, 22], [-3.6, 10.5], [-2.3, 5.4], [-1, AX]]);
const chegadaY = criarFaixa([[-7, 13], [-5.2, 11.2], [-3.6, 8], [-2.3, 5.4], [-1, 4.1]]);
const partidaX = criarFaixa([[0, AX], [1.2, AX - 0.05], [2.6, AX - 3.4], [4.2, AX - 14], [7, AX - 56]]);
const partidaY = criarFaixa([[0, NO_CHAO], [1.2, NO_CHAO + 1.8], [2.6, NO_CHAO + 4.2], [4.2, NO_CHAO + 7.2], [7, NO_CHAO + 12]]);
const PAIRA = NO_CHAO + ALTURA_PAIRAR;

const derivada = (f, t) => (f(t + 0.05) - f(t - 0.05)) / 0.1;

function segundaVolta(segundos) {
  const chegada = segundos - PAIRAR;
  const partida = segundos - T.descolar;
  const z = AZ;
  if (chegada >= -1 && partida < 0) {
    const y = chegada < 0
      ? 4.1 + (PAIRA - 4.1) * suavizar(-1, 0, chegada)
      : PAIRA + (NO_CHAO - PAIRA) * suavizar(T.descer, T.pousado, segundos);
    return { x: AX, y, z, inclinacao: 0, balanco: 0 };
  }
  const [fx, fy, t] = chegada < -1 ? [chegadaX, chegadaY, chegada] : [partidaX, partidaY, partida];
  // Velocidade e aceleração no sentido em que voa (-X).
  const v = -derivada(fx, t);
  const a = -(derivada(fx, t + 0.4) - derivada(fx, t - 0.4)) / 0.8;
  // Na descida a pique e ao largar o chão, fica direito.
  const direito = chegada < -1 ? 1 - suavizar(-1.9, -1, t) : suavizar(0.6, 1.8, t);
  return {
    x: fx(t), y: fy(t), z,
    inclinacao: -direito * limitar(0.007 * v + 0.012 * a, -0.14, 0.2),
    balanco: -direito * limitar(0.012 * v + 0.012 * a, -0.2, 0.32),
  };
}

// Toda a missão: a passagem, o intervalo e a segunda volta.
export function vooEm(segundos) {
  if (segundos < VOLTA.inicio) return helicopteroEm(segundos);
  const s = limitar(segundos, VOLTA.inicio, T.fim);
  return { ...segundaVolta(s), visivel: segundos > VOLTA.inicio && segundos < T.fim };
}

// --- Balde ---
// "fundo" é o centro de baixo, na cena. Roda "inclinacao" no referencial do
// helicóptero. "largura" é 1 aberto e DOBRADO dobrado. "cabos" é a altura dos cabos por
// cima do balde, em relação ao comprimento deles.
export const DOBRADO = 0.42;
const DEITADO = -Math.PI / 2; // o cimo fica para o lado do nariz
const eixo = (inclinacao) => [-Math.sin(inclinacao) * Math.cos(RUMO), Math.cos(inclinacao), Math.sin(inclinacao) * Math.sin(RUMO)];
const LUGAR_DO_BALDE = [noCesto(0.85), CESTO.y, CESTO.dobradica - CESTO.raio]; // centro, no cesto
const POR_CIMA_DO_CESTO = [noCesto(0.85), CESTO.y + 0.75, CESTO.dobradica - 2 * CESTO.raio + 0.05];

// Ponto do meio entre os dois que o levam.
function entreOsDois(segundos) {
  const [a, b] = [LEQUE, JATO].map((quem) => {
    const feitos = TROCOS[quem].filter((t) => segundos >= t.inicio);
    return noTroco(feitos.at(-1), segundos);
  });
  return [(a.x + b.x) / 2, (a.z + b.z) / 2];
}

export function baldeEm(segundos) {
  const voo = vooEm(segundos);
  if (segundos < T.solto) {
    const gancho = doHelicoptero(voo, [0, -BALDE.prisao, 0]);
    const comprimento = BALDE.cabo + BALDE.altura;
    const pendurado = soma(gancho, eixo(voo.balanco), -E * comprimento);
    // Assente no chão, os cabos ficam frouxos.
    const fundo = [pendurado[0], Math.max(0, pendurado[1]), pendurado[2]];
    const cabos = (gancho[1] - fundo[1] - ALTO_DO_BALDE) / (BALDE.cabo * E);
    return { fundo, inclinacao: voo.balanco, largura: 1, cabos: fundo[1] > 0 ? 1 : cabos };
  }
  const frouxos = (PAIRA - BALDE.prisao * E - ALTO_DO_BALDE) / (BALDE.cabo * E);
  const cabos = (frouxos + (0.12 - frouxos) * suavizar(T.solto, T.solto + 0.4, segundos))
    * (1 - suavizar(T.arrumar, T.arrumado, segundos));
  const largura = 1 + (DOBRADO - 1) * suavizar(T.arrumar, T.arrumado, segundos);
  const inclinacao = DEITADO * suavizar(T.levantarBalde, T.aLevar, segundos);
  let centro;
  if (segundos < T.levantarBalde) {
    const [x, z] = segundos < T.puxado ? entreOsDois(segundos) : AS_9H;
    centro = [x, ALTO_DO_BALDE / 2, z];
  } else if (segundos < T.largarBalde) {
    const [x, z] = segundos < T.aLevar ? AS_9H : entreOsDois(segundos);
    const alto = ALTO_DO_BALDE / 2 + (0.86 - ALTO_DO_BALDE / 2) * suavizar(T.levantarBalde, T.aLevar, segundos);
    centro = misturar([x, alto, z], pousado(POR_CIMA_DO_CESTO), suavizar(T.juntoAoCesto - 0.7, T.largarBalde, segundos));
  } else {
    // Cai no cesto, a acelerar, e depois vai com o helicóptero.
    const queda = limitar((segundos - T.largarBalde) / (T.baldeNoCesto - T.largarBalde), 0, 1) ** 2;
    centro = misturar(pousado(POR_CIMA_DO_CESTO), doHelicoptero(voo, LUGAR_DO_BALDE), queda);
  }
  return {
    fundo: soma(centro, eixo(inclinacao), -ALTO_DO_BALDE / 2),
    inclinacao, largura, cabos, visivel: segundos < T.cestoFechado,
  };
}

// Ponta do balde deitado onde cada um pega: o leque no cimo e o jato no fundo.
export function pontaDoBalde(quem, segundos) {
  const { fundo, inclinacao } = baldeEm(segundos);
  return soma(fundo, eixo(inclinacao), quem === LEQUE ? ALTO_DO_BALDE : 0);
}

// --- Dentro do cesto, no referencial do helicóptero ---
export const RUMO_NO_CESTO = RUMO - Math.PI / 2; // deitado, com o cimo para o lado do nariz
export const ARRUMADO = {
  batedor: { 1: [noCesto(0.15), CESTO.y + 0.06, -1.1], 2: [noCesto(0.15), CESTO.y - 0.08, -1.14] }, // fim do cabo
  ferramenta: [noCesto(0.13), CESTO.y - 0.02, -1.58],
  mochila: { 3: [noCesto(2.05), CESTO.y - 0.13, -1.34], 0: [noCesto(2.05), CESTO.y + 0.13, -1.34] }, // centro
};

// --- Dentro da cabina, no referencial do helicóptero ---
export const BANCOS = { tras: [-0.2, CHAO, 0.05], frente: [0.62, CHAO, 0.05] };
export const MACANETAS = { tras: [0.1, -0.1, -0.95], frente: [0.3, -0.1, -0.95] };
