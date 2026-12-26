// A animação GNR-UEP-Moura, visto pelos binóculos. Uma parede de fumo em três
// camadas e uma linha baixa de chamas. É uma aproximação com planos, e não uma
// simulação. A olho nu, vê-se só a coluna de fumo de material.js.

import * as THREE from 'three';
import { APAGAR, CHAMA_GLSL, FUMO_GLSL, LINHA, frentesEm, fumoEm } from './chamas.js';
import { CEU, NEVOA, PERSPETIVA_AEREA, uniformsEra } from './material.js';
import { frenteDoFogo } from './missao.js';
import { deslocamentoEm, ondaEm } from './movimento.js';

// Os objetos transparentes são desenhados de trás para a frente. A ordem é fixa,
// porque a do three.js podia mudar com o olhar do rato.
const ORDEM = 10;

// --- Textura de ruído ---
// Repete-se nos dois sentidos, por isso o movimento fecha o ciclo sem um corte.
// R e B: ruído fractal. G: ruído com rolos, para o relevo em "couve-flor".
function criarRuido() {
  const N = 256;
  let estado = 2018;
  const acaso = () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
  const suave = (k) => k * k * (3 - 2 * k);
  const dados = new Uint8Array(N * N * 4).fill(255);

  [false, true, false].forEach((rolos, canal) => {
    const soma = new Float32Array(N * N);
    for (let oitava = 0, f = 4, peso = 0.5; oitava < 5; oitava += 1, f *= 2, peso *= 0.5) {
      const grelha = Float32Array.from({ length: f * f }, acaso);
      for (let j = 0; j < N; j += 1) {
        const y = (j / N) * f;
        const y0 = Math.floor(y);
        const y1 = (y0 + 1) % f;
        const v = suave(y - y0);
        for (let i = 0; i < N; i += 1) {
          const x = (i / N) * f;
          const x0 = Math.floor(x);
          const x1 = (x0 + 1) % f;
          const u = suave(x - x0);
          const a = grelha[y0 * f + x0] * (1 - u) + grelha[y0 * f + x1] * u;
          const b = grelha[y1 * f + x0] * (1 - u) + grelha[y1 * f + x1] * u;
          const n = a + (b - a) * v;
          // O valor absoluto cria bolhas redondas separadas por vincos.
          soma[j * N + i] += peso * (rolos ? Math.abs(n * 2 - 1) : n);
        }
      }
    }
    // Estica os valores para ocuparem os 8 bits todos.
    let minimo = Infinity;
    let maximo = -Infinity;
    for (const v of soma) {
      minimo = Math.min(minimo, v);
      maximo = Math.max(maximo, v);
    }
    soma.forEach((v, i) => {
      dados[i * 4 + canal] = Math.round(((v - minimo) / (maximo - minimo)) * 255);
    });
  });

  const textura = new THREE.DataTexture(dados, N, N, THREE.RGBAFormat);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.magFilter = THREE.LinearFilter;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.needsUpdate = true;
  return textura;
}

// Criada uma só vez. O fumo, as chamas e a água usam a mesma.
let ruidoCriado = null;
export function texturaDeRuido() {
  ruidoCriado ??= criarRuido();
  return ruidoCriado;
}

// --- Camadas de fumo, de trás para a frente ---
// Medidas em metros. "voltas" é o número de vezes que cada leitura da textura
// se repete por ciclo: [deformação, rolos grandes, rolos pequenos]. A velocidade
// dos rolos grandes é voltas × escala / 80 s.
const CAMADAS = [
  { // parede ao fundo, clara e larga: 0,4 m/s
    z: -14, largura: 96, altura: 48, escala: 34, voltas: [1, 1, 3],
    limites: [-42, 25], topo: 60, rasgos: 0.3, densidade: 2.2, absorcao: 0.2,
    claro: [0.66, 0.69, 0.72], escuro: [0.42, 0.42, 0.42], fogo: 0.05,
  },
  { // colunas cinzento-azuladas, com relevo: 0,8 m/s
    z: -9, largura: 70, altura: 44, escala: 21, voltas: [1, 3, 8],
    limites: [-12, 22], topo: 50, rasgos: 0.32, densidade: 3.4, absorcao: 0.16,
    claro: [0.5, 0.57, 0.61], escuro: [0.24, 0.27, 0.29], fogo: 0.2,
  },
  { // rolos quase pretos, junto às chamas: 1,2 m/s
    z: -5, largura: 60, altura: 26, escala: 16, voltas: [2, 6, 16],
    limites: [-26, 9], topo: 19, rasgos: 0.5, densidade: 5, absorcao: 0.34,
    claro: [0.25, 0.215, 0.185], escuro: [0.06, 0.054, 0.05], fogo: 1,
  },
];

