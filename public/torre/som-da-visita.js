// O som da visita: as camadas que seguem o percurso a cada frame.
// As regras (quanto, quando, onde) estão em módulos puros, testados no Node:
// ambiente.js, ... Aqui só se criam os nós do Web Audio, uma vez, e em cada
// frame se movem os volumes com setTargetAtTime. Mudar .value em cada frame
// daria degraus audíveis ("zipper noise").

import {
  COM_O_RADIO, TAXA_DO_AMBIENTE, ambienteEm, cantoDasCigarras, cantoDosGrilos,
} from './ambiente.js';
import { criarControloDosPassos } from './passos.js';
import { passo } from './sons.js';
import {
  SIRENE, aguaEm, cicloDoRotor, jatoEm, rotorEm, sireneEm,
} from './acoes.js';
import { MARCAS as DA_SALVADA } from './patrulha.js';
import { ENTRADA, MUSICA_FINAL, volumeDaMusicaEm } from './musica.js';

// Move um parâmetro para "alvo" com a constante de tempo "tau" (em segundos).
// Só agenda quando o alvo muda, para não encher a fila de eventos do parâmetro.
const alvos = new WeakMap();
function ir(param, alvo, tau, ctx) {
  if (Math.abs((alvos.get(param) ?? param.value) - alvo) < 1e-4) return;
  alvos.set(param, alvo);
  param.setTargetAtTime(alvo, ctx.currentTime, tau);
}

// Um buffer estéreo calculado por "gerar" (ambiente.js), a tocar em loop, com
// volume a 0. Com "adiar" (ms), calcula-se noutra tarefa, fora do frame do clique.
function emLoop(ctx, destino, gerar, taxa, adiar = 0) {
  const volume = ctx.createGain();
  volume.gain.value = 0;
  volume.connect(destino);
  const ligar = () => {
    const { canais } = gerar(taxa);
    const buffer = ctx.createBuffer(2, canais[0].length, taxa);
    canais.forEach((c, i) => buffer.copyToChannel(c, i));
    const fonte = ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.connect(volume);
    fonte.start();
  };
  if (adiar > 0) setTimeout(ligar, adiar);
  else ligar();
  return volume;
}

const arredondar = (objeto) => Object.fromEntries(Object.entries(objeto).map(([k, v]) => [k, +v.toFixed(3)]));

// --- Ambiente ---
function criarAmbiente(ctx, saida) {
  const geral = ctx.createGain(); // desce com o rádio
  geral.connect(saida);
  const taxa = TAXA_DO_AMBIENTE;
  const grilos = emLoop(ctx, geral, cantoDosGrilos, taxa);
  // As cigarras custam cerca de 60 ms e só se ouvem a partir da página 10.
  const cigarras = emLoop(ctx, geral, cantoDasCigarras, taxa, 200);
  const atualizar = ({ percurso, radio, silencio }) => {
    const nivel = silencio ? { grilos: 0, cigarras: 0 } : ambienteEm(percurso);
    // O volume segue o scroll com 0,15 s, para não acompanhar cada degrau da roda.
    ir(grilos.gain, nivel.grilos, 0.15, ctx);
    ir(cigarras.gain, nivel.cigarras, 0.15, ctx);
    ir(geral.gain, radio ? COM_O_RADIO : 1, 0.12, ctx);
  };
  atualizar.estado = () => ({ grilos: grilos.gain.value, cigarras: cigarras.gain.value, radio: geral.gain.value });
  return atualizar;
}

// --- Passos ---
function criarPassos(ctx, saida) {
  const controlo = criarControloDosPassos();
  let tocados = 0;
  const atualizar = ({ percurso, salto }) => {
    const pedido = controlo({ percurso, agora: ctx.currentTime, salto });
    if (!pedido) return;
    tocados += 1;
    passo(ctx, saida, ctx.currentTime + 0.01, { ...pedido, semente: tocados });
    atualizar.ultimo = pedido.chao;
  };
  atualizar.estado = () => ({ tocados, ultimo: atualizar.ultimo ?? null });
  return atualizar;
}

