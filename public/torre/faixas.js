// Interpolação usada no percurso e na missão de Moura. Não usa o three.js.

// Interpolação cúbica monótona (Fritsch-Carlson / Butland). Passa por todos os
// pontos com velocidade contínua e nunca os ultrapassa. Uma spline comum podia
// fazer o ano recuar ou mexer a câmara durante uma pausa.
export function criarFaixa(pontos) {
  const n = pontos.length;
  const passo = [];
  const declive = [];
  for (let i = 0; i < n - 1; i += 1) {
    passo.push(pontos[i + 1][0] - pontos[i][0]);
    if (passo[i] <= 0) throw new Error('Os pontos da faixa têm de estar por ordem de t.');
    declive.push((pontos[i + 1][1] - pontos[i][1]) / passo[i]);
  }
  // Nos extremos, nas pausas e quando o sentido muda, a tangente é zero.
  const tangente = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i += 1) {
    if (declive[i - 1] * declive[i] > 0) {
      const p1 = 2 * passo[i] + passo[i - 1];
      const p2 = passo[i] + 2 * passo[i - 1];
      tangente[i] = (p1 + p2) / (p1 / declive[i - 1] + p2 / declive[i]);
    }
  }
  return (t) => {
    if (t <= pontos[0][0]) return pontos[0][1];
    if (t >= pontos[n - 1][0]) return pontos[n - 1][1];
    let i = 0;
    while (t > pontos[i + 1][0]) i += 1;
    const h = passo[i];
    const s = (t - pontos[i][0]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * pontos[i][1] +
      (s3 - 2 * s2 + s) * h * tangente[i] +
      (-2 * s3 + 3 * s2) * pontos[i + 1][1] +
      (s3 - s2) * h * tangente[i + 1]
    );
  };
}
