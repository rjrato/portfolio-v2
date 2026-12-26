// Testes da escolha automática da qualidade, com tempos simulados.
// Não precisam do browser nem da placa gráfica. Correr na pasta do projeto:
//   node tests/qualidade.test.mjs

import assert from 'node:assert/strict';
import {
  NIVEIS, Qualidade, escolherNoArranque, medicaoFiavel, nivelVizinho,
  qualidadeReduzida,
} from '../../public/torre/qualidade.js';

// A vista final no ecrã das medições (1718 × 1276), com MSAA 4×.
const PBR = { linhas: 1276, altura: 1276, sombra: 1, amostras: 4 };

// Corre "segundos" a 60 Hz. custo(indice, t) devolve os ms da GPU.
function correr(c, segundos, custo, { inicio = 0, pedido = PBR, vistaCompleta = true, intervalo = 16.7, binoculos = false } = {}) {
  const mudancas = [];
  let n = 0;
  for (let t = 0; t < segundos * 1000; t += 1000 / 60) {
    const agora = inicio + t;
    const desde = typeof intervalo === 'function' ? intervalo(n++) : intervalo;
    if (c.registar({ agora, gpu: custo(c.indice, t), intervalo: desde, pedido, vistaCompleta, binoculos })) mudancas.push([Math.round(t), c.indice]);
  }
  return mudancas;
}

