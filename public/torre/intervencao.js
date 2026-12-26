// A intervenção completa da equipa UEPS em Moura, vista pelos binóculos. 
// Helicóptero com balde, água, água dos bombitos, oliveiras e equipa (modelo-equipa.js). 
// O helicóptero segue as formas reais, mas sem matrícula, números, bandeira nem a pintura exata.
// Onde está cada coisa em cada instante: missao.js, equipa.js e recolha.js.

import * as THREE from 'three';
import { apagadoEm } from './chamas.js';
import { BOMBITOS, EQUIPA, VOO, aguaDoBombito, jatoEm } from './equipa.js';
import { comGrosso, juntar, tubo } from './geometria.js';
import { texturaDeRuido } from './incendio.js';
import { CEU, NEVOA, PERSPETIVA_AEREA, criarMaterial, uniformsEra } from './material.js';
import {
  BALDE, CHEGADAS, HELICOPTERO, OLIVEIRAS, QUEDA, aguaLargada, frenteDoFogo, gotaEm,
  tempoDaPassagem,
} from './missao.js';
import { criarEquipa } from './modelo-equipa.js';
import { anguloEm, deslocamentoEm } from './movimento.js';
import { ANGULO_DA_TAMPA, CESTO, PORTAS, baldeEm, cestoEm, portasEm, vooEm } from './recolha.js';

const RAD = Math.PI / 180;

// Voltas por ciclo de 80 s. O rotor principal dá 3 por segundo.
// A 30 FPS, roda 36 graus por frame. Com 3 pás iguais, só pareceria
// andar para trás a partir de 60 graus (aliasing temporal).
const VOLTAS = { rotor: 240, cauda: 400, vapor: 4, fumarolas: 9 };

// --- Fuselagem: secções ao longo do eixo ---
// Cada uma: [x, centro em y, meia altura, meia largura]. +X é o nariz.
const FUSELAGEM = [
  [2.6, -0.28, 0.02, 0.02],
  [2.57, -0.28, 0.24, 0.26],
  [2.47, -0.26, 0.41, 0.43],
  [2.28, -0.22, 0.56, 0.57],
  [2.0, -0.15, 0.71, 0.7],
  [1.5, -0.02, 0.89, 0.83],
  [0.9, 0.06, 0.98, 0.9],
  [0, 0.08, 1.0, 0.92],
  [-0.9, 0.12, 0.92, 0.86],
  [-1.6, 0.24, 0.68, 0.62],
  [-2.3, 0.38, 0.42, 0.38],
  [-3.1, 0.46, 0.28, 0.25],
  [-5.4, 0.58, 0.18, 0.15],
  [-7.05, 0.66, 0.12, 0.1],
  [-7.15, 0.66, 0.02, 0.02],
];
// Carenagem alta junto ao mastro, com o motor.
const CARENAGEM = [
  [0.95, 0.92, 0.04, 0.16],
  [0.7, 1.02, 0.22, 0.32],
  [0.2, 1.14, 0.36, 0.42],
  [-0.6, 1.2, 0.38, 0.44],
  [-1.3, 1.12, 0.34, 0.38],
  [-1.85, 0.98, 0.24, 0.24],
  [-2.05, 0.92, 0.04, 0.08],
];

