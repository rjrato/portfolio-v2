// Testes do terreno, feito a partir do MDT LiDAR da DGT: node tests/terreno.test.mjs
// Comparam o terreno com as fotografias tiradas da varanda e verificam as zonas
// planas e as plantas. Não precisam de browser. As imagens verificam-se à parte.

import assert from 'node:assert/strict';
import { CENAS, RUMOS } from '../../public/torre/lugares.js';
import { VARANDA } from '../../public/torre/medidas.js';
import { LONGE, PERTO } from '../../public/torre/terreno-dados.js';
import {
  CHAO_DA_BA11, CHAO_DAS_CENAS, FIM_DO_TERRENO, bordaDoChaoDaBA11, daCenaDaBA11, naCenaDaBA11, OLHOS_NA_VARANDA, REAL_ATE, aPartirDaVaranda, aceiroEm, alturaTerreno, aoCaminho,
  corDoTerreno, dadosAte, daVaranda, distanciaNaCena, distanciaReal, naFoto, pontoVisto,
} from '../../public/torre/terreno.js';
import {
  ALTURA_DA_ARVORE, ZONA, criarListaDeArvores, criarListaDeMato, tapaAVista,
} from '../../public/torre/vegetacao.js';

const RAD = Math.PI / 180;

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

// Ângulo mais alto do terreno numa direção, entre duas distâncias, visto da varanda.
function contorno(rumo, de, ate) {
  let maior = -90;
  for (let d = de; d <= ate; d += 0.5) {
    const [x, z] = aPartirDaVaranda(rumo, d);
    maior = Math.max(maior, Math.atan((alturaTerreno(x, z) - OLHOS_NA_VARANDA) / d) / RAD);
  }
  return maior;
}

const { novas, antigas } = criarListaDeArvores();
const mato = criarListaDeMato();

teste('os dados estão completos e a distância real nunca diminui', () => {
  const perto = new Int16Array(Uint8Array.from(atob(PERTO.dados), (c) => c.charCodeAt(0)).buffer);
  assert.equal(perto.length, PERTO.lado ** 2);
  assert.ok(!perto.includes(-32768), 'há pontos sem dados perto da torre');
  assert.equal(LONGE.distancias.length * 720, atob(LONGE.dados).length / 2);
  let anterior = -1;
  for (let d = 0; d <= FIM_DO_TERRENO; d += 0.5) {
    const real = distanciaReal(d);
    assert.ok(real > anterior, `${d} m`);
    if (d <= REAL_ATE) assert.ok(Math.abs(real - d) < 1e-9, `${d} m`);
    anterior = real;
  }
  for (let x = -385; x <= 385; x += 5) {
    for (let z = -385; z <= 385; z += 5) assert.ok(Number.isFinite(alturaTerreno(x, z)), `(${x}, ${z})`);
  }
});

teste('a base da torre e o caminho da abertura são planos', () => {
  for (let x = -8; x <= 8; x += 0.5) {
    for (let z = -8; z <= 8; z += 0.5) {
      if (Math.hypot(x, z) <= 8.5) assert.ok(Math.abs(alturaTerreno(x, z)) < 1e-9, `(${x}, ${z})`);
    }
  }
  for (let z = 0; z <= 27; z += 0.5) {
    for (const x of [-3.5, 0, 3.5]) assert.ok(Math.abs(alturaTerreno(x, z)) < 0.02, `(${x}, ${z})`);
  }
});

teste('o terreno fica abaixo do disco de chão de cada cena', () => {
  for (const [nome, { x, y, z }] of Object.entries(CENAS)) {
    for (let dx = -30; dx <= 30; dx += 2) {
      for (let dz = -30; dz <= 30; dz += 2) {
        if (Math.hypot(dx, dz) <= CHAO_DAS_CENAS.raio) assert.ok(alturaTerreno(x + dx, z + dz) < y - 0.1, nome);
      }
    }
  }
});

