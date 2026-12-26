// Lugares reais e os seus azimutes, calculados a partir da torre.

import { VARANDA } from './medidas.js';
import { DISTANCIA_CENA, NOMES_DAS_CENAS, RUMOS, posicaoDaCena } from './rumos.js';
import { ALTURA_DAS_CENAS, LUGARES_DOS_PROJETOS } from './terreno.js';

export { RUMOS, azimuteEntre } from './rumos.js';

const RAD = Math.PI / 180;

// Cenas vistas pelos binóculos (rumos.js). Cada uma assenta num disco plano, a
// esta altura, que só aparece com ela (ocorrencias.js).
export const CENAS = {};
for (const nome of NOMES_DAS_CENAS) {
  const [x, z] = posicaoDaCena(nome);
  CENAS[nome] = { x, y: ALTURA_DAS_CENAS, z };
}

// Os quatro projetos, por ordem cronológica. Os nomes dão a ordem das pausas da
// galeria (percurso.js).
export const PROJETOS = ['portefolio', 'eatease', 'greenlink', 'agente'].map((nome, i) => {
  const { rumo, x, y, z } = LUGARES_DOS_PROJETOS[i]; // zonas planas do terreno
  const [dx, dz] = [x - VARANDA[0], z - VARANDA[1]];
  return {
    nome, rumo, x, y, z,
    rumoVisto: Math.atan2(dx, -dz) / RAD,
    longe: Math.hypot(dx, dz),
  };
});

// Diz se uma árvore ficaria entre a torre e uma das cenas.
export function tapaUmaCena(x, z) {
  return Object.values(CENAS).some((cena) => {
    const ux = cena.x / DISTANCIA_CENA;
    const uz = cena.z / DISTANCIA_CENA;
    const longe = x * ux + z * uz;
    const aoLado = Math.abs(x * uz - z * ux);
    // O corredor alarga com a distância, como o campo de visão.
    return longe > 0 && longe < DISTANCIA_CENA + 10 && aoLado < 2.5 + 0.1 * longe;
  });
}
