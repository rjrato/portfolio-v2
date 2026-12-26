// Névoa a representar a incerteza do futuro, calculada por Monte Carlo.
// Cada píxel segue N caminhos de luz pela névoa. Em cada um, sorteia-se onde a
// luz é espalhada (delta tracking), e lê-se aí a luz do sol (com a sombra da
// personagem) e a do céu. A média dos N valores é a cor do píxel: com poucos
// caminhos, vê-se grão; o erro desce como 1/√N.
//
// A névoa calcula-se numa imagem com metade das linhas (o custo cai para um
// quarto) e junta-se à cena atrás de tudo, à profundidade máxima. Só existe com
// o cenário já apagado: à frente dela, só ficam a personagem e o disco.

import * as THREE from 'three';
import { CICLO, deslocamentoEm, faseEm } from './movimento.js';
import { uniformsEra } from './material.js';

// Camada dos objetos que não entram no mapa de sombras (a névoa e o disco).
export const SEM_SOMBRA = 1;

// Uma semente por frame de 60 Hz no ciclo. O arredondamento põe a mudança de
// semente a meio de um frame
const QUADROS = CICLO * 60;
export const sementeEm = (segundos) => Math.round(faseEm(segundos) * QUADROS) % QUADROS;

// --- Ruído 3D que se repete nos três sentidos ---
// Ruído de valor fractal (3 oitavas), em 64^3 texels de 8 bits. Como se repete,
// a névoa pode deslizar um número inteiro de voltas por ciclo sem um corte.
const LADO = 64;

function criarRuido3D() {
  let estado = 2026;
  const acaso = () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
  const suave = (k) => k * k * (3 - 2 * k);
  const soma = new Float32Array(LADO ** 3);
  for (let f = 4, peso = 0.55; f <= 16; f *= 2, peso *= 0.5) {
    const grelha = Float32Array.from({ length: f ** 3 }, acaso);
    const g = (x, y, z) => grelha[((z % f) * f + (y % f)) * f + (x % f)];
    for (let k = 0; k < LADO; k += 1) {
      const z = (k / LADO) * f;
      const z0 = Math.floor(z);
      const w = suave(z - z0);
      for (let j = 0; j < LADO; j += 1) {
        const y = (j / LADO) * f;
        const y0 = Math.floor(y);
        const v = suave(y - y0);
        for (let i = 0; i < LADO; i += 1) {
          const x = (i / LADO) * f;
          const x0 = Math.floor(x);
          const u = suave(x - x0);
          const l = (a, b) => a + (b - a) * u;
          const plano = (zz) => {
            const a = l(g(x0, y0, zz), g(x0 + 1, y0, zz));
            const b = l(g(x0, y0 + 1, zz), g(x0 + 1, y0 + 1, zz));
            return a + (b - a) * v;
          };
          const p0 = plano(z0);
          soma[(k * LADO + j) * LADO + i] += peso * (p0 + (plano(z0 + 1) - p0) * w);
        }
      }
    }
  }
  let minimo = Infinity;
  let maximo = -Infinity;
  for (const v of soma) {
    minimo = Math.min(minimo, v);
    maximo = Math.max(maximo, v);
  }
  const dados = Uint8Array.from(soma, (v) => Math.round(((v - minimo) / (maximo - minimo)) * 255));
  const textura = new THREE.Data3DTexture(dados, LADO, LADO, LADO);
  textura.format = THREE.RedFormat;
  textura.wrapS = textura.wrapT = textura.wrapR = THREE.RepeatWrapping;
  textura.minFilter = textura.magFilter = THREE.LinearFilter;
  textura.unpackAlignment = 1;
  textura.needsUpdate = true;
  return textura;
}

