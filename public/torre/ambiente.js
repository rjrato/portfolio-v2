// O ambiente da visita, com grilos de manhã cedo, cigarras com
// o calor. Não usa o three.js nem o Web Audio, por isso pode ser testado no Node.
// O som em si são dois buffers calculados aqui, amostra a amostra, que se
// repetem sem emenda: nos grilos, cada frequência dá um número inteiro de ciclos
// no buffer; nas cigarras, o buffer começa e acaba em silêncio.
// main.js toca-os em loop e só mexe nos volumes.

import { MARCOS } from './percurso.js';
import { aleatorio, limitar, suavizar } from './util.js';

// Nas escadas do 2.º andar (páginas da faixa "distancia" em percurso.js: do
// degrau2 à varanda a nordeste), os grilos dão lugar às cigarras.
export const TROCA = { inicio: 10.1, fim: 11.9 };

// Quanto se ouve de cada um, de 0 a 1, em função do percurso. Tudo depende de t,
// por isso ao recuar as cigarras voltam a dar lugar aos grilos. Não há ambiente
// com os binóculos levantados (nas animações relativas ao percurso profissional e projetos) 
// nem depois da galeria (final).
export function ambienteEm({ pagina, comBinoculos }) {
  const cigarras = suavizar(TROCA.inicio, TROCA.fim, pagina);
  const binoculos = 1 - suavizar(0, 0.5, comBinoculos?.binoculos ?? 0);
  const { inicio, levantado } = MARCOS.carrossel;
  const antesDaGaleria = 1 - suavizar(inicio, levantado, pagina);
  const presenca = binoculos * antesDaGaleria;
  return { grilos: (1 - cigarras) * presenca, cigarras: cigarras * presenca };
}

// Os buffers são calculados a esta taxa. Chega para os 6 kHz das cigarras e
// custa metade do que a 44,1 kHz. O Web Audio converte-os ao tocar.
export const TAXA_DO_AMBIENTE = 22050;

// Com o rádio a falar, o ambiente baixa cerca de 10 dB.
export const COM_O_RADIO = 10 ** (-10 / 20);

// --- Buffers em loop ---
// Uma frequência com um número inteiro de ciclos em "duracao" segundos.
const inteira = (f, duracao) => Math.max(1, Math.round(f * duracao)) / duracao;

// Panorâmica de potência constante: -1 (esquerda) a 1 (direita).
const panorama = (p) => [Math.cos(((p + 1) * Math.PI) / 4), Math.sin(((p + 1) * Math.PI) / 4)];

// Grilos: os mesmos três de grilos() em sons.js (o do arranque), com grupos de
// 4 impulsos quase puros. Os períodos dividem a duração do loop.
export const GRILOS = {
  duracao: 9.92,
  individuos: [
    { f: 4350, pan: -0.6, periodo: 0.62, inicio: 0.0, nivel: 0.1 },
    { f: 4620, pan: 0.5, periodo: 0.71, inicio: 0.23, nivel: 0.08 },
    { f: 4880, pan: 0.1, periodo: 0.83, inicio: 0.41, nivel: 0.05 },
  ],
  impulsos: 4,
  entre: 0.036,
  impulso: 0.022,
};

// Envelope de um impulso: sobe em 7 ms e desce em 9 ms, como envolver() em sons.js.
function envelopeDoImpulso(x, duracao) {
  if (x < 0 || x > duracao) return 0;
  return Math.min(1, x / 0.007, (duracao - x) / 0.009);
}

export function cantoDosGrilos(taxa) {
  const { duracao, individuos, impulsos, entre, impulso } = GRILOS;
  const n = Math.round(duracao * taxa);
  const canais = [new Float32Array(n), new Float32Array(n)];
  for (const g of individuos) {
    const f = inteira(g.f, duracao);
    const periodo = duracao / Math.round(duracao / g.periodo);
    const [esquerda, direita] = panorama(g.pan);
    const grupo = (impulsos - 1) * entre + impulso;
    for (let c = g.inicio; c < duracao; c += periodo) {
      const a = Math.floor(c * taxa);
      const b = Math.ceil((c + grupo) * taxa);
      for (let i = a; i <= b; i += 1) {
        const tGrupo = i / taxa - c;
        const k = Math.floor(tGrupo / entre);
        if (k < 0 || k >= impulsos) continue;
        const e = envelopeDoImpulso(tGrupo - k * entre, impulso);
        if (e === 0) continue;
        const j = i % n; // o último grupo pode passar do fim: dá a volta ao início
        const v = g.nivel * e * Math.sin((2 * Math.PI * f * j) / taxa);
        canais[0][j] += v * esquerda;
        canais[1][j] += v * direita;
      }
    }
  }
  return { canais, duracao };
}

