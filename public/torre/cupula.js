// Interior da cúpula.

import * as THREE from 'three';
import { comGrosso } from './geometria.js';
import { criarMaterial } from './material.js';
import { MEDIDAS, MESA, pontoDaMesa } from './medidas.js';
import { RUMOS } from './lugares.js';
import { limitar } from './util.js';

const { TERRACO } = MEDIDAS;

// O brilho do LED do rádio: main.js muda-o em cada imagem (0 apagado). É o
// próprio uniform do material, por isso não há mais nada a atualizar.
const LUZ_MINIMA = 0.04;
export const LUZ_DO_RADIO = { value: LUZ_MINIMA };
export const acenderRadio = (nivel) => { LUZ_DO_RADIO.value = LUZ_MINIMA + nivel * 2.5; };
const RAD = Math.PI / 180;

function texturaDeCanvas(largura, altura, desenhar) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  desenhar(tela.getContext('2d'), largura, altura);
  const textura = new THREE.CanvasTexture(tela);
  textura.anisotropy = 8;
  return textura;
}

// Mapa ilustrativo, com a torre no centro. O relevo é inventado e não copia
// nenhum mapa. Só a posição de Grândola está à escala. A mesa está rodada em
// relação ao norte, por isso o desenho roda ao contrário: no mundo, o norte do
// mapa fica a norte e os rumos continuam a ser os reais.
const KM_DO_MAPA = 62; // largura representada
const ROTACAO_MESA = -MESA.rumo * RAD;
const GRANDOLA_KM = 10.6;

// O mapa é retangular, como o tampo. N é a largura e A a altura, em píxeis.
// A escala é a mesma nos dois eixos, para os rumos no mapa serem os reais.
function desenharMapa(ctx, N, A) {
  const imagem = ctx.createImageData(N, A);
  const relevo = (x, y) =>
    Math.sin(x * 5.1 + 1.2) * Math.cos(y * 4.3) +
    0.6 * Math.sin(x * 9.7 - y * 7.9 + 0.7) +
    0.35 * Math.cos(x * 17.0 + y * 13.0);
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const h = relevo(i / N, j / N); // sem escala nem direção reais
      // Há uma curva de nível onde o patamar muda de um píxel para o seguinte.
      const nivel = Math.floor(h * 5);
      const curva =
        nivel !== Math.floor(relevo((i + 1.5) / N, j / N) * 5) ||
        nivel !== Math.floor(relevo(i / N, (j + 1.5) / N) * 5);
      const k = limitar(h * 0.25 + 0.5, 0, 1);
      const cor = curva ? [168, 112, 70] : [206 + 34 * k, 222 - 4 * k, 176 + 12 * k];
      imagem.data.set([...cor, 255], (j * N + i) * 4);
    }
  }
  ctx.putImageData(imagem, 0, 0);

  // A partir daqui, a origem é a torre e o norte do desenho é o norte real.
  ctx.save();
  ctx.translate(N / 2, A / 2);
  ctx.rotate(ROTACAO_MESA);
  ctx.strokeStyle = 'rgb(60 90 140 / 45%)';
  ctx.lineWidth = 1.5;
  for (let km = -40; km <= 40; km += 10) {
    const p = (km / KM_DO_MAPA) * N;
    ctx.beginPath();
    ctx.moveTo(p, -N);
    ctx.lineTo(p, N);
    ctx.moveTo(-N, p);
    ctx.lineTo(N, p);
    ctx.stroke();
  }

  const raio = (GRANDOLA_KM / KM_DO_MAPA) * N;
  const x = Math.sin(RUMOS.grandola * RAD) * raio;
  const y = -Math.cos(RUMOS.grandola * RAD) * raio;
  ctx.fillStyle = '#a3352a';
  for (const [dx, dy] of [[-9, -6], [2, -9], [-3, 2], [8, 4]]) ctx.fillRect(x + dx, y + dy, 9, 8);
  ctx.fillStyle = '#2b2624';
  ctx.font = `bold ${Math.round(N / 40)}px sans-serif`;
  ctx.textAlign = 'center';
  // O nome fica do lado de fora da marca, para a taça dos graus não o tapar.
  ctx.fillText('Grândola', x * 1.32, y * 1.32 + N / 80);
  ctx.restore();

  ctx.strokeStyle = '#2b2624';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, N - 8, A - 8);
}

