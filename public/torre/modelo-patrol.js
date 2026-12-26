// O Nissan Patrol do Posto Territorial da Salvada: primeira geração, 3 portas e caixa curta,
// a partir de uma fotografia. Verde escuro, com uma faixa verde claro entre dois
// filetes brancos e o tejadilho branco. Sem brasão, endereço, matrícula nem o
// símbolo da marca. O movimento está em patrulha.js.
// A origem é o meio do eixo de trás, no chão, e +X é a frente.

import * as THREE from 'three';
import { comGrosso } from './geometria.js';
import { PATROL } from './patrulha.js';

const { eixos, roda, largura } = PATROL;
const TRAS = -PATROL.tras;
const FRENTE = eixos + PATROL.frente;
const MEIA = largura / 2;

export function criarPatrol(material) {
  const M = {
    verde: material('#1f3b2a', { rugosidade: 0.4, contraste: 0.05 }),
    claro: material('#5f9a62', { rugosidade: 0.4, contraste: 0.05 }),
    branco: material('#e8e8e4', { rugosidade: 0.4, contraste: 0.05 }),
    preto: material('#151617', { rugosidade: 0.6 }),
    vidro: material('#1c2830', { rugosidade: 0.1, contraste: 0 }),
    farol: material('#dfe3e0', { rugosidade: 0.2, contraste: 0 }),
    pneu: material('#1b1b1b', { rugosidade: 0.9 }),
    jante: material('#ecebe6', { rugosidade: 0.5 }),
  };
  // Cada luz azul tem o seu material, para acender uma de cada vez.
  const azul = () => material('#2f63ff', { rugosidade: 0.3, contraste: 0, emissao: 0 });
  const luzes = [azul(), azul()];

  const viatura = new THREE.Group();
  // A carroçaria inclina em torno de um ponto a meio, à altura dos eixos.
  const carrocaria = new THREE.Group();
  carrocaria.position.set(eixos / 2, roda, 0);
  viatura.add(carrocaria);
  const caixa = (pai, mat, [x0, x1], [y0, y1], [z0, z1]) => {
    const m = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)), mat);
    // As coordenadas são as da viatura: a carroçaria desconta o seu centro.
    const [ox, oy] = pai === carrocaria ? [eixos / 2, roda] : [0, 0];
    m.position.set((x0 + x1) / 2 - ox, (y0 + y1) / 2 - oy, (z0 + z1) / 2);
    pai.add(m);
    return m;
  };
  const c = carrocaria;
  const F = 0.02; // folga das pinturas, uns passos da profundidade

  // Caixa de baixo, capot, capota rígida e tejadilho branco.
  caixa(c, M.verde, [TRAS, FRENTE], [0.5, 1.12], [-MEIA, MEIA]);
  caixa(c, M.verde, [1.5, FRENTE - 0.05], [1.12, 1.2], [-MEIA + 0.05, MEIA - 0.05]);
  caixa(c, M.verde, [TRAS, 1.55], [1.12, 1.8], [-MEIA + 0.02, MEIA - 0.02]);
  caixa(c, M.branco, [TRAS - 0.01, 1.56], [1.8, 1.86], [-MEIA, MEIA]);
  // Faixa verde claro entre dois filetes brancos, de ponta a ponta.
  caixa(c, M.branco, [TRAS - F, FRENTE + F], [0.79, 0.95], [-MEIA - F, MEIA + F]);
  caixa(c, M.claro, [TRAS - 2 * F, FRENTE + 2 * F], [0.81, 0.93], [-MEIA - 2 * F, MEIA + 2 * F]);
  // Vidros: para-brisas, janela da porta e a janela grande da capota.
  caixa(c, M.vidro, [1.53, 1.58], [1.2, 1.74], [-MEIA + 0.1, MEIA - 0.1]);
  for (const s of [-1, 1]) {
    const z = s * (MEIA - 0.02 + F);
    caixa(c, M.vidro, [0.75, 1.45], [1.2, 1.72], [z - 0.01, z + 0.01]);
    caixa(c, M.vidro, [TRAS + 0.12, 0.6], [1.22, 1.72], [z - 0.01, z + 0.01]);
  }
  caixa(c, M.vidro, [TRAS - F, TRAS], [1.24, 1.7], [-MEIA + 0.25, MEIA - 0.25]);
  // Frente: grelha preta com dois faróis retangulares, e os para-choques pretos.
  caixa(c, M.preto, [FRENTE, FRENTE + F], [0.66, 1.08], [-MEIA + 0.1, MEIA - 0.1]);
  for (const s of [-1, 1]) caixa(c, M.farol, [FRENTE + F, FRENTE + 2 * F], [0.8, 0.96], [s * 0.6 - 0.16, s * 0.6 + 0.16]);
  caixa(c, M.preto, [FRENTE, FRENTE + 0.12], [0.45, 0.62], [-MEIA - 0.03, MEIA + 0.03]);
  caixa(c, M.preto, [TRAS - 0.1, TRAS], [0.45, 0.62], [-MEIA - 0.03, MEIA + 0.03]);
  // Barra das luzes azuis, sobre a frente do tejadilho.
  caixa(c, M.preto, [1.1, 1.4], [1.86, 1.92], [-0.62, 0.62]);
  const lampadas = luzes.map((mat, i) => caixa(c, mat, [1.12, 1.38], [1.92, 2.04], i ? [0.08, 0.6] : [-0.6, -0.08]));

  // Um brilho aditivo à volta de cada luz, virado para a câmara, à maneira do
  // brilho de Grândola (brilho.js). É transparente, por isso fica no grupo
  // "halos", que vai para os transparentes, fora da sombra.
  const halos = new THREE.Group();
  const textura = texturaDoHalo();
  const sprites = lampadas.map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textura, color: 0x4f7dff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    sprite.scale.setScalar(1.8);
    halos.add(sprite);
    return sprite;
  });

  // Rodas: pneus grandes e jantes de aço brancas. As da frente viram.
  const criarRoda = (x, z) => {
    const suporte = new THREE.Group(); // vira com a direção
    suporte.position.set(x, roda, z);
    viatura.add(suporte);
    const eixo = new THREE.Group(); // gira com a distância
    suporte.add(eixo);
    const pneu = new THREE.Mesh(comGrosso(new THREE.CylinderGeometry(roda, roda, 0.26, 18).rotateX(Math.PI / 2)), M.pneu);
    const jante = new THREE.Mesh(comGrosso(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10).rotateX(Math.PI / 2)), M.jante);
    // Um furo escuro na jante, para se ver a roda a girar.
    const furo = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(0.07, 0.07, 0.3)), M.preto);
    furo.position.set(0.11, 0, 0);
    eixo.add(pneu, jante, furo);
    return { suporte, eixo };
  };
  const tras = [-1, 1].map((s) => criarRoda(0, s * (MEIA - 0.13)));
  const frente = [-1, 1].map((s) => criarRoda(eixos, s * (MEIA - 0.13)));

  // Estado em cada instante (patrulha.js) e brilho das luzes (luzesEm).
  const atualizar = ({ x, y, z, rumo, subida, viragem, rodas, rolamento, arfagem, visivel }, brilhos) => {
    viatura.visible = visivel;
    viatura.position.set(x, y, z);
    // O rumo 0 é +Z, e a frente do modelo é +X.
    viatura.rotation.set(0, rumo - Math.PI / 2, subida);
    // A curvatura positiva vira para +X da cena, que é o lado -Z do modelo.
    for (const r of frente) r.suporte.rotation.y = viragem;
    for (const r of tras) r.eixo.rotation.z = -rodas.tras;
    for (const r of frente) r.eixo.rotation.z = -rodas.frente;
    // Para fora da curva (+Z do modelo), e a traseira a baixar ao acelerar.
    carrocaria.rotation.set(rolamento, 0, arfagem);
    luzes.forEach((mat, i) => { mat.uniforms.uEmissao.value = 3 * brilhos[i]; });
    viatura.updateWorldMatrix(true, true);
    sprites.forEach((sprite, i) => {
      lampadas[i].getWorldPosition(sprite.position);
      halos.parent?.worldToLocal(sprite.position);
      sprite.material.opacity = brilhos[i];
      sprite.visible = visivel && brilhos[i] > 0;
    });
  };
  return { viatura, halos, atualizar };
}

// Mancha redonda e suave, do branco ao transparente. Também serve ao farol da BA11.
export function texturaDoHalo() {
  const lado = 64;
  const tela = document.createElement('canvas');
  tela.width = tela.height = lado;
  const ctx = tela.getContext('2d');
  const gradiente = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
  gradiente.addColorStop(0, 'rgba(255,255,255,1)');
  gradiente.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  gradiente.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, lado, lado);
  return new THREE.CanvasTexture(tela);
}