// Ponto da superfície: x ao longo do eixo e ângulo a partir do topo (90 = lado
// direito, +Z). O expoente torna a secção um pouco mais quadrada do que uma elipse.
function pontoDaSuperficie(seccoes, x, angulo, folga = 0) {
  let i = 0;
  while (i < seccoes.length - 2 && x < seccoes[i + 1][0]) i += 1;
  const a = seccoes[i];
  const b = seccoes[i + 1];
  const k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  const [cy, altura, largura] = [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  const arredondar = (v) => Math.sign(v) * Math.abs(v) ** 0.86;
  return [x, cy + (altura + folga) * arredondar(c), (largura + folga) * arredondar(s)];
}

// Malha entre dois valores de x e dois ângulos. Serve para o corpo inteiro e
// para os vidros, que acompanham a curvatura.
function superficie(seccoes, xs, angulos, folga = 0) {
  const posicoes = [];
  const uvs = [];
  const indices = [];
  const colunas = angulos.length;
  xs.forEach((x, i) => angulos.forEach((angulo, j) => {
    posicoes.push(...pontoDaSuperficie(seccoes, x, angulo, folga));
    uvs.push(x / 3, angulo / 3);
    if (i < xs.length - 1 && j < colunas - 1) {
      const a = i * colunas + j;
      indices.push(a, a + colunas, a + 1, a + 1, a + colunas, a + colunas + 1);
    }
  }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Afastamento dos vidros, em metros. A 112 m e com o plano próximo a 5 cm, um
// passo da profundidade (24 bits) vale cerca de 1,5 cm. Os vidros têm de ficar
// vários passos à frente da fuselagem.
const FOLGA_VIDRO = 0.07;

const entre = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// Corpo fechado à volta do eixo. As normais da costura são copiadas, para ela não se ver.
function corpo(seccoes) {
  const LADOS = 28;
  const geo = superficie(seccoes, seccoes.map(([x]) => x), entre(0, 2 * Math.PI, LADOS));
  const n = geo.getAttribute('normal');
  for (let i = 0; i < seccoes.length; i += 1) {
    const a = i * (LADOS + 1);
    const b = a + LADOS;
    const media = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)];
    const tamanho = Math.hypot(...media) || 1;
    for (const k of [a, b]) n.setXYZ(k, ...media.map((v) => v / tamanho));
  }
  return geo;
}

export function criarIntervencao(cena, detalhe) {
  const material = (cor, opcoes = {}) =>
    criarMaterial({ cor, detalhe, rugosidade: 0.85, contraste: 0.2, relevo: 0, ...opcoes });
  const M = {
    vermelho: material('#c4281c', { rugosidade: 0.35, contraste: 0.05 }),
    porta: material('#c4281c', { rugosidade: 0.35, contraste: 0.05 }),
    vao: material('#1c1d1e'),
    vidroDaPorta: material('#18242c', { rugosidade: 0.12, contraste: 0 }),
    vidro: material('#18242c', { rugosidade: 0.12, contraste: 0 }),
    metal: material('#6c7377', { rugosidade: 0.45 }),
    rede: material('#4b4f51', { contraste: 0.6 }),
    armacao: material('#949ca0', { rugosidade: 0.4 }),
    pas: material('#34383b', { rugosidade: 0.6 }),
    lona: material('#a5261f', { rugosidade: 0.75, contraste: 0.5 }),
    preto: material('#1c1d1e'),
    tronco: material('#5a4a3c', { contraste: 0.9 }),
    ardido: material('#221d1a'),
    folha: material('#7f8d68', { rugosidade: 0.9, contraste: 1.1 }),
  };

  // Com a tampa ou as portas abertas, vê-se o lado de dentro.
  M.rede.side = THREE.DoubleSide;
  M.porta.side = THREE.DoubleSide;
  // O vão, a chapa e o vidro das portas estão a menos de um passo da profundidade
  // uns dos outros. Cada um é puxado para a frente mais uns passos do que o
  // anterior, mas só com alguma porta aberta.
  const DAS_PORTAS = [M.vao, M.porta, M.vidroDaPorta];
  DAS_PORTAS.forEach((m, i) => {
    m.polygonOffsetFactor = 0;
    m.polygonOffsetUnits = -2 - 3 * i;
  });

  const malha = (pai, geometria, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(comGrosso(geometria), mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };

  // --- Helicóptero ---
  const heli = new THREE.Group();
  heli.scale.setScalar(HELICOPTERO.escala);
  heli.rotation.y = HELICOPTERO.rumo * RAD;
  cena.add(heli);

  malha(heli, corpo(FUSELAGEM), M.vermelho);
  malha(heli, corpo(CARENAGEM), M.vermelho);
  // Pedaço da fuselagem de um dos lados (1 = direito, -1 = esquerdo).
  const pedaco = (lado, x0, x1, a0, a1, folga) => {
    // Os ângulos trocam de ordem do outro lado, para a frente ficar para fora.
    const angulos = entre(a0 * RAD, a1 * RAD, 8).map((a) => a * lado);
    if (lado < 0) angulos.reverse();
    return superficie(FUSELAGEM, entre(x1, x0, 8), angulos, folga);
  };

  // --- Portas do lado esquerdo ---
  // A chapa e o vão escuro só se desenham com a porta aberta. Fechada, o
  // helicóptero fica como antes. As folgas são de vários passos da profundidade,
  // como nos vidros. O eixo da porta da frente fica em x = "eixo".
  const criarPorta = ({ de, ate }, baixo, eixo = 0) => {
    const lado = eixo ? pontoDaSuperficie(FUSELAGEM, eixo, -90 * RAD)[2] : 0;
    const vao = malha(heli, pedaco(-1, de, ate, 50, baixo, 0.035), M.vao);
    const porta = new THREE.Group();
    porta.position.set(eixo, 0, lado);
    const dentro = new THREE.Group(); // peças nas coordenadas do helicóptero
    dentro.position.set(-eixo, 0, -lado);
    porta.add(dentro);
    heli.add(porta);
    const chapa = malha(dentro, pedaco(-1, de, ate, 50, baixo, 0.05), M.porta);
    return { porta, dentro, lado, abrir: (aberta) => { vao.visible = chapa.visible = aberta > 0; } };
  };
  const portaTras = criarPorta(PORTAS.tras, 116);
  const portaFrente = criarPorta(PORTAS.frente, 120, PORTAS.frente.ate);

  // "esquerda" é onde fica o vidro do lado esquerdo. Os das portas abrem com elas.
  const vidro = (x0, x1, a0, a1, esquerda = heli) => {
    malha(heli, pedaco(1, x0, x1, a0, a1, FOLGA_VIDRO), M.vidro);
    malha(esquerda, pedaco(-1, x0, x1, a0, a1, FOLGA_VIDRO), esquerda === heli ? M.vidro : M.vidroDaPorta);
  };
  vidro(1.2, 2.3, 4, 74);    // para-brisas, com um montante ao meio
  vidro(1.75, 2.35, 104, 138); // janela inferior do nariz
  vidro(0.2, 1.08, 54, 90, portaFrente.dentro); // porta da frente
  vidro(0.3, 1.0, 97, 114, portaFrente.dentro); // janela baixa da porta
  vidro(-0.5, 0.05, 56, 86, portaTras.dentro);  // janela de trás
  malha(heli, tubo([-1.65, 1.22, 0], [-2.35, 1.4, 0], 0.2, 0.22, 16), M.preto); // escape

  // Deriva: sobe e continua por baixo da cauda.
  const perfil = new THREE.Shape();
  perfil.moveTo(-6.35, 0.72);
  perfil.lineTo(-7.2, 2.15);
  perfil.lineTo(-7.55, 2.15);
  perfil.lineTo(-7.1, 0.65);
  perfil.lineTo(-7.35, -0.35);
  perfil.lineTo(-7.05, -0.35);
  perfil.lineTo(-6.45, 0.55);
  malha(heli, new THREE.ExtrudeGeometry(perfil, { depth: 0.1, bevelEnabled: false }), M.vermelho, 0, 0, -0.05);
  malha(heli, new THREE.BoxGeometry(0.5, 0.06, 2.3), M.vermelho, -5.3, 0.6, 0);

  // Patins: dois tubos com a ponta levantada, ligados por quatro braços.
  for (const z of [-1.08, 1.08]) {
    malha(heli, tubo([-1.75, -1.62, z], [1.55, -1.62, z], 0.055), M.metal);
    malha(heli, tubo([1.53, -1.62, z], [2.1, -1.38, z], 0.055), M.metal);
    for (const x of [-1.0, 0.95]) {
      malha(heli, tubo([x, -0.7, z * 0.4], [x, -1.62, z], 0.05), M.metal);
    }
  }

  // Rotor principal, com três pás. A voar, as pás
  // levantam um pouco. Só vergam para baixo com o rotor parado.
  malha(heli, tubo([-0.1, 1.45, 0], [-0.1, 2.12, 0], 0.11, 0.08), M.metal);
  const rotor = new THREE.Group();
  rotor.position.set(-0.1, 2.15, 0);
  heli.add(rotor);
  malha(rotor, new THREE.CylinderGeometry(0.2, 0.24, 0.14, 16), M.vermelho);
  for (let i = 0; i < 3; i += 1) {
    const braco = new THREE.Group();
    braco.rotation.y = (i * 2 * Math.PI) / 3;
    rotor.add(braco);
    const pa = new THREE.Group();
    pa.rotation.z = 2.5 * RAD;
    braco.add(pa);
    malha(pa, new THREE.BoxGeometry(0.9, 0.07, 0.12), M.metal, 0.55, 0, 0);
    malha(pa, new THREE.BoxGeometry(4.4, 0.035, 0.32), M.pas, 3.15, 0, 0);
  }
  const rotorCauda = new THREE.Group();
  rotorCauda.position.set(-6.75, 0.72, 0.28);
  heli.add(rotorCauda);
  malha(heli, tubo([-6.75, 0.7, 0], [-6.75, 0.72, 0.3], 0.06), M.metal);
  malha(rotorCauda, new THREE.BoxGeometry(1.85, 0.17, 0.03), M.pas);

  // --- Cesto, do lado esquerdo (-Z) ---
  // Duas metades de rede, como uma concha: a de baixo fica presa ao helicóptero, e
  // a tampa roda na dobradiça, junto à fuselagem. A esta distância, a rede só se
  // veria como um tom escuro. Por isso, é uma chapa escura com uma armação à volta.
  const meioCesto = (pai, sinal) => {
    const comprido = CESTO.ate - CESTO.de;
    // Meia volta aberta para cima (sinal 1) ou para baixo (-1).
    const arco = (n) => entre(0, Math.PI, n).map((a) =>
      [-CESTO.raio + CESTO.raio * Math.cos(a), -sinal * CESTO.raio * 0.85 * Math.sin(a)]);
    const posicoes = [];
    const indices = [];
    arco(10).forEach(([z, y], i) => {
      posicoes.push(0, y, z, comprido, y, z);
      if (i < 10) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    });
    const concha = new THREE.BufferGeometry();
    concha.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
    concha.setAttribute('uv', new THREE.Float32BufferAttribute(posicoes.flatMap((_, i) =>
      (i % 3 ? [] : [posicoes[i], posicoes[i + 1]])), 2));
    if (sinal < 0) indices.reverse();
    concha.setIndex(indices);
    concha.computeVertexNormals();
    malha(pai, concha, M.rede);
    const barra = (a, b) => tubo(a, b, 0.022, 0.022, 6);
    const barras = arco(4).map(([z, y]) => barra([0, y, z], [comprido, y, z]));
    for (const x of entre(0, comprido, 3)) {
      const pontos = arco(6).map(([z, y]) => [x, y, z]);
      for (let i = 0; i < 6; i += 1) barras.push(barra(pontos[i], pontos[i + 1]));
    }
    malha(pai, juntar(barras), M.armacao);
  };
  const cesto = new THREE.Group();
  cesto.position.set(CESTO.de, CESTO.y, CESTO.dobradica);
  heli.add(cesto);
  meioCesto(cesto, 1);
  const tampa = new THREE.Group();
  cesto.add(tampa);
  meioCesto(tampa, -1);
  // Braços que o seguram. A fuselagem estreita para trás.
  for (const [x, y, z] of [[-1.2, -0.5, -0.55], [-2.05, -0.1, -0.38]]) {
    malha(heli, tubo([x, y, z], [x, CESTO.y, CESTO.dobradica], 0.035), M.metal);
  }

  // --- Balde flexível ---
  // Está na cena, e não no helicóptero, porque depois é desligado dele. O centro
  // do fundo fica na origem. Os cabos são um grupo à parte, que encolhe quando
  // ficam frouxos ou são arrumados.
  const balde = new THREE.Group();
  balde.scale.setScalar(HELICOPTERO.escala);
  cena.add(balde);
  const gota = [
    [0.1, 0], [0.16, 0.03], [0.17, 0.14], [0.34, 0.34], [0.55, 0.66],
    [0.63, 0.92], [0.6, 1.15], [0.52, 1.34],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const lona = new THREE.Group();
  balde.add(lona);
  malha(lona, new THREE.LatheGeometry(gota, 20), M.lona);
  malha(lona, new THREE.TorusGeometry(0.52, 0.03, 6, 20).rotateX(Math.PI / 2), M.preto, 0, BALDE.altura, 0);
  malha(lona, new THREE.CylinderGeometry(0.17, 0.15, 0.16, 12), M.preto, 0, 0.04, 0);
  const cabos = new THREE.Group();
  cabos.position.y = BALDE.altura;
  balde.add(cabos);
  const juncao = [0, BALDE.cabo - 0.35, 0];
  malha(cabos, tubo([0, BALDE.cabo + 0.2, 0], juncao, 0.025, 0.025, 6), M.preto);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * 2 * Math.PI;
    malha(cabos, tubo(juncao, [Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52], 0.013, 0.013, 5), M.preto);
  }

  // --- Objetos repetidos: um desenho por peça, com várias instâncias ---
  const instancias = (geometria, mat, matrizes) => {
    const m = new THREE.InstancedMesh(comGrosso(geometria), mat, matrizes.length);
    matrizes.forEach((matriz, i) => m.setMatrixAt(i, matriz));
    cena.add(m);
  };
  const lugar = (x, z, rumo = 0, escala = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rumo * RAD),
    new THREE.Vector3(escala, escala, escala)
  );

  // --- Oliveiras: tronco torcido e copa larga e prateada ---
  const oliveiras = OLIVEIRAS.map((o) => lugar(...o));
  const copa = new THREE.IcosahedronGeometry(1, 3);
  const p = copa.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * Math.sin(x * 7 + y * 4) + 0.1 * Math.sin(z * 9 - y * 6) + 0.06 * Math.sin(x * 17 + z * 13);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  // Mantêm-se as normais da esfera: recalculadas, cada triângulo ficava liso.
  const tufos = [
    [0, 2.75, 0, 1.15, 0.8], [1.0, 2.45, 0.25, 0.85, 0.62], [-1.0, 2.5, -0.2, 0.9, 0.66], [0.15, 2.4, 0.85, 0.8, 0.6],
  ].map(([x, y, z, l, a]) => new THREE.Matrix4().makeScale(l, a, l).setPosition(x, y, z));
  instancias(copa, M.folha, oliveiras.flatMap((o) => tufos.map((t) => o.clone().multiply(t))));
  const TRONCO = [
    tubo([0, -0.3, 0], [0.14, 1.05, 0.05], 0.3, 0.2),
    tubo([0.12, 0.95, 0.05], [0.75, 2.3, 0.1], 0.17, 0.08),
    tubo([0.12, 0.95, 0.05], [-0.65, 2.3, -0.1], 0.17, 0.08),
  ];
  for (const parte of TRONCO) instancias(parte, M.tronco, oliveiras);
  // Troncos já ardidos, atrás da frente do fogo. Nenhum fica atrás do chefe
  // quando ele faz os sinais.
  const ARDIDOS = [[-12, -3.4, 30, 0.8], [-1.2, -4, 140, 0.75], [9, -4.6, 260, 0.85]].map((o) => lugar(...o));
  for (const parte of TRONCO) instancias(parte, M.ardido, ARDIDOS);

  const atualizarEquipa = criarEquipa(cena, detalhe);

  // "fase" é a do ciclo contínuo (rotores), e "segundos" é o tempo da missão.
  return (fase, segundos) => {
    rotor.rotation.y = anguloEm(fase, VOLTAS.rotor);
    rotorCauda.rotation.z = anguloEm(fase, VOLTAS.cauda);
    const { x, y, z, inclinacao, visivel } = vooEm(segundos);
    heli.visible = visivel;
    heli.position.set(x, y, z);
    heli.rotation.z = inclinacao;

    const b = baldeEm(segundos);
    balde.visible = visivel && b.visivel !== false;
    balde.position.set(...b.fundo);
    balde.rotation.set(0, HELICOPTERO.rumo * RAD, b.inclinacao);
    lona.scale.set(b.largura, 1, b.largura);
    cabos.visible = b.cabos > 0.01;
    cabos.scale.set(b.largura, b.cabos || 1, b.largura);

    tampa.rotation.x = cestoEm(segundos) * ANGULO_DA_TAMPA;
    // A de trás afasta-se da fuselagem e corre para trás. A da frente roda.
    const [tras, frente] = [portasEm.tras(segundos), portasEm.frente(segundos)];
    for (const m of DAS_PORTAS) m.polygonOffset = tras + frente > 0;
    portaTras.abrir(tras);
    portaTras.porta.position.set(-PORTAS.tras.corre * tras, 0, -PORTAS.tras.afasta * Math.min(1, tras * 3));
    portaFrente.abrir(frente);
    portaFrente.porta.rotation.y = -70 * RAD * frente;
    atualizarEquipa(segundos);
  };
}

// --- Água e vapor ---
const FRAGMENT_COMUM = /* glsl */ `
  ${CEU}
  ${PERSPETIVA_AEREA}
  ${NEVOA}
  uniform sampler2D uRuido;
  uniform float uAtmosfera;
  varying vec3 vMundo;

  vec4 comLuz(vec3 tom, float alfa) {
    vec3 cor = tom * (ambiente(vec3(0.0, 1.0, 0.0)) + uCorSol * 0.42);
    cor = mix(cor, perspetivaAerea(cor, vMundo), uAtmosfera);
    if (uNevoa > 0.0) cor = comNevoa(cor, vMundo);
    return vec4(cor, alfa);
  }
`;

function criarMaterialTransparente(uniforms, vertexShader, fragmentShader) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...uniformsEra, uRuido: { value: texturaDeRuido() }, ...uniforms },
    vertexShader,
    fragmentShader: FRAGMENT_COMUM + fragmentShader,
  });
}

