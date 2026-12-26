// Testes das chamas a apagarem-se em Moura: node tests/chamas.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import {
  DESFAZER, EFEITOS, LINHA, TUDO_APAGADO, apagadoEm, chamaEm, frenteDaAgua, frentesEm, fumoEm,
  levantouEm,
} from '../../public/torre/chamas.js';
import {
  COMBATE, VIRAGEM_DO_CHEFE, VOO, jatoEm, naCena, posturaEm, viradoEm,
} from '../../public/torre/equipa.js';
import { CHEGADAS, MEIA_AGUA, RETRATO, tempoDaPassagem } from '../../public/torre/missao.js';

const VISTA = 10.6;       // metros para cada lado, junto às chamas, no fim do zoom
const VISTA_COM_RATO = 13.5; // com o rato no limite
const xs = Array.from({ length: 153 }, (_, i) => LINHA.de + i * 0.25);
const tempos = Array.from({ length: 1500 }, (_, i) => i * 0.02);
const arde = (x, s) => chamaEm(x, frentesEm(s));

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

teste('as chamas nunca se reacendem nem desaparecem de repente', () => {
  for (const x of xs) {
    for (const s of tempos.slice(1)) {
      const [antes, agora] = [arde(x, s - 0.02), arde(x, s)];
      assert.ok(agora <= antes + 1e-9, `x = ${x}, ${s.toFixed(2)} s: reacende-se`);
      assert.ok(antes - agora < 0.15, `x = ${x}, ${s.toFixed(2)} s: cai ${(antes - agora).toFixed(2)}`);
    }
  }
});

teste('a ponta direita já começa apagada, e o resto arde', () => {
  for (const x of xs) {
    if (x > posturaEm(0, 0).base.x) assert.equal(arde(x, 0), 0, `x = ${x}`);
    if (x < posturaEm(3, 0).base.x - 2.5) assert.equal(arde(x, 0), 1, `x = ${x}`);
  }
});

teste('cada um baixa as chamas um pouco mais, e depois do leque estão apagadas', () => {
  assert.deepEqual(EFEITOS.map((e) => e.quem), [3, 2, 1, 0]);
  assert.ok(Math.abs(EFEITOS.reduce((total, e) => total + e.tira, 0) - 1) < 1e-9);
  for (const s of tempos.filter((t) => t < COMBATE)) {
    const { equipa } = frentesEm(s);
    for (let i = 1; i < 4; i += 1) assert.ok(equipa[i] > equipa[i - 1] + 0.8, `${s.toFixed(2)} s: fora de ordem`);
    for (const x of xs.filter((v) => v > posturaEm(0, s).base.x)) assert.equal(arde(x, s), 0, `${s.toFixed(2)} s, x = ${x}`);
  }
});

teste('os efeitos aparecem onde a água dos bombitos e os batedores caem', () => {
  for (const s of [1, 5, 9, 12]) {
    const { equipa } = frentesEm(s);
    EFEITOS.forEach(({ quem }, i) => {
      const { base, batedor } = posturaEm(quem, s);
      const [x] = batedor ? naCena(base, batedor.ponta) : jatoEm(quem, s, VOO);
      assert.ok(Math.abs(x - equipa[i]) < 0.9, `${quem}, ${s} s: ${x.toFixed(2)} e ${equipa[i].toFixed(2)}`);
    });
  }
});

teste('a água só apaga onde já caiu, e chega ao limite da vista do fim do zoom', () => {
  const comAgua = CHEGADAS.filter((c) => c.agua > 0.3);
  assert.ok(comAgua[0].x - MEIA_AGUA < -VISTA_COM_RATO, `só chega a ${(comAgua[0].x - MEIA_AGUA).toFixed(2)} m`);
  for (const s of tempos) {
    const tau = tempoDaPassagem(s);
    if (tau > comAgua.at(-1).instante && tau < comAgua[0].instante) {
      const certo = comAgua.reduce((a, c) => (Math.abs(c.instante - tau) < Math.abs(a.instante - tau) ? c : a));
      assert.ok(Math.abs(frenteDaAgua(s) - certo.x) < 0.15, `${s.toFixed(2)} s`);
    }
  }
  // Onde a água começa a cair, a equipa já tinha apagado tudo.
  const primeira = comAgua.at(-1);
  const s = primeira.instante - tempoDaPassagem(0);
  for (const x of xs.filter((v) => v > primeira.x)) assert.equal(chamaEm(x, { ...frentesEm(s), agua: 60 }), 0, `x = ${x}`);
});

teste('não há chama na vista quando o chefe se começa a virar, nem em lado nenhum quando acaba', () => {
  for (const x of xs) {
    if (Math.abs(x) <= VISTA) assert.ok(apagadoEm(x) <= VIRAGEM_DO_CHEFE, `x = ${x}: ${apagadoEm(x).toFixed(2)} s`);
    assert.ok(apagadoEm(x) <= viradoEm(4), `x = ${x}: ${apagadoEm(x).toFixed(2)} s`);
  }
});

teste('na imagem parada, ainda há chamas à frente da água', () => {
  const agua = frenteDaAgua(RETRATO);
  assert.ok(xs.filter((x) => x < agua && arde(x, RETRATO) > 0.9).length > 20);
});

teste('enquanto houver chama num ponto, o fumo fica inteiro por cima dele', () => {
  for (const s of tempos) {
    const frentes = frentesEm(s);
    const fumo = fumoEm(s);
    for (const x of xs) {
      if (chamaEm(x, frentes) <= 0.02) continue;
      assert.equal(fumo.resta, 1, `${s.toFixed(2)} s: desfaz-se com chamas em x = ${x}`);
      for (const y of [-3, 0, 3, 20]) {
        for (const ruido of [-0.5, 0, 0.5]) {
          assert.equal(levantouEm(x, y, ruido, fumo), 1, `${s.toFixed(2)} s, x = ${x}, y = ${y}`);
        }
      }
    }
  }
});

teste('depois de tudo apagado, o fumo levanta e desfaz-se sem voltar atrás', () => {
  for (const s of tempos.slice(1)) {
    const [antes, agora] = [fumoEm(s - 0.02), fumoEm(s)];
    assert.ok(agora.resta <= antes.resta);
    for (const x of [-20, -10, 0, 10]) {
      assert.ok(levantouEm(x, 5, 0, agora) <= levantouEm(x, 5, 0, antes) + 1e-9);
    }
  }
  assert.equal(fumoEm(TUDO_APAGADO).resta, 1);
  assert.equal(fumoEm(TUDO_APAGADO + DESFAZER).resta, 0);
});
