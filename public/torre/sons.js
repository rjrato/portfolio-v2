// Sons do arranque, todos sintetizados, sem gravações. A ligação telefónica
// é calculada em ligacao.js e tocada aqui. Cada função recebe (ctx, saida, t0)
// e agenda o som. Exceto arranque(), devolvem a duração em segundos.
// ctx pode ser um AudioContext (para ouvir) ou um OfflineAudioContext (para medir).

import { TAXA } from './ligacao.js';

// Ruído branco com semente fixa, para o som ser sempre igual.
function bufferRuido(ctx, segundos, semente = 1) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * segundos), ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  let x = semente;
  for (let i = 0; i < dados.length; i += 1) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    dados[i] = x / 2147483648 - 1;
  }
  return buffer;
}

function ganho(ctx, destino, valor = 0) {
  const g = ctx.createGain();
  g.gain.value = valor;
  g.connect(destino);
  return g;
}

function filtro(ctx, destino, tipo, frequencia, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = tipo;
  f.frequency.value = frequencia;
  f.Q.value = q;
  f.connect(destino);
  return f;
}

function oscilador(ctx, destino, frequencia, t0, t1, tipo = 'sine') {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.value = frequencia;
  o.connect(destino);
  o.start(t0);
  o.stop(t1);
  return o;
}

function ruido(ctx, destino, t0, t1, semente) {
  const fonte = ctx.createBufferSource();
  fonte.buffer = bufferRuido(ctx, t1 - t0, semente);
  fonte.connect(destino);
  fonte.start(t0);
}

// Subida e descida rápidas no início e no fim, para não se ouvirem cliques.
function envolver(param, t0, t1, nivel, subida = 0.005, descida = 0.005) {
  param.setValueAtTime(0, t0);
  param.linearRampToValueAtTime(nivel, t0 + subida);
  param.setValueAtTime(nivel, Math.max(t0 + subida, t1 - descida));
  param.linearRampToValueAtTime(0, t1);
}

// --- POST: ventoinha e um bip curto ---
export function post(ctx, saida, t0) {
  const fim = t0 + 1.6;
  const clique = ganho(ctx, saida);
  envolver(clique.gain, t0, t0 + 0.03, 0.25, 0.001, 0.02);
  ruido(ctx, filtro(ctx, clique, 'bandpass', 1800, 1), t0, t0 + 0.03, 3);

  const ventoinha = ganho(ctx, saida);
  envolver(ventoinha.gain, t0, fim, 0.1, 0.6, 0.4);
  ruido(ctx, filtro(ctx, ventoinha, 'lowpass', 420), t0, fim, 5);

  const bip = ganho(ctx, saida);
  envolver(bip.gain, t0 + 0.9, t0 + 1.1, 0.12);
  oscilador(ctx, bip, 1000, t0 + 0.9, t0 + 1.1, 'square');
  return 1.6;
}

// --- Teclas: oito teclas recortadas de uma gravação de um teclado mecânico ---
// "Mechanical-Keyboard: Typing", de M4taiori (freesound.org/s/331428, CC BY 3.0),
// recortada em ferramentas/recortar-teclas.mjs. É o único som gravado: os outros
// são sintetizados. O ficheiro tem as 8 teclas seguidas, uma a cada 0,12 s.
export const TECLAS = { n: 8, lugar: 0.12, duracao: 0.105 };

export async function carregarTeclas(ctx) {
  const resposta = await fetch(new URL('./sons/teclas.wav', import.meta.url));
  return ctx.decodeAudioData(await resposta.arrayBuffer());
}

const acaso = (n) => ((Math.imul(n, 2654435761) >>> 0) % 1000) / 1000; // 0 a 1, sempre igual para o mesmo n

// Uma tecla. "semente" escolhe qual das 8 e muda um pouco o tom e a força,
// para as teclas seguidas não soarem iguais.
export function tecla(ctx, saida, t0, teclas, semente = 1) {
  const i = (semente * 5 + Math.floor(acaso(semente) * 3)) % TECLAS.n; // nunca a mesma duas vezes seguidas
  const fonte = ctx.createBufferSource();
  fonte.buffer = teclas;
  fonte.playbackRate.value = 0.94 + 0.12 * acaso(semente + 101);
  fonte.connect(ganho(ctx, saida, 0.35 + 0.2 * acaso(semente + 202)));
  fonte.start(t0, i * TECLAS.lugar, TECLAS.duracao);
  return TECLAS.duracao;
}

