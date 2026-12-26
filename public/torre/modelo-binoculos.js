// Os binóculos e a mão que os leva à cara. São formas simples e originais, sem
// marca, uniforme nem insígnias. O gesto é calculado em binoculos.js.

import * as THREE from 'three';
import { CORPO, gestoDosBinoculos } from './binoculos.js';
import { comGrosso } from './geometria.js';
import { criarMaterial } from './material.js';

// Primeiro de todos: o early-z evita calcular o que fica tapado por eles.
const ORDEM = -1;

// No modelo, a face do corpo virada para a cara fica em z = 0. As oculares
// avançam para +Z, na direção dos olhos, e as objetivas ficam em -Z.
export function criarBinoculos(detalhe) {
  const luz = { value: 1 };
  const material = (cor, opcoes = {}) =>
    criarMaterial({ cor, detalhe, rugosidade: 0.7, contraste: 0.15, relevo: 0, perto: luz, ...opcoes });
  const borracha = material('#25282a', { rugosidade: 0.85, contraste: 0.3 });
  const metal = material('#3b4043', { rugosidade: 0.45 });
  const vidro = material('#0a1016', { rugosidade: 0.15, contraste: 0 });
  const pele = material('#c4916f', { rugosidade: 0.75 });

  const grupo = new THREE.Group();
  grupo.visible = false;

  const malha = (geometria, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(comGrosso(geometria), mat);
    m.position.set(x, y, z);
    m.renderOrder = ORDEM;
    // Fica mais perto do que o plano próximo da câmara, e o three.js escondia-a.
    m.frustumCulled = false;
    grupo.add(m);
    return m;
  };
  // Cilindro deitado, entre z0 (mais perto da cara) e z1.
  const tubo = (mat, x, y, z0, z1, raio0, raio1 = raio0, lados = 28) =>
    malha(
      new THREE.CylinderGeometry(raio0, raio1, z0 - z1, lados).rotateX(Math.PI / 2),
      mat, x, y, (z0 + z1) / 2
    );
  // Cápsula entre dois pontos: dedos e antebraço.
  const capsula = (mat, a, b, raio) => {
    const inicio = new THREE.Vector3(...a);
    const fim = new THREE.Vector3(...b);
    const meio = inicio.clone().add(fim).multiplyScalar(0.5);
    const m = malha(new THREE.CapsuleGeometry(raio, inicio.distanceTo(fim), 5, 12), mat, ...meio);
    m.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), fim.sub(inicio).normalize()
    );
  };

  // --- Corpo: duas caixas arredondadas e uma ponte no meio ---
  // As duas metades tocam na ponte. Assim, não há um espaço por onde se veja a cena.
  const { meiaLargura: L, meiaAltura: A } = CORPO;
  const canto = 0.012;
  const forma = new THREE.Shape();
  forma.moveTo(-L + canto, -A);
  forma.lineTo(L - canto, -A);
  forma.quadraticCurveTo(L, -A, L, -A + canto);
  forma.lineTo(L, A - canto);
  forma.quadraticCurveTo(L, A, L - canto, A);
  forma.lineTo(-L + canto, A);
  forma.quadraticCurveTo(-L, A, -L, A - canto);
  forma.lineTo(-L, -A + canto);
  forma.quadraticCurveTo(-L, -A, -L + canto, -A);
  malha(new THREE.ExtrudeGeometry(forma, { depth: 0.045, bevelEnabled: false, curveSegments: 6 }),
    borracha, 0, 0, -0.045);
  malha(new THREE.BoxGeometry(0.018, 0.064, 0.05), metal, 0, 0, -0.026); // a ponte
  tubo(metal, 0, 0.034, -0.004, -0.032, 0.011); // roda de focagem
  for (const lado of [-1, 1]) {
    tubo(borracha, lado * 0.054, 0, -0.04, -0.125, 0.025, 0.029); // objetiva
    tubo(metal, lado * 0.054, 0, -0.125, -0.131, 0.0305);
    tubo(metal, lado * 0.033, 0, 0.008, 0, 0.021);
    tubo(borracha, lado * 0.033, 0, 0.026, 0.008, 0.018, 0.0195); // ocular
    tubo(vidro, lado * 0.033, 0, 0.0265, 0.025, 0.0125);
  }

  // --- Mão direita. Os dedos passam por cima, e o polegar fica por baixo ---
  malha(new THREE.SphereGeometry(1, 18, 12).scale(0.02, 0.036, 0.046), pele, 0.096, -0.004, -0.032);
  for (let i = 0; i < 4; i += 1) {
    const z = -0.004 - i * 0.0185;
    const curto = i === 3 ? 0.01 : i === 0 ? 0.004 : 0;
    const raio = i === 3 ? 0.0075 : 0.0088;
    const ponta = [0.037 + curto, A + 0.0075, z + 0.003];
    capsula(pele, [0.1, 0.012, z], [0.085, A + 0.009, z], raio);
    capsula(pele, [0.085, A + 0.009, z], ponta, raio * 0.94);
  }
  capsula(pele, [0.098, -0.02, -0.006], [0.078, -A - 0.009, -0.006], 0.0115);
  capsula(pele, [0.078, -A - 0.009, -0.006], [0.05, -A - 0.008, -0.014], 0.0098);
  capsula(pele, [0.104, -0.018, -0.03], [0.122, -0.075, -0.012], 0.022);
  const antebraco = new THREE.Vector3(0.11, -0.3, 0.06);
  const braco = malha(
    // O pulso entra no antebraço e não se vê a junta.
    new THREE.CylinderGeometry(0.0215, 0.038, antebraco.length(), 18, 1, true), pele,
    0.122 + antebraco.x / 2, -0.075 + antebraco.y / 2, -0.012 + antebraco.z / 2
  );
  braco.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), antebraco.normalize());

  const posicao = new THREE.Vector3();
  const rotacao = new THREE.Quaternion();
  const angulos = new THREE.Euler();

  // Segue a câmara, incluindo o olhar do rato.
  function atualizar({ comBinoculos }, camara) {
    const gesto = gestoDosBinoculos(comBinoculos);
    grupo.visible = gesto !== null;
    if (!gesto) return;
    grupo.position.copy(posicao.set(gesto.x, gesto.y, gesto.z).applyMatrix4(camara.matrixWorld));
    rotacao.setFromEuler(angulos.set(gesto.inclinacao, 0, gesto.rotacao));
    grupo.quaternion.copy(camara.quaternion).multiply(rotacao);
    luz.value = gesto.luz;
  }

  return { grupo, atualizar };
}