const VERTEX_FUMO = /* glsl */ `
  varying vec2 vMetros;
  varying vec3 vMundo;
  varying vec3 vDireita;
  void main() {
    vMetros = position.xy;
    vDireita = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

const FRAGMENT_FUMO = /* glsl */ `
  ${CEU}
  ${PERSPETIVA_AEREA}
  ${NEVOA}
  ${CHAMA_GLSL}
  ${FUMO_GLSL}
  uniform sampler2D uRuido;
  uniform vec3 uDesloc;     // deformação, rolos grandes e rolos pequenos
  uniform float uEscala;
  uniform vec2 uLimites;    // limites esquerdo e direito da camada
  uniform float uTopo;
  uniform float uRasgos;
  uniform float uDensidade;
  uniform float uAbsorcao;  // quanto o fumo tapa o sol, por unidade de espessura
  uniform vec3 uClaro;
  uniform vec3 uEscuro;
  uniform float uFogo;
  uniform float uBrilho;    // as chamas não dão sempre a mesma luz
  uniform float uAbsorcaoCor;
  uniform float uLinear;
  uniform float uAtmosfera;
  varying vec2 vMetros;
  varying vec3 vMundo;
  varying vec3 vDireita;

  // Extinção relativa por canal (média 1). O azul é o mais absorvido. Por isso,
  // a luz que atravessa muito fumo chega castanha ou alaranjada.
  const vec3 EXTINCAO = vec3(0.6, 1.0, 1.4);

  vec3 emLinear(vec3 c) { return mix(c, c * c, uLinear); }

  // Em x devolve a espessura ótica em p (em metros) e em y o relevo dos rolos.
  // São separados: o ruído suave decide onde há fumo, e os rolos só alteram a
  // luz e as bordas. Com um só ruído, os vincos viravam rachas, como em pedra.
  vec2 espessura(vec2 p) {
    vec2 uv = p * vec2(1.0, 0.85) / uEscala; // os rolos são mais altos do que largos
    vec2 torcer = texture2D(uRuido, uv * 0.45 - vec2(0.0, uDesloc.x)).rb - 0.5;
    vec2 q = uv + torcer * 0.12;
    float corpo = texture2D(uRuido, q * 0.6 + 0.13 - vec2(0.0, uDesloc.y)).b;
    float grande = texture2D(uRuido, q - vec2(0.0, uDesloc.y)).g;
    float pequeno = texture2D(uRuido, q * 2.7 + 0.37 - vec2(0.0, uDesloc.z)).g;
    float relevo = grande * 0.65 + pequeno * 0.35;

    // As bordas são irregulares, e o vento inclina o fumo para a direita.
    float x = p.x - p.y * 0.2 + torcer.x * 14.0;
    float borda = smoothstep(uLimites.x, uLimites.x + 10.0, x)
                * (1.0 - smoothstep(uLimites.y - 9.0, uLimites.y, x));
    float alto = 1.0 - smoothstep(uTopo * 0.35, uTopo, p.y + torcer.y * 16.0);
    // Sem fogo, o fumo levanta do chão, primeiro à direita.
    float forma = borda * alto * levantouEm(p, torcer.y);
    // Com uRasgos maior, há mais aberturas por onde se vê o céu. Junto ao chão,
    // o fumo é mais fechado.
    float cobertura = corpo + 0.3 * relevo + 0.25 * exp(-max(p.y, 0.0) / 5.0);
    // Ao desfazer-se, abre mais rasgos e fica mais fino.
    float rasgos = uRasgos + 0.6 * (1.0 - uFumo.y);
    float ha = smoothstep(rasgos - 0.08, rasgos + 0.42, cobertura - 0.5 * (1.0 - forma));
    return vec2(uDensidade * smoothstep(0.0, 0.8, uFumo.y) * ha * smoothstep(0.0, 0.5, forma), relevo);
  }

  void main() {
    vec2 e = espessura(vMetros);
    float alfa = 1.0 - exp(-e.x);
    if (alfa < 0.004) discard;

    // Segunda amostra, um pouco mais perto do sol. A espessura diz quanto fumo
    // tapa a luz. A diferença de relevo diz se a superfície está virada para o sol.
    vec2 paraSol = normalize(vec2(dot(uDirSol, vDireita), max(uDirSol.y, 0.2)));
    vec2 s = espessura(vMetros + paraSol * uEscala * 0.045);
    float virado = clamp(0.6 + 2.4 * (e.y - s.y), 0.1, 1.4);
    vec3 extincao = mix(vec3(1.0), EXTINCAO, uAbsorcaoCor);
    vec3 sol = virado * exp(-extincao * uAbsorcao * (s.x + 0.5 * e.x));
    // A luz do céu chega de todos os lados, mas entra pouco nos vincos.
    float vinco = smoothstep(0.1, 0.65, e.y);
    vec3 doCeu = exp(-extincao * uAbsorcao * 0.4 * e.x) * mix(0.55, 1.0, vinco);

    // Sem chamas, o fumo fica mais claro.
    vec3 escuro = mix(vec3(0.5, 0.51, 0.52), uEscuro, smoothstep(0.1, 1.0, uFumo.y));
    vec3 claro = mix(vec3(0.72, 0.73, 0.74), uClaro, smoothstep(0.1, 1.0, uFumo.y));
    vec3 tom = emLinear(mix(escuro, claro, smoothstep(0.1, 0.8, e.y)));
    vec3 base = ambiente(vec3(0.0, 1.0, 0.0));
    vec3 cor = tom * (uCorSol * sol + base * doCeu);

    // Luz das chamas: diminui com a altura e também é filtrada pelo fumo.
    float perto = exp(-max(vMetros.y, 0.0) / 2.2) * mix(0.25, 1.0, vinco);
    vec3 laranja = mix(vec3(0.8, 0.3, 0.08), vec3(1.5, 0.3, 0.04), uLinear);
    float fogo = 0.5 * (chamaEm(vMetros.x - 1.5) + chamaEm(vMetros.x + 1.5));
    cor += laranja * uFogo * fogo * uBrilho * perto * exp(-extincao * 0.1 * e.x) * 0.5;

    cor = mix(cor, perspetivaAerea(cor, vMundo), uAtmosfera);
    // A névoa acaba devagar com a altura. Com a transição curta das cenas, a
    // parede de fumo parecia uma serra.
    if (uNevoa > 0.0) cor = comNevoaAte(cor, vMundo, 6.0, 26.0);
    gl_FragColor = vec4(cor, alfa);
  }
