// O main é orquestrador de serviço: o scroll dá t, percurso.js dá o ano, 
// a era e a câmara, e o ano dá a posição do sol. O movimento contínuo segue um relógio.

import * as THREE from 'three';
import { ERAS, estadoEm } from './eras.js';
import { MARCOS, PAGINAS, percursoEm } from './percurso.js';
import { direcaoSol, formatarHora, horaDoAno, posicaoSol } from './sol.js';
import { criarMaterialSombra, uniformsEra } from './material.js';
import { criarCena } from './cena.js';
import { criarSprites } from './sprites.js';
import { CAMPO, calcularLentes, campoOlhoNu, nevoaDosBinoculos } from './binoculos.js';
import { CENAS } from './lugares.js';
import { OLHOS_NA_VARANDA } from './terreno.js';
import {
  textosDaEra, textosDosCreditos, textosDosDetalhes,
  fichaDoLugar, lingua, nomeDoLugar, nomeDoModo, nomeDoNivel, textoDaNota, textoDaQualidade, textoDoAno, textosDaBarra, textosDoComando, textosDoFinal, textosDoMenu, textosDoPost, textosDoSite, textosDoSom,
} from './textos.js';
import { assinaladoNoAno, comandoDoAno, criarDirecao, desenharComando } from './comando.js';
import { RITMO, acaoDaTecla, arranqueEm, planoDoArranque } from './post.js';
import { gerarLigacao } from './ligacao.js';
import { carregarTeclas, criarSaida, grilos, post, tecla, tocarLigacao, tocarRadio } from './sons.js';
import { criarControloDoRadio, ficheiroDaVoz } from './radio.js';
import { criarSomDaVisita } from './som-da-visita.js';
import { acenderRadio } from './cupula.js';
import { Terminal } from './terminal.js';
import { DESTINOS, destinoAtual, planearSalto, saltoEm } from './saltos.js';
import { Relogio, faseEm } from './movimento.js';
import { ondasDoCalor } from './descolagem.js';
import { limitar, suavizar } from './util.js';
import { PosProcessamento } from './pos.js';
import { criarGaleria } from './galeria.js';
import { Medidor } from './medidor.js';
import { SEM_SOMBRA, criarNevoaMC } from './futuro.js';
import {
  LIMITES, MODOS, NIVEIS, Qualidade, escolherNoArranque, qualidadeReduzida,
} from './qualidade.js';

// Os módulos estão prontos: é o tempo de carregamento que o arranque mostra.
const prontosEm = performance.now();
const el = (id) => document.getElementById(id);

function mostrarErro(mensagem) {
  el('erro').textContent = mensagem;
  el('erro').hidden = false;
}

// --- Ligações ao site ---
// Antes do WebGL, para funcionarem também quando a cena não abre.
const site = textosDoSite();
document.title = site.titulo;
document.documentElement.lang = site.idioma;
el('voltar').querySelector('.texto').textContent = site.voltar;
el('voltar').href = site.inicio;
el('conversar').textContent = site.conversar;
el('conversar').href = site.contacto;
// O clique não chega à galeria, que abre o projeto por baixo do rato.
for (const id of ['voltar', 'conversar']) el(id).addEventListener('click', (e) => e.stopPropagation());

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: el('ecra'), antialias: false });
} catch (erro) {
  mostrarErro(`${site.erro}\n\n`);
  const ligacao = document.createElement('a');
  ligacao.href = site.inicio;
  ligacao.textContent = site.voltar;
  el('erro').append(ligacao);
  throw erro;
}
// A conversão de cor e o tone mapping são feitos em pos.js.
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = false;
renderer.debug.onShaderError = (gl, programa, vs, fs) => {
  const registo = [gl.getProgramInfoLog(programa), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)]
    .filter(Boolean)
    .join('\n');
  console.error('Erro de shader:', registo);
  mostrarErro(`Erro ao compilar um shader:\n${registo}`);
};

const {
  cena, ceu, mundo, longe, transparentes, binoculos, atualizarMundo, atualizarOcorrencias, atualizarBrilho,
} = criarCena();
// O percurso ocupa PAGINAS ecrãs de scroll, mais o ecrã visível.
el('percurso').style.height = `${(PAGINAS + 1) * 100}vh`;

const sprites = criarSprites();
cena.add(sprites.grupo);
// A cor da névoa do futuro, em linear e HDR: depois do tone mapping, um cinzento
// claro e ligeiramente frio, de nevoeiro.
uniformsEra.uCorFuturo.value.setRGB(1.1, 1.14, 1.2, THREE.LinearSRGBColorSpace);
const PRETO = new THREE.Color(0, 0, 0);
const camara = new THREE.PerspectiveCamera(CAMPO, 1, 0.05, 400);
// A camada SEM_SOMBRA (a névoa de Monte Carlo e o disco aos pés) só a vê esta câmara.
camara.layers.enable(SEM_SOMBRA);
// A névoa do futuro, calculada por Monte Carlo (futuro.js).
const nevoaMC = criarNevoaMC();
cena.add(nevoaMC.malha);
const pos = new PosProcessamento(renderer);
const galeria = criarGaleria(renderer);
const qualidade = new Qualidade();
const medidor = new Medidor(renderer.getContext(), avaliarQualidade);

// --- Mapa de sombras: a cena vista a partir do sol ---
const ALCANCE = 32; // metros para cada lado da torre

function criarAlvoSombra(lado) {
  const alvo = new THREE.WebGLRenderTarget(lado, lado, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(lado, lado, THREE.UnsignedIntType),
  });
  // Com esta função de comparação, o shader pode usar sampler2DShadow,
  // e a GPU interpola o resultado das comparações.
  alvo.depthTexture.compareFunction = THREE.LessEqualCompare;
  alvo.depthTexture.minFilter = THREE.LinearFilter;
  alvo.depthTexture.magFilter = THREE.LinearFilter;
  return alvo;
}

// Um mapa por tamanho, criados no arranque. Assim, mudar de nível não cria
// texturas a meio da visita.
const alvosSombra = new Map(
  [...new Set(NIVEIS.map((nivel) => nivel.ladoSombra))].map((lado) => [lado, criarAlvoSombra(lado)])
);
let alvoSombra;

function escolherSombra(lado) {
  alvoSombra = alvosSombra.get(lado);
  uniformsEra.uMapaSombra.value = alvoSombra.depthTexture;
  uniformsEra.uTexelSombra.value = 1 / lado;
}
escolherSombra(NIVEIS[0].ladoSombra);

const camaraSol = new THREE.OrthographicCamera(-ALCANCE, ALCANCE, ALCANCE, -ALCANCE, 1, 140);
const materialSombra = criarMaterialSombra();

// As texturas têm de existir na GPU antes do primeiro frame, mesmo nas eras sem
// sombras. Sem elas, o sampler2DShadow fica ligado a uma textura incompatível e o
// WebGL recusa todos os desenhos deste material (INVALID_OPERATION).
for (const alvo of alvosSombra.values()) {
  renderer.setRenderTarget(alvo);
  renderer.clear();
}
renderer.setRenderTarget(null);

function desenharSombra() {
  camaraSol.position.copy(uniformsEra.uDirSol.value).multiplyScalar(70);
  camaraSol.lookAt(0, 0, 0);
  camaraSol.updateMatrixWorld();
  uniformsEra.uMatrizSombra.value.multiplyMatrices(
    camaraSol.projectionMatrix,
    camaraSol.matrixWorldInverse
  );
  // Os sprites e o fumo fariam sombras retangulares, e os vidros escureciam a cúpula.
  // O que está longe fica fora do alcance do mapa.
  // No fim, o cenário pode já estar escondido: guarda-se o que se via.
  const antes = [ceu, longe, sprites.grupo, transparentes].map((g) => g.visible);
  ceu.visible = false;
  longe.visible = false;
  sprites.grupo.visible = false;
  transparentes.visible = false;
  const comGesto = binoculos.grupo.visible;
  binoculos.grupo.visible = false;
  cena.overrideMaterial = materialSombra;
  // O WebGL não permite ler e escrever a mesma textura no mesmo passo.
  uniformsEra.uMapaSombra.value = null;
  renderer.setRenderTarget(alvoSombra);
  renderer.render(cena, camaraSol);
  uniformsEra.uMapaSombra.value = alvoSombra.depthTexture;
  cena.overrideMaterial = null;
  [ceu.visible, longe.visible, sprites.grupo.visible, transparentes.visible] = antes;
  binoculos.grupo.visible = comGesto;
}

// --- Luz ---
// Nas eras antigas, as contas são feitas com valores entre 0 e 1.
// Na era PBR, o sol é muito mais forte do que o céu (HDR).
const LUZ = {
  antiga: {
    solBaixo: [0.95, 0.6, 0.32], solAlto: [0.85, 0.8, 0.7],
    altoBaixo: [0.45, 0.42, 0.58], altoAlto: [0.36, 0.55, 0.82],
    horizonteBaixo: [0.95, 0.66, 0.42], horizonteAlto: [0.72, 0.82, 0.9],
    chao: [0.26, 0.2, 0.16],
  },
  moderna: {
    solBaixo: [3.0, 1.5, 0.6], solAlto: [3.4, 3.15, 2.75],
    altoBaixo: [0.16, 0.2, 0.42], altoAlto: [0.1, 0.24, 0.58],
    horizonteBaixo: [0.95, 0.55, 0.28], horizonteAlto: [0.5, 0.66, 0.82],
    chao: [0.2, 0.15, 0.09],
  },
};

