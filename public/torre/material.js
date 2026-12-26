// O material único do motor de eras.
// Todos os objetos usam este programa. As uniforms de era são partilhadas:
// basta alterar um valor para o mundo inteiro mudar de época.

import * as THREE from 'three';
import { INICIO_NEVOA } from './binoculos.js';
import { REAL_ATE, distanciaReal } from './terreno.js';

// Para lá de REAL_ATE, as alturas do terreno são calculadas para os olhos na
// varanda (terreno.js). Para uns olhos e metros mais abaixo, a altura certa é a
// mesma menos e * (1 - d / distância real). Esta tabela guarda esse fator, de 8
// em 8 m. O vertex shader aplica-o a tudo o que está no mundo.
const PASSO_ENCURTAR = 8;
const FATORES_ENCURTAR = Array.from({ length: 40 }, (_, i) => {
  const d = REAL_ATE + i * PASSO_ENCURTAR;
  return 1 - d / distanciaReal(d);
});

export const uniformsEra = {
  uMalha: { value: 1 },
  uPlanas: { value: 1 },
  uSnap: { value: 0 },
  uGrelha: { value: new THREE.Vector2(160, 120) },
  uAfim: { value: 0 },
  uTexel: { value: 1 },
  uModelo: { value: 0 },
  uLinear: { value: 0 },
  uSombra: { value: 0 },
  uAtmosfera: { value: 0 },
  uDegraus: { value: 0 },
  uVidro: { value: 0 },
  uCoresChao: { value: 0 },
  uNevoa: { value: 0 }, // extinção por metro. Só existe pelos binóculos.
  uChaoDaCena: { value: 0 }, // altura do chão da cena vista pelos binóculos
  uAbaixoDosOlhos: { value: 0 }, // câmara menos olhos na varanda, se for negativo
  uFuturo: { value: 0 }, // névoa do futuro: 0 sem névoa, 1 só névoa
  uCorFuturo: { value: new THREE.Color() }, // em linear e HDR, antes do tone mapping
  uEncurtar: { value: FATORES_ENCURTAR },

  uDirSol: { value: new THREE.Vector3(0, 1, 0) },
  // Direção da luz nos objetos. Só é diferente do sol quando a luz é fixa.
  uDirLuz: { value: new THREE.Vector3(0, 1, 0) },
  uCorSol: { value: new THREE.Color() },
  uCeuAlto: { value: new THREE.Color() },
  uCeuBaixo: { value: new THREE.Color() },
  uCorChao: { value: new THREE.Color() },

  uMapaSombra: { value: null },
  uMatrizSombra: { value: new THREE.Matrix4() },
  uTexelSombra: { value: 1 / 2048 },
};

// Parte comum ao material e ao mapa de sombras. Os dois têm de deformar
// a geometria da mesma forma, senão a sombra não coincide com o objeto.
const POSICAO_NO_MUNDO = /* glsl */ `
  attribute vec3 aGrosso;
  uniform float uMalha;
  uniform float uAbaixoDosOlhos;
  uniform float uEncurtar[40];

  // Com a câmara abaixo dos olhos na varanda, o que está para lá de REAL_ATE
  // desce, para manter os ângulos certos (ver FATORES_ENCURTAR). O centro da
  // torre é a origem do mundo.
  vec4 aosOlhos(vec4 mundo) {
    float k = (length(mundo.xz) - ${REAL_ATE.toFixed(1)}) / ${PASSO_ENCURTAR.toFixed(1)};
    if (k <= 0.0 || uAbaixoDosOlhos == 0.0) return mundo;
    k = min(k, 38.999);
    int i = int(k);
    mundo.y += uAbaixoDosOlhos * mix(uEncurtar[i], uEncurtar[i + 1], k - float(i));
    return mundo;
  }

  #ifdef OSSOS
    attribute float aOsso;           // linha da textura onde está a matriz da peça
    uniform highp sampler2D uOssos;  // uma matriz por linha, em quatro texels
  #endif

  mat4 matrizObjeto() {
    #if defined(OSSOS)
      int linha = int(aOsso + 0.5);
      return modelMatrix * mat4(
        texelFetch(uOssos, ivec2(0, linha), 0), texelFetch(uOssos, ivec2(1, linha), 0),
        texelFetch(uOssos, ivec2(2, linha), 0), texelFetch(uOssos, ivec2(3, linha), 0));
    #elif defined(USE_INSTANCING)
      return modelMatrix * instanceMatrix;
    #else
      return modelMatrix;
    #endif
  }

  // Passagem da malha grossa para a fina. Na malha grossa, vários vértices
  // ficam na mesma posição e os triângulos entre eles desaparecem.
  vec3 posicaoLocal() {
    return mix(position, aGrosso, uMalha);
  }
`;