// --- Parâmetros (afinam-se nas imagens) ---
export const NEVOA_MC = {
  sigma: 0.3,      // extinção máxima (majorante), por metro
  alcance: 70,     // metros: para lá disto, o caminho sai da névoa e vê o fundo
  passos: 48,      // limite de colisões falsas por caminho, para o custo ter teto
  inicio: 1.5,     // metros a norte dos pés onde a parede começa
  cheia: 7,        // ... e onde fica com toda a densidade
  frase: 7,        // metros dentro da parede onde fica a frase
  veuMaximo: 0.55, // a névoa nunca tapa mais do que isto da frase, para se ler
  porQuadro: 2,    // amostras novas por frame, na média
  resolucao: 0.5, // fração das linhas da imagem interna em que a névoa é calculada
  topo: [6, 16],   // metros acima dos pés onde a densidade começa a cair e acaba
  escala: 40,      // metros por repetição do ruído
  g: 0.3,          // Henyey-Greenstein: 0 isotrópico, positivo para a frente
  fundo: 0.35,     // o que se vê por trás da névoa, em frações de uCorFuturo
  ceu: 0.6,        // luz do céu, em frações de uCorFuturo (sem sombra)
  sol: 0.9,        // luz do sol, multiplicada por 4π·p(θ) e pela visibilidade
  // Voltas por ciclo do deslocamento do ruído, em x, y e z.
  voltas: [1, 0, 1],
};