// Peça dos graus: 0 a norte, a aumentar no sentido dos ponteiros do relógio.
function desenharGraus(ctx, N) {
  ctx.fillStyle = '#f4f1e8';
  ctx.fillRect(0, 0, N, N);
  ctx.translate(N / 2, N / 2);
  ctx.strokeStyle = '#1c1a18';
  ctx.fillStyle = '#1c1a18';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(N * 0.05)}px sans-serif`; // a peça é pequena
  for (let grau = 0; grau < 360; grau += 1) {
    ctx.save();
    ctx.rotate(grau * RAD);
    const tamanho = grau % 10 === 0 ? 0.042 : grau % 5 === 0 ? 0.03 : 0.018;
    ctx.lineWidth = grau % 10 === 0 ? N / 400 : N / 900;
    ctx.beginPath();
    ctx.moveTo(0, -N * 0.492);
    ctx.lineTo(0, -N * (0.492 - tamanho));
    ctx.stroke();
    if (grau % 30 === 0) ctx.fillText(String(grau), 0, -N * 0.42);
    ctx.restore();
  }
}

export function criarCupula(grupo, detalhe) {
  const madeira = criarMaterial({ cor: '#6f4a2e', detalhe, rugosidade: 0.55, contraste: 0.35, relevo: 0.002 });
  const gaveta = criarMaterial({ cor: '#835a3a', detalhe, rugosidade: 0.5, contraste: 0.35, relevo: 0.002 });
  const escuro = criarMaterial({ cor: '#2d302f', detalhe, rugosidade: 0.45, contraste: 0.15, relevo: 0 });
  const metal = criarMaterial({ cor: '#c9c6bd', detalhe, rugosidade: 0.3, metal: 1, contraste: 0.05, relevo: 0 });
  const vermelho = criarMaterial({ cor: '#c2321f', detalhe, rugosidade: 0.4, contraste: 0.05, relevo: 0 });

  const juntar = (pai, geometria, material, x, y, z) => {
    const malha = new THREE.Mesh(comGrosso(geometria), material);
    malha.position.set(x, y, z);
    pai.add(malha);
    return malha;
  };
  const caixa = (pai, material, [l, a, p], x, y, z) =>
    juntar(pai, new THREE.BoxGeometry(l, a, p), material, x, y, z);

  // --- Mesa castanha, com duas gavetas e uma prateleira aberta por baixo ---
  // O móvel e o mapa rodam. A peça dos graus e a agulha não: ficam no grupo
  // "centro", alinhado com o norte, para os rumos continuarem certos.
  const [mesaX, mesaZ] = pontoDaMesa(0, 0);
  const centro = new THREE.Group();
  centro.position.set(mesaX, TERRACO, mesaZ);
  grupo.add(centro);
  const mesa = new THREE.Group();
  mesa.rotation.y = ROTACAO_MESA; // as gavetas (-Z local) ficam viradas para MESA.rumo
  centro.add(mesa);
  const { largura, fundo, altura } = MESA;
  caixa(mesa, madeira, [largura, 0.04, fundo], 0, altura - 0.02, 0);
  caixa(mesa, madeira, [largura, 0.03, fundo], 0, 0.36, 0);
  caixa(mesa, madeira, [largura - 0.04, 0.15, fundo - 0.04], 0, altura - 0.115, 0);
  for (const x of [-1, 1]) {
    const meio = x * (largura / 4 - 0.01);
    caixa(mesa, gaveta, [largura / 2 - 0.1, 0.11, 0.02], meio, altura - 0.115, -fundo / 2 + 0.012);
    caixa(mesa, metal, [0.1, 0.016, 0.02], meio, altura - 0.115, -fundo / 2 - 0.006);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      caixa(mesa, madeira, [0.06, altura, 0.06], x * (largura / 2 - 0.03), altura / 2, z * (fundo / 2 - 0.03));
    }
  }
  // --- Rádio ---
  // Fica do lado oposto às gavetas, à frente de quem está no posto, com o painel
  // virado para ele. O LED acende enquanto a comunicação toca (LUZ_DO_RADIO).
  const radio = new THREE.Group();
  radio.position.set(-0.38, altura, fundo / 2 - 0.09); // longe da taça dos graus (raio 0,15)
  mesa.add(radio);
  caixa(radio, escuro, [0.24, 0.085, 0.15], 0, 0.0425, 0);
  caixa(radio, metal, [0.1, 0.035, 0.006], -0.04, 0.05, -0.076); // o visor
  juntar(radio, new THREE.CylinderGeometry(0.013, 0.013, 0.012, 12).rotateX(Math.PI / 2), metal, 0.07, 0.045, -0.078); // o botão
  juntar(radio, new THREE.CylinderGeometry(0.004, 0.005, 0.24, 6), escuro, 0.1, 0.205, 0.04); // a antena
  const luz = criarMaterial({ cor: '#3ddc5a', detalhe, rugosidade: 0.3, contraste: 0, relevo: 0 });
  luz.uniforms.uEmissao = LUZ_DO_RADIO;
  caixa(radio, luz, [0.012, 0.012, 0.006], 0.1, 0.06, -0.076);

  // Cadeira do lado este, virada para a mesa.
  const cadeira = new THREE.Group();
  cadeira.position.set(largura / 2 + 0.3, 0, 0);
  mesa.add(cadeira);
  caixa(cadeira, gaveta, [0.4, 0.035, 0.4], 0, 0.45, 0);
  caixa(cadeira, gaveta, [0.025, 0.16, 0.4], 0.185, 0.78, 0);
  for (const z of [-0.175, 0.175]) {
    caixa(cadeira, madeira, [0.035, 0.44, 0.035], -0.175, 0.22, z);
    caixa(cadeira, madeira, [0.035, 0.86, 0.035], 0.185, 0.43, z);
  }

  // Um plano deitado fica com o topo da textura virado para -Z.
  // Tem várias divisões para limitar a distorção da textura afim.
  const deitado = (geometria) => geometria.rotateX(-Math.PI / 2);
  const mapa = criarMaterial({
    cor: '#c9c9c9', detalhe, rugosidade: 0.9, contraste: 0.06, relevo: 0,
    mapa: texturaDeCanvas(1024, Math.round((1024 * fundo) / largura), desenharMapa),
  });
  juntar(mesa, deitado(new THREE.PlaneGeometry(largura - 0.02, fundo - 0.02, 8, 6)), mapa, 0, altura + 0.002, 0);

  // --- A peça dos graus: uma taça baixa, com os graus no rebordo ---
  // O perfil (raio, altura) roda à volta do eixo vertical. Por fora sobe e
  // alarga até ao rebordo plano. Por dentro desce até ao fundo, de onde sai o
  // eixo da agulha.
  const RAIO = 0.15;
  const ALTO = 0.05; // altura do rebordo acima do tampo
  const DENTRO = 0.104; // onde o rebordo acaba e a taça desce
  const FUNDO = 0.021; // altura do fundo, por dentro
  const perfil = [
    [0.118, 0], [0.135, 0.012], [0.146, 0.028], [RAIO, 0.044], [RAIO, ALTO],
    [DENTRO, ALTO], [0.1, 0.046], [0.088, 0.034], [0.06, 0.026], [0.03, FUNDO + 0.001], [0, FUNDO],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const loica = criarMaterial({ cor: '#e4e0d4', detalhe, rugosidade: 0.35, contraste: 0.03, relevo: 0 });
  juntar(centro, new THREE.LatheGeometry(perfil, 64), loica, 0, altura, 0);

  const graus = criarMaterial({
    cor: '#dcdcdc', detalhe, rugosidade: 0.8, contraste: 0.03, relevo: 0,
    mapa: texturaDeCanvas(1024, 1024, desenharGraus),
  });
  juntar(centro, deitado(new THREE.RingGeometry(DENTRO, RAIO, 72, 2)), graus, 0, altura + ALTO + 0.0005, 0);

  // Mecanismo: um eixo sobe do fundo da taça e, lá em cima, sai um ponteiro
  // só para um lado. A ponta vermelha desce até aos graus e marca o rumo.
  const agulha = new THREE.Group();
  agulha.position.y = altura + FUNDO;
  centro.add(agulha);
  const braco = ALTO - FUNDO + 0.022; // altura do ponteiro, acima do fundo
  juntar(agulha, new THREE.CylinderGeometry(0.004, 0.006, braco + 0.006, 12), metal, 0, (braco + 0.006) / 2, 0);
  juntar(agulha, new THREE.CylinderGeometry(0.011, 0.011, 0.01, 16), metal, 0, braco, 0);
  const cotovelo = 0.112; // onde o ponteiro começa a descer
  const ponta = 0.138; // onde toca nos graus
  caixa(agulha, escuro, [0.011, 0.005, cotovelo], 0, braco, -cotovelo / 2);
  const desce = braco - (ALTO - FUNDO) - 0.002;
  const descida = caixa(agulha, vermelho, [0.007, 0.004, Math.hypot(ponta - cotovelo, desce)],
    0, braco - desce / 2, -(cotovelo + ponta) / 2);
  descida.rotation.x = -Math.atan2(desce, ponta - cotovelo);

  // Tudo depende do percurso, por isso também funciona ao recuar.
  return ({ agulha: rumo }) => {
    agulha.rotation.y = -rumo * RAD;
  };
}