// O céu também é a luz ambiente e o que se vê refletido nos materiais GGX.
export const CEU = /* glsl */ `
  uniform vec3 uDirSol;
  uniform vec3 uCorSol;
  uniform vec3 uCeuAlto;
  uniform vec3 uCeuBaixo;
  uniform vec3 uCorChao;
  uniform float uDegraus;

  vec3 ceu(vec3 d) {
    vec3 c = mix(uCeuBaixo, uCeuAlto, pow(clamp(d.y, 0.0, 1.0), 0.5));
    float halo = pow(max(dot(d, uDirSol), 0.0), 24.0);
    return c + uCorSol * halo * 0.12;
  }

  vec3 ambiente(vec3 n) {
    vec3 medio = mix(uCeuBaixo, uCeuAlto, 0.5);
    vec3 c = mix(uCorChao, medio, n.y * 0.5 + 0.5);
    // Na pixel art, o azul do céu não tinge as sombras: ficam quase neutras.
    return mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), uDegraus * 0.85);
  }
`;

// Névoa do futuro: no fim, tudo passa para uma única cor. O que está
// longe desaparece primeiro. Com uFuturo a 1, todos os píxeis têm exatamente
// uCorFuturo, e main.js pode deixar de desenhar o cenário sem se notar.
// "longe" vai de 0, junto à câmara, a 1, no infinito.
export const FUTURO = /* glsl */ `
  uniform float uFuturo;
  uniform vec3 uCorFuturo;

  vec3 noFuturo(vec3 cor, float longe) {
    float f = clamp(uFuturo * (1.0 + 1.5 * longe), 0.0, 1.0);
    return mix(cor, uCorFuturo, f * f * (3.0 - 2.0 * f));
  }

  float longeDe(vec3 ponto) {
    return 1.0 - exp(-length(cameraPosition - ponto) / 40.0);
  }
`;

// Perspetiva aérea: Beer-Lambert com um meio homogéneo. Precisa de CEU.
export const PERSPETIVA_AEREA = /* glsl */ `
  vec3 perspetivaAerea(vec3 cor, vec3 ponto) {
    float dist = length(cameraPosition - ponto);
    vec3 transmitancia = exp(-vec3(0.0030, 0.0038, 0.0052) * dist);
    vec3 dir = normalize(ponto - cameraPosition);
    vec3 espalhada = ceu(normalize(vec3(dir.x, max(dir.y, 0.02), dir.z)));
    return cor * transmitancia + espalhada * (1.0 - transmitancia);
  }
`;

