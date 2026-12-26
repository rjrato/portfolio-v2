// Coordenadas reais e rumos a partir da torre. Não usa o three.js e não importa
// nada, para poder ser usado pelo terreno e pelos lugares sem ciclos.
// Coordenadas de partida. A torre verdadeira fica 6,5 m a oeste e 2 m a sul: só
// assim o caminho da fotografia do norte cai na estrada que o LiDAR mostra (85%
// dos raios, contra 5% nas coordenadas de partida).
const INDICADA = [38.1059407847082, -8.495703892082158];
export const DESVIO_DA_TORRE = { oeste: 6.5, sul: 2 }; // metros
const METROS_POR_GRAU_LAT = 111005; // a 38 graus
const METROS_POR_GRAU_LON = 111320 * Math.cos((INDICADA[0] * Math.PI) / 180);
export const TORRE = [
  INDICADA[0] - DESVIO_DA_TORRE.sul / METROS_POR_GRAU_LAT,
  INDICADA[1] - DESVIO_DA_TORRE.oeste / METROS_POR_GRAU_LON,
];

export const COORDENADAS = {
  ba11: [38.0789, -7.9325],              // ponto de referência do aeródromo (AIP, NAV Portugal)
  salvada: [37.935, -7.774],             // freguesia de Salvada e Quintos
  moura: [38.1333, -7.45],               // arredondadas ao minuto de arco
  grandola: [38.18248191628666, -8.567801102820003], // depósito de água
};

const RAD = Math.PI / 180;

// Direção inicial do caminho mais curto sobre uma esfera (0 = norte, 90 = este).
export function azimuteEntre([lat1, lon1], [lat2, lon2]) {
  const a = lat1 * RAD;
  const b = lat2 * RAD;
  const d = (lon2 - lon1) * RAD;
  const x = Math.sin(d) * Math.cos(b);
  const y = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d);
  return (Math.atan2(x, y) / RAD + 360) % 360;
}

// Distância real sobre a esfera, em metros.
export function distanciaEntre([lat1, lon1], [lat2, lon2]) {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

// Entre -180 e 180: Grândola fica com um valor negativo (a oeste do norte).
// Assim, de Moura até Grândola o ângulo diminui e passa pelo norte.
export const RUMOS = { norte: 0 };
for (const [nome, lugar] of Object.entries(COORDENADAS)) {
  const az = azimuteEntre(TORRE, lugar);
  RUMOS[nome] = az > 180 ? az - 360 : az;
}

// Cenas vistas pelos binóculos. A direção é a real, mas a distância é simbólica, pois
// os lugares verdadeiros ficam a dezenas de quilómetros e não se veem da torre.
export const DISTANCIA_CENA = 112;
export const NOMES_DAS_CENAS = ['ba11', 'salvada', 'moura'];
export const posicaoDaCena = (nome) => [
  Math.sin(RUMOS[nome] * RAD) * DISTANCIA_CENA,
  -Math.cos(RUMOS[nome] * RAD) * DISTANCIA_CENA,
];
