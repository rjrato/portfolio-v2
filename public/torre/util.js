// Pequenas funções usadas em vários módulos.

export const limitar = (x, a, b) => Math.min(b, Math.max(a, x));

// Igual ao smoothstep do GLSL.
export function suavizar(a, b, x) {
  const k = limitar((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}

// Gerador com semente: a cena é igual em todas as execuções,
// e por isso as medições podem ser comparadas.
export function aleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
