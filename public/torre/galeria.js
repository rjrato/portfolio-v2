// A galeria dos projetos.
// Cada um entra pela direita, quase de lado, roda sobre um eixo vertical até
// ficar quase de frente, pára durante a leitura e continua para a esquerda.
// Por baixo, um chão escuro e polido reflete-os.
//
// Os painéis são desenhados depois do pós-processamento, direto no ecrã e à
// resolução nativa. Assim, o texto das capturas fica nítido em qualquer nível de
// qualidade. Do lado da ficha, apagam-se aos poucos.
//
// Tudo depende de "posicao" (percurso.js): o projeto i está a s = i - posicao
// do centro. s = 1 é a direita, s = -1 a esquerda. Para lá de 1,2, está fora do ecrã.
//
// Com o rato por cima do painel que está a ser lido, ele vira-se todo para a
// pessoa, a moldura acende-se em âmbar e o reflexo fica mais forte e mais
// comprido. Um clique (ou um toque) abre a página do projeto num separador novo.
// Isto é só interface: não muda o percurso, por isso voltar atrás continua igual.

import * as THREE from 'three';
import { MARCOS } from './percurso.js';
import { desenharAgente } from './agente.js';
import { fichaDoLugar, lingua } from './textos.js';

const D = 4;                   // distância do painel à câmara, em unidades da galeria
const LARGURA = 2.0;           // proporção 16:10, como as capturas
const ALTURA = LARGURA / 1.6;
const ALTO = 0;                // centro do painel
const CHAO = ALTO - ALTURA / 2 - 0.035;
const AO_LADO = 3.6;           // deslocamento lateral em s = 1: aí, já está fora do ecrã
const RODA = [8, 62];          // graus: inclinação ao centro e quanto roda por unidade de s
const LIMITE = 1.35;
const TEXTO = 376;             // largura da coluna da ficha em ecrãs largos (binoculos.js)
const APONTAVEL = 0.5;         // só o painel a menos de meia posição do centro reage ao rato
const SUAVIDADE = 0.12;        // segundos: constante de tempo da viragem ao passar o rato

// Do lado da ficha, os painéis apagam-se ao longo de 120 píxeis.
const LENTE = /* glsl */ `
  uniform float uEsquerda;
  uniform float uMargem;
  float lente() {
    return smoothstep(uEsquerda, uEsquerda + uMargem, gl_FragCoord.x);
  }
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// O ecrã: a captura tal como está (sRGB, sem conversões), mais escura nos lados.
const ECRA = /* glsl */ `
  ${LENTE}
  uniform sampler2D uMapa;
  uniform float uLuz;
  varying vec2 vUv;
  void main() {
    float l = lente();
    if (l <= 0.0) discard;
    gl_FragColor = vec4(texture2D(uMapa, vUv).rgb * uLuz * l, 1.0);
  }
`;

// Reflexo: a mesma imagem invertida, desfocada pelos mipmaps e a apagar-se
// para baixo. Soma-se ao negro, por isso não precisa de ordem.
const REFLEXO = /* glsl */ `
  ${LENTE}
  uniform sampler2D uMapa;
  uniform float uLuz;
  uniform float uFoco;   // 0 a 1: o rato está por cima
  varying vec2 vUv;
  void main() {
    float l = lente();
    if (l <= 0.0) discard;
    // Com o rato por cima, mais forte (0,3 para 0,5) e mais comprido (65% para 90%).
    float k = mix(0.3, 0.5, uFoco) * (1.0 - smoothstep(0.0, mix(0.65, 0.9, uFoco), vUv.y));
    gl_FragColor = vec4(texture2D(uMapa, vUv, 2.5).rgb * uLuz * k * l, 1.0);
  }
`;

// Moldura: um caixilho escuro, com luz suave de frente. Com o rato por cima,
// fica âmbar, a cor de destaque da interface (--ambar em estilo.css).
const MOLDURA = /* glsl */ `
  ${LENTE}
  uniform float uLuz;
  uniform float uFoco;
  varying vec3 vNormal;
  void main() {
    float l = lente();
    if (l <= 0.0) discard;
    float frente = 0.5 + 0.5 * abs(vNormal.z);
    vec3 cor = mix(vec3(0.07, 0.075, 0.085), vec3(1.0, 0.706, 0.329), uFoco);
    gl_FragColor = vec4(cor * frente * uLuz * l, 1.0);
  }