teste('o terreno fica abaixo do chão maior da BA11', () => {
  const { cx, cz, hx, hz, margem } = CHAO_DA_BA11;
  const y = CENAS.ba11.y;
  for (let xc = cx - hx; xc <= cx + hx; xc += 2) {
    for (let zc = cz - hz; zc <= cz + hz; zc += 2) {
      if (bordaDoChaoDaBA11(xc, zc) > -margem) continue;
      const [x, z] = daCenaDaBA11(xc, zc);
      assert.ok(alturaTerreno(x, z) < y - 0.1, `(${xc}, ${zc}) na cena`);
    }
  }
  const [x, z] = daCenaDaBA11(3, -4);
  const [xc, zc] = naCenaDaBA11(x, z);
  assert.ok(Math.abs(xc - 3) < 1e-9 && Math.abs(zc + 4) < 1e-9, 'as duas conversões não são inversas');
});

teste('a direito para este não há monte: as cenas não levantam o terreno', () => {
  // Entre os 80 e os 100 m, o chão real (até 80 m) e encurtado (depois) está muito
  // abaixo das cenas. Uma zona plana levantada punha-o à altura delas.
  for (const rumo of [78, 84, 90, 100]) {
    for (const d of [80, 86, 92]) {
      const [x, z] = aPartirDaVaranda(rumo, d);
      assert.ok(alturaTerreno(x, z) < CENAS.moura.y - 5, `${rumo}°, ${d} m: ${alturaTerreno(x, z).toFixed(1)}`);
    }
  }
});

teste('a torre está num ponto alto: o terreno desce a este como a oeste', () => {
  // Com os dados de 50 cm, a partir do centro da torre: [rumo, distância, limite].
  for (const [rumo, d, limite] of [[-90, 50, -10], [45, 50, -15], [90, 50, -15], [-66, 75, -12]]) {
    const [x, z] = [Math.sin(rumo * RAD) * d, -Math.cos(rumo * RAD) * d];
    assert.ok(alturaTerreno(x, z) < limite, `${rumo}: ${alturaTerreno(x, z).toFixed(1)}`);
  }
  // A norte fica o dorso do caminho, que desce menos.
  assert.ok(alturaTerreno(0, -50) > -12);
});

// Erro médio entre pontos da fotografia (px na versão de 2212 px) e o contorno.
function erroNaFoto(pontos, de, ate) {
  let soma = 0;
  for (const [x, y] of pontos) {
    const [rumo, angulo] = naFoto(x, y);
    soma += (contorno(rumo, de, ate) - angulo) ** 2;
  }
  return Math.sqrt(soma / pontos.length);
}

teste('a crista da mina, na fotografia do norte, bate com o terreno: menos de 0,35 graus', () => {
  // Como no ajuste da fotografia: o terreno entre 400 m e 4,3 km reais. Para lá
  // da crista vê-se a planície, mais alta na imagem (teste seguinte).
  const pontos = [[220, 780], [290, 762], [330, 755], [470, 765], [560, 770], [650, 775], [840, 778], [930, 770], [1050, 785], [1150, 797]];
  const erro = erroNaFoto(pontos, 102, distanciaNaCena(4300));
  assert.ok(erro < 0.35, `${erro.toFixed(2)} graus`);
});

teste('o horizonte longínquo da fotografia do norte bate com o terreno: menos de 0,35 graus', () => {
  // A linha onde a terra encontra o céu, lida na fotografia.
  const pontos = [[100, 744], [500, 744], [900, 745], [1300, 745], [1700, 746], [2100, 746]];
  if (dadosAte(naFoto(1106, 745)[0]) < 13000) {
    console.log('      (à espera dos dados a norte)');
    return;
  }
  const erro = erroNaFoto(pontos, distanciaNaCena(4300), FIM_DO_TERRENO);
  assert.ok(erro < 0.35, `${erro.toFixed(2)} graus`);
});

teste('o depósito de Grândola fica no rumo certo da fotografia, a menos de 1 grau', () => {
  const [rumo] = naFoto(711 / 1.649, 1238 / 1.649);
  assert.ok(Math.abs(rumo - RUMOS.grandola) < 1, `${rumo.toFixed(2)} e ${RUMOS.grandola.toFixed(2)}`);
});