// Névoa baixa dos binóculos, também com Beer-Lambert. Cada ponto desvanece-se
// para a cor do céu que tem por trás. Assim, um edifício acima do horizonte
// desaparece sem deixar silhueta. Acima das cenas, a névoa acaba, e por isso
// vê-se o topo da coluna de fumo. Precisa de CEU.
export const NEVOA = /* glsl */ `
  uniform float uNevoa;
  uniform float uChaoDaCena;

  // A névoa vai desaparecendo entre as alturas "de" e "ate", em metros acima do chão.
  vec3 comNevoaAte(vec3 cor, vec3 ponto, float de, float ate) {
    float dist = max(length(cameraPosition - ponto) - ${INICIO_NEVOA.toFixed(1)}, 0.0);
    // Os edifícios e o helicóptero vão até cerca de 11 m acima do chão da cena.
    float baixa = 1.0 - smoothstep(de, ate, ponto.y - uChaoDaCena);
    vec3 dir = normalize(ponto - cameraPosition);
    vec3 fundo = ceu(normalize(vec3(dir.x, max(dir.y, 0.02), dir.z)));
    return mix(fundo, cor, exp(-uNevoa * baixa * dist));
  }

  vec3 comNevoa(vec3 cor, vec3 ponto) {
    return comNevoaAte(cor, ponto, 9.0, 18.0);
  }
`;

const VERTEX = /* glsl */ `
  ${POSICAO_NO_MUNDO}
  uniform float uSnap;
  uniform vec2 uGrelha;
  uniform vec2 uEscalaUv;
  uniform vec3 uDirLuz;

  varying vec3 vMundo;
  varying vec3 vNormalMundo;
  varying vec2 vUvPersp;
  varying vec3 vUvAfim;
  varying float vGouraud;
  #ifdef CORES
    attribute vec3 aCor;
    varying vec3 vCor;
  #endif

  void main() {
    #ifdef CORES
      vCor = aCor;
    #endif
    mat4 m = matrizObjeto();
    vec4 mundo = aosOlhos(m * vec4(posicaoLocal(), 1.0));
    vMundo = mundo.xyz;

    // Para as normais, a matriz certa é a inversa transposta. Com escalas
    // diferentes em cada eixo (as copas das árvores), a matriz normal falha.
    vNormalMundo = normalize(transpose(inverse(mat3(m))) * normal);

    // Gouraud: a luz é calculada aqui, por vértice, e depois interpolada.
    vGouraud = max(dot(vNormalMundo, uDirLuz), 0.0);

    vec4 clip = projectionMatrix * viewMatrix * mundo;

    // Vertex snapping: 1) dividir por w para chegar a NDC; 2) arredondar à
    // grelha de píxeis; 3) multiplicar por w, porque a GPU volta a dividir.
    if (uSnap > 0.0 && clip.w > 0.0) {
      vec2 ndc = clip.xy / clip.w;
      vec2 preso = floor(ndc * uGrelha * 0.5 + 0.5) / (uGrelha * 0.5);
      clip.xy = mix(ndc, preso, uSnap) * clip.w;
    }
    #ifdef PERTO
      // Projeção em z só para os binóculos, entre 1 cm e 1,5 m. A da cena corta
      // tudo a menos de 5 cm. O resultado vai de -1 a 0,8, e a cena começa
      // depois disso (os objetos estão a mais de 0,9 m, ou seja, acima de 0,88).
      const float N = 0.01;
      const float F = 1.5;
      float z = ((F + N) * clip.w - 2.0 * F * N) / (F - N);
      clip.z = 0.9 * z - 0.1 * clip.w;
    #endif
    gl_Position = clip;

    // UV afim: a GPU corrige a perspetiva em todas as varyings. Ao passar
    // uv*w e w, e dividir no fragment shader, essa correção é anulada e as
    // UV ficam interpoladas em linha reta no ecrã.
    vec2 uvFinal = uv * uEscalaUv;
    vUvPersp = uvFinal;
    vUvAfim = vec3(uvFinal * clip.w, clip.w);
  }
`;

