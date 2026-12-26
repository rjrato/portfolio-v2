// A ligação telefónica do POST, calculada amostra a amostra.
// Não usa a Web Audio API, por isso o mesmo código corre no browser e no Node,
// onde se pode comparar com a gravação de referência. Nenhum som é copiado dela,
// só se mediram os tempos, as frequências e os volumes.
//
// A rede telefónica digital usa 8000 amostras por segundo. Pelo teorema da
// amostragem, só representa frequências abaixo de 4000 Hz. Usamos a mesma taxa.

export const TAXA = 8000;

// DTMF: cada tecla é a soma de uma frequência da linha e outra da coluna.
const LINHAS = [697, 770, 852, 941];
const COLUNAS = [1209, 1336, 1477];
const TECLADO = ['123', '456', '789', '*0#'];

export function frequenciasDTMF(tecla) {
  const linha = TECLADO.findIndex((teclas) => teclas.includes(tecla));
  return linha < 0 ? null : [LINHAS[linha], COLUNAS[TECLADO[linha].indexOf(tecla)]];
}

// Durações em segundos. A completa segue os tempos da gravação.
// A curta reduz as esperas e o ruído, mas não mexe no metal.
const VERSOES = {
  completa: {
    pausa: 1.7, sinal: 0.75, espera: 2.2, apresentacao: true,
    resposta: 1.2, blocosA: 3, blocosB: 3, treino1: 2.45, treino2: 4.1, final: 2.5,
  },
  curta: {
    pausa: 0.35, sinal: 0.45, espera: 0.35, apresentacao: false,
    resposta: 0.6, blocosA: 1, blocosB: 2, treino1: 0.8, treino2: 0.9, final: 1.2,
  },
};

const DIGITO = 0.105;   // duração de cada tecla
const INTERVALO = 0.2;  // tempo entre o início de duas teclas
const ESPACO = 0.15;    // pausa extra por cada espaço no número

// O metal é um fragmento de ruído repetido sem parar. Repetir um sinal a cada
// P amostras só deixa energia nos múltiplos de 8000 / P Hz, e são essas riscas
// que o ouvido reconhece como metal. Um período menor dá um som mais agudo.
const METAL = [
  { periodo: 186, duracao: 0.73, de: 0.13, ate: 0.135 }, //  43 Hz
  { periodo: 144, duracao: 0.6, de: 0.13, ate: 0.14 },   //  56 Hz
  { periodo: 144, duracao: 0.54, de: 0.14, ate: 0.25 },  //  56 Hz, a crescer
  { periodo: 78, duracao: 0.21, de: 0.29, ate: 0.34 },   // 103 Hz
  { periodo: 186, duracao: 0.13, de: 0.13, ate: 0.13 },  //  43 Hz
];

const PI2 = Math.PI * 2;

// Gerador com semente, para o som ser sempre igual. Devolve valores de -1 a 1.
function criarAleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

// Filtro FIR passa-banda: diferença entre dois passa-baixo (sinc com janela de Hann).
function criarBanda(baixo, alto, meio = 64) {
  const h = new Float64Array(2 * meio + 1);
  const sinc = (f, k) => (k === 0 ? (2 * f) / TAXA : Math.sin((PI2 * f * k) / TAXA) / (Math.PI * k));
  for (let k = -meio; k <= meio; k += 1) {
    const janela = 0.5 + 0.5 * Math.cos((Math.PI * k) / (meio + 1));
    h[k + meio] = (sinc(alto, k) - sinc(baixo, k)) * janela;
  }
  return h;
}

const BANDA = criarBanda(180, 3500);