`;

// --- Chamas ---
// Duas fitas verticais ao longo da frente do fogo, que segue na diagonal.
const ALTURA_CHAMAS = 3;
const VOLTAS_CHAMAS = [48, 70, 3]; // línguas grandes, línguas pequenas e altura da frente

function criarFitas() {
  const SEGMENTOS = 60;
  const posicoes = [];
  const metros = [];
  const sementes = [];
  const indices = [];
  // A de trás é desenhada primeiro.
  for (const [recuo, semente] of [[-1.1, 0.43], [0, 0]]) {
    const inicio = posicoes.length / 3;
    for (let i = 0; i <= SEGMENTOS; i += 1) {
      const x = LINHA.de + ((LINHA.ate - LINHA.de) * i) / SEGMENTOS;
      const z = frenteDoFogo(x);
      for (const v of [0, 1]) {
        posicoes.push(x, -0.25 + v * ALTURA_CHAMAS, z + recuo);
        metros.push(x, v);
        sementes.push(semente);
      }
      if (i < SEGMENTOS) {
        const a = inicio + i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(metros, 2));
  geo.setAttribute('aSemente', new THREE.Float32BufferAttribute(sementes, 1));
  geo.setIndex(indices);
  return geo;
}

const VERTEX_CHAMAS = /* glsl */ `
  attribute float aSemente;
  varying vec2 vFita;
  varying vec3 vMundo;
  varying float vSemente;
  void main() {
    vFita = uv;
    vSemente = aSemente;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

const FRAGMENT_CHAMAS = /* glsl */ `
  ${CEU}
  ${NEVOA}
  ${CHAMA_GLSL}
  uniform sampler2D uRuido;
  uniform vec3 uDesloc;
  uniform float uLinear;
  varying vec2 vFita;       // x em metros e altura de 0 a 1
  varying vec3 vMundo;
  varying float vSemente;

  void main() {
    float x = vFita.x;
    float v = vFita.y;
    // A frente tem zonas altas, baixas e apagadas, que mudam devagar.
    float zona = texture2D(uRuido, vec2(x / 23.0 + vSemente, uDesloc.z + vSemente)).b;
    float altura = mix(0.26, 0.72, smoothstep(0.2, 0.75, zona))
                 * smoothstep(-21.0, -16.0, x) * (1.0 - smoothstep(11.0, 17.0, x))
                 * chamaEm(x);

    // As línguas sobem. As pequenas são mais rápidas e deformam as grandes.
    float fino = texture2D(uRuido, vec2(x / 2.1 + vSemente, v * 0.5 - uDesloc.y)).r;
    float lingua = texture2D(uRuido,
      vec2(x / 4.2 + vSemente + (fino - 0.5) * 0.16 * v, v * 0.32 - uDesloc.x)).r;
    // Entre as línguas, a chama é baixa. A soma nunca chega ao topo da fita.
    float pontas = smoothstep(0.25, 0.85, lingua * 0.7 + fino * 0.3);
    float calor = altura * mix(0.4, 1.25, pontas) * (0.75 + 0.35 * fino) - v;
    float alfa = smoothstep(0.0, 0.1, calor) * smoothstep(-0.02, 0.04, altura);
    if (alfa < 0.01) discard;

    // Cor por temperatura, vermelho nas pontas, laranja e amarelo junto ao chão.
    vec3 cor = mix(vec3(0.75, 0.06, 0.03), vec3(1.0, 0.3, 0.05), smoothstep(0.02, 0.16, calor));
    cor = mix(cor, vec3(1.0, 0.72, 0.24), smoothstep(0.17, 0.42, calor));
    // Em PBR, a chama é mais forte do que o branco (HDR).
    cor = mix(cor, cor * cor * 3.6, uLinear);
    if (uNevoa > 0.0) cor = comNevoa(cor, vMundo);
    gl_FragColor = vec4(cor, alfa * 0.92);
  }
`;

// As posições são as da cena de Moura: +Z virado para a torre e y = 0 no chão.
export function criarIncendio(grupo) {
  const ruido = texturaDeRuido();
  // Partilhadas pelas três camadas.
  const uAbsorcaoCor = { value: 1 };
  const uBrilho = { value: 1 };
  const uFumo = { value: new THREE.Vector2() };
  // Partilhadas pelo fumo e pelas chamas.
  const frentes = { uEquipa: { value: new THREE.Vector4() }, uAgua: { value: 0 } };

  const camadas = CAMADAS.map((c, i) => {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: VERTEX_FUMO,
      fragmentShader: FRAGMENT_FUMO,
      uniforms: {
        ...uniformsEra,
        uRuido: { value: ruido },
        uDesloc: { value: new THREE.Vector3() },
        uEscala: { value: c.escala },
        uLimites: { value: new THREE.Vector2(...c.limites) },
        uTopo: { value: c.topo },
        uRasgos: { value: c.rasgos },
        uDensidade: { value: c.densidade },
        uAbsorcao: { value: c.absorcao },
        uClaro: { value: new THREE.Vector3(...c.claro) },
        uEscuro: { value: new THREE.Vector3(...c.escuro) },
        uFogo: { value: c.fogo },
        uBrilho,
        uAbsorcaoCor,
        uFumo,
        ...frentes,
      },
    });
    // Começa 3 m abaixo do chão, porque ao longe o terreno desce.
    const geo = new THREE.PlaneGeometry(c.largura, c.altura).translate(0, c.altura / 2 - 3, 0);
    const malha = new THREE.Mesh(geo, material);
    malha.position.z = c.z;
    malha.renderOrder = ORDEM + i;
    grupo.add(malha);
    return { malha, material, voltas: c.voltas };
  });

  const materialChamas = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: VERTEX_CHAMAS,
    fragmentShader: FRAGMENT_CHAMAS,
    uniforms: {
      ...uniformsEra,
      ...frentes,
      uRuido: { value: ruido },
      uDesloc: { value: new THREE.Vector3() },
    },
  });
  const chamas = new THREE.Mesh(criarFitas(), materialChamas);
  chamas.renderOrder = ORDEM + CAMADAS.length;
  grupo.add(chamas);

  const deslocar = (material, fase, voltas) =>
    material.uniforms.uDesloc.value.set(...voltas.map((n) => deslocamentoEm(fase, n)));

  return (fase, segundos, { camadas: numero = CAMADAS.length, absorcaoCor = 1 } = {}) => {
    const { equipa, agua } = frentesEm(segundos);
    frentes.uEquipa.value.set(...equipa);
    frentes.uAgua.value = agua;
    chamas.visible = agua > LINHA.de - APAGAR;
    const { subiu, resta } = fumoEm(segundos);
    uFumo.value.set(subiu, resta);
    camadas.forEach(({ malha, material, voltas }, i) => {
      malha.visible = resta > 0 && i >= CAMADAS.length - numero;
      deslocar(material, fase, voltas);
    });
    deslocar(materialChamas, fase, VOLTAS_CHAMAS);
    uAbsorcaoCor.value = absorcaoCor;
    // Duas ondas com um número inteiro de voltas, para o ciclo fechar.
    uBrilho.value = 1 + 0.12 * ondaEm(fase, 90) + 0.08 * ondaEm(fase, 137);
  };
}