teste('a mina, o Canal Caveira e os dois montes assentam no terreno visto na fotografia', () => {
  for (const [nome, x, y] of [['mina', 1150, 830], ['Canal Caveira', 1716, 846], ['monte de cima', 2096, 776], ['monte de baixo', 2092, 841]]) {
    const [rumo, angulo] = naFoto(x, y);
    const visto = pontoVisto(rumo, angulo, 90);
    // Para lá dos quadrados descarregados não há terreno real para encontrar.
    if (!visto && dadosAte(rumo) < 13000) {
      console.log(`      (${nome}: à espera dos dados, que acabam aos ${(dadosAte(rumo) / 1000).toFixed(1)} km)`);
      continue;
    }
    assert.ok(visto, `${nome}: a linha de visão não chega ao chão`);
  }
});

teste('o caminho da fotografia do norte cai na estrada traçada no LiDAR', () => {
  // Centro do caminho na fotografia (px na versão de 2212 px), de longe para perto.
  for (const [x, y] of [[1525, 1080], [1485, 1200], [1430, 1300], [1350, 1400]]) {
    const [rumo, angulo] = naFoto(x, y);
    const visto = pontoVisto(rumo, angulo, 3);
    assert.ok(visto, `(${x}, ${y}): não chega ao chão`);
    const longe = aoCaminho(visto[0], visto[1]);
    assert.ok(longe < 4, `(${x}, ${y}): a ${longe.toFixed(1)} m do eixo`);
  }
});

teste('há aceiros nas encostas a noroeste, nordeste e sudeste, como no LiDAR', () => {
  // Ao longo de uma linha a descer, alternam partes planas e taludes. Os rumos
  // são os das encostas com aceiros na imagem do LiDAR (processo.md).
  let total = 0;
  for (const rumo of [-66, -45, 30, 135]) {
    let planos = 0;
    let anterior = false;
    for (let d = 12; d < REAL_ATE; d += 0.25) {
      const plano = aceiroEm(...aPartirDaVaranda(rumo, d)).plano > 0.5;
      if (plano && !anterior) planos += 1;
      anterior = plano;
    }
    assert.ok(planos >= 2, `${rumo}: ${planos} aceiros`);
    total += planos;
  }
  assert.ok(total >= 10, `${total} aceiros`);
});

teste('a cor do chão é finita, e o caminho é de terra', () => {
  for (let x = -160; x <= 160; x += 8) {
    for (let z = -160; z <= 160; z += 8) assert.ok(corDoTerreno(x, z).every(Number.isFinite));
  }
  for (const d of [25, 35, 48]) {
    let x = -20;
    while (aoCaminho(x, -d) > 0.05) x += 0.05;
    const [r, g] = corDoTerreno(x, -d);
    const [r2, g2] = corDoTerreno(x - 9, -d);
    assert.ok(r / g > 1.05 * (r2 / g2), `${d} m`);
  }
});

teste('nenhuma planta nova tapa as clareiras a norte, os lugares ou o caminho', () => {
  assert.ok(novas.length > 300 && mato.length > 300, `${novas.length} árvores e ${mato.length} moitas`);
  for (const [lista, altura, raio] of [[novas, ALTURA_DA_ARVORE, 1.3], [mato, 1.2, 1.2]]) {
    for (const { x, z, s } of lista) {
      assert.ok(!tapaAVista(x, z, altura * s, raio * s), `(${x.toFixed(1)}, ${z.toFixed(1)})`);
      assert.ok(aoCaminho(x, z) > 4.9 && Math.hypot(x, z) > 13);
    }
  }
});

teste('na encosta, os eucaliptos estão em fila nos aceiros, e o mato nos taludes', () => {
  const filas = novas.filter(({ naFila }) => naFila);
  assert.ok(filas.length > 150, `${filas.length} em fila`);
  for (const { x, z } of filas) assert.ok(aceiroEm(x, z).plano >= 0.6);
  for (const { x, z } of mato) assert.ok(aceiroEm(x, z).plano <= 0.4);
});

teste('as árvores fora da zona de plantação são as de base', () => {
  assert.ok(antigas.length > 100);
  for (const { x, z } of antigas) {
    const { rumo } = daVaranda(x, z);
    assert.ok(rumo <= ZONA.de || rumo >= ZONA.ate);
  }
});