`;

export function criarGaleria(renderer) {
  const uEsquerda = { value: 0 };
  const uMargem = { value: 120 };
  const cena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const carregador = new THREE.TextureLoader();
  const anisotropia = renderer.capabilities.getMaxAnisotropy();
  const preparar = (textura) => {
    textura.anisotropy = anisotropia;
    return textura;
  };

  // O agente não tem página. O painel é um canvas, desenhado em agente.js.
  const tela = document.createElement('canvas');
  tela.width = 1600;
  tela.height = 1000;
  const texturaAgente = preparar(new THREE.CanvasTexture(tela));

  const nomes = MARCOS.carrossel.pausas.map((p) => p.nome);
  const paineis = nomes.map((nome) => {
    const imagem = nome === 'agente'
      ? texturaAgente
      : preparar(carregador.load(`projetos/${nome}-${lingua}.jpg`));
    const uMapa = { value: imagem };
    const luz = { value: 1 };
    const foco = { value: 0 };
    const material = (fragmentShader, extra = {}) => new THREE.ShaderMaterial({
      uniforms: { uMapa, uLuz: luz, uFoco: foco, uEsquerda, uMargem },
      vertexShader: VERTEX,
      fragmentShader,
      ...extra,
    });
    const grupo = new THREE.Group();
    const ecra = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, ALTURA), material(ECRA));
    ecra.position.z = 0.021;
    const moldura = new THREE.Mesh(new THREE.BoxGeometry(LARGURA + 0.05, ALTURA + 0.05, 0.04), material(MOLDURA));
    grupo.add(ecra, moldura);
    // O reflexo fica no grupo de fora, porque o espelho é o chão e não roda com o painel.
    const reflexo = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, ALTURA), material(REFLEXO, {
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    reflexo.renderOrder = 1;
    cena.add(grupo, reflexo);
    const ficha = fichaDoLugar(nome);
    return { nome, grupo, ecra, moldura, reflexo, luz, foco, ligacao: ficha?.ligacao ? `https://${ficha.ligacao}` : null };
  });

  // --- O rato e o clique ---
  // O raio parte da câmara da galeria e testa o ecrã e a moldura do painel
  // central, com a posição do último frame desenhado.
  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();
  let rato = null;      // coordenadas na página, ou null
  let ativa = false;    // a galeria foi desenhada no último frame, toda a negro
  let posicao = 0;
  let anterior = null;  // performance.now() do último frame, para a suavização

  function painelEm(x, y) {
    if (!ativa) return null;
    ponto.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    raio.setFromCamera(ponto, camara);
    for (const painel of paineis) {
      if (!painel.grupo.visible || !painel.ligacao || Math.abs(paineis.indexOf(painel) - posicao) > APONTAVEL) continue;
      // Debaixo da coluna da ficha, o painel está apagado: aí não conta.
      if (x * (renderer.domElement.width / innerWidth) < uEsquerda.value + uMargem.value / 2) continue;
      if (raio.intersectObjects([painel.ecra, painel.moldura], false).length) return painel;
    }
    return null;
  }

  // Os botões, as ligações e a ficha têm os seus próprios cliques.
  const daInterface = (e) => e.target instanceof Element && e.target.closest('a, button, input, select, label, #ficha, .painel');
  addEventListener('pointermove', (e) => {
    rato = e.pointerType === 'mouse' && !daInterface(e) ? { x: e.clientX, y: e.clientY } : null;
  });
  document.documentElement.addEventListener('pointerleave', () => { rato = null; });
  addEventListener('click', (e) => {
    if (daInterface(e)) return;
    const painel = painelEm(e.clientX, e.clientY);
    if (painel) open(painel.ligacao, '_blank', 'noopener');
  });

  // Com movimento reduzido, os painéis não andam nem rodam: trocam ao centro.
  function desenhar(galeria, instante, reduzido = false) {
    ativa = Boolean(galeria) && galeria.negro >= 1;
    if (!galeria || galeria.negro <= 0) {
      if (anterior !== null) {
        anterior = null;
        for (const { foco } of paineis) foco.value = 0;
        document.documentElement.style.cursor = '';
      }
      return;
    }
    posicao = galeria.posicao;
    const agora = performance.now();
    const passo = anterior === null ? 0 : Math.min(0.1, (agora - anterior) / 1000);
    anterior = agora;
    const apontado = rato && painelEm(rato.x, rato.y);
    // No documento, e não no canvas, porque as camadas da interface ficam por cima.
    document.documentElement.style.cursor = apontado ? 'pointer' : '';
    // O painel do agente muda de instância com o relógio (agente.js).
    if (desenharAgente(tela.getContext('2d'), instante)) texturaAgente.needsUpdate = true;

    // Em ecrãs largos, a ficha fica à esquerda e os painéis no resto. Nos
    // estreitos, a ficha fica em baixo e os painéis em cima. "unidade" é o
    // tamanho no ecrã, em píxeis da página, de 1 unidade a D de distância.
    const [largura, altura] = [innerWidth, innerHeight];
    const aoLado = largura >= 900 && largura > altura;
    const livre = aoLado ? largura - TEXTO : largura;
    const unidade = aoLado ? Math.min(livre * 0.34, altura * 0.36) : Math.min(largura * 0.4, altura * 0.17);
    const centroX = aoLado ? TEXTO + livre / 2 : largura / 2;
    const centroY = aoLado ? altura * 0.42 : altura * 0.06 + unidade * ALTURA / 2;
    camara.aspect = largura / altura;
    camara.fov = (2 * Math.atan(altura / (2 * unidade * D)) * 180) / Math.PI;
    camara.setViewOffset(largura, altura, largura / 2 - centroX, altura / 2 - centroY, largura, altura);
    camara.updateProjectionMatrix();
    const escala = renderer.domElement.width / largura;
    uEsquerda.value = aoLado ? TEXTO * escala : -1e4;
    uMargem.value = 120 * escala;

    paineis.forEach((painel, i) => {
      const { grupo, reflexo, luz, foco } = painel;
      const s = i - galeria.posicao;
      const visivel = Math.abs(s) < LIMITE;
      grupo.visible = reflexo.visible = visivel;
      // A viragem segue o rato com uma suavização exponencial (sem ela, com
      // movimento reduzido).
      const alvo = painel === apontado ? 1 : 0;
      foco.value = reduzido ? alvo : alvo + (foco.value - alvo) * Math.exp(-passo / SUAVIDADE);
      if (!visivel) return;
      const x = reduzido ? 0 : AO_LADO * s;
      const z = reduzido ? -D : -D - 0.6 * s * s;
      const angulo = reduzido ? 0 : ((-(RODA[0] + RODA[1] * s) * Math.PI) / 180) * (1 - foco.value);
      grupo.position.set(x, ALTO, z);
      grupo.rotation.y = angulo;
      // O espelho é o plano y = CHAO: o reflexo fica do outro lado, invertido.
      reflexo.position.set(x, 2 * CHAO - ALTO, z);
      reflexo.rotation.y = angulo;
      reflexo.scale.y = -1;
      luz.value = galeria.negro * (reduzido
        ? Math.max(0, 1 - 2.5 * Math.abs(s))
        : 1 - 0.3 * Math.min(1, Math.abs(s)));
      if (reduzido) grupo.visible = reflexo.visible = luz.value > 0;
    });

    const limpar = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.clearDepth();
    renderer.render(cena, camara);
    renderer.autoClear = limpar;
  }

  const estado = (x, y) => (x === undefined
    ? paineis.map(({ nome, foco, ligacao }) => ({ nome, foco: Number(foco.value.toFixed(3)), ligacao }))
    : painelEm(x, y)?.nome ?? null);

  return { desenhar, estado };
}