const VERTEX = /* glsl */ `
  varying vec2 vNdc;
  void main() {
    vNdc = position.xy;
    // z = w: fica à profundidade máxima, atrás da personagem e do disco.
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler3D;

  uniform mat4 uInversa;          // do ecrã (NDC) para o mundo
  uniform vec3 uPes;              // pés da personagem
  uniform vec3 uCorFuturo;
  uniform vec3 uDirSol;
  uniform sampler2DShadow uMapaSombra;
  uniform mat4 uMatrizSombra;
  uniform sampler3D uRuido;
  uniform vec3 uDesloc;           // deslocamentos do ruído (0 a 1), do relógio
  uniform int uAmostras;
  uniform uint uSemente;
  uniform sampler2D uHistorico;   // a média dos frames anteriores
  uniform float uPeso;            // peso das amostras novas na média (1: sem história)

  varying vec2 vNdc;

  const float PI = 3.14159265359;
  const float SIGMA = ${NEVOA_MC.sigma.toFixed(3)};
  const float ALCANCE = ${NEVOA_MC.alcance.toFixed(1)};
  const int PASSOS = ${NEVOA_MC.passos};
  const float G = ${NEVOA_MC.g.toFixed(3)};

  // Gerador PCG (O'Neill, 2014): um inteiro de 32 bits por chamada.
  uint estado;
  float acaso() {
    estado = estado * 747796405u + 2891336453u;
    uint w = ((estado >> ((estado >> 28u) + 4u)) ^ estado) * 277803737u;
    w = (w >> 22u) ^ w;
    return float(w >> 8u) / 16777216.0; // 0 a 1 (exclusive)
  }
  uint misturar(uint x) {
    x = x * 747796405u + 2891336453u;
    x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
    return (x >> 22u) ^ x;
  }

  // Densidade de 0 a 1: a parede a norte da personagem, cortada pelo ruído em movimento.
  float densidade(vec3 x) {
    float parede = smoothstep(${NEVOA_MC.inicio.toFixed(2)}, ${NEVOA_MC.cheia.toFixed(2)}, uPes.z - x.z);
    // O topo é suave, e limita o caminho até ao sol, que vem do alto.
    parede *= 1.0 - smoothstep(${NEVOA_MC.topo[0].toFixed(1)}, ${NEVOA_MC.topo[1].toFixed(1)}, x.y - uPes.y);
    if (parede <= 0.0) return 0.0;
    // O deslocamento soma-se depois de escalar as coordenadas. Uma só leitura:
    // a textura já tem três oitavas, e cada leitura 3D custa oito texels.
    float n = textureLod(uRuido, x / ${NEVOA_MC.escala.toFixed(1)} + uDesloc.xyz, 0.0).r;
    return parede * smoothstep(0.45, 0.75, n);
  }

  // Visibilidade do sol: uma leitura do mapa de sombras (a GPU compara 4 texels).
  float visibilidade(vec3 x) {
    vec4 s = uMatrizSombra * vec4(x, 1.0);
    vec3 q = s.xyz / s.w * 0.5 + 0.5;
    if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
    return textureLod(uMapaSombra, vec3(q.xy, q.z - 0.0006), 0.0);
  }

  // A luz do sol que chega a x atravessa a névoa entre x e o sol. Com delta
  // tracking, cada caminho chega ou não chega (1 ou 0), e a média dá a
  // transmitância e^(-∫σ). É daqui que vem quase todo o grão: a superfície da
  // parede está ao sol, e o interior à sombra da própria névoa.
  float chegaSol(vec3 x, float plano) {
    float s = 0.0;
    for (int k = 0; k < PASSOS; k++) {
      s -= log(1.0 - acaso()) / SIGMA;
      vec3 p = x + uDirSol * s;
      if (p.z > plano || p.y - uPes.y > ${NEVOA_MC.topo[1].toFixed(1)}) return 1.0; // saiu da parede
      if (acaso() < densidade(p)) return 0.0;
    }
    return 1.0;
  }

  // Henyey-Greenstein, multiplicada por 4π: 1 para uma névoa isotrópica.
  float fase(float c) {
    float d = 1.0 + G * G - 2.0 * G * c;
    return (1.0 - G * G) / (d * sqrt(d));
  }

  void main() {
    vec4 longe = uInversa * vec4(vNdc, 1.0, 1.0);
    vec3 origem = cameraPosition;
    vec3 dir = normalize(longe.xyz / longe.w - origem);
    // A luz do sol viaja em -uDirSol e é espalhada para a câmara, em -dir.
    float solFase = ${NEVOA_MC.sol.toFixed(3)} * fase(dot(uDirSol, dir));

    // Antes da parede, a densidade é 0: nenhum caminho colide aí. Como as
    // distâncias sorteadas não têm memória, começar na entrada da parede dá o
    // mesmo resultado, e poupa os passos pelo vazio.
    float plano = uPes.z - ${NEVOA_MC.inicio.toFixed(2)};
    if (origem.z > plano && dir.z > -1e-4) {
      gl_FragColor = vec4(uCorFuturo * ${NEVOA_MC.fundo.toFixed(3)}, 0.0);
      return;
    }
    vec4 antes = uPeso < 1.0 ? texelFetch(uHistorico, ivec2(gl_FragCoord.xy), 0) : vec4(0.0);
    float entrada = max(0.0, (origem.z - plano) / -dir.z);
    // A frase está "dentro" da névoa, a esta distância: o que colide antes tapa-a.
    float naFrase = entrada + ${NEVOA_MC.frase.toFixed(2)};

    estado = misturar(misturar(misturar(uint(gl_FragCoord.x)) ^ uint(gl_FragCoord.y)) ^ uSemente);
    vec3 soma = vec3(0.0);
    float veu = 0.0; // caminhos que colidiram antes da frase
    for (int i = 0; i < uAmostras; i++) {
      // Delta tracking (Woodcock): distâncias sorteadas como num meio homogéneo
      // com a extinção máxima. Em cada ponto, a colisão é real com a probabilidade
      // da densidade; se não, é falsa e o caminho continua.
      vec3 L = uCorFuturo * ${NEVOA_MC.fundo.toFixed(3)}; // o fundo, se o caminho sair da névoa
      float s = entrada;
      for (int k = 0; k < PASSOS; k++) {
        s -= log(1.0 - acaso()) / SIGMA;
        if (s > ALCANCE) break;
        vec3 x = origem + dir * s;
        if (dir.y >= 0.0 && x.y - uPes.y > ${NEVOA_MC.topo[1].toFixed(1)}) break; // passou por cima
        if (acaso() < densidade(x)) {
          if (s < naFrase) veu += 1.0;
          float sol = visibilidade(x);
          if (sol > 0.0) sol *= chegaSol(x, plano);
          L = uCorFuturo * (${NEVOA_MC.ceu.toFixed(3)} + solFase * sol);
          break;
        }
      }
      soma += L;
    }
    // Média com os frames anteriores. Com o relógio parado, o peso é n / (k + n),
    // e o resultado é a média simples de todas as amostras. Com o relógio a
    // andar, é uma média exponencial, que esquece devagar a névoa que já passou.
    // No alfa fica a fração tapada da frase, também estimada por Monte Carlo.
    gl_FragColor = mix(antes, vec4(soma, veu) / float(uAmostras), uPeso);
  }
`;