// --- Grilos: grupos de impulsos quase puros a cerca de 4,5 kHz ---
export function grilos(ctx, saida, t0, duracao = 4) {
  const geral = ganho(ctx, saida);
  envolver(geral.gain, t0, t0 + duracao, 1, 1.2, 0.8);
  const individuos = [
    { f: 4350, pan: -0.6, periodo: 0.62, inicio: 0.0, nivel: 0.1 },
    { f: 4620, pan: 0.5, periodo: 0.71, inicio: 0.23, nivel: 0.08 },
    { f: 4880, pan: 0.1, periodo: 0.83, inicio: 0.41, nivel: 0.05 },
  ];
  for (const g of individuos) {
    const panorama = ctx.createStereoPanner();
    panorama.pan.value = g.pan;
    panorama.connect(geral);
    const volume = ganho(ctx, panorama);
    oscilador(ctx, volume, g.f, t0, t0 + duracao);
    for (let c = g.inicio; c + 0.16 < duracao; c += g.periodo) {
      for (let i = 0; i < 4; i += 1) {
        const a = t0 + c + i * 0.036;
        envolver(volume.gain, a, a + 0.022, g.nivel, 0.007, 0.009);
      }
    }
  }
  return duracao;
}

// Toca a ligação calculada em ligacao.js. O browser converte-a de 8000 Hz para
// a taxa do dispositivo. Os filtros retiram os agudos falsos que essa conversão
// pode criar acima dos 4000 Hz, o limite de um sinal a 8000 amostras por segundo.
export function tocarLigacao(ctx, saida, t0, ligacao) {
  const buffer = ctx.createBuffer(1, ligacao.amostras.length, TAXA);
  buffer.copyToChannel(ligacao.amostras, 0);
  const fonte = ctx.createBufferSource();
  fonte.buffer = buffer;
  fonte.connect(filtro(ctx, filtro(ctx, saida, 'lowpass', 3800), 'lowpass', 3800));
  fonte.start(t0);
  return ligacao.duracao;
}

// Arranque completo. Devolve também o início da ligação, para a imagem a seguir.
export function arranque(ctx, saida, t0, ligacao) {
  const inicioLigacao = post(ctx, saida, t0) + 0.2;
  const fimLigacao = inicioLigacao + tocarLigacao(ctx, saida, t0 + inicioLigacao, ligacao);
  // Os grilos começam durante o último ruído e ficam quando ele acaba.
  const inicioGrilos = fimLigacao - 1;
  return {
    inicioLigacao,
    duracao: inicioGrilos + grilos(ctx, saida, t0 + inicioGrilos, 5),
  };
}

// Saída comum: volume seguido de um compressor com uma relação alta,
// que funciona como limitador e evita picos desagradáveis.
export function criarSaida(ctx, volume = 0.6) {
  const limitador = ctx.createDynamicsCompressor();
  limitador.threshold.value = -12;
  limitador.knee.value = 4;
  limitador.ratio.value = 20;
  limitador.attack.value = 0.002;
  limitador.release.value = 0.15;
  limitador.connect(ctx.destination);
  return ganho(ctx, limitador, volume);
}

// Gera o som sem o reproduzir e devolve valores que se podem verificar.
export async function analisar(tocar, segundos = 18, volume = 0.6) {
  const taxa = 44100;
  const ctx = new OfflineAudioContext(2, taxa * segundos, taxa);
  const duracao = tocar(ctx, criarSaida(ctx, volume), 0.05);
  const buffer = await ctx.startRendering();
  let pico = 0;
  let soma = 0;
  let invalidos = 0;
  let ultimo = 0;
  const n = Math.min(buffer.length, Math.ceil((duracao + 0.1) * taxa));
  for (let canal = 0; canal < 2; canal += 1) {
    const dados = buffer.getChannelData(canal);
    for (let i = 0; i < buffer.length; i += 1) {
      const v = dados[i];
      if (!Number.isFinite(v)) { invalidos += 1; continue; }
      const a = Math.abs(v);
      if (a > pico) pico = a;
      if (a > 0.001 && i > ultimo) ultimo = i;
      if (i < n) soma += v * v;
    }
  }
  return {
    duracao: +duracao.toFixed(2),
    pico: +pico.toFixed(3),
    rms: +Math.sqrt(soma / (2 * n)).toFixed(4),
    fimAudivel: +(ultimo / taxa).toFixed(2),
    invalidos,
  };
}