// --- Cenas profissionais ---
// As músicas, geradas com ElevenLabs Music e, preparadas por
// ferramentas/preparar-musicas.py. Na Salvada, só a sirene.
const MUSICAS = { ba11: 'sons/musica-ba11.mp3', moura: 'sons/musica-moura.mp3' };
// A música fica por baixo dos sons das ações.
const VOLUME_DA_MUSICA = 0.45;
const VOLUMES = { jato: 0.55, assobio: 0.1, sirene: 0.16, rotor: 0.55, queda: 0.14, impacto: 0.3 };

// Ruído branco num buffer de 2 s, em loop, para os roncos e a água.
function ruidoEmLoop(ctx, destino) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  let x = 5;
  for (let i = 0; i < dados.length; i += 1) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    dados[i] = x / 2147483648 - 1;
  }
  const fonte = ctx.createBufferSource();
  fonte.buffer = buffer;
  fonte.loop = true;
  fonte.connect(destino);
  fonte.start();
  return fonte;
}

const no = (ctx, criar, destino, valores = {}) => {
  const n = criar.call(ctx);
  for (const [k, v] of Object.entries(valores)) {
    if (n[k] instanceof AudioParam) n[k].value = v;
    else n[k] = v;
  }
  n.connect(destino);
  return n;
};

// Cada cena devolve { fontes, atualizar(segundos) }. "destino" já desvanece.
// Exportado para medir cada cena num OfflineAudioContext (ver processo.md).
export const CENAS_COM_SOM = {
  // O Alpha Jet: o ronco (ruído num passa-baixo que abre com a potência) e o
  // assobio da turbina, que sobe de tom ao acelerar. Ao afastar-se, o filtro fecha.
  ba11(ctx, destino) {
    const pan = no(ctx, ctx.createStereoPanner, destino);
    const ronco = no(ctx, ctx.createGain, pan, { gain: 0 });
    const filtro = no(ctx, ctx.createBiquadFilter, ronco, { type: 'lowpass', frequency: 600, Q: 0.8 });
    const assobio = no(ctx, ctx.createGain, pan, { gain: 0 });
    const turbina = no(ctx, ctx.createOscillator, assobio, { frequency: 1900 });
    const harmonico = no(ctx, ctx.createOscillator, no(ctx, ctx.createGain, assobio, { gain: 0.35 }), { frequency: 2850 });
    const fontes = [ruidoEmLoop(ctx, filtro), turbina, harmonico];
    turbina.start();
    harmonico.start();
    return {
      fontes,
      atualizar(s) {
        const j = jatoEm(s);
        // Ao ralenti, o ronco fica a cerca de −6 dB da descolagem e o assobio domina.
        ir(ronco.gain, VOLUMES.jato * j.nivel * (0.7 + 0.3 * j.potencia), 0.08, ctx);
        ir(filtro.frequency, 120 + (500 + 2800 * j.potencia) * j.brilho, 0.15, ctx);
        ir(turbina.frequency, 1900 + 1500 * j.potencia, 0.35, ctx);
        ir(harmonico.frequency, 1.5 * (1900 + 1500 * j.potencia), 0.35, ctx);
        ir(assobio.gain, VOLUMES.assobio * j.nivel * j.brilho * j.brilho, 0.1, ctx);
        ir(pan.pan, j.pan, 0.1, ctx);
      },
    };
  },
  // A sirene de dois tons: os tons agendam-se à frente, em instantes exatos do
  // relógio do áudio, e o Doppler só mexe no detune (cents).
  salvada(ctx, destino) {
    const pan = no(ctx, ctx.createStereoPanner, destino);
    const volume = no(ctx, ctx.createGain, pan, { gain: 0 });
    const filtro = no(ctx, ctx.createBiquadFilter, volume, { type: 'lowpass', frequency: 2800, Q: 0.7 });
    const corneta = no(ctx, ctx.createBiquadFilter, filtro, { type: 'peaking', frequency: 1200, Q: 1.2, gain: 6 });
    const sirene = no(ctx, ctx.createOscillator, corneta, { type: 'sawtooth', frequency: SIRENE.tons[0] });
    sirene.start();
    let agendada = false;
    return {
      fontes: [sirene],
      atualizar(s) {
        const e = sireneEm(s);
        if (e.ligada && !agendada) {
          agendada = true;
          const desde = s - DA_SALVADA.luzes;
          const k = Math.floor(desde / SIRENE.meio);
          let t = ctx.currentTime;
          sirene.frequency.setValueAtTime(SIRENE.tons[k % 2], t);
          t += (k + 1) * SIRENE.meio - desde;
          for (let i = 1; i <= 240; i += 1, t += SIRENE.meio) sirene.frequency.setValueAtTime(SIRENE.tons[(k + i) % 2], t);
        }
        ir(volume.gain, e.ligada ? VOLUMES.sirene * e.nivel : 0, 0.02, ctx);
        ir(sirene.detune, e.cents, 0.05, ctx);
        ir(pan.pan, e.pan, 0.1, ctx);
      },
    };
  },
  // O rotor (um buffer de 1 s em loop, acoes.js) e a água do balde: o jorro a
  // cair (ruído largo) e o impacto no chão (ruído grave).
  moura(ctx, destino) {
    const pan = no(ctx, ctx.createStereoPanner, destino);
    const rotor = no(ctx, ctx.createGain, pan, { gain: 0 });
    const taxa = 22050;
    const ciclo = cicloDoRotor(taxa);
    const buffer = ctx.createBuffer(1, ciclo.length, taxa);
    buffer.copyToChannel(ciclo, 0);
    const pas = no(ctx, ctx.createBufferSource, rotor, { buffer, loop: true });
    pas.start();
    const queda = no(ctx, ctx.createGain, destino, { gain: 0 });
    const impacto = no(ctx, ctx.createGain, destino, { gain: 0 });
    const jorro = ruidoEmLoop(ctx, no(ctx, ctx.createBiquadFilter, queda, { type: 'bandpass', frequency: 1400, Q: 0.5 }));
    const chao = ruidoEmLoop(ctx, no(ctx, ctx.createBiquadFilter, impacto, { type: 'lowpass', frequency: 380, Q: 0.7 }));
    return {
      fontes: [pas, jorro, chao],
      atualizar(s) {
        const r = rotorEm(s);
        ir(rotor.gain, VOLUMES.rotor * r.nivel, 0.12, ctx);
        ir(pan.pan, r.pan, 0.1, ctx);
        const a = aguaEm(s);
        ir(queda.gain, VOLUMES.queda * a.queda, 0.06, ctx);
        ir(impacto.gain, VOLUMES.impacto * a.impacto, 0.06, ctx);
      },
    };
  },
};

