// Pós-processamento: transforma a imagem HDR na imagem final de cada era.
// A ordem das operações é importante:
//   1. ler o píxel interno, sem filtragem
//   2. tone mapping
//   3. conversão para sRGB
//   4. quantização, dithering e paleta (no espaço em que os olhos comparam as cores)

import * as THREE from 'three';

// Paleta original em tons de âmbar, do escuro para o claro.
const PALETA = ['#1d1630', '#7a3b46', '#dd8a3e', '#ffe7a3'];

// Tons de fósforo do microcomputador, do escuro para o claro.
const FOSFORO = ['#160d07', '#6e3d12', '#cf8224', '#ffd083'];

// Parte comum: lê um píxel interno e aplica tone mapping e sRGB.
const LEITURA = /* glsl */ `
  uniform sampler2D uImagem;
  uniform vec2 uResInterna;
  uniform float uLinear;
  uniform float uToneMap;
  uniform float uExposicao;

  // Matriz de Bayer 4x4, com valores entre 0 e 1 (exclusive).
  float bayer(ivec2 p) {
    int x = p.x & 3;
    int y = p.y & 3;
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(m[y * 4 + x]) + 0.5) / 16.0;
  }

  // Aproximação da curva ACES (Narkowicz, 2015).
  vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  vec3 paraSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  // texelFetch lê um único píxel, sem interpolar.
  vec3 lerCor(ivec2 celula) {
    vec3 hdr = max(texelFetch(uImagem, celula, 0).rgb, 0.0);
    vec3 c = mix(clamp(hdr, 0.0, 1.0), aces(hdr * uExposicao), uToneMap);
    return mix(c, paraSRGB(c), uLinear);
  }

  float luminancia(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }
`;

