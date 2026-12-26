// O que fica para lá do terreno à volta da torre. O terreno até ao horizonte e
// os vários locais visiveis da torre.
import * as THREE from 'three';
import { comGrosso, juntar, usarNormaisReais } from './geometria.js';
import { RUMOS } from './lugares.js';
import { COORDENADAS, TORRE, distanciaEntre } from './rumos.js';
import { criarMaterial } from './material.js';
import {
  COR_DO_TERRENO, FIM_DO_TERRENO, aPartirDaVaranda, alturaTerreno,
  corDoTerreno, distanciaNaCena, naFoto, pontoVisto, texturaReal,
} from './terreno.js';

const RAD = Math.PI / 180;
const MEIO_LADO = 160; // metade do lado do terreno à volta da torre (cena.js)

// Grelha em leque, à volta toda, do limite do terreno quadrado até ao horizonte.
function criarLonge() {
  const COLUNAS = 240; // 1,5 graus cada
  const LINHAS = 20;
  const GROSSO = 4; // a malha grossa usa uma coluna e uma linha em cada 4
  const ponto = (i, j) => {
    const rumo = (360 * i) / COLUNAS;
    const [s, c] = [Math.sin(rumo * RAD), Math.cos(rumo * RAD)];
    // Começa um pouco antes do limite, para não se ver uma linha entre as malhas.
    const inicio = (MEIO_LADO / Math.max(Math.abs(s), Math.abs(c))) * 0.99;
    const d = inicio + (FIM_DO_TERRENO - inicio) * (j / LINHAS);
    const [x, z] = [s * d, -c * d];
    return [x, alturaTerreno(x, z) - (j === 0 ? 0.4 : 0), z];
  };
  const posicoes = [];
  const grossas = [];
  const uvs = [];
  const cores = [];
  const indices = [];
  for (let j = 0; j <= LINHAS; j += 1) {
    for (let i = 0; i <= COLUNAS; i += 1) {
      const [x, y, z] = ponto(i, j);
      cores.push(...corDoTerreno(x, z).map((v) => v - 1));
      posicoes.push(x, y, z);
      grossas.push(...ponto(Math.round(i / GROSSO) * GROSSO, Math.round(j / GROSSO) * GROSSO));
      uvs.push(...texturaReal(x, z));
      if (i < COLUNAS && j < LINHAS) {
        const a = j * (COLUNAS + 1) + i;
        const b = a + COLUNAS + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('aGrosso', new THREE.Float32BufferAttribute(grossas, 3));
  geo.setAttribute('aCor', new THREE.Float32BufferAttribute(cores, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  usarNormaisReais(geo);
  return geo;
}

// A escombreira da mina do canal caveira - a mancha azulada.
// Cada vértice fica no ponto do terreno visto nessa direção.
const MINA = [[1051, 796], [1110, 793], [1180, 800], [1250, 812], [1235, 845], [1150, 862], [1070, 850]];
function criarMina() {
  const COLUNAS = 24;
  const LINHAS = 10;
  const [cx, cy] = MINA.reduce(([a, b], [x, y]) => [a + x / MINA.length, b + y / MINA.length], [0, 0]);
  const posicoes = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= LINHAS; j += 1) {
    for (let i = 0; i <= COLUNAS; i += 1) {
      // Do centro até ao contorno, interpolado ao longo do polígono.
      const u = (i / COLUNAS) * MINA.length;
      const [p, q] = [MINA[Math.floor(u) % MINA.length], MINA[(Math.floor(u) + 1) % MINA.length]];
      const k = u - Math.floor(u);
      const borda = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const f = j / LINHAS;
      const [rumo, angulo] = naFoto(cx + (borda[0] - cx) * f, cy + (borda[1] - cy) * f);
      const visto = pontoVisto(rumo, angulo, 90) ?? aPartirDaVaranda(rumo, 140);
      posicoes.push(visto[0], alturaTerreno(visto[0], visto[1]) + 0.6, visto[1]);
      uvs.push(visto[0] / 6, visto[1] / 6);
      if (i < COLUNAS && j < LINHAS) {
        const a = j * (COLUNAS + 1) + i;
        const b = a + COLUNAS + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // O sentido do contorno na fotografia de onde foi modelada, decide para onde fica virada a face da
  // frente. Se ficar virada para baixo, invertem-se os triângulos.
  const n = geo.getAttribute('normal');
  let cima = 0;
  for (let i = 0; i < n.count; i += 1) cima += n.getY(i);
  if (cima < 0) {
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    geo.setIndex(indices);
    geo.computeVertexNormals();
  }
  return comGrosso(geo);
}

// Casas pequenas, juntas numa só malha. Cada uma: [rumo, distância, largura, altura].
function criarCasas(lista) {
  return comGrosso(juntar(lista.map(([rumo, distancia, largura, altura]) => {
    const [x, z] = typeof distancia === 'number' ? aPartirDaVaranda(rumo, distancia) : distancia;
    return new THREE.BoxGeometry(largura, altura + 1, largura)
      .rotateY(-rumo * RAD)
      .translate(x, alturaTerreno(x, z) + (altura - 1) / 2, z);
  })));
}

// Posições calculadas, e não ao acaso, para a cena ser sempre igual.
const espalhar = (n, rumo, aoLado, distancia, aoFundo) => Array.from({ length: n }, (_, i) => [
  rumo + aoLado * Math.sin(i * 2.4 + 0.5),
  distancia + aoFundo * Math.cos(i * 1.7),
  1 + 0.5 * Math.abs(Math.sin(i * 5.1)),
  0.5 + 0.35 * Math.abs(Math.cos(i * 3.3)),
]);

// Grândola: o rumo e a distância real do depósito de água da vila (10,6 km) são conhecidos.
// Canal Caveira e os dois montes: lidos na fotografia.
const GRANDOLA_REAL = distanciaEntre(TORRE, COORDENADAS.grandola);
const GRANDOLA = { rumo: RUMOS.grandola, distancia: distanciaNaCena(GRANDOLA_REAL) };
// Altura do depósito acima da vila, em metros. Na fotografia, o topo fica a
// -0,46 graus, logo abaixo da serra que está por trás (-0,38). Com 25 m, fica a
// -0,45 graus na cena, também abaixo da serra (-0,41).
const ALTURA_DO_DEPOSITO = 25;
const vistoNaFoto = (x, y) => {
  const [rumo, angulo] = naFoto(x, y);
  return { rumo, ponto: pontoVisto(rumo, angulo, 90) };
};
const CANAL_CAVEIRA = vistoNaFoto(1716, 846);
const MONTES = [vistoNaFoto(2096, 776), vistoNaFoto(2092, 841)];

// Casas à volta de um ponto do terreno.
const espalharEm = (n, { rumo, ponto }, aoLado, aoFundo) => {
  if (!ponto) return [];
  const d = ponto[2];
  return Array.from({ length: n }, (_, i) => [
    rumo + aoLado * Math.sin(i * 2.4 + 0.5),
    d + aoFundo * Math.cos(i * 1.7),
    1 + 0.5 * Math.abs(Math.sin(i * 5.1)),
    0.5 + 0.35 * Math.abs(Math.cos(i * 3.3)),
  ]);
};

export function criarHorizonte(detalheTerreno, detalhe, renderOrder) {
  const grupo = new THREE.Group();
  // Tudo menos a mina, que está pousada no terreno à volta da torre.
  const distante = new THREE.Group();
  grupo.add(distante);
  const juntarMalha = (geometria, opcoes, pai = distante) => {
    const malha = new THREE.Mesh(geometria, criarMaterial({ detalhe, rugosidade: 0.95, relevo: 0, liso: true, ...opcoes }));
    malha.renderOrder = renderOrder;
    pai.add(malha);
    return malha;
  };

  juntarMalha(criarLonge(), { cor: COR_DO_TERRENO, cores: true, detalhe: detalheTerreno, contraste: 0.5 });
  juntarMalha(criarMina(), { cor: '#6d82a6', contraste: 0.9 }, grupo);
  juntarMalha(criarCasas([
    ...espalhar(26, GRANDOLA.rumo, 3.6, GRANDOLA.distancia, 12),
    ...espalharEm(12, CANAL_CAVEIRA, 1.7, 3),
    ...MONTES.filter(({ ponto }) => ponto).flatMap(({ rumo, ponto }) => [[rumo, ponto[2], 1.6, 0.9], [rumo + 0.6, ponto[2] + 1, 1.1, 0.7]]),
  ]), { cor: '#f2eee4', contraste: 0.05 });

  // Depósito de água: um pé estreito e o reservatório em cima. A altura real é
  // encurtada como a distância, para manter o ângulo visto da varanda.
  const [x, z] = aPartirDaVaranda(GRANDOLA.rumo, GRANDOLA.distancia);
  const chao = alturaTerreno(x, z);
  const topo = chao + (ALTURA_DO_DEPOSITO * GRANDOLA.distancia) / GRANDOLA_REAL;
  juntarMalha(comGrosso(juntar([
    new THREE.CylinderGeometry(0.3, 0.4, topo - chao, 8).translate(x, (topo + chao) / 2, z),
    new THREE.CylinderGeometry(0.9, 0.6, 1, 10).translate(x, topo, z),
  ])), { cor: '#f2eee4', contraste: 0.05 });

  // Com a câmara abaixo da varanda, o que está longe desce no vertex shader
  // (aosOlhos, em material.js), como o resto do terreno encurtado.
  const atualizar = () => {};

  return { grupo, atualizar };
}
