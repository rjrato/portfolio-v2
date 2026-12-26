// O terreno, os eucaliptos e o céu, todos gerados por código.
// A torre está em torre.js, as personagens em píxeis em sprites.js e a do
// final em personagem.js.
// Convenção: 1 unidade = 1 metro, norte = -Z, este = +X.

import * as THREE from 'three';
import { comGrosso, juntar, usarNormaisReais } from './geometria.js';
import { criarCupula } from './cupula.js';
import { criarHorizonte } from './horizonte.js';
import { criarMaterial, criarMaterialCeu, uniformsEra } from './material.js';
import { criarBinoculos } from './modelo-binoculos.js';
import { criarOcorrencias } from './ocorrencias.js';
import { criarBrilho } from './brilho.js';
import { criarPersonagem } from './personagem.js';
import {
  COR_DO_TERRENO, MALHA_FINA, alturaTerreno, corDoTerreno, daVaranda, dentroDaMalhaFina,
  texturaReal,
} from './terreno.js';
import { criarTorre } from './torre.js';
import { aleatorio, suavizar } from './util.js';
import { criarListaDeArvores, criarListaDeMato } from './vegetacao.js';

// Ordem de desenho: primeiro a torre (0), depois o que pode ficar atrás dela.
// A GPU rejeita os píxeis tapados antes de executar o shader (early-z). O
// three.js ordena os objetos pelo centro, e o do terreno fica debaixo da torre:
// sem isto, seria desenhado cedo e tapado a seguir, com o custo duplicado.
// A encosta vem antes do terreno, que passa por baixo dela. Com a mesma ordem,
// o terreno era desenhado primeiro, com todas as contas, e ficava tapado.
const ORDEM = { arvores: 1, encosta: 1.5, terreno: 2, longe: 2.5, ceu: 3 };

// Value noise fractal que se repete nas margens, para a textura não ter costuras.
function criarTexturaDetalhe(semente, frequenciaBase = 4) {
  const N = 256;
  const rnd = aleatorio(semente);
  const soma = new Float32Array(N * N);
  let amplitude = 0.5;
  let total = 0;

  for (let oitava = 0, f = frequenciaBase; oitava < 5; oitava += 1, f *= 2) {
    const grelha = Float32Array.from({ length: f * f }, rnd);
    const ler = (x, y) => grelha[(y % f) * f + (x % f)];
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        const x = (i / N) * f;
        const y = (j / N) * f;
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
        const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
        const cima = ler(xi, yi) * (1 - u) + ler(xi + 1, yi) * u;
        const baixo = ler(xi, yi + 1) * (1 - u) + ler(xi + 1, yi + 1) * u;
        soma[j * N + i] += amplitude * (cima * (1 - v) + baixo * v);
      }
    }
    total += amplitude;
    amplitude *= 0.55;
  }

  const dados = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i += 1) {
    const valor = Math.round((soma[i] / total) * 255);
    dados.set([valor, valor, valor, 255], i * 4);
  }
  const textura = new THREE.DataTexture(dados, N, N, THREE.RGBAFormat);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.magFilter = THREE.LinearFilter;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.anisotropy = 8;
  textura.needsUpdate = true;
  return textura;
}

function criarTerreno() {
  const LADO = 320;
  const DIVISOES = 160; // uma célula fina tem 2 m
  const CELULA = 16;    // uma célula grossa tem 16 m (8 finas)
  const geo = new THREE.PlaneGeometry(LADO, LADO, DIVISOES, DIVISOES);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const grosso = new Float32Array(pos.count * 3);
  const cores = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, alturaTerreno(x, z) - 2.6 * suavizar(2.5, 4.5, dentroDaMalhaFina(x, z)));
    uv.setXY(i, ...texturaReal(x, z));
    cores.set(corDoTerreno(x, z).map((v) => v - 1), i * 3);

    const gx = Math.round(x / CELULA) * CELULA;
    const gz = Math.round(z / CELULA) * CELULA;
    grosso.set([gx, alturaTerreno(gx, gz) - 8 * suavizar(6, 16, dentroDaMalhaFina(gx, gz)), gz], i * 3);
  }
  geo.setAttribute('aGrosso', new THREE.BufferAttribute(grosso, 3));
  geo.setAttribute('aCor', new THREE.BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  usarNormaisReais(geo);
  // Retira os triângulos que ficam bem por baixo da encosta, na malha fina e na
  // grossa. As normais já foram calculadas com todos.
  const fica = [];
  const indices = geo.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const tapado = [0, 1, 2].every((k) => {
      const v = indices[i + k];
      return dentroDaMalhaFina(pos.getX(v), pos.getZ(v)) > 5
        && dentroDaMalhaFina(grosso[v * 3], grosso[v * 3 + 2]) > 16;
    });
    if (!tapado) fica.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  geo.setIndex(fica);
  return geo;
}