// Junta a névoa à imagem pela leitura da imagem pequena com interpolação bilinear. Fica
// à profundidade máxima, por isso só preenche o que a personagem não tapa.
const FRAGMENT_JUNTAR = /* glsl */ `
  uniform sampler2D uNevoa;
  uniform vec2 uResInterna;  // píxeis da imagem interna
  uniform vec4 uRecorte;     // parte usada da imagem da névoa (xy) e o seu tamanho total (zw)
  uniform vec3 uCorFuturo;   // a névoa lisa
  uniform float uCalculada;  // 0: só a névoa lisa; 1: só a calculada
  uniform sampler2D uFrase;  // a frase, à resolução do ecrã (1 nas letras)
  uniform float uOpacFrase;
  uniform vec3 uCorFrase;
  void main() {
    vec2 ecra = gl_FragCoord.xy / uResInterna;
    vec2 p = ecra * uRecorte.xy;
    // Sem passar da parte usada, onde ficam restos de outros tamanhos.
    p = clamp(p, vec2(0.5), uRecorte.xy - 0.5);
    vec4 nevoa = texture2D(uNevoa, p / uRecorte.zw);
    vec3 cor = mix(uCorFuturo, nevoa.rgb, uCalculada);
    // A frase: a névoa que passa à frente tapa-a, mas nunca mais do que VEU_MAXIMO.
    if (uOpacFrase > 0.0) {
      float letras = texture2D(uFrase, ecra).r * uOpacFrase;
      cor = mix(cor, uCorFrase, letras * (1.0 - min(nevoa.a, ${NEVOA_MC.veuMaximo.toFixed(2)})));
    }
    gl_FragColor = vec4(cor, 1.0);
  }
`;