function criarCenas(ctx, saida) {
  // As músicas tocam num <audio> ligado ao Web Audio: vem aos bocados, sem
  // descodificar 90 s para a memória. Criam-se já, para irem carregando.
  const musicas = {};
  for (const [lugar, ficheiro] of Object.entries(MUSICAS)) {
    const el = new Audio(new URL(ficheiro, import.meta.url));
    el.preload = 'auto';
    const volume = no(ctx, ctx.createGain, saida, { gain: 0 });
    ctx.createMediaElementSource(el).connect(volume);
    musicas[lugar] = { el, volume, pausar: null };
  }

  let atual = null; // { lugar, geral, cena }
  const comecar = (lugar, missao, reduzido) => {
    const geral = no(ctx, ctx.createGain, saida, { gain: 1 });
    // Com movimento reduzido (ou o relógio parado), a imagem fica no retrato e
    // os sons das ações ficariam constantes: só se ouve a música.
    const cena = reduzido ? { fontes: [], atualizar() {} } : CENAS_COM_SOM[lugar](ctx, geral);
    const musica = musicas[lugar];
    if (musica) {
      clearTimeout(musica.pausar);
      // A música segue o relógio da cena: começa no segundo em que ela está.
      // Com movimento reduzido, o relógio está parado no retrato: começa do início.
      musica.el.currentTime = reduzido ? 0 : Math.max(0, missao);
      musica.el.play().catch(() => {});
      musica.volume.gain.cancelScheduledValues(ctx.currentTime);
      musica.volume.gain.setTargetAtTime(VOLUME_DA_MUSICA, ctx.currentTime, 0.03);
    }
    return { lugar, geral, cena };
  };
  // Ao baixar os binóculos: desvanece em cerca de 0,3 s e depois para.
  const parar = ({ lugar, geral, cena }) => {
    geral.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
    setTimeout(() => {
      for (const f of cena.fontes) f.stop();
      geral.disconnect();
    }, 600);
    const musica = musicas[lugar];
    if (musica) {
      musica.volume.gain.cancelScheduledValues(ctx.currentTime);
      musica.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
      musica.pausar = setTimeout(() => musica.el.pause(), 600);
    }
  };

  const atualizar = ({ percurso, missao, reduzido, salto }) => {
    const v = percurso.comBinoculos;
    const lugar = v?.cena && !v.carrossel && CENAS_COM_SOM[v.lugar] ? v.lugar : null;
    if (atual && atual.lugar !== lugar) {
      parar(atual);
      atual = null;
    }
    // Num salto dos atalhos, as cenas passam depressa: o som só começa no fim.
    if (!atual && lugar && !salto) atual = comecar(lugar, missao, reduzido);
    atual?.cena.atualizar(missao);
  };
  atualizar.estado = () => ({
    cena: atual?.lugar ?? null,
    musica: Object.fromEntries(Object.entries(musicas).map(([l, m]) => [l, m.el.paused ? 'parada' : +m.el.currentTime.toFixed(2)])),
  });
  return atualizar;
}