// Luz fixa até aos 16 bits: as cores eram escolhidas pelos artistas e não
// dependiam do sol. Vem de sul e um pouco de este, para a fachada da abertura
// ser a mais clara. Cada par tem os valores para 4 tons e para muitas cores.
// Com 4 tons, o céu fica num tom médio, para a torre branca se destacar.
const LUZ_FIXA = {
  direcao: new THREE.Vector3(0.35, 0.25, 0.9).normalize(),
  sol: [[0.78, 0.75, 0.7], [0.72, 0.68, 0.6]],
  alto: [[0.7, 0.5, 0.42], [0.16, 0.42, 0.9]],
  horizonte: [[0.86, 0.62, 0.4], [0.62, 0.86, 1.0]],
  chao: [[0.3, 0.26, 0.24], [0.64, 0.57, 0.5]],
};

function atualizarLuz(sol, { linear, luzFixa, corFixa }) {
  uniformsEra.uDirSol.value.set(...direcaoSol(sol));
  uniformsEra.uDirLuz.value
    .copy(uniformsEra.uDirSol.value)
    .lerp(LUZ_FIXA.direcao, luzFixa)
    .normalize();
  const alto = suavizar(5, 40, sol.altura);
  const definir = (uniform, baixo, cima, fixa) => {
    const canais = [0, 1, 2].map((i) => {
      const antiga = LUZ.antiga[baixo][i] + (LUZ.antiga[cima][i] - LUZ.antiga[baixo][i]) * alto;
      const nova = LUZ.moderna[baixo][i] + (LUZ.moderna[cima][i] - LUZ.moderna[baixo][i]) * alto;
      const calculada = antiga + (nova - antiga) * linear;
      const escolhida = fixa[0][i] + (fixa[1][i] - fixa[0][i]) * corFixa;
      return calculada + (escolhida - calculada) * luzFixa;
    });
    uniform.value.setRGB(...canais);
  };
  definir(uniformsEra.uCorSol, 'solBaixo', 'solAlto', LUZ_FIXA.sol);
  definir(uniformsEra.uCeuAlto, 'altoBaixo', 'altoAlto', LUZ_FIXA.alto);
  definir(uniformsEra.uCeuBaixo, 'horizonteBaixo', 'horizonteAlto', LUZ_FIXA.horizonte);
  definir(uniformsEra.uCorChao, 'chao', 'chao', LUZ_FIXA.chao);
}

// --- Scroll e rato ---
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
const alcanceScroll = () => document.documentElement.scrollHeight - innerHeight;
const lerScroll = () => limitar(scrollY / Math.max(1, alcanceScroll()), 0, 1);

let t = lerScroll();
let tFixo = null; // se não for null, substitui o scroll (para testes)
let ajustesFixos = {}; // parâmetros da era alterados durante um teste
const relogio = new Relogio(); // movimento contínuo (fumo, chamas e rotores)
const rato = { x: 0, y: 0 };
const olhar = { x: 0, y: 0 };

addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  rato.x = (e.clientX / innerWidth) * 2 - 1;
  rato.y = (e.clientY / innerHeight) * 2 - 1;
});
document.documentElement.addEventListener('pointerleave', () => {
  rato.x = 0;
  rato.y = 0;
});

// No toque, arrastar para os lados roda o olhar, como se se puxasse a cena. Ao
// largar, volta ao percurso. Arrastar na vertical continua a ser o scroll: o
// touch-action (estilo.css) entrega esses gestos ao browser, que manda pointercancel.
let arrasto = null; // { id, x, y }
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || !e.isPrimary || e.target.closest?.('a, button, dialog')) return;
  arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== arrasto?.id) return;
  const limite = (v) => Math.max(-1, Math.min(1, v));
  rato.x = limite((arrasto.x - e.clientX) / (innerWidth * 0.4));
  rato.y = limite((arrasto.y - e.clientY) / (innerHeight * 0.4));
});
for (const evento of ['pointerup', 'pointercancel']) {
  addEventListener(evento, (e) => {
    if (e.pointerId !== arrasto?.id) return;
    arrasto = null;
    rato.x = 0;
    rato.y = 0;
  });
}

// --- Atalhos ---
// Teclas 1 a 7: ocorrências e projetos. Shift + 1 a 6: eras. Usa-se a tecla
// física (event.code), porque o Shift muda o carácter.
let salto = null; // { plano, inicio } durante um salto guiado
let agulhaForcada = null;
let anoDoSolForcado = null; // a hora do sol, durante um corte escondido
const numeroDaTecla = (code) => Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1] ?? 0);
const topoDaPagina = (pagina) => (pagina / PAGINAS) * alcanceScroll();

function terminarSalto() {
  if (!salto) return;
  salto = null;
  agulhaForcada = null;
  anoDoSolForcado = null;
  el('cortina').style.opacity = 0;
  // Fica-se no t que o scroll dá, para o salto e o scroll chegarem ao mesmo sítio.
  t = lerScroll();
}

// Volta ao início sem repetir o arranque. É um corte: com o
// amortecimento do scroll, via-se o percurso todo a andar para trás.
function recomecar() {
  terminarSalto();
  scrollTo({ top: 0, behavior: 'instant' });
  t = lerScroll();
}

function irPara(destino) {
  terminarSalto();
  const topo = topoDaPagina(destino.pagina);
  const plano = planearSalto((tFixo ?? t) * PAGINAS, destino);
  scrollTo({ top: topo, behavior: 'instant' });
  if (movimentoReduzido.matches || tFixo !== null) {
    t = lerScroll(); // com movimento reduzido, um corte, sem animação
    return;
  }
  salto = { plano, inicio: anterior };
}

// Um scroll, uma tecla ou um toque durante o salto levam logo ao fim. Não se usa
// o evento "scroll", porque o próprio salto mexe no scroll.
for (const evento of ['wheel', 'touchstart', 'pointerdown']) {
  addEventListener(evento, terminarSalto, { passive: true });
}