// Usado na água do helicóptero e nos jatos.
const VERTEX_AGUA = /* glsl */ `
  attribute vec2 aAgua;
  varying vec2 vForma;
  varying vec2 vAgua;
  varying vec3 vMundo;
  void main() {
    vForma = uv;
    vAgua = aAgua;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

// Índices de uma fita com dois vértices por linha.
function indicesDaFita(linhas) {
  const indices = [];
  for (let i = 0; i < linhas - 1; i += 1) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  return indices;
}

// Fita da água. Cada linha é a água largada num instante diferente: a primeira
// está a sair da válvula, e a última chega ao chão. As posições vêm de gotaEm().
// Assim, a água fica para trás e, quando acaba, a que já saiu continua a cair.
function criarQueda(grupo) {
  const LINHAS = 30;
  const geo = new THREE.BufferGeometry();
  const dinamico = (n) => new THREE.BufferAttribute(new Float32Array(LINHAS * 2 * n), n)
    .setUsage(THREE.DynamicDrawUsage);
  const posicao = dinamico(3);
  const agua = dinamico(2); // instante em que foi largada e quantidade
  const forma = new Float32Array(LINHAS * 4); // lado (-1 ou 1) e queda (0 a 1)
  const meias = [];
  for (let i = 0; i < LINHAS; i += 1) {
    const queda = i / (LINHAS - 1);
    meias.push(0.1 + 1.75 * queda ** 1.5); // alarga ao cair
    forma.set([-1, queda, 1, queda], i * 4);
  }
  geo.setAttribute('position', posicao);
  geo.setAttribute('aAgua', agua);
  geo.setAttribute('uv', new THREE.BufferAttribute(forma, 2));
  geo.setIndex(indicesDaFita(LINHAS));

  const malha = new THREE.Mesh(geo, criarMaterialTransparente({}, VERTEX_AGUA, /* glsl */ `
    varying vec2 vForma;
    varying vec2 vAgua;
    void main() {
      float lado = vForma.x;
      float queda = vForma.y;
      // O desenho dos fios depende do instante em que a água saiu, por isso cai
      // com ela. O ar parte a coluna em fios e gotas.
      float meia = 0.1 + 1.75 * pow(queda, 1.5);
      float fios = texture2D(uRuido, vec2(lado * 0.22 + 0.3, vAgua.x * 0.65 + queda * 0.12)).r;
      float finos = texture2D(uRuido, vec2(lado * meia * 0.75, vAgua.x * 1.4 + queda * 0.3)).b;
      float centro = exp(-lado * lado * 3.4) * (1.0 - smoothstep(0.75, 1.0, abs(lado)));
      float agua = centro * smoothstep(0.15 + 0.3 * queda, 0.75, fios * 0.6 + finos * 0.4 + 0.25 * centro);
      float alfa = agua * mix(0.9, 0.36, queda) * vAgua.y;
      if (alfa < 0.01) discard;
      gl_FragColor = comLuz(vec3(0.74, 0.82, 0.88), alfa);
    }
  `));
  malha.frustumCulled = false; // a geometria muda em cada frame
  malha.renderOrder = 21;
  grupo.add(malha);

  return (tau) => {
    let haAgua = false;
    for (let i = 0; i < LINHAS; i += 1) {
      const idade = (QUEDA * i) / (LINHAS - 1);
      const largada = tau - idade;
      const quantidade = largada > 0 ? aguaLargada(largada) : 0;
      haAgua ||= quantidade > 0;
      const { x, y, z } = gotaEm(largada, idade);
      posicao.setXYZ(i * 2, x - meias[i], y, z);
      posicao.setXYZ(i * 2 + 1, x + meias[i], y, z);
      agua.setXY(i * 2, largada, quantidade);
      agua.setXY(i * 2 + 1, largada, quantidade);
    }
    posicao.needsUpdate = true;
    agua.needsUpdate = true;
    malha.visible = haAgua;
  };
}

// Vapor ao longo da frente do fogo. Cada coluna sabe quando a água lhe toca. A partir daí, o vapor aparece, sobe e desfaz-se.
function criarVapor(grupo) {
  const COLUNAS = 72;
  const ALTURA = 6;
  const LIMITE = 15;
  const DURACAO = 22; // segundos desde o início da passagem: já não resta vapor
  const chegadaEm = (x) => {
    const i = CHEGADAS.findIndex((c) => c.x >= x);
    if (i <= 0) return { instante: CHEGADAS.at(i).instante, agua: 0 };
    const a = CHEGADAS[i - 1];
    const b = CHEGADAS[i];
    const k = (x - a.x) / (b.x - a.x);
    return { instante: a.instante + (b.instante - a.instante) * k, agua: a.agua + (b.agua - a.agua) * k };
  };

  const posicoes = [];
  const metros = [];
  const chegada = [];
  for (let i = 0; i < COLUNAS; i += 1) {
    const x = -LIMITE + (2 * LIMITE * i) / (COLUNAS - 1);
    const { instante, agua } = chegadaEm(x);
    for (const y of [0, ALTURA]) {
      posicoes.push(x, y - 0.2, frenteDoFogo(x) + 0.5);
      metros.push(x, y);
      chegada.push(instante, agua);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(metros, 2));
  geo.setAttribute('aChegada', new THREE.Float32BufferAttribute(chegada, 2));
  geo.setIndex(indicesDaFita(COLUNAS));

  const uniforms = { uTau: { value: 0 }, uSubir: { value: 0 } };
  const malha = new THREE.Mesh(geo, criarMaterialTransparente(uniforms, /* glsl */ `
    attribute vec2 aChegada;
    varying vec2 vMetros;
    varying vec2 vChegada;
    varying vec3 vMundo;
    void main() {
      vMetros = uv;
      vChegada = aChegada;
      vec4 mundo = modelMatrix * vec4(position, 1.0);
      vMundo = mundo.xyz;
      gl_Position = projectionMatrix * viewMatrix * mundo;
    }
  `, /* glsl */ `
    uniform float uTau;
    uniform float uSubir;
    varying vec2 vMetros;
    varying vec2 vChegada;
    void main() {
      // Segundos desde que a água tocou aqui. Antes disso, não há vapor.
      float idade = max(0.0, uTau - vChegada.x);
      float forca = vChegada.y * smoothstep(0.0, 0.45, idade) * exp(-idade * 0.5);
      // O deslocamento soma-se depois da escala e só se multiplica por inteiros.
      vec2 q = vMetros / 6.5;
      float nuvem = texture2D(uRuido, q + 0.6 - vec2(0.0, uSubir)).r * 0.6
                  + texture2D(uRuido, q * 2.1 - vec2(0.0, 2.0 * uSubir)).g * 0.4;
      float alto = 1.6 + 0.9 * min(idade, 3.5);
      float perfil = exp(-vMetros.y * vMetros.y / (alto * alto))
                   * smoothstep(0.0, 0.4, vMetros.y) * (1.0 - smoothstep(4.6, 6.0, vMetros.y));
      float alfa = min(1.0, forca * perfil * smoothstep(0.12, 0.5, nuvem) * 1.5);
      if (alfa < 0.01) discard;
      gl_FragColor = comLuz(vec3(0.8), alfa);
    }
  `));
  malha.renderOrder = 20; // depois do fumo e das chamas, e antes da água
  grupo.add(malha);

  return (tau, fase) => {
    malha.visible = tau > 0 && tau < DURACAO;
    uniforms.uTau.value = tau;
    uniforms.uSubir.value = deslocamentoEm(fase, VOLTAS.vapor);
  };
}

// Fumarolas do rescaldo com fios de fumo claro que saem do chão ardido. Cada uma
// aparece depois de o fogo se apagar ali e mexe-se com o ciclo contínuo.
function criarFumarolas(grupo) {
  const ALTURA = 7;
  const MEIA = 1.8;
  // x, metros atrás da frente do fogo, tamanho e força.
  const LUGARES = [
    [-17.2, 1, 0.8, 0.7], [-14.1, 0.4, 0.9, 0.8], [-11.3, 1.3, 1, 1], [-8.9, 0.3, 0.75, 0.8],
    [-6.4, 1.1, 0.9, 0.9], [-4.2, 0.5, 1.1, 1], [-1.3, 1.5, 0.8, 0.7], [1.2, 0.6, 1, 0.9],
    [3.6, 1.2, 0.8, 1], [6.1, 0.4, 1.05, 0.8], [8.3, 1.4, 0.85, 0.9], [11.4, 0.8, 0.9, 0.7],
  ];
  const posicoes = [];
  const forma = [];
  const fumarola = [];
  const indices = [];
  LUGARES.forEach(([x, atras, tamanho, forca], n) => {
    const apagada = apagadoEm(x);
    for (const [lado, alto] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      posicoes.push(x + lado * MEIA * tamanho, alto * ALTURA * tamanho - 0.1, frenteDoFogo(x) - atras);
      forma.push(lado, alto);
      fumarola.push(apagada, n * 0.37, forca);
    }
    const a = n * 4;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(forma, 2));
  geo.setAttribute('aFumarola', new THREE.Float32BufferAttribute(fumarola, 3));
  geo.setIndex(indices);

  const uniforms = { uMissao: { value: 0 }, uSubir: { value: 0 } };
  const malha = new THREE.Mesh(geo, criarMaterialTransparente(uniforms, /* glsl */ `
    attribute vec3 aFumarola; // instante em que o fogo se apagou, semente e força
    varying vec2 vForma;
    varying vec3 vFumarola;
    varying vec3 vMundo;
    void main() {
      vForma = uv;
      vFumarola = aFumarola;
      vec4 mundo = modelMatrix * vec4(position, 1.0);
      vMundo = mundo.xyz;
      gl_Position = projectionMatrix * viewMatrix * mundo;
    }
  `, /* glsl */ `
    uniform float uMissao;
    uniform float uSubir;
    varying vec2 vForma;
    varying vec3 vFumarola;
    void main() {
      float alto = vForma.y;
      float semente = vFumarola.y;
      float forca = vFumarola.z * smoothstep(0.5, 5.0, uMissao - vFumarola.x);
      // O fio ondula cada vez mais e inclina-se com o vento, como o resto do fumo.
      float onda = texture2D(uRuido, vec2(semente, alto * 0.35 + semente - uSubir)).r - 0.5;
      float lado = vForma.x - alto * (0.25 + 1.1 * onda);
      float meia = 0.13 + 0.4 * alto;
      float fio = exp(-lado * lado / (meia * meia));
      float nuvem = texture2D(uRuido, vec2(vForma.x * 0.25 + semente, alto * 0.8 - 2.0 * uSubir)).r;
      float alfa = forca * fio * (0.35 + 0.65 * smoothstep(0.15, 0.55, nuvem)) * smoothstep(0.0, 0.08, alto)
                 * (1.0 - smoothstep(0.3, 1.0, alto)) * (1.0 - smoothstep(0.8, 1.0, abs(vForma.x)));
      if (alfa < 0.01) discard;
      gl_FragColor = comLuz(mix(vec3(0.6), vec3(0.42, 0.41, 0.4), smoothstep(0.0, 0.5, alto)), alfa * 0.85);
    }
  `));
  malha.renderOrder = 15; // depois do fumo e das chamas, e antes do vapor
  grupo.add(malha);

  return (segundos, fase) => {
    uniforms.uMissao.value = Math.min(segundos, 60); // a partir daí, já não muda
    uniforms.uSubir.value = deslocamentoEm(fase, VOLTAS.fumarolas);
  };
}

// Água de um bombito, em jato ou em leque. Tal como na água do helicóptero, cada
// linha da fita saiu num instante diferente. A fita fica virada para a torre.
function criarAguaDoBombito(grupo, quem) {
  const LINHAS = 18;
  const leque = Boolean(EQUIPA[quem].leque);
  const geo = new THREE.BufferGeometry();
  const dinamico = (n) => new THREE.BufferAttribute(new Float32Array(LINHAS * 2 * n), n)
    .setUsage(THREE.DynamicDrawUsage);
  const posicao = dinamico(3);
  const agua = dinamico(2); // instante em que saiu e quantidade
  const forma = new Float32Array(LINHAS * 4); // lado (-1 ou 1) e voo (0 a 1)
  const meias = [];
  for (let l = 0; l < LINHAS; l += 1) {
    const voo = l / (LINHAS - 1);
    meias.push(leque ? 0.04 + 0.62 * voo : 0.035 + 0.13 * voo ** 1.3);
    forma.set([-1, voo, 1, voo], l * 4);
  }
  geo.setAttribute('position', posicao);
  geo.setAttribute('aAgua', agua);
  geo.setAttribute('uv', new THREE.BufferAttribute(forma, 2));
  geo.setIndex(indicesDaFita(LINHAS));

  const malha = new THREE.Mesh(geo, criarMaterialTransparente({ uLeque: { value: Number(leque) } }, VERTEX_AGUA, /* glsl */ `
    uniform float uLeque;
    varying vec2 vForma;
    varying vec2 vAgua;
    void main() {
      float lado = vForma.x;
      float voo = vForma.y;
      float gotas = texture2D(uRuido, vec2(lado * mix(0.12, 0.6, uLeque) + 0.4, vAgua.x * 2.3)).r;
      // O jato é mais forte ao centro. O leque espalha-se por igual.
      float corpo = exp(-lado * lado * mix(2.6, 0.5, uLeque)) * (1.0 - smoothstep(0.7, 1.0, abs(lado)));
      // Compacto à saída, desfaz-se em gotas pelo caminho.
      float alfa = corpo * mix(1.0, smoothstep(0.25, 0.65, gotas), 0.25 + 0.6 * voo)
                 * mix(0.95, mix(0.5, 0.3, uLeque), voo) * vAgua.y;
      if (alfa < 0.01) discard;
      gl_FragColor = comLuz(vec3(0.86, 0.92, 0.96), alfa);
    }
  `));
  malha.frustumCulled = false;
  malha.renderOrder = 22;
  grupo.add(malha);

  return (segundos) => {
    let haAgua = false;
    for (let l = 0; l < LINHAS; l += 1) {
      const idade = (VOO * l) / (LINHAS - 1);
      const largada = segundos - idade;
      const quantidade = aguaDoBombito(quem, largada);
      haAgua ||= quantidade > 0;
      const [x, y, z] = jatoEm(quem, largada, idade);
      // Perpendicular à água, no plano virado para a torre.
      const [xa, ya] = jatoEm(quem, largada, idade + 0.01);
      const meia = meias[l] / Math.hypot(xa - x, ya - y);
      const nx = -(ya - y) * meia;
      const ny = (xa - x) * meia;
      posicao.setXYZ(l * 2, x - nx, y - ny, z);
      posicao.setXYZ(l * 2 + 1, x + nx, y + ny, z);
      agua.setXY(l * 2, largada, quantidade);
      agua.setXY(l * 2 + 1, largada, quantidade);
    }
    malha.visible = haAgua;
    if (!haAgua) return;
    posicao.needsUpdate = true;
    agua.needsUpdate = true;
  };
}

export function criarAgua(grupo) {
  const atualizarQueda = criarQueda(grupo);
  const atualizarVapor = criarVapor(grupo);
  const atualizarFumarolas = criarFumarolas(grupo);
  const bombitos = BOMBITOS.map((quem) => criarAguaDoBombito(grupo, quem));
  return (fase, segundos) => {
    const tau = tempoDaPassagem(segundos);
    atualizarQueda(tau);
    atualizarVapor(tau, fase);
    atualizarFumarolas(segundos, fase);
    bombitos.forEach((atualizar) => atualizar(segundos));
  };
}