// A encosta, em leque à volta da torre, até onde as distâncias são reais. As
// linhas estão a cerca de 0,4 m perto e 0,9 m ao longe, e as colunas de 1,5 em
// 1,5 graus (2 m de lado aos 80 m), para se verem os aceiros. A margem de fora fica por baixo do terreno.
function criarEncosta() {
  const { de, ate } = MALHA_FINA;
  const COLUNAS = 240;
  const LINHAS = 104;
  const GROSSO = [8, 13]; // colunas e linhas de cada célula da malha grossa
  const ponto = (i, j) => {
    const rumo = (360 * i) / COLUNAS;
    const d = de + (ate - de) * (j / LINHAS) ** 1.3;
    const [x, z] = [Math.sin(rumo * RAD) * d, -Math.cos(rumo * RAD) * d];
    const margem = j === 0 || j === LINHAS;
    return [x, alturaTerreno(x, z) - (margem ? 0.4 : 0), z];
  };
  const prender = (n, passo, fim) => Math.min(Math.round(n / passo) * passo, fim);
  const atributos = { position: [], aGrosso: [], uv: [], aCor: [] };
  const indices = [];
  for (let j = 0; j <= LINHAS; j += 1) {
    for (let i = 0; i <= COLUNAS; i += 1) {
      const [x, y, z] = ponto(i, j);
      atributos.position.push(x, y, z);
      atributos.aGrosso.push(...ponto(prender(i, GROSSO[0], COLUNAS), prender(j, GROSSO[1], LINHAS)));
      atributos.uv.push(x / 6, z / 6);
      atributos.aCor.push(...corDoTerreno(x, z).map((v) => v - 1));
      if (i < COLUNAS && j < LINHAS) {
        const p = j * (COLUNAS + 1) + i;
        const q = p + COLUNAS + 1;
        indices.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [nome, valores] of Object.entries(atributos)) {
    geo.setAttribute(nome, new THREE.Float32BufferAttribute(valores, nome === 'uv' ? 2 : 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Copa irregular, que depois é esticada na vertical, como a de um eucalipto novo.
function criarCopa(detalhe) {
  const copa = new THREE.IcosahedronGeometry(1, detalhe);
  const p = copa.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const largura = (1 - 0.35 * y) * (1 + 0.18 * Math.sin(y * 9 + x * 3) + 0.12 * Math.sin(z * 6 - y * 4));
    p.setXYZ(i, x * largura, y, z * largura);
  }
  return comGrosso(copa);
}

const RAD = Math.PI / 180;

// As árvores a mais de 36 m têm menos triângulos e não fazem sombra, porque
// ficam fora do alcance do mapa de sombras.
const ARVORES_AO_LONGE = 36;
const COPAS_SIMPLES = 90; // a partir daqui, 20 triângulos por copa em vez de 80

function criarVegetacao(mundo, longe, detalheFolha, detalheTronco) {
  const opcoesDasFolhas = { cor: '#5f7150', detalhe: detalheFolha, rugosidade: 0.9, contraste: 1.1, relevo: 0.25, escalaUv: [6, 4] };
  const folhas = criarMaterial(opcoesDasFolhas);
  const folhasAoLonge = criarMaterial({ ...opcoesDasFolhas, liso: true });
  const casca = criarMaterial({ cor: '#a08f7c', detalhe: detalheTronco, rugosidade: 0.95, contraste: 0.9, relevo: 0.05, escalaUv: [1, 2] });
  const moitas = criarMaterial({ cor: '#5d6639', detalhe: detalheFolha, rugosidade: 0.95, contraste: 1.3, relevo: 0.3, escalaUv: [5, 4], liso: true });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const cima = new THREE.Vector3(0, 1, 0);

  // "matriz" recebe cada lugar e devolve [posição, escala]. Com "setores", as
  // plantas novas dividem-se por rumo: as de um setor fora do ecrã não são
  // desenhadas. Em cada um, as mais próximas são as primeiras, para a GPU
  // rejeitar os píxeis que elas tapam.
  const instancias = (grupo, geometria, material, lugares, matriz, setores = false) => {
    if (setores) {
      for (const [de, ate] of [[-180, -60], [-60, -25], [-25, 5], [5, 180]]) {
        const doSetor = lugares
          .map((lugar) => ({ ...lugar, ...daVaranda(lugar.x, lugar.z) }))
          .filter(({ rumo }) => rumo > de && rumo <= ate)
          .sort((a, b) => a.distancia - b.distancia);
        if (doSetor.length > 0) instancias(grupo, geometria, material, doSetor, matriz).frustumCulled = true;
      }
      return null;
    }
    const malha = new THREE.InstancedMesh(geometria, material, lugares.length);
    lugares.forEach((lugar, i) => {
      const [posicao, escala] = matriz(lugar, alturaTerreno(lugar.x, lugar.z));
      m.compose(new THREE.Vector3(...posicao), q.setFromAxisAngle(cima, lugar.r), new THREE.Vector3(...escala));
      malha.setMatrixAt(i, m);
    });
    // As instâncias rodeiam a câmara, por isso há sempre algumas visíveis.
    malha.frustumCulled = false;
    malha.renderOrder = ORDEM.arvores;
    grupo.add(malha);
    return malha;
  };
  const plantar = (grupo, lugares, detalheCopa, lados, setores = true, material = folhas) => {
    // Um pouco enterradas, para não flutuarem.
    instancias(grupo, criarCopa(detalheCopa), material, lugares, ({ x, z, s }, y) =>
      [[x, y - 0.3 + 4 * s, z], [1.15 * s, 2.7 * s, 1.05 * s]], setores);
    instancias(grupo, comGrosso(new THREE.CylinderGeometry(0.06, 0.14, 4, lados)), casca, lugares, ({ x, z, s }, y) =>
      [[x, y - 0.3 + 2 * s, z], [s, s, s]], setores);
  };

  const { antigas, novas } = criarListaDeArvores();
  const perto = ({ x, z }) => Math.hypot(x, z) < ARVORES_AO_LONGE;
  plantar(mundo, antigas, 3, 8, false);
  plantar(mundo, novas.filter(perto), 3, 8);
  const aMeio = (lugar) => !perto(lugar) && Math.hypot(lugar.x, lugar.z) < COPAS_SIMPLES;
  plantar(longe, novas.filter(aMeio), 1, 5, true, folhasAoLonge);
  const distantes = novas.filter((lugar) => !perto(lugar) && !aMeio(lugar));
  plantar(longe, distantes, 0, 3, true, folhasAoLonge);
  // Cada moita tem vários tufos juntos, para não parecer uma pedra.
  // As mais distantes têm menos triângulos: 60 em vez de 320.
  const criarTufos = (detalhe, quantos) => comGrosso(juntar(
    [[0, 0.1, 0, 0.75], [0.6, 0, 0.25, 0.5], [-0.45, -0.05, 0.5, 0.55], [-0.15, 0, -0.6, 0.5]]
      .slice(0, quantos)
      .map(([x, y, z, raio]) => new THREE.IcosahedronGeometry(raio, detalhe).scale(1, 1.35, 1).translate(x, y, z))
  ));
  const mato = criarListaDeMato();
  const junto = ({ x, z }) => daVaranda(x, z).distancia < 28;
  const afastado = mato.filter((lugar) => !junto(lugar));
  for (const [grupo, lugares, tufos] of [
    [longe, mato.filter(junto), criarTufos(1, 4)],
    [longe, afastado, criarTufos(0, 3)],
  ]) {
    instancias(grupo, tufos, moitas, lugares, ({ x, z, s }, y) => [[x, y + 0.3 * s, z], [s, s, s]], true);
  }
}

export function criarCena() {
  const cena = new THREE.Scene();

  const ceu = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), criarMaterialCeu());
  ceu.frustumCulled = false;
  ceu.renderOrder = ORDEM.ceu;
  cena.add(ceu);

  const geral = criarTexturaDetalhe(7);
  const folha = criarTexturaDetalhe(21, 8);
  const erva = criarTexturaDetalhe(42, 8);

  // Tudo o que está no mundo projeta sombra. O céu fica de fora.
  const mundo = new THREE.Group();
  const materialDoChao = criarMaterial({ cor: COR_DO_TERRENO, cores: true, detalhe: erva, rugosidade: 0.95, contraste: 0.9, relevo: 0.12 });
  for (const [geometria, ordem] of [[criarEncosta(), ORDEM.encosta], [criarTerreno(), ORDEM.terreno]]) {
    const chao = new THREE.Mesh(geometria, materialDoChao);
    chao.renderOrder = ordem;
    mundo.add(chao);
  }
  const { grupo: longe, atualizar: atualizarHorizonte } = criarHorizonte(erva, geral, ORDEM.longe);
  criarVegetacao(mundo, longe, folha, geral);
  // Os vidros e o fumo não fazem sombra, por isso ficam num grupo à parte.
  const transparentes = new THREE.Group();
  criarTorre(mundo, transparentes, geral);
  const atualizarOcorrencias = criarOcorrencias(mundo, transparentes, geral, materialDoChao);
  // O brilho visto em Grândola soma luz à imagem e não faz sombra.
  const atualizarBrilho = criarBrilho(transparentes, uniformsEra.uGrelha);
  const atualizarInterior = criarCupula(mundo, geral);
  const atualizarMundo = (percurso) => {
    for (const atualizar of [atualizarInterior, atualizarHorizonte, atualizarPersonagem]) {
      atualizar(percurso);
    }
  };
  // Os binóculos acompanham a câmara. Não fazem sombra nem contam para vigia.folga().
  const binoculos = criarBinoculos(geral);
  cena.add(mundo, longe, transparentes, binoculos.grupo);
  // A personagem do final fica fora do mundo: vê-se quando ele já não se desenha.
  const atualizarPersonagem = criarPersonagem(cena, geral);

  return { cena, ceu, mundo, longe, transparentes, binoculos, atualizarMundo, atualizarOcorrencias, atualizarBrilho };
}