const FRAGMENT = /* glsl */ `
  ${CEU}
  ${PERSPETIVA_AEREA}
  ${NEVOA}
  ${FUTURO}
  uniform vec3 uDirLuz;
  uniform float uPlanas;
  uniform float uAfim;
  uniform float uTexel;
  uniform float uModelo;
  uniform float uLinear;
  uniform float uSombra;
  uniform float uAtmosfera;

  uniform vec3 uCor;        // em sRGB, como num seletor de cores
  uniform float uRugosidade;
  uniform float uMetal;
  uniform float uContraste;
  uniform float uRelevo;
  uniform sampler2D uDetalhe;
  uniform sampler2D uMapaCor;
  uniform float uUsaMapa;
  uniform float uEmissao;
  #ifdef PERTO
    uniform float uLuz;
  #endif
  #ifdef PERSONAGEM
    uniform float uPresenca;
  #endif

  uniform sampler2DShadow uMapaSombra;
  uniform mat4 uMatrizSombra;
  uniform float uTexelSombra;

  varying vec3 vMundo;
  varying vec3 vNormalMundo;
  varying vec2 vUvPersp;
  varying vec3 vUvAfim;
  varying float vGouraud;
  #ifdef CORES
    uniform float uCoresChao;
    varying vec3 vCor;
  #endif

  const float PI = 3.14159265359;

  vec3 paraLinear(vec3 c) {
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }

  // Shadow map com PCF. Num sampler2DShadow, cada leitura compara a profundidade
  // em 4 texels e interpola os resultados. Com 4 leituras, o contorno fica suave.
  float visibilidadeSol(vec3 n) {
    vec4 s = uMatrizSombra * vec4(vMundo + n * 0.06, 1.0);
    vec3 q = s.xyz / s.w * 0.5 + 0.5;
    if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
    float z = q.z - 0.0006; // margem contra a auto-sombra ("shadow acne")
    float e = 0.75 * uTexelSombra;
    float soma = textureLod(uMapaSombra, vec3(q.xy + vec2(-e, -e), z), 0.0)
               + textureLod(uMapaSombra, vec3(q.xy + vec2( e, -e), z), 0.0)
               + textureLod(uMapaSombra, vec3(q.xy + vec2(-e,  e), z), 0.0)
               + textureLod(uMapaSombra, vec3(q.xy + vec2( e,  e), z), 0.0);
    // Junto ao limite do mapa, a sombra desaparece aos poucos em vez de ser cortada.
    vec2 b = abs(q.xy * 2.0 - 1.0);
    return mix(soma * 0.25, 1.0, smoothstep(0.85, 1.0, max(b.x, b.y)));
  }

  // Bump mapping a partir das derivadas no ecrã (método de Mikkelsen, 2010).
  vec3 aplicarRelevo(vec3 n, vec2 uv, float forca) {
    vec3 dpx = dFdx(vMundo);
    vec3 dpy = dFdy(vMundo);
    float h = texture2D(uDetalhe, uv).r;
    float dhx = (texture2D(uDetalhe, uv + dFdx(uv)).r - h) * forca;
    float dhy = (texture2D(uDetalhe, uv + dFdy(uv)).r - h) * forca;
    vec3 r1 = cross(dpy, n);
    vec3 r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
    return normalize(abs(det) * n - grad + n * 1e-7);
  }

  // --- GGX / Cook-Torrance ---
  float distribuicaoGGX(float nh, float a) {
    float a2 = a * a;
    float d = nh * nh * (a2 - 1.0) + 1.0;
    return a2 / (PI * d * d);
  }

  // Smith com correlação de alturas. Já inclui o divisor 4 (n.l)(n.v).
  float visibilidadeSmith(float nl, float nv, float a) {
    float a2 = a * a;
    float gv = nl * sqrt(nv * nv * (1.0 - a2) + a2);
    float gl = nv * sqrt(nl * nl * (1.0 - a2) + a2);
    return 0.5 / max(gv + gl, 1e-5);
  }

  vec3 fresnelSchlick(float vh, vec3 f0) {
    return f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  }

  // Aproximação analítica do termo especular do ambiente (Karis, 2014).
  vec3 especularAmbiente(vec3 f0, float rug, float nv) {
    vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
    vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r = rug * c0 + c1;
    float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
    vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
    return f0 * ab.x + ab.y;
  }

  void main() {
    #ifdef PERSONAGEM
      // Aparece e desaparece píxel a píxel, num padrão 2 x 2, como a criança da
      // abertura (sprites.js), e não com transparência.
      ivec2 celula = ivec2(gl_FragCoord.xy) & 1;
      if ((float(celula.x * 2 + (celula.x ^ celula.y)) + 0.5) / 4.0 > uPresenca) discard;
    #endif

    // --- UV e textura ---
    vec2 uvAfim = vUvAfim.xy / vUvAfim.z;
    vec2 uv = mix(vUvPersp, uvAfim, uAfim);
    float filtrada = texture2D(uDetalhe, uv).r;
    // A textura tem 256 texels. O nível 3 dos mipmaps tem 32, e lê-se
    // o centro de cada texel, sem filtragem.
    float crua = textureLod(uDetalhe, (floor(uv * 32.0) + 0.5) / 32.0, 3.0).r;
    float detalhe = mix(filtrada, crua, uTexel);

    vec3 base = uCor;
    #ifdef CORES
      // vCor é a diferença para 1. Onde a cor não muda, interpolam-se zeros,
      // e o resultado é exato. Com uns, podia dar 0,9999999.
      base *= 1.0 + vCor * uCoresChao;
    #endif
    if (uUsaMapa > 0.5) {
      // Nas eras sem filtragem, uma textura de cor usa uma grelha de 128 texels.
      vec3 mapaFiltrado = texture2D(uMapaCor, uv).rgb;
      vec3 mapaCru = textureLod(uMapaCor, (floor(uv * 128.0) + 0.5) / 128.0, 0.0).rgb;
      base *= mix(mapaFiltrado, mapaCru, uTexel);
    }
    vec3 albedo = base * (1.0 + (detalhe - 0.5) * uContraste);
    albedo = clamp(albedo, 0.0, 1.0);
    albedo = mix(albedo, paraLinear(albedo), uLinear);

    // --- Normais ---
    vec3 V = normalize(cameraPosition - vMundo);
    vec3 suave = normalize(vNormalMundo);
    vec3 plana = normalize(cross(dFdx(vMundo), dFdy(vMundo)));
    vec3 N = normalize(mix(suave, plana, uPlanas));

    // Pesos dos três modelos de luz (a soma é sempre 1).
    float pGouraud = clamp(1.0 - uModelo, 0.0, 1.0);
    float pGGX = clamp(uModelo - 1.0, 0.0, 1.0);
    float pPhong = 1.0 - pGouraud - pGGX;

    vec3 Ngeo = N;
    #ifndef LISO
      if (pGGX > 0.0) N = aplicarRelevo(N, uv, uRelevo * pGGX);
    #endif

    vec3 L = uDirLuz;
    vec3 H = normalize(L + V);
    float nl = max(dot(N, L), 0.0);
    float nv = max(dot(N, V), 1e-3);
    float nh = max(dot(N, H), 0.0);
    float vh = max(dot(V, H), 0.0);

    float visivel = 1.0;
    if (uSombra > 0.0) visivel = mix(1.0, visibilidadeSol(Ngeo), uSombra);

    vec3 cor = vec3(0.0);

    if (pGouraud > 0.0) {
      // Com faces planas, a luz é a da face e não a do vértice.
      float luz = mix(vGouraud, max(dot(plana, L), 0.0), uPlanas);
      // Na pixel art, cada cor tem poucos tons: a luz é arredondada a 4 níveis.
      luz = mix(luz, floor(luz * 3.0 + 0.5) / 3.0, uDegraus);
      cor += pGouraud * albedo * (luz * uCorSol * visivel + ambiente(suave));
    }

    if (pPhong > 0.0) {
      // Brilho branco e exagerado: o aspeto "plástico" dos anos 2000.
      // Os materiais ásperos brilham menos, para o mapa continuar legível.
      float brilho = pow(nh, 48.0) * 0.6 * (1.0 - uRugosidade * 0.9) * step(1e-4, nl);
      vec3 direta = (albedo * nl + vec3(brilho)) * uCorSol * visivel;
      cor += pPhong * (direta + albedo * ambiente(N));
    }

    if (pGGX > 0.0) {
      float a = max(uRugosidade * uRugosidade, 0.002);
      vec3 f0 = mix(vec3(0.04), albedo, uMetal);
      vec3 difusa = albedo * (1.0 - uMetal);

      vec3 F = fresnelSchlick(vh, f0);
      vec3 espec = F * distribuicaoGGX(nh, a) * visibilidadeSmith(nl, nv, a);
      // uCorSol já inclui o fator PI, para que a parte difusa tenha
      // o mesmo brilho nos três modelos. Por isso, o especular leva PI.
      vec3 direta = ((1.0 - F) * difusa + espec * PI) * nl * uCorSol * visivel;

      vec3 R = reflect(-V, N);
      vec3 reflexo = R.y > 0.0 ? ceu(R) : mix(ceu(vec3(R.x, 0.0, R.z)), uCorChao, min(-R.y * 4.0, 1.0));
      reflexo = mix(reflexo, ambiente(R), uRugosidade);
      vec3 indireta = difusa * ambiente(N) + reflexo * especularAmbiente(f0, uRugosidade, nv);

      cor += pGGX * (direta + indireta);
    }

    cor += albedo * uEmissao;

    if (uAtmosfera > 0.0) cor = mix(cor, perspetivaAerea(cor, vMundo), uAtmosfera);
    if (uNevoa > 0.0) cor = comNevoa(cor, vMundo);

    #if defined(CHAO_DO_FUTURO)
      // Um disco aos pés da personagem, sem cor própria: multiplica o que está
      // por trás (a névoa), mais escuro onde há sombra, e desvanece-se para a
      // borda. Fora da sombra, multiplica por 1 e não se vê.
      float borda = 1.0 - smoothstep(0.4, 1.0, length(vUvPersp - 0.5) * 2.0);
      cor = vec3(1.0 - 0.45 * borda * (1.0 - visivel));
    #elif !defined(PERSONAGEM)
      if (uFuturo > 0.0) cor = noFuturo(cor, longeDe(vMundo));
    #endif

    #ifdef PERTO
      cor *= uLuz;
    #endif

    gl_FragColor = vec4(cor, 1.0);
  }
`;