export function criarNevoaMC() {
  const uniforms = {
    uInversa: { value: new THREE.Matrix4() },
    uPes: { value: new THREE.Vector3() },
    uCorFuturo: uniformsEra.uCorFuturo,
    uDirSol: uniformsEra.uDirSol,
    uMapaSombra: uniformsEra.uMapaSombra,
    uMatrizSombra: uniformsEra.uMatrizSombra,
    uRuido: { value: criarRuido3D() },
    uDesloc: { value: new THREE.Vector3() },
    uAmostras: { value: 1 },
    uSemente: { value: 0 },
    uHistorico: { value: null },
    uPeso: { value: 1 },
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

  // O cálculo, em duas imagens com uma fração das linhas da imagem interna: uma
  // tem a média anterior, e a outra recebe a nova. Trocam em cada frame. São
  // criadas do tamanho do ecrã.
  const criarAlvo = () => {
    const alvo = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    });
    alvo.scissorTest = true;
    return alvo;
  };
  const alvos = [criarAlvo(), criarAlvo()];
  let atual = 0;
  const calculo = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
  }));
  calculo.frustumCulled = false;
  const cenaDoCalculo = new THREE.Scene();
  cenaDoCalculo.add(calculo);

  const juntar = {
    uNevoa: { value: alvos[0].texture },
    uResInterna: { value: new THREE.Vector2(1, 1) },
    uRecorte: { value: new THREE.Vector4(1, 1, 1, 1) },
    uCorFuturo: uniformsEra.uCorFuturo,
    uCalculada: { value: 1 },
    uFrase: { value: null },
    uOpacFrase: { value: 0 },
    uCorFrase: { value: new THREE.Color('#23282c') },
  };
  const VAZIA = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  VAZIA.needsUpdate = true;
  juntar.uFrase.value = VAZIA;
  const malha = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: juntar, vertexShader: VERTEX, fragmentShader: FRAGMENT_JUNTAR, depthWrite: false,
  }));
  malha.frustumCulled = false;
  malha.renderOrder = 1000;
  malha.layers.set(SEM_SOMBRA);
  malha.visible = false;

  // O que a média já tem. "k" é o número de amostras somadas (0: sem história).
  const acumulado = { k: 0, chave: null, instante: null, cw: 0, ch: 0 };
  let pedido = { amostras: 0, instante: 0, semente: 0 };
  let contador = 0; // sementes da média exponencial: uma por frame desenhado

  // Do tamanho do ecrã, como as imagens de pos.js.
  function redimensionar(largura, altura) {
    for (const alvo of alvos) {
      alvo.setSize(Math.ceil(largura * NEVOA_MC.resolucao), Math.ceil(altura * NEVOA_MC.resolucao));
    }
    acumulado.k = 0;
  }

  // "amostras" é o N pedido por t (0: a névoa lisa). "calculada" vai
  // de 0 (só a lisa) a 1. "semente" soma-se às sementes, para as medições.
  function atualizar({ amostras, calculada = 1, frase = 0, camara, pes, instante, semente = 0 }) {
    malha.visible = amostras > 0;
    if (!malha.visible) {
      acumulado.k = 0;
      return;
    }
    pedido = { amostras, instante, semente };
    juntar.uCalculada.value = calculada;
    juntar.uOpacFrase.value = frase;
    uniforms.uInversa.value.multiplyMatrices(camara.matrixWorld, camara.projectionMatrixInverse);
    uniforms.uPes.value.set(...pes);
    const fase = faseEm(instante);
    uniforms.uDesloc.value.set(...NEVOA_MC.voltas.map((voltas) => deslocamentoEm(fase, voltas)));
  }

  // Calcula a névoa para uma imagem interna de w × h. Tem de vir depois do mapa
  // de sombras e antes do desenho da cena. "chave" identifica a imagem pedida
  // (o t): com o relógio parado, a média recomeça quando ela muda.
  // "direto" calcula as N amostras de uma vez, sem média (para as medições), e
  // "aoVivo" trata o relógio como se andasse (para custo() medir a média exponencial).
  function calcular(renderer, camara, w, h, { chave = null, direto = false, aoVivo = false } = {}) {
    if (!malha.visible) return;
    const cw = Math.min(alvos[0].width, Math.max(1, Math.round(w * NEVOA_MC.resolucao)));
    const ch = Math.min(alvos[0].height, Math.max(1, Math.round(h * NEVOA_MC.resolucao)));
    const { amostras, instante, semente } = pedido;
    if (cw !== acumulado.cw || ch !== acumulado.ch) acumulado.k = 0;
    const parado = !aoVivo && instante === acumulado.instante;
    if (parado && chave !== acumulado.chave) acumulado.k = 0;
    Object.assign(acumulado, { cw, ch, instante, chave });

    let n;
    let peso;
    let base;
    if (direto) {
      n = Math.max(1, Math.round(amostras));
      peso = 1;
      base = sementeEm(instante) + semente;
      acumulado.k = 0;
    } else if (parado) {
      // Média simples até ao N pedido. Depois, a imagem fica como está.
      const alvoN = Math.max(1, Math.round(amostras));
      if (acumulado.k >= alvoN) return juntarA(w, h);
      n = Math.min(NEVOA_MC.porQuadro, alvoN - acumulado.k);
      peso = n / (acumulado.k + n);
      base = sementeEm(instante) + semente + acumulado.k * 7919;
      acumulado.k += n;
    } else {
      // Média exponencial: o N efetivo é cerca de n / peso.
      n = Math.max(1, Math.min(NEVOA_MC.porQuadro, Math.round(amostras)));
      peso = acumulado.k === 0 ? 1 : Math.min(1, n / amostras);
      contador = (contador + 1) % 1_000_000;
      base = contador * 7919 + semente;
      acumulado.k += n;
    }

    const anterior = alvos[atual];
    atual = 1 - atual;
    const alvo = alvos[atual];
    uniforms.uAmostras.value = n;
    uniforms.uPeso.value = peso;
    uniforms.uSemente.value = base >>> 0;
    uniforms.uHistorico.value = anterior.texture;
    alvo.viewport.set(0, 0, cw, ch);
    alvo.scissor.set(0, 0, cw, ch);
    renderer.setRenderTarget(alvo);
    renderer.render(cenaDoCalculo, camara);
    return juntarA(w, h);
  }

  function juntarA(w, h) {
    juntar.uNevoa.value = alvos[atual].texture;
    juntar.uResInterna.value.set(w, h);
    juntar.uRecorte.value.set(acumulado.cw, acumulado.ch, alvos[atual].width, alvos[atual].height);
    return acumulado.k;
  }

  // A máscara da frase: um canvas do tamanho do ecrã, com as letras a branco.
  let texturaDaFrase = null;
  function definirFrase(canvas) {
    texturaDaFrase?.dispose();
    texturaDaFrase = new THREE.CanvasTexture(canvas);
    texturaDaFrase.minFilter = THREE.LinearFilter;
    texturaDaFrase.generateMipmaps = false;
    juntar.uFrase.value = texturaDaFrase;
  }

  // Para a consola: vigia.nevoa().
  const estado = () => ({ ...acumulado, peso: uniforms.uPeso.value, porQuadro: uniforms.uAmostras.value, visivel: malha.visible });

  return { malha, atualizar, calcular, redimensionar, definirFrase, estado };
}
