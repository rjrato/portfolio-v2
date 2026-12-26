// As "ocorrências" que se veem da cúpula: a olho nu, uma coluna de fumo. Pelos
// binóculos, uma pequena animação. São formas simples e originais, sem insígnias.

import * as THREE from 'three';
import { comArestas, comGrosso } from './geometria.js';
import { EDIFICIOS, MANGA, PISTA, aviaoEm, farolEm, mangaEm } from './descolagem.js';
import { criarIncendio } from './incendio.js';
import { criarAgua, criarIntervencao } from './intervencao.js';
import { CENAS, RUMOS } from './lugares.js';
import { criarMaterial, criarMaterialFumo, PERIODO_FUMO } from './material.js';
import { TUBEIRAS, criarAlphaJet } from './modelo-aviao.js';
import { criarPatrol, texturaDoHalo } from './modelo-patrol.js';
import { CASAS, POSTO, RUA, TORRE_SINEIRA, alturaDaRua, luzesEm, viaturaEm } from './patrulha.js';
import { faseEm } from './movimento.js';
import {
  CHAO_DA_BA11, CHAO_DAS_CENAS, alturaTerreno, bordaDoChaoDaBA11, corDoTerreno, daCenaDaBA11, normalDoTerreno, texturaReal,
} from './terreno.js';
import { suavizar } from './util.js';

const RAD = Math.PI / 180;

// O chão de uma cena: plano no meio e, na orla, a descer até coincidir com o
// terreno, para não ficar uma borda solta. Tem as cores, a textura e a luz do
// terreno (a normal vem da inclinação real), para não se notar a passagem.
// Só aparece com a cena. O terreno por baixo fica como nos dados (terreno.js).
const ANEIS = 24;
const SETORES = 96;
const PLANO_ATE = 22; // metros: a partir daqui, a orla vai ter com o terreno
function criarChao(cx, cy, cz) {
  const { raio } = CHAO_DAS_CENAS;
  const posicoes = [];
  const normais = [];
  const uvs = [];
  const cores = [];
  for (let a = 0; a <= ANEIS; a += 1) {
    const r = (raio * a) / ANEIS;
    for (let s = 0; s < (a === 0 ? 1 : SETORES); s += 1) {
      const ang = (2 * Math.PI * s) / SETORES;
      const [x, z] = [cx + Math.cos(ang) * r, cz + Math.sin(ang) * r];
      // 5 cm acima do terreno na borda, para não se misturarem.
      const y = cy + (alturaTerreno(x, z) + 0.05 - cy) * suavizar(PLANO_ATE, raio, r);
      posicoes.push(x, y, z);
      normais.push(...(normalDoTerreno(x, z) ?? [0, 1, 0]));
      uvs.push(...texturaReal(x, z));
      cores.push(...corDoTerreno(x, z).map((v) => v - 1));
    }
  }
  const indices = [];
  const indice = (a, s) => (a === 0 ? 0 : 1 + (a - 1) * SETORES + (s % SETORES));
  for (let s = 0; s < SETORES; s += 1) indices.push(0, indice(1, s + 1), indice(1, s));
  for (let a = 1; a < ANEIS; a += 1) {
    for (let s = 0; s < SETORES; s += 1) {
      const [p, q, pp, qq] = [indice(a, s), indice(a, s + 1), indice(a + 1, s), indice(a + 1, s + 1)];
      indices.push(p, q, pp, q, qq, pp);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aCor', new THREE.Float32BufferAttribute(cores, 3));
  geo.setIndex(indices);
  return comGrosso(geo);
}

// O chão da BA11, à escala real: uma grelha no retângulo de cantos
// redondos de CHAO_DA_BA11, plana por dentro e a descer até ao terreno na orla.
// As quadrículas todas fora do retângulo não se desenham. Na borda, o chão está
// à altura do terreno, por isso o recorte aos quadrados não se vê.
function criarChaoDaBA11(cy) {
  const { cx, cz, hx, hz, margem } = CHAO_DA_BA11;
  const PASSO = 2;
  const [nx, nz] = [Math.ceil((2 * hx) / PASSO), Math.ceil((2 * hz) / PASSO)];
  const posicoes = [];
  const normais = [];
  const uvs = [];
  const cores = [];
  const dentro = [];
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const [xc, zc] = [cx - hx + i * PASSO, cz - hz + j * PASSO];
      const d = bordaDoChaoDaBA11(xc, zc);
      const [x, z] = daCenaDaBA11(xc, zc);
      const y = cy + (alturaTerreno(x, z) + 0.05 - cy) * suavizar(-margem, 0, d);
      posicoes.push(x, y, z);
      normais.push(...(normalDoTerreno(x, z) ?? [0, 1, 0]));
      uvs.push(...texturaReal(x, z));
      cores.push(...corDoTerreno(x, z).map((v) => v - 1));
      dentro.push(d <= 0);
    }
  }
  const indices = [];
  const indice = (i, j) => j * (nx + 1) + i;
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const [p, q, pp, qq] = [indice(i, j), indice(i + 1, j), indice(i, j + 1), indice(i + 1, j + 1)];
      if (![p, q, pp, qq].some((k) => dentro[k])) continue;
      indices.push(p, pp, q, q, pp, qq);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aCor', new THREE.Float32BufferAttribute(cores, 3));
  geo.setIndex(indices);
  return comGrosso(geo);
}