// Setas como num jogo, ↑ avança e ↓ recua.
const PASSO_DAS_SETAS = 0.08;
addEventListener('keydown', (e) => {
  if (terminal || el('creditos').open || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault();
  terminarSalto();
  const sentido = e.key === 'ArrowUp' ? 1 : -1;
  scrollBy({ top: sentido * PASSO_DAS_SETAS * innerHeight, behavior: 'instant' });
});

addEventListener('keydown', (e) => {
  if (el('creditos').open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const geral = acaoDaTecla(e.key, {});
  if (geral === 'lingua') {
    mudarLingua();
    return;
  }
  if (geral === 'som') {
    alternarSom();
    return;
  }
  // Durante o arranque, só valem as teclas do terminal. Num botão ou numa ligação
  // com o foco, o Enter e o Espaço são desse elemento.
  if (terminal) {
    if (e.target.closest?.('button, a') && (e.key === 'Enter' || e.key === ' ')) return;
    const acao = acaoDaTecla(e.key, textosDoPost().teclas);
    if (acao === 'saltar') saltarPost();
    else if (acao) terminal.acao(acao);
    if (acao) e.preventDefault();
    return;
  }
  const n = numeroDaTecla(e.code);
  if (e.shiftKey && ERAS[n - 1]) {
    terminarSalto();
    scrollTo({
      top: topoDaPagina(ERAS[n - 1].pagina),
      behavior: movimentoReduzido.matches ? 'instant' : 'smooth',
    });
  } else if (!e.shiftKey && DESTINOS[n - 1]) {
    e.preventDefault();
    irPara(DESTINOS[n - 1]);
  } else {
    terminarSalto();
    if (e.code === 'KeyQ') {
      mostrarDetalhes(true); // para se ver a qualidade escolhida
      proximoModo();
    } else if (e.code === 'KeyT') mostrarDetalhes(!comDetalhes());
    else if (e.code === 'KeyH') document.body.classList.toggle('sem-paineis');
    else if (e.code === 'KeyR') recomecar();
  }
});

// O menu de atalhos: um botão por destino, em dois grupos.
function criarMenu() {
  const textos = textosDoMenu();
  const grupos = ['carreira', 'projetos'].map((grupo) => {
    const caixa = document.createElement('div');
    caixa.className = 'grupo';
    const titulo = document.createElement('p');
    titulo.className = 'titulo';
    titulo.textContent = textos.grupos[grupo];
    const botoes = document.createElement('div');
    botoes.className = 'botoes';
    DESTINOS.forEach((destino, i) => {
      if (destino.grupo !== grupo) return;
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.dataset.destino = destino.nome;
      botao.setAttribute('aria-keyshortcuts', String(i + 1));
      botao.setAttribute('aria-label', `${i + 1}: ${textos.nomes[destino.nome].completo}`);
      botao.innerHTML = '<span class="tecla"></span><span class="nome"></span>';
      botao.querySelector('.tecla').textContent = String(i + 1);
      botao.querySelector('.nome').textContent = textos.nomes[destino.nome].curto;
      botao.addEventListener('click', () => {
        abrirCaixa(null);
        irPara(destino);
      });
      botoes.append(botao);
    });
    caixa.append(titulo, botoes);
    return caixa;
  });
  el('atalhos').setAttribute('aria-label', textos.titulo);
  el('atalhos').replaceChildren(...grupos);
}
criarMenu();

// Em ecrãs pequenos, os atalhos e a história ficam fechados, para se ver a cena.
// Abre-se um de cada vez. Em ecrãs grandes, o CSS mostra sempre os dois.
const separadores = [...document.querySelectorAll('#separadores button')];
const caixaAberta = () => separadores.find((b) => b.getAttribute('aria-expanded') === 'true')?.dataset.caixa ?? null;
function abrirCaixa(nome) {
  for (const botao of separadores) {
    const aberta = botao.dataset.caixa === nome;
    botao.setAttribute('aria-expanded', aberta);
    document.body.classList.toggle(`com-${botao.dataset.caixa}`, aberta);
  }
}
for (const botao of separadores) {
  const { caixa } = botao.dataset;
  const { carreira, projetos } = textosDoMenu().grupos;
  botao.textContent = caixa === 'carreira' ? `${carreira}\n&\n${projetos}` : textosDoMenu().historia;
  botao.addEventListener('click', () => abrirCaixa(caixaAberta() === caixa ? null : caixa));
}

let destinoAssinalado;
function assinalarDestino(percurso) {
  const nome = destinoAtual(percurso)?.nome ?? null;
  if (nome === destinoAssinalado) return;
  destinoAssinalado = nome;
  for (const botao of el('atalhos').querySelectorAll('button')) {
    if (botao.dataset.destino === nome) botao.setAttribute('aria-current', 'true');
    else botao.removeAttribute('aria-current');
  }
}

const GRAUS = Math.PI / 180;

// Onde começam as caixas do fundo. Com a ficha por baixo da imagem, os binóculos e
// a galeria ficam ao centro do que sobra e acompanham as caixas a abrir e a fechar.
let topoDasCaixas = innerHeight;
let livreAte = innerHeight;
function medirCaixas() {
  const { top, height } = document.querySelector('.coluna').getBoundingClientRect();
  topoDasCaixas = height > 0 ? top : innerHeight;
}
new ResizeObserver(medirCaixas).observe(document.querySelector('.coluna'));
addEventListener('resize', medirCaixas);
function acompanharCaixas(comBinoculos, suave) {
  // Com os círculos ainda a abrir, não há movimento para suavizar.
  const abertos = comBinoculos?.binoculos >= 0.75;
  livreAte += (topoDasCaixas - livreAte) * (abertos ? suave : 1);
}

function atualizarCamara({ camara: lugar, azimute, elevacao, pesoOlhar, comBinoculos }, lentes) {
  camara.position.set(...lugar);
  // Na galeria não há lentes. A câmara fica como a olho nu (e o mundo nem se desenha).
  const pelosBinoculos = lentes !== null;
  if (pelosBinoculos) {
    // O campo é medido dentro de cada círculo, por isso não depende do ecrã.
    const meioCampo = Math.tan((lentes.campo / 2) * GRAUS);
    camara.fov = (2 * Math.atan((meioCampo * innerHeight) / (2 * lentes.raioFinal))) / GRAUS;
    // Desloca a imagem, para o centro da vista ficar no centro das lentes.
    camara.setViewOffset(
      innerWidth, innerHeight,
      innerWidth / 2 - lentes.centroX, innerHeight / 2 - lentes.centroY,
      innerWidth, innerHeight
    );
  } else {
    const campo = campoOlhoNu(innerWidth / innerHeight, comBinoculos?.binoculos);
    if (camara.view?.enabled || camara.fov !== campo) {
      camara.fov = campo;
      camara.clearViewOffset();
      camara.updateProjectionMatrix();
    }
  }
  // O olhar do rato soma-se ao do percurso. Num olhar forçado, quase não conta.
  // Com os binóculos, o efeito do rato diminui tanto quanto o campo de visão.
  const liberdade = pelosBinoculos ? lentes.campo / CAMPO / 2 : 1 - pesoOlhar * 0.85;
  const az = azimute + olhar.x * 20 * liberdade;
  const el = elevacao - olhar.y * 10 * liberdade;
  // Ordem YXZ: primeiro o azimute e depois a elevação, sem inclinar a cabeça.
  camara.rotation.set(el * GRAUS, -az * GRAUS, 0, 'YXZ');
  camara.updateMatrixWorld();
}

function redimensionar() {
  // Limite de 1,5 para não quadruplicar o custo em ecrãs de alta densidade.
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  const tamanho = renderer.getDrawingBufferSize(new THREE.Vector2());
  pos.redimensionar(tamanho.x, tamanho.y);
  nevoaMC.redimensionar(tamanho.x, tamanho.y);
  esquecerMedicoes();
  camara.aspect = innerWidth / innerHeight;
  camara.updateProjectionMatrix();
}
addEventListener('resize', redimensionar);
redimensionar();

// --- Qualidade ---
// O automático pára durante os testes, para as medições serem válidas, e quando
// o endereço pede 2 ou 4 amostras de MSAA, que se perdiam ao baixar a resolução.
let nivelFixo = null; // se não for null, substitui o nível (para testes)
const msaaPedido = pos.msaaNoEndereco && pos.amostras > 0;
const CHAVE_MODO = 'vigia.qualidade';
let modo = lerModo();

const automatico = () => modo === 'auto' && nivelFixo === null && tFixo === null && !msaaPedido;

function indiceDoNivel() {
  if (nivelFixo !== null) return nivelFixo;
  if (modo === 'alta') return 0;
  if (modo === 'leve') return NIVEIS.length - 1;
  return qualidade.indice;
}

// O browser pode bloquear o localStorage. Nesse caso, a escolha só vale nesta visita.
function lerModo() {
  try {
    const guardado = localStorage.getItem(CHAVE_MODO);
    return MODOS.includes(guardado) ? guardado : 'auto';
  } catch {
    return 'auto';
  }
}

function mudarModo(novo) {
  modo = novo;
  try {
    localStorage.setItem(CHAVE_MODO, novo);
  } catch { /* a escolha mantém-se até a página fechar */ }
  esquecerMedicoes();
  if (!terminal) testarSeForPreciso();
  mostrarQualidade();
}

const proximoModo = () => mudarModo(MODOS[(MODOS.indexOf(modo) + 1) % MODOS.length]);
el('qualidade').addEventListener('click', proximoModo);

function mostrarQualidade() {
  const texto = textoDaQualidade({
    modo,
    parada: modo === 'auto' && msaaPedido,
    nivel: NIVEIS[indiceDoNivel()].nome,
    amostras: pos.amostras,
  });
  // Só escreve se mudar, para não incomodar os leitores de ecrã.
  if (el('qualidade').textContent !== texto) el('qualidade').textContent = texto;
}

// Explica porque a imagem está menos nítida e como o mudar. Só aparece se foi o
// automático a baixar a qualidade, e não quando foi o visitante a escolhê-la.
function mostrarNota(pedido) {
  const baixou = modo === 'auto' && nivelFixo === null && qualidadeReduzida(qualidade.indice, pedido);
  const texto = baixou ? textoDaNota() : '';
  if (el('nota-qualidade').textContent !== texto) el('nota-qualidade').textContent = texto;
}

function esquecerMedicoes() {
  medidor.limpar();
  qualidade.limpar();
}

function avaliarQualidade({ agora, gpu, intervalo, dados }) {
  if (!automatico()) return;
  if (qualidade.registar({ agora, gpu, intervalo, ...dados })) medidor.limpar();
}

// Os blocos da imagem a aparecer no fim do arranque, 1 é a imagem toda.
let aparecer = 1;

// O nome da placa gráfica, se o browser o revelar.
function nomeDaGPU() {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
}

// --- Desenho de um frame ---
// "ajustes" substitui parâmetros da era, para medir o custo de cada um.
// "instante" é o do movimento contínuo. Se não for dado, o relógio está parado:
// só o ciclo principal o faz andar. "missao" são os segundos desde que se vê a
// cena pelos binóculos. Se não for dada, é o retrato da cena em vista.
function desenhar(
  tAtual, ajustes = {}, nivel = NIVEIS[indiceDoNivel()],
  instante = relogio.instante(true), missao = null
) {
  const percurso = percursoEm(tAtual, { reduzido: movimentoReduzido.matches });
  missao ??= relogio.missao(percurso.comBinoculos?.lugar ?? null, true);
  if (agulhaForcada !== null) percurso.agulha = agulhaForcada;
  const estado = estadoEm(percurso.era, pos.altura);
  const p = { ...estado.p, msaa: nivel.msaa, ...ajustes };
  // O frame sem os limites do nível, para se saber que níveis o mudariam.
  const pedido = { linhas: p.linhas, altura: pos.altura, sombra: p.sombra, amostras: pos.amostras };
  // O nível só limita o máximo: nunca aumenta as linhas, nem nas transições.
  p.linhas = Math.min(p.linhas, nivel.linhas);
  if (alvoSombra.width !== nivel.ladoSombra) escolherSombra(nivel.ladoSombra);
  const hora = horaDoAno(anoDoSolForcado ?? percurso.ano);

  uniformsEra.uMalha.value = p.malha;
  uniformsEra.uPlanas.value = p.planas;
  uniformsEra.uSnap.value = p.snap;
  uniformsEra.uAfim.value = p.afim;
  uniformsEra.uTexel.value = p.texel;
  uniformsEra.uModelo.value = p.modelo;
  uniformsEra.uLinear.value = p.linear;
  uniformsEra.uSombra.value = p.sombra;
  uniformsEra.uAtmosfera.value = p.atmosfera;
  uniformsEra.uDegraus.value = p.degraus;
  uniformsEra.uVidro.value = p.vidro;
  uniformsEra.uCoresChao.value = p.coresChao;
  // Para comparar sem névoa: vigia.fixar(t, { nevoa: 0 }).
  uniformsEra.uNevoa.value = p.nevoa ?? nevoaDosBinoculos(percurso.comBinoculos);
  uniformsEra.uChaoDaCena.value = CENAS[percurso.comBinoculos?.lugar]?.y ?? 0;
  uniformsEra.uAbaixoDosOlhos.value = Math.min(0, percurso.camara[1] - OLHOS_NA_VARANDA);
  // A névoa do futuro. Fechada, cobre tudo, e o cenário deixa de se
  // desenhar. O ecrã é limpo com a mesma cor, por isso a troca não se vê.
  uniformsEra.uFuturo.value = percurso.futuro;
  const semCenario = percurso.futuro >= 1;
  for (const grupo of [ceu, mundo, longe, transparentes, sprites.grupo]) grupo.visible = !semCenario;
  renderer.setClearColor(semCenario ? uniformsEra.uCorFuturo.value : PRETO);
  uniformsEra.uGrelha.value.set(Math.round(p.linhas * camara.aspect), p.linhas);

  atualizarLuz(posicaoSol(hora), p);
  const lentes = percurso.comBinoculos?.galeria ? null : calcularLentes(percurso.comBinoculos, innerWidth, innerHeight, livreAte);
  atualizarCamara(percurso, lentes);
  binoculos.atualizar(percurso, camara);
  // O brilho tem um tamanho em píxeis da imagem interna, e cresce pouco com os binóculos.
  atualizarBrilho(percurso, Math.tan((CAMPO / 2) * GRAUS) / Math.tan((camara.fov / 2) * GRAUS), instante);
  sprites.atualizar(percurso, camara);
  atualizarMundo(percurso);
  // Para medir: vigia.custo(t, { ajustes: { camadas: 1, absorcaoCor: 0 } }).
  atualizarOcorrencias(percurso, instante, missao, { camadas: p.camadas, absorcaoCor: p.absorcaoCor });
  // O ar quente atrás do Alpha Jet: as tubeiras e o fim do rastro,
  // projetados no ecrã. Para comparar sem ele: vigia.fixar(t, { calor: 0 }).
  aplicarCalor(atualizarOcorrencias.calor, percurso.pelosBinoculos && percurso.comBinoculos.lugar === 'ba11', p.calor ?? 1, instante);
  // A névoa calculada por Monte Carlo, com o N pedido por t. Para
  // experimentar outro N: vigia.pagina(35.9, { amostrasMC: 16 }); 0 desliga-a.
  nevoaMC.atualizar({
    amostras: semCenario ? (p.amostrasMC ?? percurso.amostras) : 0,
    calculada: p.amostrasMC === undefined ? percurso.calculada : 1,
    frase: percurso.frase,
    camara, pes: percurso.pes, instante, semente: p.sementeMC,
  });

  renderer.info.reset();
  // Sem sombras, este passo não existe: as eras antigas ficam mesmo mais leves.
  // Na galeria, com a paisagem a negro, não há nada para fazer sombra.
  const negro = percurso.pelosBinoculos ? (percurso.comBinoculos.galeria?.negro ?? 0) : 0;
  if (p.sombra > 0 && negro < 1) desenharSombra();
  // A névoa de Monte Carlo lê o mapa de sombras e é lida pela cena.
  const interna = pos.tamanho(p);
  // Para custo(): { mcAoVivo: 1 } mede a média com o relógio a andar.
  nevoaMC.calcular(renderer, camara, interna.w, interna.h, { chave: tAtual, aoVivo: Boolean(p.mcAoVivo) });
  // Das unidades da página para os píxeis da imagem, com a origem em baixo.
  const escala = pos.altura / innerHeight;
  const resolucao = pos.desenhar(cena, camara, p, lentes && {
    x: lentes.centroX * escala,
    y: (innerHeight - lentes.centroY) * escala,
    raio: lentes.raio * escala,
    separacao: lentes.separacao * escala,
  }, negro, aparecer);
  // Os painéis dos projetos, à resolução nativa, por cima da imagem.
  galeria.desenhar(negro > 0 ? percurso.comBinoculos.galeria : null, instante, movimentoReduzido.matches, livreAte);
  // Só o PBR sem binóculos mostra o custo todo. Num ecrã com poucas linhas, o
  // Blinn-Phong também é nativo, mas é mais leve.
  const vistaCompleta = percurso.era >= ERAS.length - 1 && !percurso.comBinoculos;
  return { percurso, estado, hora, resolucao, pedido, vistaCompleta };
}

// Distorção de calor de pos.js: posições em píxeis do ecrã, com a origem em baixo.
const PONTO_DO_CALOR = new THREE.Vector3();
function noEcra(v) {
  PONTO_DO_CALOR.copy(v).project(camara);
  return [(PONTO_DO_CALOR.x * 0.5 + 0.5) * pos.largura, (PONTO_DO_CALOR.y * 0.5 + 0.5) * pos.altura];
}
function aplicarCalor(calor, naBA11, forca, instante) {
  const u = pos.uniforms;
  u.uCalor.value = naBA11 && calor.visivel ? calor.motor * forca : 0;
  if (u.uCalor.value <= 0) return;
  camara.updateMatrixWorld();
  const [a, b] = calor.tubeiras.map(noEcra);
  const fim = noEcra(calor.rastro);
  const meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  u.uTubeiras.value.set(...a, ...b);
  u.uRastro.value.set(fim[0] - meio[0], fim[1] - meio[1]);
  u.uOndasCalor.value.set(...ondasDoCalor(faseEm(instante)));
}

// --- A frase do final e o corte do movimento reduzido ---
el('frase').textContent = textosDoFinal().frase;
el('recomecar').innerHTML = '<span class="tecla">R · </span>';
el('recomecar').append(textosDoFinal().recomecar);
el('recomecar').addEventListener('click', () => recomecar());

// A frase desenha-se na névoa. O texto de HTML fica transparente, mas
// continua lá para os leitores de ecrã e dá a posição de cada linha, já com as
// quebras do browser. A máscara copia essas linhas para um canvas do tamanho do ecrã.
let chaveDaFrase = null;

function desenharMascaraDaFrase() {
  const frase = el('frase');
  const texto = frase.firstChild;
  if (!texto || !frase.getBoundingClientRect().width) return;
  const escala = pos.altura / innerHeight;
  const canvas = document.createElement('canvas');
  canvas.width = pos.largura;
  canvas.height = pos.altura;
  const ctx = canvas.getContext('2d');
  const estilo = getComputedStyle(frase);
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.font = estilo.font;
  ctx.letterSpacing = estilo.letterSpacing;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // As palavras de cada linha, pela posição que o browser lhes deu.
  const linhas = new Map();
  const intervalo = document.createRange();
  for (const m of texto.textContent.matchAll(/\S+/g)) {
    intervalo.setStart(texto, m.index);
    intervalo.setEnd(texto, m.index + m[0].length);
    const r = intervalo.getBoundingClientRect();
    const chave = Math.round(r.top);
    const linha = linhas.get(chave) ?? { palavras: [], esquerda: Infinity, direita: -Infinity, topo: r.top, base: r.bottom };
    linha.palavras.push(m[0]);
    linha.esquerda = Math.min(linha.esquerda, r.left);
    linha.direita = Math.max(linha.direita, r.right);
    linhas.set(chave, linha);
  }
  for (const l of linhas.values()) {
    ctx.fillText(l.palavras.join(' '), (l.esquerda + l.direita) / 2, (l.topo + l.base) / 2);
  }
  nevoaMC.definirFrase(canvas);
}

function atualizarFinal({ frase, negro }) {
  el('final').hidden = frase <= 0;
  el('final').style.opacity = frase;
  const chave = `${innerWidth}×${innerHeight}`;
  if (frase > 0 && chave !== chaveDaFrase) {
    chaveDaFrase = chave;
    desenharMascaraDaFrase();
  }
  // Durante um salto, a cortina é do salto.
  if (!salto) el('cortina').style.opacity = negro;
}

// --- Ficha com os pontos do CV, na zona preta dos binóculos ---
let lugarDaFicha = null;

function atualizarFicha({ comBinoculos }) {
  const aberta = comBinoculos ? suavizar(0.6, 1, comBinoculos.binoculos) : 0;
  const opacidade = aberta * (comBinoculos?.ficha ?? 1);
  // A ficha ocupa o lugar logo na troca, ainda transparente, para as lentes já
  // abrirem na posição certa.
  const naTroca = comBinoculos?.binoculos >= 0.5;
  const ficha = naTroca ? fichaDoLugar(comBinoculos.lugar) : null;
  el('ficha').hidden = !ficha;
  el('ficha').style.opacity = opacidade;
  document.body.classList.toggle('nos-binoculos', Boolean(naTroca));
  // Na galeria, a era e o rumo não mudam, a coluna fica só com o ano, para a ficha caber.
  document.body.classList.toggle('na-galeria', (comBinoculos?.galeria?.negro ?? 0) > 0.5);
  if (ficha && comBinoculos.lugar !== lugarDaFicha) {
    lugarDaFicha = comBinoculos.lugar;
    el('ficha-funcao').textContent = ficha.funcao;
    el('ficha-local').textContent = ficha.local;
    el('ficha-pontos').replaceChildren(...ficha.pontos.map((texto) => {
      const item = document.createElement('li');
      item.textContent = texto;
      return item;
    }));
    el('ficha-estado').hidden = !ficha.estado;
    el('ficha-estado').textContent = ficha.estado ?? '';
    el('ficha-tecnologias').hidden = !ficha.tecnologias;
    el('ficha-tecnologias').replaceChildren(...(ficha.tecnologias ?? []).map((texto) => {
      const item = document.createElement('li');
      item.textContent = texto;
      return item;
    }));
    el('ficha-papel').textContent = ficha.papel ?? '';
    el('ficha-ligacao').hidden = !ficha.ligacao;
    el('ficha-ligacao').textContent = ficha.textoLigacao ?? ficha.ligacao ?? '';
    el('ficha-ligacao').href = ficha.ligacao ? `https://${ficha.ligacao}` : '';
  }
}

// --- Comando da época e acontecimento assinalado ---
// Atualizam-se em cada imagem, juntos, para o 1999 assinalado e as setas
// chegarem no mesmo instante, a avançar e a recuar.
const direcaoDoScroll = criarDirecao();
let comandoDesenhado = null;

function atualizarComando({ ano, pagina }, agora) {
  const nome = comandoDoAno(ano);
  const direcao = direcaoDoScroll(pagina, agora);
  const chave = `${nome}:${direcao}`;
  if (chave !== comandoDesenhado) {
    comandoDesenhado = chave;
    el('comando').hidden = !nome;
    if (nome) {
      desenharComando(el('comando'), nome, direcao);
      el('comando').setAttribute('aria-label', textosDoComando().nomes[nome]);
    }
  }
  const vida = textoDoAno(ano);
  if (el('vida').textContent !== vida) el('vida').textContent = vida;
  const assinalado = assinaladoNoAno(ano);
  el('vida').classList.toggle('assinalado', assinalado);
  if (assinalado) el('vida').dataset.etiqueta = textosDoComando().etiqueta;
}

// --- Som geral ---
// Cada AudioContext (o do arranque e o da visita) sai por um ganho geral, antes
// do volume e do limitador de criarSaida. O botão e a tecla M levam todos a 0 ou
// a 1 em cerca de 0,2 s, sem corte seco. Os sons continuam a correr por baixo,
// por isso o LED do rádio segue a voz na mesma. A escolha fica no localStorage.
const CHAVE_SOM = 'vigia.som';
const interruptores = new Set(); // o ganho geral de cada AudioContext
let somLigado = (() => {
  try {
    return localStorage.getItem(CHAVE_SOM) !== 'desligado';
  } catch {
    return true;
  }
})();

function saidaGeral(ctx) {
  const interruptor = ctx.createGain();
  interruptor.gain.value = somLigado ? 1 : 0;
  interruptor.connect(criarSaida(ctx));
  interruptores.add(interruptor);
  return interruptor;
}

function alternarSom() {
  somLigado = !somLigado;
  try {
    localStorage.setItem(CHAVE_SOM, somLigado ? 'ligado' : 'desligado');
  } catch { /* a escolha mantém-se até a página fechar */ }
  for (const interruptor of interruptores) {
    const { context: ctx, gain } = interruptor;
    if (ctx.state === 'closed') {
      interruptores.delete(interruptor);
      continue;
    }
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(gain.value, ctx.currentTime);
    gain.setTargetAtTime(somLigado ? 1 : 0, ctx.currentTime, 0.05); // 99% em 0,23 s
  }
  mostrarSom();
}

function mostrarSom() {
  const textos = textosDoSom();
  const botao = el('som');
  botao.setAttribute('aria-pressed', String(somLigado));
  botao.setAttribute('aria-label', textos.nome);
  botao.title = somLigado ? textos.ligado : textos.desligado;
}
el('som').addEventListener('click', alternarSom);
mostrarSom();
const estadoDoSom = () => ({
  ligado: somLigado,
  contextos: [...interruptores].map((i) => ({ estado: i.context.state, ganho: +i.gain.value.toFixed(3) })),
  visita: somDaVisita?.visita?.estado() ?? null,
});

// --- Rádio ---
// A comunicação só se ouve dentro da zona do acontecimento (radio.js). O som
// usa o AudioContext do arranque, se estiver a tocar. Se não (Esc ou ?post=0),
// cria-se outro no primeiro clique ou tecla: o browser não deixa tocar som
// antes de um gesto, e o scroll não conta. Sem som, o LED acende 2 s.
const controloDoRadio = criarControloDoRadio();
const vozes = new Map(); // chave -> Promise<AudioBuffer | null>
let somDaVisita = null;
let comunicacao = null; // { chave, som } enquanto toca
let paginaAnterior = null;

// O contexto da visita nasce no primeiro gesto, também durante o arranque (o S
// é um gesto), e fica até a página fechar. O do arranque fecha depois dos
// grilos, por isso o som contínuo vive só neste.
function acordarSomDaVisita() {
  try {
    if (!somDaVisita) {
      const ctx = new AudioContext();
      somDaVisita = { ctx, saida: saidaGeral(ctx) };
    }
    somDaVisita.ctx.resume().catch(() => {});
  } catch { /* sem Web Audio: o LED acende na mesma */ }
}
for (const evento of ['keydown', 'pointerdown']) addEventListener(evento, acordarSomDaVisita, { capture: true });

// O som que segue o percurso: ambiente, passos, cenas e música.
// Durante os grilos do arranque, o ambiente espera (ambienteDesde, em ms).
let ambienteDesde = 0;
// Criar as camadas custa alguns ms (o buffer dos grilos e os <audio>). Com S,
// faz-se logo, enquanto o terminal escreve, e não no frame em que a imagem de
// 1986 aparece (o limite é de 50 ms entre o metal e os blocos).
function prepararSomDaVisita() {
  acordarSomDaVisita();
  if (somDaVisita) somDaVisita.visita ??= criarSomDaVisita(somDaVisita.ctx, somDaVisita.saida);
}
function atualizarSom(percurso, missao, reduzido) {
  if (somDaVisita?.ctx.state !== 'running' && navigator.userActivation?.hasBeenActive) acordarSomDaVisita();
  const audio = somDaVisita?.ctx.state === 'running' ? somDaVisita : null;
  if (!audio) return;
  audio.visita ??= criarSomDaVisita(audio.ctx, audio.saida);
  audio.visita.atualizar({
    percurso,
    radio: comunicacao !== null,
    silencio: performance.now() < ambienteDesde,
    salto: salto !== null,
    missao,
    reduzido,
  });
}

function somParaORadio() {
  if (somDoPost?.state === 'running') return { ctx: somDoPost, saida: saidaDoPost };
  // Depois de um gesto qualquer (o próprio Esc conta), o browser já deixa
  // acordar o som, mesmo que agora só se use a roda do rato.
  if (somDaVisita?.ctx.state !== 'running' && navigator.userActivation?.hasBeenActive) acordarSomDaVisita();
  return somDaVisita?.ctx.state === 'running' ? somDaVisita : null;
}

function vozDe(chave, ctx) {
  const ficheiro = ficheiroDaVoz(chave, lingua);
  if (!ficheiro) return Promise.resolve(null);
  if (!vozes.has(chave)) {
    vozes.set(chave, fetch(new URL(ficheiro, import.meta.url))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((dados) => (dados ? ctx.decodeAudioData(dados) : null))
      .catch(() => null));
  }
  return vozes.get(chave);
}

// Sem som, só a luz, durante 2 s, com o relógio da página.
function semSom() {
  const inicio = performance.now() / 1000;
  return { fim: inicio + 2, agora: () => performance.now() / 1000, parar() {}, nivel: () => 0.5 };
}

async function ouvirRadio(chave, opcoes = {}) {
  acordarSomDaVisita();
  const audio = somParaORadio() ?? somDaVisita;
  if (!audio) return 'sem som: clique na página primeiro';
  await audio.ctx.resume();
  const voz = await vozDe(chave, audio.ctx);
  const som = tocarRadio(audio.ctx, audio.saida, audio.ctx.currentTime + 0.05, voz, opcoes);
  return { chave, voz: voz ? `${voz.duration.toFixed(2)} s` : 'sem gravação', duracao: +(som.fim - audio.ctx.currentTime).toFixed(2) };
}

function comecarComunicacao(chave) {
  const audio = somParaORadio();
  if (!audio) {
    comunicacao = { chave, som: semSom() };
    return;
  }
  const atual = { chave, som: null };
  comunicacao = atual;
  vozDe(chave, audio.ctx).then((voz) => {
    if (comunicacao !== atual) return; // saiu-se da zona entretanto
    const som = tocarRadio(audio.ctx, audio.saida, audio.ctx.currentTime + 0.05, voz);
    som.agora = () => audio.ctx.currentTime;
    atual.som = som;
  });
}

function atualizarRadio({ pagina, radio }, agora) {
  const dt = paginaAnterior ? (agora - paginaAnterior.agora) / 1000 : 0;
  const velocidade = dt > 0 ? (pagina - paginaAnterior.pagina) / dt : 0;
  paginaAnterior = { pagina, agora };
  const acoes = controloDoRadio({ zona: radio, velocidade, salto: salto !== null });
  if (acoes.parar && comunicacao) {
    comunicacao.som?.parar();
    comunicacao = null;
  }
  if (acoes.tocar) comecarComunicacao(acoes.tocar);
  const som = comunicacao?.som;
  if (som && som.agora() > som.fim) {
    controloDoRadio.terminou();
    comunicacao = null;
  }
  const nivel = comunicacao?.som?.nivel() ?? 0;
  // Com movimento reduzido, o LED fica só aceso, sem seguir a voz.
  acenderRadio(movimentoReduzido.matches && nivel > 0 ? 0.6 : nivel);
}

// --- Painéis ---
const num = (r) => (r ? r.media.toFixed(2) : '–');

function atualizarPaineis({ percurso, estado, hora, resolucao, pedido }) {
  mostrarQualidade();
  mostrarNota(pedido);
  // O ano só muda quando o novo ano começa, por isso não é arredondado.
  const anoVisivel = Math.floor(percurso.ano + 1e-6);
  el('momento').textContent = `${anoVisivel} · ${formatarHora(hora)}`;
  // Com a caixa fechada, o ano continua à vista no botão da história.
  el('separador-historia').textContent = `${textosDoMenu().historia} · ${anoVisivel}`;
  const graus = (Math.round(percurso.agulha) + 360) % 360;
  el('rumo').textContent = percurso.naCupula
    ? `${String(graus).padStart(3, '0')}° ${nomeDoLugar(percurso.lugar)}`
    : '';
  const era = textosDaEra(estado.era.chave);
  const textos = textosDosDetalhes();
  el('nome').textContent = `${textos.graficos}: ${era.legenda}`;
  el('tecnica').textContent = `${era.nome}${estado.emTransicao ? ` (${textos.transicao})` : ''}. ${era.tecnica}`;

  const m = medidor.atual();
  const fps = m.intervalo ? (1000 / m.intervalo.media).toFixed(0) : '–';
  el('medidas').textContent = [
    `FPS       ${fps} (${textos.maximo})`,
    `CPU       ${num(m.cpu)} ms`,
    `GPU       ${medidor.temGPU ? `${num(m.gpu)} ms` : textos.semAcesso}`,
    `${textos.imagem.padEnd(10)}${resolucao.w} × ${resolucao.h}`,
    `${textos.triangulos.padEnd(10)}${renderer.info.render.triangles.toLocaleString(lingua === 'pt' ? 'pt-PT' : 'en')}`,
    `${textos.desenhos.padEnd(10)}${renderer.info.render.calls}`,
  ].join('\n');
}

// --- Ciclo principal ---
let anterior = performance.now();
let ultimoPainel = -Infinity;
let eraAnterior = null;
let galeriaAnterior = false;

function ciclo(agora) {
  const dt = Math.min((agora - anterior) / 1000, 0.1);
  anterior = agora;

  // Durante o arranque, a cena não se desenha até o texto se apagar.
  if (terminal && atualizarPost(agora)) return;

  // O amortecimento exponencial dá o mesmo resultado a 60 ou a 144 Hz.
  const suave = 1 - Math.exp(-dt * 6);
  if (salto) {
    const agora2 = saltoEm(salto.plano, (agora - salto.inicio) / 1000);
    t = agora2.pagina / PAGINAS;
    agulhaForcada = agora2.agulha;
    anoDoSolForcado = agora2.anoDoSol;
    el('cortina').style.opacity = agora2.preto;
    if (agora2.acabou) terminarSalto();
  } else {
    t += (lerScroll() - t) * (movimentoReduzido.matches ? 1 : suave);
  }
  const fixo = tFixo;
  const parado = fixo !== null;
  const semOlhar = parado || movimentoReduzido.matches;
  // Com o separador escondido, o ciclo para. Ao voltar, o limite de dt evita um salto.
  relogio.avancar(dt, { parado, reduzido: movimentoReduzido.matches });
  olhar.x += ((semOlhar ? 0 : rato.x) - olhar.x) * (semOlhar ? 1 : suave);
  olhar.y += ((semOlhar ? 0 : rato.y) - olhar.y) * (semOlhar ? 1 : suave);

  medidor.iniciar(agora);
  // A animação de cada cena começa ao vê-la pelos binóculos e recomeça ao voltar a
  // entrar. A galeria não tem relógio (RETRATOS só tem as cenas).
  const { comBinoculos, pelosBinoculos } = percursoEm(fixo ?? t);
  acompanharCaixas(comBinoculos, semOlhar ? 1 : suave);
  const missao = relogio.missao(pelosBinoculos ? comBinoculos.lugar : null, parado || movimentoReduzido.matches);
  const quadro = desenhar(fixo ?? t, ajustesFixos, undefined, relogio.instante(parado), missao);
  medidor.terminar({
    pedido: quadro.pedido, vistaCompleta: quadro.vistaCompleta, binoculos: pelosBinoculos,
  });
  if (quadro.estado.era !== eraAnterior) {
    eraAnterior = quadro.estado.era;
    esquecerMedicoes();
  }
  // Com a paisagem a negro, o frame custa seis vezes menos: as medições recomeçam.
  const naGaleria = pelosBinoculos && (comBinoculos.galeria?.negro ?? 0) >= 1;
  if (naGaleria !== galeriaAnterior) {
    galeriaAnterior = naGaleria;
    esquecerMedicoes();
  }
  atualizarFicha(quadro.percurso);
  atualizarComando(quadro.percurso, agora);
  atualizarRadio(quadro.percurso, agora);
  atualizarSom(quadro.percurso, missao, parado || movimentoReduzido.matches);
  // Na abertura, com a criança à vista, os ecrãs estreitos sobem a coluna (estilo.css).
  document.body.classList.toggle('na-abertura', quadro.percurso.abertura && quadro.percurso.recuo > 0);
  atualizarFinal(quadro.percurso);
  assinalarDestino(quadro.percurso);

  if (agora - ultimoPainel > 250) {
    atualizarPaineis(quadro);
    ultimoPainel = agora;
  }
}

// Custo de um frame sem depender da frequência do ecrã. O readPixels no fim
// obriga a CPU a esperar que a GPU acabe todos os frames. Inclui CPU e GPU.
// Como bloqueia a página, só serve para testes e para o arranque sem extensão.
// Usa o nível pedido (por omissão, o melhor), e não o que está ativo no ecrã.
function custo(tAtual, opcoes = {}) {
  const { ajustes = {}, nivel = 0, n = 40, series = 5, aquecer = 10 } = opcoes;
  const { msaa = NIVEIS[nivel].msaa } = opcoes;
  const escolhido = { ...NIVEIS[nivel], msaa };
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  const esperar = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  for (let i = 0; i < aquecer; i += 1) desenhar(tAtual, ajustes, escolhido);
  esperar();
  const tempos = [];
  for (let s = 0; s < series; s += 1) {
    const inicio = performance.now();
    for (let i = 0; i < n; i += 1) desenhar(tAtual, ajustes, escolhido);
    esperar();
    tempos.push((performance.now() - inicio) / n);
  }
  esquecerMedicoes();
  tempos.sort((a, b) => a - b);
  return {
    mediana: +tempos[Math.floor(series / 2)].toFixed(2),
    min: +tempos[0].toFixed(2),
    max: +tempos[series - 1].toFixed(2),
  };
}

// Erro da névoa de Monte Carlo em função de N, com o relógio parado.
// Desenha a cena numa imagem pequena de floats (radiância linear, antes do tone
// mapping). A referência é a média de muitos desenhos com sementes próprias, e
// cada N usa sementes que a referência não usa. O erro é o RMSE da luminância,
// só nos píxeis da névoa, dividido pela luminância de uCorFuturo.
function erroMC(tAtual, opcoes = {}) {
  const {
    lista = [1, 2, 4, 8, 16, 32, 64, 128, 256], referencia = 4096, porDesenho = 64, repeticoes = 4, altura = 360,
  } = opcoes;
  const largura = Math.round(altura * camara.aspect);
  const alvo = new THREE.WebGLRenderTarget(largura, altura, { type: THREE.FloatType });
  const pixeis = new Float32Array(largura * altura * 4);
  const quadro = desenhar(tAtual, { amostrasMC: 1 });
  const instante = relogio.instante(true);
  const ler = (amostras, semente) => {
    nevoaMC.atualizar({ amostras, camara, pes: quadro.percurso.pes, instante, semente });
    nevoaMC.calcular(renderer, camara, largura, altura, { direto: true });
    renderer.setRenderTarget(alvo);
    renderer.render(cena, camara);
    renderer.readRenderTargetPixels(alvo, 0, 0, largura, altura, pixeis);
    const lum = new Float64Array(largura * altura);
    for (let i = 0; i < lum.length; i += 1) {
      lum[i] = 0.2126 * pixeis[i * 4] + 0.7152 * pixeis[i * 4 + 1] + 0.0722 * pixeis[i * 4 + 2];
    }
    return lum;
  };
  // Píxeis da névoa: sem ela, ficam com a cor de limpeza (negativa, de propósito).
  const limpeza = renderer.getClearColor(new THREE.Color());
  renderer.setClearColor(new THREE.Color(-1, -1, -1));
  const semNevoa = ler(0, 0);
  renderer.setClearColor(limpeza);
  const naNevoa = [...semNevoa.keys()].filter((i) => semNevoa[i] < 0);

  const ref = new Float64Array(largura * altura);
  const desenhos = referencia / porDesenho;
  for (let k = 0; k < desenhos; k += 1) {
    const lum = ler(porDesenho, 1_000_000 + k);
    for (const i of naNevoa) ref[i] += lum[i] / desenhos;
  }
  const corLum = 0.2126 * uniformsEra.uCorFuturo.value.r + 0.7152 * uniformsEra.uCorFuturo.value.g
    + 0.0722 * uniformsEra.uCorFuturo.value.b;
  const resultados = lista.map((n) => {
    let soma = 0;
    for (let r = 0; r < repeticoes; r += 1) {
      const lum = ler(n, 2_000_000 + n * 1000 + r);
      for (const i of naNevoa) soma += (lum[i] - ref[i]) ** 2;
    }
    return { n, rmse: Math.sqrt(soma / (naNevoa.length * repeticoes)) / corLum };
  });
  // Declive da reta em log-log, pelos mínimos quadrados.
  const xs = resultados.map((r) => Math.log(r.n));
  const ys = resultados.map((r) => Math.log(r.rmse));
  const mx = xs.reduce((a, b) => a + b) / xs.length;
  const my = ys.reduce((a, b) => a + b) / ys.length;
  const declive = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  renderer.setRenderTarget(null);
  alvo.dispose();
  return {
    imagem: `${largura} × ${altura}`, pixeisNaNevoa: naNevoa.length, referencia,
    declive: +declive.toFixed(3), resultados: resultados.map((r) => ({ n: r.n, rmse: +r.rmse.toPrecision(4) })),
  };
}

// O botão mede cada era com custo(), sempre no melhor nível. A página para durante alguns segundos.
async function medir() {
  if (el('medir').disabled) return;
  el('medir').disabled = true;
  const resultados = [];
  const textos = textosDosDetalhes();
  try {
    for (const era of ERAS) {
      const { nome } = textosDaEra(era.chave);
      el('relatorio').textContent = textos.aMedir(nome);
      // Dá tempo ao browser para mostrar o texto antes de a página parar.
      await new Promise((resolver) => setTimeout(resolver, 60));
      const tEra = era.pagina / PAGINAS; // em cada era.pagina, a era está parada
      const { w, h } = desenhar(tEra, {}, NIVEIS[0]).resolucao;
      resultados.push({ era: nome, w, h, ...custo(tEra, { n: 15, series: 3 }) });
    }
    el('relatorio').textContent = [
      `${textos.ecra} ${pos.largura} × ${pos.altura}, MSAA ${pos.amostras}×`,
      ...resultados.map(
        (r) => `${r.era} · ${r.w} × ${r.h}: ${r.mediana} ms (${r.min} ${textos.a} ${r.max})`
      ),
      textos.alvo,
    ].join('\n');
    window.vigia.resultados = resultados;
    console.log('[medição]', JSON.stringify(resultados));
  } finally {
    el('medir').disabled = false;
  }
}
el('medir').addEventListener('click', medir);
el('medir').textContent = textosDosDetalhes().medir;
el('atalhos-tecnicos').textContent = textosDosDetalhes().atalhos;

// Distância, em metros, ao objeto mais próximo dentro do campo de visão.
// Serve para saber se a câmara está demasiado perto de uma parede.
function folga(pagina) {
  desenhar(pagina / PAGINAS);
  cena.updateMatrixWorld();
  const raio = new THREE.Raycaster();
  let minima = Infinity;
  for (const x of [-0.6, 0, 0.6]) {
    for (const y of [-0.6, 0, 0.6]) {
      raio.setFromCamera(new THREE.Vector2(x, y), camara);
      const choque = raio.intersectObject(mundo, true)[0];
      if (choque) minima = Math.min(minima, choque.distance);
    }
  }
  return +minima.toFixed(2);
}

function fixar(valor, ajustes = {}) {
  tFixo = valor;
  ajustesFixos = ajustes;
  esquecerMedicoes();
}

// --- Arranque sem a extensão de medição ---
// Mede as duas vistas mais pesadas: a mesa, no fim da transição para PBR, e a
// vista final. Um nível só serve se as duas couberem no limite.
// A vista final já não é a última página: aí só há a névoa e a personagem.
const VISTAS_PESADAS = [27.7, MARCOS.final.inicio]; // 27,7: a mesa, depois do rádio de 2019

function testarNoArranque() {
  const inicio = performance.now();
  // Os primeiros frames demoram muito mais, mesmo depois de compilar os shaders.
  // Aquece-se durante um tempo fixo, porque o número de frames depende da máquina.
  while (performance.now() - inicio < LIMITES.aquecimento) {
    for (const pagina of VISTAS_PESADAS) custo(pagina / PAGINAS, { n: 2, series: 1, aquecer: 0 });
  }
  const tempos = {};
  qualidade.definir(escolherNoArranque((nivel) => {
    const opcoes = { nivel: NIVEIS.indexOf(nivel), n: 4, series: 3, aquecer: 4 };
    const medidas = VISTAS_PESADAS.map((pagina) => custo(pagina / PAGINAS, opcoes).mediana);
    tempos[nivel.nome] = medidas;
    return Math.max(...medidas);
  }));
  window.vigia.arranque = { ms: Math.round(performance.now() - inicio), tempos };
  // Para a última vista medida não aparecer no ecrã.
  desenhar(t, {}, undefined, relogio.instante());
}

// Só se testa uma vez por visita, e só se o modo automático precisar.
function testarSeForPreciso() {
  if (!medidor.temGPU && automatico() && !window.vigia.arranque) testarNoArranque();
}

// Acesso pela consola, para testes: vigia.fixar(0.5), vigia.fixar(0, { luzFixa: 0 }),
// vigia.fixar(null), vigia.medir(), vigia.nivel(2), vigia.nivel(null), vigia.relogio(12)
window.vigia = {
  // Igual a fixar(), mas em páginas do percurso (as unidades de percurso.js).
  pagina: (valor, ajustes) => fixar(valor / PAGINAS, ajustes),
  // Ouve uma comunicação do rádio já: vigia.radio('filha', { filtro: false }).
  radio: ouvirRadio,
  // O som geral ligado ou não, e o ganho de cada AudioContext.
  som: estadoDoSom,
  // Para testar os cortes escondidos, força a agulha e o ano do sol (null liberta).
  forcarSalto: (agulha = null, anoDoSol = null) => { agulhaForcada = agulha; anoDoSolForcado = anoDoSol; },
  folga,
  cena,
  fixar,
  medir,
  custo,
  erroMC,
  nevoa: () => nevoaMC.estado(),
  estado: () => ({ t, tFixo, ...percursoEm(tFixo ?? t) }),
  // Desenha um frame fora do ciclo, o que também funciona num separador escondido.
  desenhar: (valor) => { const q = desenhar(valor); atualizarFicha(q.percurso); atualizarPaineis(q); return q; },
  gpu: () => nomeDaGPU() ?? 'não revelada',
  amostras: () => pos.amostras,
  // Força um nível (0 a 4). Com null, volta ao que estava escolhido.
  nivel: (indice) => {
    if (indice !== null && !NIVEIS[indice]) throw new RangeError('O nível vai de 0 a 4.');
    nivelFixo = indice;
    esquecerMedicoes();
  },
  qualidade: () => ({ ...NIVEIS[indiceDoNivel()], indice: indiceDoNivel(), automatico: automatico() }),
  // Escolhe o instante do movimento contínuo e da missão em Moura, em segundos.
  // Com null, volta ao relógio.
  galeria: (x, y) => galeria.estado(x, y),
  relogio: (segundos) => relogio.escolher(segundos),
  // Fração dos blocos visíveis no fim do arranque, para ver uma imagem a meio (null = todos).
  aparecer: (valor) => { aparecer = valor ?? 1; },
  arranque: null, // tempos do teste do arranque, se tiver sido feito
  resultados: null,
};

// --- Detalhes técnicos e créditos ---
// A história está sempre à vista. A parte técnica só aparece a quem a pede.
const comDetalhes = () => document.body.classList.contains('com-detalhes');
function mostrarDetalhes(visiveis) {
  document.body.classList.toggle('com-detalhes', visiveis);
  document.querySelector('.ajuda [data-acao="detalhes"]')?.setAttribute('aria-expanded', visiveis);
}

function ligacaoExterna(texto, endereco) {
  const a = document.createElement('a');
  a.href = endereco;
  a.textContent = texto;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function criarCreditos() {
  const textos = textosDosCreditos();
  const caixa = el('creditos');
  caixa.querySelector('h2').textContent = textos.titulo;
  caixa.querySelector('button').textContent = textos.fechar;
  caixa.querySelector('p').textContent = textos.resto;
  caixa.querySelector('ul').replaceChildren(...textos.itens.map((item) => {
    const linha = document.createElement('li');
    linha.append(ligacaoExterna(item.nome, item.ligacao), '. ');
    if (item.licenca) linha.append(`${textos.licenca}: `, ligacaoExterna(item.licenca, item.texto), '. ');
    if (item.nota) linha.append(item.nota);
    return linha;
  }));
  // O clique não chega à cena.
  caixa.addEventListener('click', (e) => e.stopPropagation());
}
criarCreditos();

// --- Barra de comandos e língua ---
function mostrarBarra(qual) {
  const textos = textosDaBarra();
  const itens = textos[qual].map((item) => {
    const caixa = document.createElement('span');
    if (!item.botao) {
      caixa.textContent = item.dica ?? item;
      if (item.dica) caixa.className = 'dica';
      return caixa;
    }
    const botao = document.createElement('button');
    botao.type = 'button';
    const [prefixo, nome] = item.texto.split(': ');
    if (nome) {
      const teclaDoBotao = document.createElement('span');
      teclaDoBotao.className = 'tecla';
      teclaDoBotao.textContent = `${prefixo}: `;
      botao.append(teclaDoBotao, nome);
    } else botao.textContent = item.texto;
    botao.dataset.acao = item.botao;
    const acoes = {
      lingua: mudarLingua,
      saltar: saltarPost,
      recomecar,
      detalhes: () => mostrarDetalhes(!comDetalhes()),
      creditos: () => el('creditos').showModal(),
    };
    botao.addEventListener('click', acoes[item.botao]);
    if (item.botao === 'detalhes') {
      botao.setAttribute('aria-controls', 'detalhes');
      botao.setAttribute('aria-expanded', comDetalhes());
    }
    caixa.append(botao);
    return caixa;
  });
  const barra = document.querySelector('.ajuda');
  barra.setAttribute('aria-label', textos.rotulo);
  barra.replaceChildren(...itens); // os pontos entre eles são CSS
}

// A língua fica fixada ao carregar (textos.js), por isso muda-se recarregando a
// página. Guarda-se onde se estava e se o arranque já acabou, para não o repetir.
// Também se guarda o nível escolhido pelo teste do arranque, que só se faz uma vez.
const CHAVE_RETOMAR = 'vigia.retomar';

function mudarLingua() {
  const destino = new URL(location.href);
  if (lingua === 'pt') destino.searchParams.set('lang', 'en');
  else destino.searchParams.delete('lang');
  try {
    sessionStorage.setItem(CHAVE_RETOMAR, JSON.stringify({
      // O destino do scroll, e não o t suavizado, que ainda pode estar a chegar lá.
      pagina: (tFixo ?? lerScroll()) * PAGINAS,
      postFeito: !terminal,
      detalhes: comDetalhes(),
      nivel: window.vigia.arranque ? qualidade.indice : null,
    }));
  } catch { /* sem sessionStorage, a visita recomeça no início */ }
  location.replace(destino);
}

function lerRetomar() {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(CHAVE_RETOMAR));
    sessionStorage.removeItem(CHAVE_RETOMAR);
    return guardado;
  } catch {
    return null;
  }
}

// --- Arranque ---
// O arranque bloqueia o scroll em t = 0. Ao recarregar, o browser não repõe o
// scroll: a página começa sempre no topo, ou onde estava antes de mudar de língua.
let terminal = null;
let arranque = null; // depois do S: { plano, linhas, impressas, relogio, ctx }
let saindo = false; // Esc à espera do teste da qualidade
let somDoPost = null; // o AudioContext do arranque, para o Esc o poder fechar
let saidaDoPost = null;
let teclasDoPost = null; // o AudioBuffer com as 8 teclas, quando chegar
let teclasTocadas = 0;

function fecharSom() {
  if (somDoPost && somDoPost.state !== 'closed') somDoPost.close().catch(() => {});
  somDoPost = null;
  saidaDoPost = null;
  teclasDoPost = null;
}

// O som das teclas. O browser só deixa tocar som depois de um gesto (uma tecla,
// um clique ou um toque), por isso o AudioContext cria-se ao abrir a página e
// acorda no primeiro gesto. Até lá, a escrita é em silêncio. Se o browser já
// deixar tocar som (por exemplo, num site muito visitado), ouve-se desde o início.
function criarSomDoPost() {
  try {
    somDoPost = new AudioContext();
    saidaDoPost = saidaGeral(somDoPost);
    const ctx = somDoPost;
    carregarTeclas(ctx).then((b) => { if (somDoPost === ctx) teclasDoPost = b; }).catch(() => {});
  } catch { /* sem Web Audio: segue sem som */ }
}
function acordarSom() {
  if (terminal && somDoPost?.state === 'suspended') somDoPost.resume().catch(() => {});
}
for (const evento of ['keydown', 'pointerdown']) addEventListener(evento, acordarSom, { capture: true });

function tocarTeclas(n, msEntre) {
  if (somDoPost?.state !== 'running' || !teclasDoPost) return;
  const agora = somDoPost.currentTime;
  for (let i = 0; i < n; i += 1) tecla(somDoPost, saidaDoPost, agora + (i * msEntre) / 1000, teclasDoPost, (teclasTocadas += 1));
}
history.scrollRestoration = 'manual';

const precisaDoTeste = () => !medidor.temGPU && automatico() && !window.vigia.arranque;
// Deixa o browser mostrar a última linha antes de um passo que bloqueia a página.
const depoisDeMostrar = (funcao) => requestAnimationFrame(() => setTimeout(funcao, 0));

function terminarPost() {
  terminal.esconder();
  terminal = null;
  aparecer = 1;
  document.body.classList.remove('em-post');
  mostrarBarra('visita');
  t = lerScroll();
  anterior = performance.now();
}

// Ao clicar na tecla Esc vai logo para 1986, sem som. Sem a extensão de medição, o teste da
// qualidade faz-se na mesma (uma vez por visita), com a linha de espera.
function saltarPost() {
  if (!terminal || saindo) return;
  fecharSom();
  arranque = null;
  ambienteDesde = 0; // sem os grilos do arranque, o ambiente entra já
  if (!precisaDoTeste()) {
    terminarPost();
    return;
  }
  saindo = true;
  terminal.limpar();
  terminal.imprimir(textosDoPost().aMedir);
  depoisDeMostrar(() => {
    testarNoArranque();
    saindo = false;
    terminarPost();
  });
}

// A linha da qualidade: o resultado do teste, ou o modo escolhido.
function linhaDaQualidade(textos) {
  const tempos = window.vigia.arranque?.tempos;
  const nivel = NIVEIS[qualidade.indice].nome;
  if (tempos?.[nivel] && modo === 'auto') {
    const ms = Math.max(...tempos[nivel]).toLocaleString(lingua === 'pt' ? 'pt-PT' : 'en', { maximumFractionDigits: 2 });
    return textos.qualidadeMedida(nomeDoNivel(nivel, pos.amostras), ms);
  }
  if (automatico() && medidor.temGPU) return textos.qualidadeNaVisita;
  return textos.qualidadeEscolhida(nomeDoModo(modo));
}

// S: as verificações reais, o som e a chamada. O S é um gesto, por isso o
// AudioContext do arranque acorda aqui, se ainda estava parado.
function arrancar() {
  if (!somDoPost) criarSomDoPost();
  prepararSomDaVisita();
  let ctx = somDoPost;
  ctx?.resume().catch(() => {});
  const textos = textosDoPost();
  const comTeste = precisaDoTeste();
  if (comTeste) terminal.imprimir(textos.aMedir);
  depoisDeMostrar(() => {
    if (!terminal || saindo) return; // Esc entretanto
    if (comTeste) testarNoArranque();
    terminal.imprimir(linhaDaQualidade(textos));
    const linhas = [
      textos.webgl,
      textos.gpu(nomeDaGPU()),
      textos.carregamento(Math.round(prontosEm)),
      textos.shaders(primeiroFrame.programas, primeiroFrame.ms),
    ];
    const ligacao = gerarLigacao({ versao: 'curta' });
    const plano = planoDoArranque(linhas.length, ligacao);
    // As marcas seguem o relógio do áudio. Sem som, o do ecrã, com os mesmos tempos.
    let relogioDoPost;
    if (ctx?.state === 'running') {
      const saida = saidaDoPost;
      const t0 = ctx.currentTime + 0.1;
      post(ctx, saida, t0);
      tocarLigacao(ctx, saida, t0 + plano.chamada, ligacao);
      grilos(ctx, saida, t0 + plano.grilos, 5);
      // Os grilos contínuos entram por baixo da cauda dos do arranque (5 s).
      ambienteDesde = performance.now() + (0.1 + plano.grilos + 2.5) * 1000;
      relogioDoPost = () => ctx.currentTime - t0;
      setTimeout(() => { if (somDoPost === ctx) fecharSom(); }, (plano.grilos + 6) * 1000);
    } else {
      fecharSom();
      ctx = null;
      const t0 = performance.now() / 1000 + 0.1;
      relogioDoPost = () => performance.now() / 1000 - t0;
    }
    arranque = { plano, linhas, impressas: 0, relogio: relogioDoPost, ctx };
    window.vigia.post = { comSom: ctx !== null, metal: plano.metal, fim: plano.fim };
  });
}

// Em cada frame do arranque. Devolve true enquanto a cena não se desenha.
function atualizarPost(agora) {
  terminal.atualizar(agora);
  if (!arranque) return true;
  const s = arranque.relogio();
  const estado = arranqueEm(arranque.plano, s);
  while (arranque.impressas < estado.linhas) terminal.imprimir(arranque.linhas[arranque.impressas++]);
  if (!estado.desenhar) return true;
  terminal.esconder();
  aparecer = estado.aparecer;
  const registo = window.vigia.post;
  if (aparecer > 0 && registo.primeiro === undefined) {
    registo.primeiro = +s.toFixed(4);
    registo.atrasoMs = +((s - arranque.plano.metal) * 1000).toFixed(1);
    registo.latenciaDoSomMs = arranque.ctx ? +(arranque.ctx.outputLatency * 1000).toFixed(1) : null;
    console.log('[arranque] primeiros blocos', JSON.stringify(registo));
  }
  if (estado.acabou) {
    arranque = null;
    terminarPost();
  }
  return false;
}

const retomar = lerRetomar();
mostrarDetalhes(Boolean(retomar?.detalhes));
const parametros = new URLSearchParams(location.search);
const semPost = parametros.get('post') === '0'; // para testes
// Quem escolheu a animação no terminal do site já respondeu à pergunta do arranque.
const semPergunta = parametros.get('inicio') === '1';
const ritmoDoPost = { ...RITMO };
for (const chave of ['letra', 'irregular']) {
  const valor = Number(parametros.get(chave));
  if (parametros.has(chave) && Number.isFinite(valor) && valor >= 0) ritmoDoPost[chave] = valor;
}
if (retomar?.nivel != null && NIVEIS[retomar.nivel]) {
  qualidade.definir(retomar.nivel);
  window.vigia.arranque = { retomado: true };
}
if (retomar?.postFeito || semPost) {
  document.body.classList.remove('em-post');
  el('terminal').hidden = true;
  mostrarBarra('visita');
  scrollTo({ top: topoDaPagina(retomar?.pagina ?? 0), behavior: 'instant' });
  t = lerScroll();
  testarSeForPreciso();
} else {
  scrollTo({ top: 0, behavior: 'instant' });
  mostrarBarra('post');
  criarSomDoPost();
  terminal = new Terminal(el('terminal'), textosDoPost(), { aoSim: arrancar, aoTeclar: tocarTeclas, ritmo: ritmoDoPost, semPergunta });
}

// O primeiro frame compila os shaders. Mede-se aqui, com o cursor já a piscar
// (é CSS), e o resultado aparece nas verificações depois do S.
function medirPrimeiroFrame() {
  const inicio = performance.now();
  desenhar(0);
  const pixel = new Uint8Array(4);
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // espera pela GPU
  return { programas: renderer.info.programs.length, ms: Math.round(performance.now() - inicio) };
}
const primeiroFrame = medirPrimeiroFrame();
window.vigia.carregamento = { modulos: Math.round(prontosEm), ...primeiroFrame };
console.log('[arranque]', JSON.stringify(window.vigia.carregamento));
terminal?.iniciar(performance.now());
renderer.setAnimationLoop(ciclo);