// --- Rádio da cúpula: uma comunicação digital, como no SIRESP ---
// Não há chiado nem cauda de squelch: um bip curto ao premir para falar, a voz
// limitada à banda do rádio (300 a 3400 Hz) e com um toque de codec digital
// (saturação suave e poucos níveis de amplitude), e um bip ao largar. "voz" é um
// AudioBuffer ou null (sem gravação, ouvem-se só os bips).
// Devolve { fim, parar(quando), nivel() }: fim em segundos do contexto, parar
// desvanece em cerca de 0,2 s, e nivel() vai de 0 a 1, para o LED.
const NIVEIS_DO_CODEC = 24;

function curvaDoCodec() {
  const curva = new Float32Array(1024);
  for (let i = 0; i < curva.length; i += 1) {
    const x = (i / (curva.length - 1)) * 2 - 1;
    curva[i] = Math.round(Math.tanh(1.6 * x) * NIVEIS_DO_CODEC) / NIVEIS_DO_CODEC;
  }
  return curva;
}

export function tocarRadio(ctx, saida, t0, voz = null, { filtro: comFiltro = true } = {}) {
  const geral = ganho(ctx, saida, 1);
  const fontes = [];
  const bip = (t, frequencia, duracao, nivel = 0.18) => {
    const g = ganho(ctx, geral);
    envolver(g.gain, t, t + duracao, nivel, 0.004, 0.008);
    fontes.push(oscilador(ctx, g, frequencia, t, t + duracao));
  };
  // Premir para falar: dois bips agudos e curtos.
  bip(t0, 1450, 0.045);
  bip(t0 + 0.075, 1450, 0.045);
  let t = t0 + 0.25;

  const analisador = ctx.createAnalyser();
  analisador.fftSize = 512;
  if (voz) {
    // Fonte -> 2 passa-altos (300 Hz) -> 2 passa-baixos (3400 Hz) -> codec -> volume.
    const volume = ganho(ctx, geral, 1.3);
    volume.connect(analisador);
    const codec = ctx.createWaveShaper();
    codec.curve = curvaDoCodec();
    codec.oversample = 'none';
    codec.connect(volume);
    const baixo2 = filtro(ctx, codec, 'lowpass', 3400);
    const baixo1 = filtro(ctx, baixo2, 'lowpass', 3400);
    const alto2 = filtro(ctx, baixo1, 'highpass', 300);
    const alto1 = filtro(ctx, alto2, 'highpass', 300);
    const fonte = ctx.createBufferSource();
    fonte.buffer = voz;
    // Sem filtro (só para comparar, vigia.radio): a gravação tal como está.
    fonte.connect(comFiltro ? alto1 : volume);
    fonte.start(t);
    fontes.push(fonte);
    t += voz.duration;
  } else {
    t += 1.2; // sem gravação: um silêncio curto com o LED aceso, como quem ouve
  }
  // Largar: um bip mais grave.
  bip(t + 0.05, 950, 0.09, 0.14);
  const fim = t + 0.2;

  const dados = new Float32Array(analisador.fftSize);
  return {
    fim,
    parar(quando = ctx.currentTime) {
      geral.gain.cancelScheduledValues(quando);
      geral.gain.setValueAtTime(geral.gain.value, quando);
      geral.gain.setTargetAtTime(0, quando, 0.05); // cerca de 0,2 s até ao silêncio
      for (const f of fontes) {
        try { f.stop(quando + 0.4); } catch { /* já parou */ }
      }
    },
    // Enquanto transmite, o LED fica aceso (0,35) e sobe com o volume da voz.
    nivel() {
      const agora = ctx.currentTime;
      if (agora < t0 || agora > fim) return 0;
      analisador.getFloatTimeDomainData(dados);
      let soma = 0;
      for (const v of dados) soma += v * v;
      return Math.min(1, 0.35 + Math.sqrt(soma / dados.length) * 4);
    },
  };
}

// --- Passos: um ruído curto filtrado pelo chão e uma pancada grave ---
// Um só buffer de ruído por contexto. Cada passo lê-o a partir de um ponto
// diferente, para dois passos seguidos não soarem iguais.
const ruidoDosPassos = new WeakMap();
function ruidoPara(ctx) {
  if (!ruidoDosPassos.has(ctx)) ruidoDosPassos.set(ctx, bufferRuido(ctx, 2, 11));
  return ruidoDosPassos.get(ctx);
}