// --- Música do final ---
// Descodificada num AudioBuffer, porque só assim o loop é exato à amostra
// (loopStart e loopEnd). Só se pede perto do fim da visita: descodificada, ocupa
// cerca de 50 MB. Cada vez que começa tem o seu próprio ganho, para uma saída
// e uma entrada rápidas não se cortarem uma à outra.
const VOLUME_FINAL = 0.55;
const PEDIR_ANTES = 3; // páginas antes de ENTRADA

function criarMusicaFinal(ctx, saida) {
  let buffer = null;
  let pedido = null;
  let atual = null; // { fonte, volume }
  const pedir = () => {
    pedido ??= fetch(new URL(MUSICA_FINAL.ficheiro, import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((dados) => ctx.decodeAudioData(dados))
      .then((b) => { buffer = b; })
      .catch(() => {});
  };
  const atualizar = ({ percurso }) => {
    const { pagina } = percurso;
    if (pagina > ENTRADA - PEDIR_ANTES) pedir();
    const alvo = volumeDaMusicaEm(pagina);
    if (alvo > 0 && !atual && buffer) {
      // Ao voltar a passar a ENTRADA, recomeça do início (aí o volume é 0).
      const volume = no(ctx, ctx.createGain, saida, { gain: 0 });
      const fonte = no(ctx, ctx.createBufferSource, volume, {
        buffer, loop: true, loopStart: MUSICA_FINAL.ciclo.inicio, loopEnd: MUSICA_FINAL.ciclo.fim,
      });
      fonte.start();
      atual = { fonte, volume };
    }
    if (!atual) return;
    if (alvo > 0) {
      ir(atual.volume.gain, VOLUME_FINAL * alvo, 0.15, ctx);
      return;
    }
    // A recuar abaixo da ENTRADA, ou com R: desvanece em cerca de 1 s e para.
    const { fonte, volume } = atual;
    atual = null;
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setValueAtTime(volume.gain.value, ctx.currentTime);
    volume.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => {
      fonte.stop();
      volume.disconnect();
    }, 2000);
  };
  atualizar.estado = () => ({
    carregada: buffer !== null,
    aTocar: atual !== null,
    volume: atual ? +atual.volume.gain.value.toFixed(3) : 0,
  });
  return atualizar;
}

// "saida" é a saída geral do contexto (com o interruptor do som). atualizar()
// recebe, em cada frame: percurso (percursoEm), radio (true enquanto o rádio
// fala), silencio (true enquanto o arranque ainda toca os seus grilos) e
// salto (true durante um salto dos atalhos), missao (os segundos da cena,
// relogio.missao()) e reduzido (relógio parado ou movimento reduzido).
export function criarSomDaVisita(ctx, saida) {
  const ambiente = criarAmbiente(ctx, saida);
  const passos = criarPassos(ctx, saida);
  const cenas = criarCenas(ctx, saida);
  const final = criarMusicaFinal(ctx, saida);
  return {
    atualizar(estado) {
      ambiente(estado);
      passos(estado);
      cenas(estado);
      final(estado);
    },
    // Para vigia.som(): os volumes de cada camada, agora.
    estado: () => ({ ambiente: arredondar(ambiente.estado()), passos: passos.estado(), cenas: cenas.estado(), final: final.estado() }),
  };
}