export function gerarLigacao({
  zona = '00351',
  destino = '3810 849 1986',
  versao = 'completa',
  // Frequências do sinal de linha. Na gravação são 350 + 440 Hz.
  sinalDeLinha = [350, 440],
} = {}) {
  const V = VERSOES[versao];
  if (!V) throw new Error(`Versão desconhecida: ${versao}`);
  for (const tecla of (zona + destino).replaceAll(' ', '')) {
    if (!frequenciasDTMF(tecla)) throw new Error(`Tecla inválida: ${tecla}`);
  }

  const buffer = new Float32Array(TAXA * 60); // com folga; é cortado no fim
  const acaso = criarAleatorio(1986);
  const marcas = []; // momentos que a imagem pode acompanhar
  const marcar = (t, tipo, texto) => marcas.push({ t, tipo, texto });

  // Soma um sinal entre t0 e t1. "sinal" recebe o tempo desde t0 e o índice.
  // A subida e a descida de 3 ms evitam cliques.
  const somar = (t0, t1, sinal) => {
    const inicio = Math.round(t0 * TAXA);
    const n = Math.round(t1 * TAXA) - inicio;
    const rampa = 0.003 * TAXA;
    for (let i = 0; i < n; i += 1) {
      const borda = Math.min(1, i / rampa, (n - 1 - i) / rampa);
      buffer[inicio + i] += sinal(i / TAXA, i) * borda;
    }
  };

  const tons = (t0, t1, lista) => {
    somar(t0, t1, (s) => lista.reduce((v, [f, nivel]) => v + nivel * Math.sin(PI2 * f * s), 0));
  };

  const marcarNumero = (t0, numero, tipo) => {
    let a = t0;
    for (const tecla of numero) {
      if (tecla === ' ') {
        a += ESPACO;
      } else {
        tons(a, a + DIGITO, frequenciasDTMF(tecla).map((f) => [f, 0.27]));
        marcar(a, tipo, tecla);
        a += INTERVALO;
      }
    }
    return a;
  };

  // FSK (V.21): 300 bits por segundo, uma frequência para cada valor do bit.
  // A fase é acumulada, para não saltar quando a frequência muda.
  const fsk = (t0, t1, f1, f0, nivel, repouso) => {
    let fase = 0;
    let bit = 1;
    let anterior = -1;
    somar(t0, t1, (s) => {
      const indice = Math.floor((s - repouso) * 300);
      if (indice >= 0 && indice !== anterior) {
        bit = acaso() > 0 ? 1 : 0;
        anterior = indice;
      }
      fase += (PI2 * (bit ? f1 : f0)) / TAXA;
      return nivel * Math.sin(fase);
    });
  };
  const canal1 = (t0, t1, nivel, repouso) => fsk(t0, t1, 980, 1180, nivel, repouso);
  const canal2 = (t0, t1, nivel, repouso) => fsk(t0, t1, 1650, 1850, nivel, repouso);

  // DPSK: 600 símbolos por segundo. Um dos valores inverte a fase da portadora.
  const dpsk = (t0, t1, f, nivel) => {
    let sinal = 1;
    let anterior = 0;
    somar(t0, t1, (s) => {
      const indice = Math.floor(s * 600);
      if (indice !== anterior) {
        if (acaso() > 0) sinal = -sinal;
        anterior = indice;
      }
      return nivel * sinal * Math.sin(PI2 * f * s);
    });
  };

  // Sondagem da linha: um pente de tons a cada 150 Hz, menos quatro deles.
  // As fases são diferentes, para os picos dos tons não coincidirem.
  const sondar = (t0, t1) => {
    const meio = 0.16;
    const pente = [];
    for (let f = 150; f <= 3750; f += 150) {
      if (![900, 1200, 1800, 2400].includes(f)) pente.push([f, acaso() * Math.PI]);
    }
    somar(t0, t1, (s) => {
      const nivel = s < meio ? 0.032 : 0.016; // a segunda parte é 6 dB mais baixa
      return nivel * pente.reduce((v, [f, fase]) => v + Math.cos(PI2 * f * s + fase), 0);
    });
  };

  // Ruído limitado à banda do telefone. Com "periodo", passa a ser o metal.
  // "inclinacao" positiva dá mais força aos agudos e negativa aos graves.
  // "de" e "ate" são volumes médios (RMS).
  const ruido = (t0, duracao, { de, ate = de, inclinacao = 0, periodo = 0 }) => {
    const n = Math.round(duracao * TAXA);
    const margem = BANDA.length;
    const fonte = Float64Array.from({ length: periodo || n + 2 * margem }, acaso);
    const ler = (i) => fonte[periodo ? i % periodo : i];

    const filtrado = new Float64Array(n);
    let energia = 0;
    for (let i = 0; i < n; i += 1) {
      let v = 0;
      for (let k = 0; k < BANDA.length; k += 1) {
        const j = i + margem - k;
        v += BANDA[k] * (ler(j) - inclinacao * ler(j - 1));
      }
      filtrado[i] = v;
      energia += v * v;
    }
    const escala = 1 / Math.sqrt(energia / n);
    somar(t0, t0 + duracao, (s, i) => filtrado[i] * escala * (de + ((ate - de) * i) / n));
    return t0 + duracao;
  };

  // Estalido de relé: um seno grave que se apaga depressa.
  const estalido = (t0, nivel = 0.12) => {
    somar(t0, t0 + 0.04, (s) => nivel * Math.exp(-s * 140) * Math.cos(PI2 * 110 * s));
  };

  // --- 1. Duas marcações ---
  let t = marcarNumero(0.05, zona, 'zona');
  t += V.pausa;
  marcar(t, 'fase', 'Sinal de linha');
  estalido(t);
  // Como numa linha real, o sinal só para quando a central ouve a primeira tecla.
  tons(t, t + V.sinal + DIGITO, sinalDeLinha.map((f) => [f, 0.14]));
  t = marcarNumero(t + V.sinal, destino, 'destino');
  t += V.espera;

  // --- 2. O outro lado atende e os modems apresentam-se (V.8 bis) ---
  if (V.apresentacao) {
    marcar(t, 'fase', 'Apresentação');
    tons(t, t + 0.28, [[1375, 0.016], [2002, 0.012]]);
    tons(t + 0.28, t + 0.375, [[400, 0.028]]);
    t += 0.4;
    tons(t, t + 0.4, [[1529, 0.11], [2225, 0.125]]);
    tons(t + 0.4, t + 0.51, [[1900, 0.165]]);
    tons(t + 0.53, t + 0.56, [[1650, 0.11]]);
    estalido(t + 0.56, 0.07);
    canal1(t + 0.56, t + 1.25, 0.12, 0.12);
    canal2(t + 1.42, t + 2.18, 0.12, 0.12);
    canal1(t + 2.18, t + 2.49, 0.12, 0.13);
    estalido(t + 2.56, 0.1);
    t += 3.37;
  }

  // --- 3. Tom de resposta e troca de capacidades (V.8) ---
  // 2100 Hz, com o volume a oscilar a 15 Hz e a fase invertida a cada 450 ms.
  marcar(t, 'fase', 'Resposta');
  const blocoA = 0.308;
  const fimTom = t + V.resposta + V.blocosA * blocoA;
  somar(t, fimTom, (s) => {
    const fase = Math.floor(s / 0.45) % 2 ? -1 : 1;
    return fase * 0.09 * (1 + 0.2 * Math.sin(PI2 * 15 * s)) * Math.sin(PI2 * 2100 * s);
  });
  marcar(t + V.resposta, 'fase', 'Troca de capacidades');
  for (let i = 0; i < V.blocosA + V.blocosB; i += 1) {
    const a = t + V.resposta + i * blocoA;
    canal1(a, a + blocoA, 0.09, 0.033);
    if (i >= V.blocosA) canal2(a, a + blocoA, 0.11, 0.033);
  }
  t = fimTom + V.blocosB * blocoA;
  estalido(t + 0.03, 0.2);
  t += 0.1;

  // --- 4. Sondagem da linha (V.34, fase 2) ---
  marcar(t, 'fase', 'Sondagem da linha');
  tons(t, t + 0.3, [[1800, 0.04]]);
  dpsk(t, t + 0.09, 2400, 0.085);
  tons(t + 0.09, t + 0.3, [[2400, 0.085]]);
  dpsk(t + 0.03, t + 0.14, 1200, 0.085);
  tons(t + 0.14, t + 0.26, [[1200, 0.09]]);
  sondar(t + 0.3, t + 0.65);
  tons(t + 0.63, t + 0.76, [[1200, 0.1]]);
  tons(t + 0.65, t + 0.71, [[1800, 0.04], [2400, 0.085]]);
  sondar(t + 0.75, t + 1.17);
  tons(t + 1.09, t + 1.5, [[1800, 0.04]]);
  tons(t + 1.09, t + 1.36, [[2400, 0.085]]);
  dpsk(t + 1.17, t + 1.36, 1200, 0.085);
  dpsk(t + 1.36, t + 1.5, 2400, 0.085);
  t += 1.57;

  // --- 5. Treino dos equalizadores com ruído ---
  // Cada treino começa com três tons: a portadora e as duas bandas laterais.
  const sincronismo = (a, duracao, nivel = 0.13) => {
    tons(a, a + duracao, [[320, nivel * 0.5], [1920, nivel], [3520, nivel]]);
    return a + duracao;
  };
  marcar(t, 'fase', 'Treino');
  t = sincronismo(t, 0.04);
  t = ruido(t, V.treino1, { de: 0.176, inclinacao: 0.8 });
  t = sincronismo(t, 0.05);
  t = ruido(t, V.treino2, { de: 0.178, inclinacao: -0.35 });
  t = sincronismo(t, 0.07, 0.16);

  // --- 6. O metal: aqui nascem os primeiros píxeis ---
  marcar(t, 'metal', 'Metal');
  for (const { duracao, ...parte } of METAL) {
    t = ruido(t, duracao, { ...parte, inclinacao: -0.35 });
  }
  t = sincronismo(t, 0.05);
  tons(t, t + 0.22, [[4000 / 3, 0.27]]);
  t += 0.22;

  // --- 7. Último ruído, até o altifalante do modem se desligar ---
  marcar(t, 'fase', 'Ligação estabelecida');
  t = ruido(t, V.final, { de: 0.26, inclinacao: 0.1 });
  estalido(t, 0.08);
  t += 0.1;
  marcar(t, 'fim', 'Fim');

  // Ruído de fundo da linha, muito baixo.
  const amostras = buffer.slice(0, Math.round(t * TAXA));
  for (let i = 0; i < amostras.length; i += 1) amostras[i] += acaso() * 0.008;
  return { amostras, duracao: t, marcas };
}