// Memória de atributos: cada píxel desta textura guarda os dois tons de um
// bloco de 8 x 8 (0 a 3, divididos por 3). Nos microcomputadores da época,
// isto poupava memória. O preço é as cores contaminarem o bloco inteiro.
// Com um passo à parte, as 64 leituras fazem-se uma vez por bloco e não uma
// vez por píxel do ecrã.
const FRAGMENT_ATRIBUTOS = /* glsl */ `
  ${LEITURA}

  void main() {
    ivec2 origem = ivec2(gl_FragCoord.xy) * 8;
    ivec2 limite = ivec2(uResInterna) - 1;
    float valores[64];
    float media = 0.0;
    for (int i = 0; i < 64; i++) {
      ivec2 p = min(origem + ivec2(i & 7, i >> 3), limite);
      valores[i] = luminancia(lerCor(p));
      media += valores[i] / 64.0;
    }
    // Um tom para os píxeis abaixo da média e outro para os restantes.
    float escuro = 0.0, claro = 0.0, nEscuro = 0.0;
    for (int i = 0; i < 64; i++) {
      if (valores[i] < media) { escuro += valores[i]; nEscuro += 1.0; }
      else claro += valores[i];
    }
    escuro = nEscuro > 0.0 ? escuro / nEscuro : media;
    claro = nEscuro < 64.0 ? claro / (64.0 - nEscuro) : media;
    float a = floor(escuro * 3.0 + 0.5);
    float b = floor(claro * 3.0 + 0.5);
    // Num bloco quase uniforme, usa os dois tons vizinhos, para haver dithering.
    if (a == b) {
      a = clamp(floor(media * 3.0), 0.0, 2.0);
      b = a + 1.0;
    }
    gl_FragColor = vec4(a / 3.0, b / 3.0, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${LEITURA}
  uniform float uNiveis;
  uniform float uDither;
  uniform float uPaleta;
  uniform float uAtributos;
  uniform sampler2D uTonsDoBloco;
  uniform vec3 uCores[4];
  uniform vec3 uFosforo[4];
  uniform vec4 uBinoculos; // centro (x, y), raio e metade da distância entre os círculos, em píxeis
  uniform float uNegro;    // a galeria dos projetos: a paisagem apaga-se (galeria.js)
  uniform float uAparecer; // fim do arranque: fração dos blocos 8 x 8 já visíveis
  // Distorção de calor atrás das tubeiras do Alpha Jet. Em píxeis do
  // ecrã: as duas tubeiras, o rastro (direção e comprimento do cone) e o tamanho
  // do ecrã. As fases das ondas vêm do relógio, com voltas inteiras por ciclo.
  uniform float uCalor;
  uniform vec4 uTubeiras;
  uniform vec2 uRastro;
  uniform vec2 uTela;
  uniform vec3 uOndasCalor;

  // Quanto se desloca a leitura num píxel, em píxeis. Dentro de um cone atrás de
  // cada tubeira, uma soma de ondas que correm para trás, com o ar quente.
  vec2 desvioDoCalor(vec2 px) {
    float comprimento = length(uRastro);
    if (comprimento < 2.0) return vec2(0.0);
    vec2 d = uRastro / comprimento;
    vec2 n = vec2(-d.y, d.x);
    vec3 t = 6.2831853 * uOndasCalor;
    vec2 total = vec2(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 rel = px - (i == 0 ? uTubeiras.xy : uTubeiras.zw);
      float a = dot(rel, d) / comprimento;
      float b = dot(rel, n) / comprimento;
      float largura = 0.03 + 0.2 * max(a, 0.0);
      float peso = smoothstep(-0.02, 0.08, a) * (1.0 - smoothstep(0.5, 1.0, a))
        * (1.0 - smoothstep(0.4 * largura, largura, abs(b)));
      if (peso <= 0.0) continue;
      float o1 = sin(a * 40.0 - t.x + b * 23.0);
      float o2 = sin(a * 57.0 - t.y - b * 31.0);
      float o3 = sin(a * 29.0 - t.z + b * 47.0);
      total += peso * vec2(o1 + 0.6 * o3, o2 + 0.5 * o1);
    }
    return total * uCalor * comprimento * 0.006;
  }

  // Um valor fixo entre 0 e 1 (exclusive) por bloco, para os blocos aparecerem por uma ordem ao acaso.
  float acasoDoBloco(ivec2 b) {
    return fract(sin(dot(vec2(b), vec2(12.9898, 78.233))) * 43758.5453);
  }

  varying vec2 vUv;

  void main() {
    // Binóculos: tudo o que fica fora dos dois círculos é preto.
    float lente = 1.0;
    if (uBinoculos.z >= 0.0) {
      vec2 q = gl_FragCoord.xy - uBinoculos.xy;
      float d = length(vec2(abs(q.x) - uBinoculos.w, q.y)) / max(uBinoculos.z, 1.0);
      lente = (1.0 - smoothstep(0.985, 1.0, d)) * mix(1.0, 0.45, smoothstep(0.7, 1.0, d));
      if (lente <= 0.0 || uBinoculos.z < 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }
    }

    // O ar quente desloca a leitura. Sem calor, este ramo nem corre.
    vec2 uv = vUv;
    if (uCalor > 0.0) uv = clamp(uv + desvioDoCalor(gl_FragCoord.xy) / uTela, 0.0, 1.0);
    // O "min" evita sair da imagem.
    ivec2 celula = ivec2(min(floor(uv * uResInterna), uResInterna - 1.0));
    vec3 c = lerCor(celula);
    float limiar = bayer(celula);

    // Paleta: escolhe uma das 4 cores a partir da luminância.
    float luma = luminancia(c);
    float indice = floor(clamp(luma * 3.0 + 0.5 + (limiar - 0.5) * uDither, 0.0, 3.0));
    vec3 daPaleta = uCores[int(indice)];

    // Níveis por canal.
    float n = uNiveis - 1.0;
    vec3 quantizada = floor(c * n + 0.5 + (limiar - 0.5) * uDither) / n;
    quantizada = clamp(quantizada, 0.0, 1.0);

    // Cada célula ou usa a paleta ou não usa, nunca se misturam as duas cores.
    // Assim, a saída dos 8 bits dissolve-se píxel a píxel, e não num "fade".
    vec3 saida = limiar < uPaleta ? daPaleta : quantizada;

    // Microcomputador: 1 bit por píxel escolhe um dos dois tons do bloco.
    // A consola substitui-o bloco a bloco, e não píxel a píxel.
    ivec2 bloco = celula / 8;
    if (uAtributos > 0.0 && bayer(bloco) < uAtributos) {
      vec2 tons = floor(texelFetch(uTonsDoBloco, bloco, 0).rg * 3.0 + 0.5);
      float posicao = (luma * 3.0 - tons.x) / max(tons.y - tons.x, 1.0);
      float bit = step(0.5, posicao + (limiar - 0.5) * uDither);
      saida = uFosforo[int(mix(tons.x, tons.y, bit))];
    }
    // Fim do arranque: cada bloco aparece quando uAparecer passa o seu valor.
    // Com 1, este ramo nem corre, e a imagem é exatamente a de sempre.
    if (uAparecer < 1.0 && acasoDoBloco(bloco) >= uAparecer) saida = vec3(0.0);
    gl_FragColor = vec4(saida * lente * (1.0 - uNegro), 1.0);
  }
`;

// Guarda o valor sRGB sem conversão, porque a paleta já é a cor final.
const corSRGB = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);

export class PosProcessamento {
  constructor(renderer) {
    this.renderer = renderer;
    this.largura = 1;
    this.altura = 1;

    // Dois alvos do tamanho do ecrã. As eras antigas usam só um canto do
    // primeiro mudar a resolução interna não obriga a criar texturas novas.
    this.simples = this.#criarAlvo(0);
    // Com MSAA, só para a resolução nativa.
    const pedido = new URLSearchParams(location.search).get('msaa');
    this.msaaNoEndereco = ['0', '2', '4'].includes(pedido);
    this.amostras = this.msaaNoEndereco ? Number(pedido) : 4;
    this.suave = this.#criarAlvo(this.amostras);

    // Com 120 linhas bastam 15 blocos na vertical. A margem chega para ecrãs largos.
    this.blocos = new THREE.WebGLRenderTarget(128, 64, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });

    this.uniforms = {
      uImagem: { value: null },
      uResInterna: { value: new THREE.Vector2(1, 1) },
      uNiveis: { value: 256 },
      uDither: { value: 1 },
      uPaleta: { value: 0 },
      uAtributos: { value: 0 },
      uTonsDoBloco: { value: this.blocos.texture },
      uLinear: { value: 1 },
      uToneMap: { value: 1 },
      uExposicao: { value: 0.48 },
      uCores: { value: PALETA.map(corSRGB) },
      uFosforo: { value: FOSFORO.map(corSRGB) },
      uBinoculos: { value: new THREE.Vector4(0, 0, -1, 0) }, // raio negativo = sem binóculos
      uNegro: { value: 0 },
      uAparecer: { value: 1 },
      uCalor: { value: 0 },
      uTubeiras: { value: new THREE.Vector4() },
      uRastro: { value: new THREE.Vector2() },
      uTela: { value: new THREE.Vector2(1, 1) },
      uOndasCalor: { value: new THREE.Vector3() },
    };

    // Um único triângulo que cobre o ecrã todo.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = position.xy * 0.5 + 0.5;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    this.material = material;
    this.materialAtributos = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: material.vertexShader,
      fragmentShader: FRAGMENT_ATRIBUTOS,
      depthTest: false,
      depthWrite: false,
    });
    const triangulo = new THREE.Mesh(geo, material);
    this.triangulo = triangulo;
    triangulo.frustumCulled = false;
    this.cena = new THREE.Scene();
    this.cena.add(triangulo);
    this.camara = new THREE.Camera();
  }

  #criarAlvo(amostras) {
    const alvo = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, // guarda valores acima de 1.0 (HDR)
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      samples: amostras,
    });
    alvo.scissorTest = true;
    return alvo;
  }

  redimensionar(largura, altura) {
    this.largura = largura;
    this.altura = altura;
    this.simples.setSize(largura, altura);
    this.suave.setSize(largura, altura);
  }

  // "lentes" só existe com os binóculos: { x, y, raio, separacao }, em píxeis.
  // Com "negro" a 1, a paisagem não se vê, por isso nem se desenha.
  // "aparecer" é a fração dos blocos visíveis no fim do arranque (1 = todos).
  // Tamanho da imagem interna com as linhas pedidas.
  tamanho(p) {
    const nativa = p.linhas >= this.altura;
    const h = nativa ? this.altura : p.linhas;
    const w = nativa ? this.largura : Math.max(1, Math.round((h * this.largura) / this.altura));
    return { w, h, nativa };
  }

  desenhar(cena, camara, p, lentes = null, negro = 0, aparecer = 1) {
    const { w, h, nativa } = this.tamanho(p);

    // O MSAA é pedido em cada frame (p.msaa). Assim, um teste não altera os frames seguintes.
    const alvo = nativa && p.msaa ? this.suave : this.simples;
    alvo.viewport.set(0, 0, w, h);
    alvo.scissor.set(0, 0, w, h);
    this.uniforms.uBinoculos.value.z = -1;
    if (lentes) {
      this.uniforms.uBinoculos.value.set(lentes.x, lentes.y, lentes.raio, lentes.separacao);
    }
    // Para medir o ganho: vigia.custo(t, { ajustes: { recorte: 0 } }).
    if (lentes && p.recorte !== 0) {
      // Só se desenha o retângulo que contém os dois círculos. O resto fica preto.
      const escala = w / this.largura;
      const limite = (v, maximo) => Math.min(maximo, Math.max(0, Math.round(v * escala)));
      const meia = lentes.raio + lentes.separacao;
      const x0 = limite(lentes.x - meia - 2, w - 1);
      const x1 = limite(lentes.x + meia + 2, w);
      const y0 = limite(lentes.y - lentes.raio - 2, h - 1);
      const y1 = limite(lentes.y + lentes.raio + 2, h);
      alvo.scissor.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    }

    this.renderer.setRenderTarget(alvo);
    if (negro < 1) this.renderer.render(cena, camara);
    this.uniforms.uNegro.value = negro;
    this.uniforms.uAparecer.value = aparecer;

    const u = this.uniforms;
    u.uTela.value.set(this.largura, this.altura);
    u.uImagem.value = alvo.texture;
    u.uResInterna.value.set(w, h);
    u.uNiveis.value = p.niveis;
    u.uDither.value = p.dither;
    u.uPaleta.value = p.paleta;
    u.uAtributos.value = p.atributos;
    u.uLinear.value = p.linear;
    u.uToneMap.value = p.toneMap;

    if (p.atributos > 0) {
      this.triangulo.material = this.materialAtributos;
      // O WebGL não permite ler e escrever a mesma textura no mesmo passo.
      u.uTonsDoBloco.value = null;
      this.blocos.viewport.set(0, 0, Math.ceil(w / 8), Math.ceil(h / 8));
      this.renderer.setRenderTarget(this.blocos);
      this.renderer.render(this.cena, this.camara);
      u.uTonsDoBloco.value = this.blocos.texture;
      this.triangulo.material = this.material;
    }

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.cena, this.camara);
    return { w, h };
  }
}