export function criarOcorrencias(mundo, transparentes, detalhe, materialDoChao) {
  const material = (cor, opcoes = {}) =>
    criarMaterial({ cor, detalhe, rugosidade: 0.85, contraste: 0.25, relevo: 0, ...opcoes });
  const M = {
    cal: material('#eeeae0'),
    betao: material('#a9a69d'),
    terra: material('#c2a262'),
    asfalto: material('#4a4b4c'),
    escuro: material('#22303a', { rugosidade: 0.25 }),
    metal: material('#8e9aa0', { rugosidade: 0.5 }),
    telha: material('#b0603a'),
    azul: material('#3d6ea8'),
    verde: material('#31513c', { rugosidade: 0.45 }),
    amarelo: material('#e0b02c', { rugosidade: 0.45 }),
    vermelho: material('#c2321f', { rugosidade: 0.45 }),
    queimado: material('#2c2521'),
    ninho: material('#6b5639', { contraste: 0.9 }),
  };

  const malha = (pai, geometria, mat, x, y, z) => {
    const m = new THREE.Mesh(comGrosso(geometria), mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };
  // Caixa assente em y: a altura conta a partir da base.
  const caixa = (pai, mat, [l, a, p], x, y, z) =>
    malha(pai, new THREE.BoxGeometry(l, a, p), mat, x, y + a / 2, z);
  const cilindro = (pai, mat, topo, base, a, lados, x, y, z) =>
    malha(pai, comArestas(new THREE.CylinderGeometry(topo, base, a, lados)), mat, x, y + a / 2, z);

  // Em cada cena, +Z fica virado para a torre, +X para a direita e y = 0 é o
  // chão. As bases descem 2 m, para não se ver um espaço nas encostas.

  // Peças transparentes de cada cena, que aparecem só com ela.
  const extras = {};

  // --- BA11, à escala real: pista, placa, hangar, torre de controlo e o Alpha Jet ---
  function ba11(g) {
    const vidroDoHangar = material('#9fb3ae', { rugosidade: 0.15, contraste: 0.1 });
    const chapa = material('#9a9fa2', { rugosidade: 0.5, contraste: 0.3 });
    // Pista e placa: lajes finas, pousadas no chão plano.
    const [pz0, pz1] = [PISTA.z - PISTA.largura / 2, PISTA.z + PISTA.largura / 2];
    caixa(g, M.asfalto, [160, 0.06, PISTA.largura], 0, 0, PISTA.z);
    for (let x = -78; x <= 78; x += 12) caixa(g, M.cal, [6, 0.02, 0.4], x, 0.06, PISTA.z);
    for (const z of [pz0 + 0.6, pz1 - 0.6]) caixa(g, M.cal, [160, 0.02, 0.3], 0, 0.06, z);
    const { hangar, torre, anexo } = EDIFICIOS;
    const frente = hangar.z + hangar.p / 2;
    caixa(g, M.betao, [hangar.l + 6, 0.05, pz0 - frente], hangar.x, 0, (frente + pz0) / 2);

    // Hangar: comprido e baixo, telhado quase plano, a frente toda de portas de
    // correr envidraçadas com montantes. Uma porta está aberta, com o interior escuro.
    caixa(g, chapa, [hangar.l, hangar.a, hangar.p], hangar.x, 0, hangar.z);
    caixa(g, chapa, [hangar.l + 0.6, 0.5, hangar.p + 0.6], hangar.x, hangar.a, hangar.z);
    const PORTAS = 10;
    const largura = hangar.l / PORTAS;
    const ALTURA_PORTA = 8.4;
    const ABERTA = 7; // a porta junto à ponta direita, que se vê
    for (let i = 0; i < PORTAS; i += 1) {
      const x = hangar.x - hangar.l / 2 + largura * (i + 0.5);
      if (i === ABERTA) {
        caixa(g, M.escuro, [largura - 0.4, ALTURA_PORTA, 0.1], x, 0, frente + 0.02);
      } else {
        caixa(g, vidroDoHangar, [largura - 0.4, ALTURA_PORTA, 0.1], x, 0, frente + 0.05);
        // Montantes verticais e uma travessa a meio.
        for (let k = 1; k < 4; k += 1) caixa(g, chapa, [0.12, ALTURA_PORTA, 0.12], x - largura / 2 + (largura * k) / 4, 0, frente + 0.1);
        caixa(g, chapa, [largura - 0.4, 0.15, 0.12], x, ALTURA_PORTA * 0.45, frente + 0.1);
      }
      caixa(g, chapa, [0.4, ALTURA_PORTA, 0.3], x - largura / 2, 0, frente + 0.1); // pilar entre portas
    }

    // Torre de controlo: fuste, cabine envidraçada e mastro, e um anexo baixo.
    caixa(g, M.cal, [torre.l, torre.a - 3, torre.p], torre.x, -0.5, torre.z);
    caixa(g, M.betao, [anexo.l, anexo.a, anexo.p], anexo.x, 0, anexo.z);
    cilindro(g, M.betao, 3.3, 2.6, 0.8, 8, torre.x, torre.a - 3.5, torre.z);
    cilindro(g, M.escuro, 3.3, 2.9, 2.3, 8, torre.x, torre.a - 2.7, torre.z);
    cilindro(g, M.cal, 3.6, 3.6, 0.4, 8, torre.x, torre.a - 0.4, torre.z);
    cilindro(g, M.vermelho, 0.06, 0.06, 3, 6, torre.x, torre.a, torre.z);

    // Farol rotativo no topo da torre: um feixe branco e um verde, opostos.
    const halos = new THREE.Group();
    const textura = texturaDoHalo();
    const farol = ['#ffffff', '#3dff7a'].map((cor) => {
      const mat = material(cor, { contraste: 0, emissao: 0 });
      const lampada = cilindro(g, mat, 0.25, 0.25, 0.4, 8, torre.x, torre.a, torre.z);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textura, color: cor, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      }));
      sprite.scale.setScalar(3.5);
      halos.add(sprite);
      return { mat, lampada, sprite };
    });
    transparentes.add(halos);
    extras.ba11 = halos;

    // Manga de vento, junto à pista: um mastro e cinco faixas laranja e brancas.
    cilindro(g, M.metal, 0.06, 0.08, MANGA.altura, 6, MANGA.x, 0, MANGA.z);
    const manga = new THREE.Group();
    manga.position.set(MANGA.x, MANGA.altura - 0.2, MANGA.z);
    g.add(manga);
    const laranja = material('#e8631c', { rugosidade: 0.8 });
    const FAIXAS = 5;
    for (let i = 0; i < FAIXAS; i += 1) {
      const [r0, r1] = [0.45 - (0.25 * i) / FAIXAS, 0.45 - (0.25 * (i + 1)) / FAIXAS];
      const troco = new THREE.CylinderGeometry(r1, r0, MANGA.comprimento / FAIXAS, 12, 1, true).rotateZ(Math.PI / 2);
      const m = malha(manga, troco, i % 2 ? M.cal : laranja, -(MANGA.comprimento * (i + 0.5)) / FAIXAS, 0, 0);
      m.material.side = THREE.DoubleSide;
    }

    const { aviao, atualizar } = criarAlphaJet(material);
    g.add(aviao);
    // Onde estão as tubeiras e para onde vai o ar quente, no mundo (main.js
    // projeta-os no ecrã para a distorção de calor de pos.js).
    const calor = { tubeiras: TUBEIRAS.map(() => new THREE.Vector3()), rastro: new THREE.Vector3(), motor: 0, visivel: false };
    extras.calor = calor;
    return (fase, missao) => {
      const estado = aviaoEm(missao);
      atualizar(estado);
      const { rumo, queda } = mangaEm(fase);
      manga.rotation.set(0, rumo, queda);
      farolEm(fase).forEach((brilho, i) => {
        farol[i].mat.uniforms.uEmissao.value = 4 * brilho;
        farol[i].lampada.getWorldPosition(farol[i].sprite.position);
        farol[i].sprite.position.y += 0.1;
        farol[i].sprite.material.opacity = brilho;
      });
      aviao.updateWorldMatrix(true, false);
      TUBEIRAS.forEach((t, i) => calor.tubeiras[i].set(...t).applyMatrix4(aviao.matrixWorld));
      // 8 m atrás das tubeiras, no sentido da cauda.
      calor.rastro.set(TUBEIRAS[0][0] - 8, TUBEIRAS[0][1], TUBEIRAS[0][2]).applyMatrix4(aviao.matrixWorld);
      calor.motor = estado.motor;
      calor.visivel = estado.visivel;
    };
  }

  // --- Salvada, à escala real: casas caiadas, torre sineira com ninho,
  // o posto com a garagem virada para a rua, a rua e o Nissan Patrol ---
  function salvada(g) {
    const casa = ({ x, z, l, a, p, faixa }) => {
      caixa(g, M.cal, [l, a + 2, p], x, -2, z);
      caixa(g, M[faixa], [l + 0.04, 0.7, p + 0.04], x, 0, z);
      // Telhado de duas águas: um cilindro de 3 lados, deitado e achatado.
      const telhado = comArestas(new THREE.CylinderGeometry(1, 1, 1, 3))
        .rotateX(-Math.PI / 2)
        .rotateY(Math.PI / 2)
        .scale(l + 0.4, 1.0, (p + 0.4) / Math.sqrt(3));
      malha(g, telhado, M.telha, x, a + 0.5, z);
      caixa(g, M.escuro, [1.0, 2.2, 0.06], x - l * 0.2, 0, z + p / 2 + 0.02);
      caixa(g, M.escuro, [0.9, 1.0, 0.06], x + l * 0.22, 1.2, z + p / 2 + 0.02);
    };
    CASAS.forEach(casa);
    const t = TORRE_SINEIRA;
    caixa(g, M.cal, [t.l, t.a + 2, t.p], t.x, -2, t.z);
    caixa(g, M.escuro, [1.1, 1.7, 0.1], t.x, t.a - 3, t.z + t.p / 2 + 0.02);
    cilindro(g, M.telha, 0.08, t.l * 0.8, 2.2, 4, t.x, t.a, t.z).rotation.y = Math.PI / 4;
    // Ninho de cegonha no topo, parado.
    cilindro(g, M.ninho, 0.75, 0.55, 0.5, 9, t.x, t.a + 2.05, t.z);

    // O posto: edifício novo, de telhado plano, sem letreiros. A garagem é um vão
    // escuro na frente, com a porta aberta para cima.
    const { garagem } = POSTO;
    const [fundo, frente] = [POSTO.z - POSTO.p / 2, POSTO.z + POSTO.p / 2];
    const [esq, dir] = [POSTO.x - POSTO.l / 2, POSTO.x + POSTO.l / 2];
    const [g0, g1] = [garagem.x - garagem.l / 2, garagem.x + garagem.l / 2];
    const bloco = (x0, x1, z0, z1, y0, y1, mat = M.cal) => caixa(g, mat, [x1 - x0, y1 - y0, z1 - z0], (x0 + x1) / 2, y0, (z0 + z1) / 2);
    bloco(esq, g0, fundo, frente, -2, POSTO.a);
    bloco(g1, dir, fundo, frente, -2, POSTO.a);
    bloco(g0, g1, fundo, fundo + 0.2, -2, POSTO.a);
    bloco(g0, g1, frente - 0.3, frente, 2.7, POSTO.a);
    bloco(g0, g1, fundo + 0.2, frente - 0.3, 2.7, POSTO.a); // teto da garagem
    bloco(g0 - 0.01, g1 + 0.01, fundo + 0.19, fundo + 0.21, 0, 2.7, M.escuro);
    bloco(esq - 0.1, dir + 0.1, fundo - 0.1, frente + 0.1, POSTO.a, POSTO.a + 0.3, M.betao);
    // Rodapé à volta do edifício, interrompido no vão da garagem (a viatura sai por ali).
    bloco(esq - 0.02, g0 + 0.02, fundo - 0.02, frente + 0.02, 0, 0.5, M.betao);
    bloco(g1 - 0.02, dir + 0.02, fundo - 0.02, frente + 0.02, 0, 0.5, M.betao);
    bloco(g0, g1, fundo - 0.02, fundo + 0.22, 0, 0.5, M.betao);
    caixa(g, M.escuro, [1.6, 1.2, 0.06], (dir + g1) / 2, 1.2, frente + 0.02); // janela

    // A rua plana até ao fim do chão da cena, e depois a subir com o terreno.
    const [rz0, rz1] = [RUA.z - RUA.largura / 2, RUA.z + RUA.largura / 2];
    bloco(esq - 2, 30, rz0, rz1, -0.5, 0.04, M.asfalto);
    bloco(g0, g1, frente, rz0 + 0.01, -0.5, 0.03, M.asfalto); // da garagem à rua
    for (let x = 30; x < 62; x += 2) {
      const [y0, y1] = [alturaDaRua(x), alturaDaRua(x + 2)];
      const troco = caixa(g, M.asfalto, [2.05, 1, RUA.largura], x + 1, (y0 + y1) / 2 - 0.96, RUA.z);
      troco.rotation.z = Math.atan2(y1 - y0, 2);
    }

    const { viatura, halos, atualizar } = criarPatrol(material);
    g.add(viatura);
    transparentes.add(halos);
    extras.salvada = halos;
    return (fase, missao) => atualizar(viaturaEm(missao), luzesEm(missao, fase));
  }

  // --- Moura: terreno ardido ---
  // O fumo e as chamas estão em incendio.js, e o resto em intervencao.js.
  function moura(g) {
    const chao = new THREE.CylinderGeometry(6, 7, 1.2, 28);
    malha(g, chao, M.queimado, -2, -0.52, -3.2).scale.set(2.9, 1, 0.55);
    return criarIntervencao(g, detalhe);
  }

  const FUMOS = {
    ba11: { tom: 0.95, densidade: 7 },
    salvada: { tom: 0.9, densidade: 7 },
    moura: { tom: 0.62, densidade: 10 },
  };
  const ocorrencias = Object.entries({ ba11, salvada, moura }).map(([lugar, construir]) => {
    const { x, y, z } = CENAS[lugar];
    const colocar = (pai) => {
      const grupo = new THREE.Group();
      grupo.position.set(x, y, z);
      grupo.rotation.y = -RUMOS[lugar] * RAD;
      grupo.visible = false;
      pai.add(grupo);
      return grupo;
    };
    const cena = colocar(mundo);
    const animar = construir(cena);
    const chao = new THREE.Mesh(lugar === 'ba11' ? criarChaoDaBA11(y) : criarChao(x, y, z), materialDoChao);
    chao.renderOrder = 2; // como o terreno (ORDEM em cena.js)
    chao.visible = false;
    mundo.add(chao);

    const fumo = colocar(transparentes);
    const material = criarMaterialFumo(FUMOS[lugar]);
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(30, 34).translate(0, 17, 0), material);
    plano.position.set(0, -0.5, -9); // nasce atrás da cena, para não a tapar
    fumo.add(plano);
    const perto = lugar === 'moura' ? colocar(transparentes) : null;
    const animarPerto = perto && [criarIncendio(perto), criarAgua(perto)];
    return { lugar, cena, chao, fumo, material, animar, perto, animarPerto };
  });

  // Para a distorção de calor (main.js e pos.js).
  atualizarOcorrencias.calor = extras.calor;

  // O que está visível depende do percurso. O movimento depende do instante,
  // em segundos, e a missão em Moura depende do tempo desde que começou.
  // "opcoes" só serve para medir o incêndio.
  return atualizarOcorrencias;
  function atualizarOcorrencias({ visitas }, instante, missao, opcoes) {
    const fase = faseEm(instante);
    for (const { lugar, cena, chao, fumo, material, animar, perto, animarPerto } of ocorrencias) {
      const visita = visitas.find((v) => v.lugar === lugar);
      cena.visible = visita.cena;
      chao.visible = visita.cena;
      if (extras[lugar]) extras[lugar].visible = visita.cena;
      if (lugar === 'ba11' && !visita.cena) extras.calor.visivel = false;
      fumo.visible = visita.fumo && !visita.cena;
      if (perto) {
        perto.visible = visita.cena;
        if (visita.cena) animarPerto.forEach((animarParte) => animarParte(fase, missao, opcoes));
      }
      if (fumo.visible) material.uniforms.uFase.value = fase * PERIODO_FUMO;
      if (visita.cena) animar?.(fase, missao);
    }
  }
}