const casos = {
  'estável, valores medidos na vista final: acaba em 900 e não muda mais'() {
    const c = new Qualidade();
    const custo = (i) => [22.4, 16.1, 11.6, 12.2, 11.5][i];
    const m = correr(c, 5, custo);
    assert.equal(c.indice, 2); assert.equal(m.length, 2); assert.ok(m[1][0] < 2500, `demorou ${m[1][0]}`);
    assert.deepEqual(correr(c, 60, custo, { inicio: 5000 }), []);
  },
  'picos isolados não mudam o nível'() {
    const c = new Qualidade(1); let n = 0;
    assert.deepEqual(correr(c, 60, () => (n++ % 5 === 0 ? 60 : 12)), []);
  },
  'a piorar aos poucos: desce e nunca sobe'() {
    const c = new Qualidade();
    const m = correr(c, 60, (i, t) => (10 + t / 3000) * [1, 0.75, 0.55, 0.42, 0.4][i]);
    assert.ok(m.length >= 1); assert.ok(m.every(([, i], k) => k === 0 || i > m[k - 1][1]), JSON.stringify(m));
  },
  'zona entre limites (9 a 15,5 ms): não muda'() {
    assert.deepEqual(correr(new Qualidade(2), 120, () => 12), []);
  },
  'sobe só depois de 10 s com folga'() {
    const c = new Qualidade(2);
    const m = correr(c, 25, () => 3);
    assert.ok(m[0][0] >= 10000, JSON.stringify(m)); assert.equal(m[0][1], 1); assert.equal(c.indice, 0);
  },
  'nível que falha ao subir fica 2 minutos bloqueado'() {
    const c = new Qualidade(2);
    const m = correr(c, 300, (i) => (i <= 1 ? 20 : 5));
    const subidas = m.filter(([, i]) => i === 1).map(([t]) => t);
    assert.ok(subidas.length >= 2);
    for (let k = 1; k < subidas.length; k += 1) assert.ok(subidas[k] - subidas[k - 1] >= 120000, JSON.stringify(m));
    assert.deepEqual(m.slice(0, 2).map(([, i]) => i), [1, 2]);
  },
  'página abrandada (30 ms a cada 200 ms) não muda o nível'() {
    assert.deepEqual(correr(new Qualidade(), 120, () => 30, { intervalo: 200 }), []);
    assert.equal(medicaoFiavel(30, 200), false);
    assert.equal(medicaoFiavel(22, 33.3), true);
    assert.equal(medicaoFiavel(90, 100), true, 'máquina mesmo lenta');
    assert.equal(medicaoFiavel(20, NaN), false);
    assert.equal(medicaoFiavel(0, 16.7), false);
  },
  'máquina muito lenta desce até ao fim e para'() {
    const c = new Qualidade();
    const m = correr(c, 60, () => 100, { intervalo: 105 });
    assert.equal(c.indice, NIVEIS.length - 1); assert.equal(m.length, 4);
  },
  'eras antigas: nenhuma medição muda o nível'() {
    for (const linhas of [120, 224, 240, 720]) {
      for (let i = 0; i < NIVEIS.length; i += 1) {
        const pedido = { linhas, altura: 1276, sombra: 0, amostras: 4 };
        assert.deepEqual(correr(new Qualidade(i), 30, () => 40, { pedido, vistaCompleta: false }), []);
        assert.deepEqual(correr(new Qualidade(i), 30, () => 1, { pedido, vistaCompleta: false }), []);
      }
    }
  },
  'na transição (sem MSAA), salta de 0 para 900 linhas'() {
    assert.equal(nivelVizinho(0, 1, { ...PBR, linhas: 1249 }), 2);
  },
  'fora da vista completa nunca sobe'() {
    assert.deepEqual(correr(new Qualidade(3), 60, () => 2, { vistaCompleta: false }), []);
  },
  'sem MSAA no endereço, salta esse nível'() {
    assert.equal(nivelVizinho(0, 1, { ...PBR, amostras: 0 }), 2);
    assert.equal(nivelVizinho(2, -1, { ...PBR, amostras: 0 }), 1);
  },
  'ecrãs pequenos saltam níveis sem efeito'() {
    const p = (altura) => ({ linhas: altura, altura, sombra: 1, amostras: 4 });
    assert.equal(nivelVizinho(1, 1, p(800)), 3);
    assert.equal(nivelVizinho(1, 1, p(640)), 4);
    assert.equal(nivelVizinho(4, 1, p(640)), null);
    assert.equal(nivelVizinho(0, -1, p(640)), null);
  },
  'nota: só aparece se um nível melhor mudar a vista'() {
    assert.deepEqual(NIVEIS.map((_, i) => qualidadeReduzida(i, PBR)), [false, true, true, true, true]);
    // Nas eras de baixa resolução, nenhum nível muda a imagem.
    for (const linhas of [120, 224, 240, 720]) {
      const pedido = { linhas, altura: 1276, sombra: 0, amostras: 4 };
      assert.ok(NIVEIS.every((_, i) => !qualidadeReduzida(i, pedido)), `${linhas} linhas`);
    }
    // Sem MSAA no endereço, desligá-lo não reduz nada.
    assert.equal(qualidadeReduzida(1, { ...PBR, amostras: 0 }), false);
    assert.equal(qualidadeReduzida(2, { ...PBR, amostras: 0 }), true);
    // Na transição, o MSAA já está desligado.
    assert.equal(qualidadeReduzida(1, { ...PBR, linhas: 1249 }), false);
  },
  'com os binóculos, sem perder frames: não desce, mesmo acima de 15,5 ms'() {
    // Medido em Moura, a 60 Hz: a GPU baixa a frequência, e o tempo sobe até 16,4 ms.
    const moura = { binoculos: true, vistaCompleta: false };
    assert.deepEqual(correr(new Qualidade(), 72, () => 16.4, moura), []);
    // Fora dos binóculos, a regra é a mesma de antes.
    assert.ok(correr(new Qualidade(), 72, () => 16.4).length > 0);
  },
  'com os binóculos, uma máquina lenta continua a descer'() {
    const lenta = { binoculos: true, vistaCompleta: false };
    const c = new Qualidade();
    assert.equal(correr(c, 60, () => 30, { ...lenta, intervalo: 33.3 }).length, 4);
    assert.equal(c.indice, NIVEIS.length - 1);
    // Com 1 frame perdido em cada 5, a mediana dos intervalos continua nos 16,7 ms.
    const m = correr(new Qualidade(), 5, () => 20, { ...lenta, intervalo: (n) => (n % 5 ? 16.7 : 33.3) });
    assert.ok(m.length > 0);
  },
  'ao levantar ou baixar os binóculos, as medições recomeçam'() {
    const c = new Qualidade();
    // 0,6 s não chegam para uma decisão (10 ignoradas + 30).
    assert.deepEqual(correr(c, 0.6, () => 20, { intervalo: 33.3 }), []);
    assert.deepEqual(correr(c, 0.6, () => 20, { inicio: 600, binoculos: true, intervalo: 33.3 }), []);
    assert.deepEqual(correr(c, 0.6, () => 20, { inicio: 1200, intervalo: 33.3 }), []);
    assert.ok(correr(c, 1, () => 20, { inicio: 1800, intervalo: 33.3 }).length > 0);
  },
  'arranque: escolhe o melhor que cabe e para no primeiro que falha'() {
    const com = (tempos) => { const feitos = []; const i = escolherNoArranque((n) => { feitos.push(n.nome); return tempos[NIVEIS.indexOf(n)]; }); return [i, feitos.length]; };
    assert.deepEqual(com([25, 24, 14.8, 11, 10]), [2, 4]);
    assert.deepEqual(com([3, 3, 3, 3, 3]), [0, 5]);
    assert.deepEqual(com([300, 200, 150, 120, 100]), [4, 1]);
  },
};

let falhas = 0;
for (const [nome, f] of Object.entries(casos)) {
  try { f(); console.log('ok   ', nome); } catch (e) { falhas += 1; console.log('FALHA', nome, '\n     ', e.message); }
}
process.exit(falhas ? 1 : 0);