// Textura usada nos materiais sem mapa de cor. Um sampler tem de ter sempre
// uma textura válida ligada, mesmo quando o shader não a usa.
const BRANCO = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BRANCO.needsUpdate = true;

export function criarMaterial({
  cor,
  detalhe,
  rugosidade = 0.8,
  metal = 0,
  contraste = 0.5,
  relevo = 0.02,
  escalaUv = [1, 1],
  mapa = null,
  emissao = 0,
  perto = null, // só nos binóculos: a uniform partilhada com a luz que recebem
  liso = false, // só ao longe: sem o relevo da textura, que ali é menor do que um píxel
  cores = false, // só no terreno: a geometria tem de ter o atributo aCor
  ossos = null, // só na equipa de Moura: textura com a matriz de cada peça
  personagem = null, // só na personagem do final: a uniform da presença (0 a 1)
  chaoDoFuturo = false, // só no disco da sombra na névoa
}) {
  return new THREE.ShaderMaterial({
    // O disco do final multiplica a cor que já lá está: destino × origem.
    ...(chaoDoFuturo && {
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
    }),
    defines: {
      ...(perto && { PERTO: '' }), ...(ossos && { OSSOS: '' }), ...(cores && { CORES: '' }), ...(liso && { LISO: '' }),
      ...(personagem && { PERSONAGEM: '' }), ...(chaoDoFuturo && { CHAO_DO_FUTURO: '' }),
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...uniformsEra, // partilhadas por referência, não são cópias
      // setStyle com LinearSRGBColorSpace mantém o valor sRGB sem o converter:
      // a conversão é feita no shader, conforme uLinear.
      uCor: { value: new THREE.Color().setStyle(cor, THREE.LinearSRGBColorSpace) },
      uDetalhe: { value: detalhe },
      uRugosidade: { value: rugosidade },
      uMetal: { value: metal },
      uContraste: { value: contraste },
      uRelevo: { value: relevo },
      uEscalaUv: { value: new THREE.Vector2(...escalaUv) },
      uMapaCor: { value: mapa ?? BRANCO },
      uUsaMapa: { value: mapa ? 1 : 0 },
      uEmissao: { value: emissao },
      ...(perto && { uLuz: perto }),
      ...(ossos && { uOssos: { value: ossos } }),
      ...(personagem && { uPresenca: personagem }),
    },
  });
}

