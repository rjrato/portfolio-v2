// Contas com pontos e vetores ([x, y, z]), usadas na missão de Moura. Não usa o
// three.js.

import { limitar, suavizar } from './util.js';

export const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const misturar = (a, b, k) => a.map((v, j) => v + (b[j] - v) * k);
export const tamanho = (a) => Math.hypot(...a);
export const normal = (a) => a.map((v) => v / tamanho(a));
export const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Passa um ponto do referencial da pessoa para a cena.
export function naCena({ x, y, z, rumo, escala }, [a, b, c]) {
  const cos = Math.cos(rumo);
  const sen = Math.sin(rumo);
  return [x + escala * (a * cos + c * sen), y + escala * b, z + escala * (c * cos - a * sen)];
}

export function naPessoa({ x, y, z, rumo, escala }, [a, b, c]) {
  const cos = Math.cos(rumo);
  const sen = Math.sin(rumo);
  const dx = (a - x) / escala;
  const dz = (c - z) / escala;
  return [dx * cos - dz * sen, (b - y) / escala, dx * sen + dz * cos];
}

// Roda uma direção do referencial da pessoa para a cena, e ao contrário.
export const dirNaCena = ({ rumo }, dir) => naCena({ x: 0, y: 0, z: 0, rumo, escala: 1 }, dir);
export const dirNaPessoa = ({ rumo }, dir) => naPessoa({ x: 0, y: 0, z: 0, rumo, escala: 1 }, dir);

// --- Tempo ---
// De 0 a 1 com velocidade constante. Arranca e trava na parte "ponta" de cada lado.
export function rampa(k, ponta = 0.15) {
  const x = limitar(k, 0, 1);
  if (x > 0.5) return 1 - rampa(1 - x, ponta);
  const base = x < ponta ? (x * x) / (2 * ponta) : x - ponta / 2;
  return base / (1 - ponta);
}

// 0 a 1 entre a e b, e de volta a 0 entre c e d.
export const durante = (segundos, a, b, c, d) => suavizar(a, b, segundos) * (1 - suavizar(c, d, segundos));
