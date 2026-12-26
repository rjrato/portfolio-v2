// Funções comuns às geometrias do mundo.

import * as THREE from 'three';
import { normalDoTerreno } from './terreno.js';

// Todas as geometrias precisam de aGrosso, porque partilham o mesmo shader.
// Se a malha não muda, aGrosso é igual a position.
export function comGrosso(geometria) {
  if (!geometria.getAttribute('aGrosso')) {
    geometria.setAttribute('aGrosso', geometria.getAttribute('position').clone());
  }
  return geometria;
}

// Junta várias geometrias numa só, para serem desenhadas de uma vez.
export function juntar(geometrias) {
  const partes = geometrias.map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = new THREE.BufferGeometry();
  const atributos = [['position', 3], ['normal', 3], ['uv', 2]];
  if (partes[0].getAttribute('aOsso')) atributos.push(['aOsso', 1]);
  for (const [nome, n] of atributos) {
    const valores = new Float32Array(partes.reduce((soma, g) => soma + g.getAttribute(nome).array.length, 0));
    let i = 0;
    for (const g of partes) {
      valores.set(g.getAttribute(nome).array, i);
      i += g.getAttribute(nome).array.length;
    }
    geo.setAttribute(nome, new THREE.BufferAttribute(valores, n));
  }
  return geo;
}

// Geometria de um tubo entre dois pontos.
export function tubo(a, b, raioA, raioB = raioA, lados = 10) {
  const de = new THREE.Vector3(...a);
  const ate = new THREE.Vector3(...b);
  const rotacao = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), ate.clone().sub(de).normalize()
  );
  return new THREE.CylinderGeometry(raioB, raioA, de.distanceTo(ate), lados)
    .applyQuaternion(rotacao)
    .translate(...de.add(ate).multiplyScalar(0.5));
}

// O cilindro do three.js tem normais suaves. Num octógono, isso faria as
// arestas parecerem curvas, por isso cada face recebe a sua normal.
export function comArestas(geometria) {
  const g = geometria.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

// Onde a distância é encurtada, a luz usa a inclinação real (terreno.js). As
// zonas planas das cenas e dos projetos ficam com a normal da própria malha.
export function usarNormaisReais(geo) {
  const p = geo.getAttribute('position');
  const n = geo.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) {
    const real = normalDoTerreno(p.getX(i), p.getZ(i));
    if (real && Math.abs(n.getY(i) - 1) > 1e-4) n.setXYZ(i, ...real);
  }
  n.needsUpdate = true;
}