// Vidro da cúpula. Nas eras antigas é opaco, porque misturar cores era caro
// ou impossível. Depois fica transparente, e o efeito de Fresnel torna-o mais
// refletor quando é visto de lado.
export function criarMaterialVidro() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: uniformsEra,
    vertexShader: /* glsl */ `
      varying vec3 vMundo;
      varying vec3 vNormalMundo;
      void main() {
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vMundo = mundo.xyz;
        vNormalMundo = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }
    `,
    fragmentShader: /* glsl */ `
      ${CEU}
      ${FUTURO}
      uniform vec3 uDirLuz;
      uniform float uVidro;
      uniform float uLinear;
      varying vec3 vMundo;
      varying vec3 vNormalMundo;
      void main() {
        vec3 V = normalize(cameraPosition - vMundo);
        vec3 N = normalize(vNormalMundo) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 tinta = vec3(0.24, 0.33, 0.38);
        tinta = mix(tinta, tinta * tinta, uLinear); // sRGB para linear, aproximado
        vec3 opaco = tinta * (max(dot(N, uDirLuz), 0.0) * uCorSol + ambiente(N));
        float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 cor = mix(opaco, ceu(vec3(R.x, abs(R.y), R.z)), uVidro);
        if (uFuturo > 0.0) cor = noFuturo(cor, longeDe(vMundo));
        gl_FragColor = vec4(cor, mix(1.0, fresnel, uVidro));
      }
    `,
  });
}