// Cigarras: um zumbido agudo, de ruído filtrado à volta dos 4 a 6 kHz, cortado
// em pulsos rápidos. Espaçadas, por isso cada uma canta alguns segundos e cala-se,
// e ouve-se uma de vez em quando. "canto": quando começa e quanto dura, em
// segundos do loop. Cada uma tem a sua frequência, o seu ritmo e o seu lado.
export const CIGARRAS = {
  duracao: 40,
  individuos: [
    { f: 4700, q: 3, pulsos: 132, pan: -0.45, nivel: 0.16, canto: [3, 4.5] },
    { f: 5600, q: 4, pulsos: 157, pan: 0.55, nivel: 0.12, canto: [17, 4] },
    { f: 6200, q: 4, pulsos: 118, pan: 0.05, nivel: 0.1, canto: [29, 5] },
  ],
};

// Passa-banda (RBJ, ganho 1 no centro), corrido sobre um troço de ruído.
function passaBanda(entrada, f, q, taxa) {
  const w = (2 * Math.PI * f) / taxa;
  const alfa = Math.sin(w) / (2 * q);
  const a0 = 1 + alfa;
  const [b0, b2, a1, a2] = [alfa / a0, -alfa / a0, (-2 * Math.cos(w)) / a0, (1 - alfa) / a0];
  const saida = new Float32Array(entrada.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < entrada.length; i += 1) {
    const x = entrada[i];
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    saida[i] = y;
  }
  return saida;
}

// Cada canto entra em 0,6 s e acaba em 1,2 s, por isso o buffer começa e acaba
// em silêncio e o loop não tem emenda. Só se calcula onde há canto.
const ENTRAR = 0.6;
const SAIR = 1.2;
const ANTES = 0.2; // s de ruído filtrado antes do canto, para o filtro já estar estável

export function cantoDasCigarras(taxa) {
  const { duracao, individuos } = CIGARRAS;
  const n = Math.round(duracao * taxa);
  const canais = [new Float32Array(n), new Float32Array(n)];
  individuos.forEach((c, k) => {
    const [inicio, tempo] = c.canto;
    const i0 = Math.round((inicio - ANTES) * taxa);
    const m = Math.round((tempo + ANTES) * taxa);
    const acaso = aleatorio(17 + k);
    const ruido = new Float32Array(m);
    for (let i = 0; i < m; i += 1) ruido[i] = acaso() * 2 - 1;
    const zumbido = passaBanda(ruido, c.f, c.q, taxa);
    const [esquerda, direita] = panorama(c.pan);
    let envelope = 0;
    for (let i = 0; i < m; i += 1) {
      const s = i / taxa - ANTES; // segundos desde o início do canto
      if (s < 0) continue;
      // Cada pulso é um estalo curto: um cosseno elevado ao cubo.
      const meio = 0.5 + 0.5 * Math.cos(2 * Math.PI * c.pulsos * s);
      const pulso = meio * meio * meio;
      // O envelope muda devagar: calcula-se de 32 em 32 amostras.
      if (i % 32 === 0) envelope = suavizar(0, ENTRAR, s) * (1 - suavizar(tempo - SAIR, tempo, s));
      const v = c.nivel * 3 * zumbido[i] * (0.25 + 0.75 * pulso) * envelope;
      canais[0][i0 + i] += v * esquerda;
      canais[1][i0 + i] += v * direita;
    }
  });
  return { canais, duracao };
}

// Para os testes: o maior salto entre amostras seguidas, incluindo a volta do
// fim ao início, a dividir pelo maior salto dentro do buffer.
export function saltoNaEmenda(canal) {
  let dentro = 0;
  for (let i = 1; i < canal.length; i += 1) dentro = Math.max(dentro, Math.abs(canal[i] - canal[i - 1]));
  return Math.abs(canal[0] - canal[canal.length - 1]) / limitar(dentro, 1e-9, Infinity);
}