// O som de cada chão. "ruido": filtro do raspar (tipo, frequência, Q), duração
// e nível. "pancada": frequência, duração e nível do baque grave. "eco": uma
// ressonância estreita (o vão das escadas, a laje oca), ou null.
const CHAOS = {
  // Terra batida e gravilha: mais largo e áspero, com grãos.
  terra: { ruido: ['bandpass', 1700, 0.7], duracao: 0.09, nivel: 0.34, grao: true, pancada: [75, 0.05, 0.18], eco: null },
  // Degraus de betão: seco e com mais pancada. O vão ressoa mais agudo em cima.
  degrau: { ruido: ['bandpass', 2600, 1.1], duracao: 0.045, nivel: 0.3, grao: false, pancada: [105, 0.06, 0.34], eco: [420, 9, 0.09] },
  // O patamar serve também o 2.º andar (varanda e cúpula).
  patamar: { ruido: ['bandpass', 2200, 1], duracao: 0.04, nivel: 0.05, grao: false, pancada: [95, 0.05, 0.05], eco: null },
};

// "forca" de 0,4 (criança) a 1 (adulto), "subida" de 0 a 1 no vão das escadas
// e "descer" para quem desce (o calcanhar bate mais). "semente" muda o passo.
export function passo(ctx, saida, t0, { chao = 'patamar', forca = 1, subida = 0, descer = false, semente = 1 } = {}) {
  const c = CHAOS[chao] ?? CHAOS.patamar;
  const acasoDoPasso = acaso(semente);
  const forte = forca * (descer ? 1.25 : 1) * (0.85 + 0.3 * acasoDoPasso);
  const geral = ganho(ctx, saida, 1);

  // O raspar: ruído filtrado, com subida rápida e descida exponencial.
  const [tipo, frequencia, q] = c.ruido;
  const raspar = ganho(ctx, geral);
  const fim = t0 + c.duracao * (descer ? 0.8 : 1) + 0.05;
  raspar.gain.setValueAtTime(0, t0);
  raspar.gain.linearRampToValueAtTime(c.nivel * forte, t0 + 0.004);
  raspar.gain.setTargetAtTime(0, t0 + 0.006, c.duracao / 3);
  const fonte = ctx.createBufferSource();
  fonte.buffer = ruidoPara(ctx);
  // Os pés de criança soam um pouco mais agudos.
  fonte.playbackRate.value = (0.92 + 0.16 * acaso(semente + 7)) * (1 + (1 - forca) * 0.35);
  let destino = filtro(ctx, raspar, tipo, frequencia * (descer ? 1.15 : 1), q);
  if (c.grao) {
    // A gravilha: o ruído passa por um segundo ruído lento, que o corta em grãos.
    const graos = ctx.createGain();
    graos.gain.value = 0;
    graos.connect(destino);
    const modulador = ctx.createBufferSource();
    modulador.buffer = ruidoPara(ctx);
    modulador.playbackRate.value = 0.03;
    modulador.connect(graos.gain);
    modulador.start(t0, acaso(semente + 3) * 1.5);
    modulador.stop(fim + 0.05);
    destino = graos;
  }
  fonte.connect(destino);
  fonte.start(t0, acaso(semente + 1) * 1.5);
  fonte.stop(fim + 0.05);

  // A pancada: um seno grave que desce de tom, como um baque.
  const [fp, dp, np] = c.pancada;
  const baque = ganho(ctx, geral);
  envolver(baque.gain, t0, t0 + dp, np * forte, 0.002, dp * 0.8);
  const o = oscilador(ctx, baque, fp * (1 + (1 - forca) * 0.4), t0, t0 + dp + 0.01);
  o.frequency.setValueAtTime(fp * 1.6, t0);
  o.frequency.exponentialRampToValueAtTime(fp, t0 + dp);

  // O eco: o mesmo raspar numa ressonância estreita. No vão das escadas sobe
  // quase uma oitava do primeiro ao último degrau.
  if (c.eco) {
    const [fe, qe, ne] = c.eco;
    const eco = ganho(ctx, geral, ne * forte);
    const ressonancia = filtro(ctx, eco, 'bandpass', fe * (1 + 0.9 * subida), qe);
    raspar.connect(ressonancia);
  }
  return fim - t0;
}