// O ruído do fumo repete-se na vertical ao fim destas unidades. A coluna tem 8,
// por isso a repetição não se vê. Também tem de dar um número inteiro depois de
// multiplicado por 0,9, a escala do ruído que deforma o fumo.
export const PERIODO_FUMO = 20;

// Coluna de fumo, desenhada num retângulo. A espessura ótica (tau) vem de
// ruído fractal, e a opacidade segue a lei de Beer-Lambert: 1 - exp(-tau).
// "uFase" vem do relógio e vai de 0 a PERIODO_FUMO. Como o ruído se repete nesse
// intervalo, o último instante do ciclo liga ao primeiro.
export function criarMaterialFumo({ tom = 0.8, densidade = 3 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...uniformsEra,
      uFase: { value: 0 },
      uTom: { value: tom },
      uDensidade: { value: densidade },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vMundo;
      varying vec3 vDireita;
      void main() {
        vUv = uv;
        vDireita = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vMundo = mundo.xyz;
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }
    `,
    fragmentShader: /* glsl */ `
      ${CEU}
      ${PERSPETIVA_AEREA}
      ${NEVOA}
      const float PERIODO = ${PERIODO_FUMO.toFixed(1)};
      uniform float uFase;
      uniform float uTom;
      uniform float uDensidade;
      uniform float uLinear;
      uniform float uAtmosfera;
      varying vec2 vUv;
      varying vec3 vMundo;
      varying vec3 vDireita;

      float acaso(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      // Ruído que se repete em y ao fim de "periodo", que tem de ser inteiro.
      float ruido(vec2 p, float periodo) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float y0 = mod(i.y, periodo);
        float y1 = mod(i.y + 1.0, periodo);
        return mix(mix(acaso(vec2(i.x, y0)), acaso(vec2(i.x + 1.0, y0)), f.x),
                   mix(acaso(vec2(i.x, y1)), acaso(vec2(i.x + 1.0, y1)), f.x), f.y);
      }
      float fractal(vec2 p) {
        float soma = 0.0;
        float peso = 0.5;
        float periodo = PERIODO;
        for (int i = 0; i < 5; i++) {
          soma += peso * ruido(p, periodo);
          // Em y, a escala é exatamente 2, para o período continuar inteiro.
          p = p * vec2(2.03, 2.0) + 17.1;
          periodo *= 2.0;
          peso *= 0.5;
        }
        return soma;
      }

      // Espessura ótica. x vai de -1 a 1 e y de 0 (chão) a 1 (topo).
      float espessura(vec2 p) {
        float largura = mix(0.06, 0.52, pow(clamp(p.y, 0.0, 1.0), 0.8));
        float centro = 0.3 * p.y * p.y; // o vento inclina a coluna
        // As voltas do fumo: um ruído desloca as coordenadas do outro.
        vec2 q = vec2(p.x * 4.5, p.y * 8.0 - uFase);
        float periodo = floor(PERIODO * 0.9 + 0.5);
        q += 1.3 * vec2(ruido(q * 0.9 + 3.1, periodo), ruido(q * 0.9 + 8.7, periodo));
        float lado = (p.x - centro) / largura;
        float forma = exp(-lado * lado * 1.6) * smoothstep(0.35, 0.8, fractal(q) + 0.22 * (1.0 - abs(lado)));
        float alto = 1.0 - smoothstep(0.55, 1.0, p.y);
        // Com a mesma quantidade de fumo, uma coluna mais larga é menos densa.
        return uDensidade * forma * alto * mix(1.0, 0.5, p.y);
      }

      void main() {
        vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
        float tau = espessura(p);
        float alfa = (1.0 - exp(-tau)) * (1.0 - smoothstep(0.85, 1.0, abs(p.x)));
        if (alfa < 0.004) discard;
        // Sombra do próprio fumo: mede-se a espessura um pouco mais perto do sol.
        vec2 paraSol = vec2(dot(uDirSol, vDireita), uDirSol.y);
        float luz = exp(-0.45 * espessura(p + paraSol * vec2(0.12, 0.045)));
        vec3 tom = vec3(mix(uTom, uTom * uTom, uLinear));
        // Ambiente neutro: com o azul do céu, o fumo claro confundia-se com ele.
        vec3 base = ambiente(vec3(0.0, 1.0, 0.0));
        base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))), 0.7);
        vec3 cor = tom * (uCorSol * luz * 0.8 + base * 0.7);
        cor = mix(cor, perspetivaAerea(cor, vMundo), uAtmosfera);
        if (uNevoa > 0.0) cor = comNevoa(cor, vMundo);
        gl_FragColor = vec4(cor, alfa);
      }
    `,
  });
}

export function criarMaterialCeu() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: uniformsEra,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // Só a rotação da câmara: o céu está sempre infinitamente longe.
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww; // profundidade máxima
      }
    `,
    fragmentShader: /* glsl */ `
      ${CEU}
      ${FUTURO}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = ceu(d);
        float disco = smoothstep(0.9994, 0.9997, dot(d, uDirSol));
        gl_FragColor = vec4(noFuturo(c + uCorSol * disco * 8.0, 1.0), 1.0);
      }
    `,
  });
}

// Só interessa a profundidade, por isso o fragment shader não faz nada.
export function criarMaterialSombra() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMalha: uniformsEra.uMalha,
      uAbaixoDosOlhos: uniformsEra.uAbaixoDosOlhos,
      uEncurtar: uniformsEra.uEncurtar,
    },
    vertexShader: /* glsl */ `
      ${POSICAO_NO_MUNDO}
      void main() {
        gl_Position = projectionMatrix * viewMatrix * aosOlhos(matrizObjeto() * vec4(posicaoLocal(), 1.0));
      }
    `,
    fragmentShader: /* glsl */ `
      void main() { gl_FragColor = vec4(1.0); }
    `,
    side: THREE.DoubleSide,
  });
}
