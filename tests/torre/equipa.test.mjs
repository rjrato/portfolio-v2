// Testes da equipa em Moura (caminho, passos e posturas): node tests/equipa.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import {
  BATEDORES, BOMBITOS, CHEFE, COMBATE, EQUIPA, FILA_PRONTA, GOLPE, MOCHILAS, OSSOS, VOO,
  COMPRIMENTO_DA_FERRAMENTA, COMPRIMENTO_DO_BATEDOR, ENTREGA_DA_FERRAMENTA, PASSAR_BATEDOR,
  agulhetaArrumada, batedorNaCena, aguaDoBombito, batedorLevantado, doisOssos, ferramentaEm, jatoEm, joelhoEmTerra, naCena,
  naMochila, passagemZ, passosEm, peEm, posturaEm, trabalho, viradoEm,
} from '../../public/torre/equipa.js';
import { ATERRAGEM, COPA, HELICOPTERO, OLIVEIRAS, frenteDoFogo, linhaDoFogo } from '../../public/torre/missao.js';

const RAD = Math.PI / 180;
const PASSO = 0.02;
const MEIA_VISTA = 10.1; // metros junto ao chão, no fim do zoom e com o rato parado
// Até a fila estar pronta. A recolha tem os seus testes (recolha.test.mjs).
const tempos = Array.from({ length: (FILA_PRONTA + 0.2) / PASSO }, (_, i) => i * PASSO);
const aCombater = tempos.filter((s) => s < COMBATE);
const COMBATENTES = [0, 1, 2, 3];
const [ULTIMO, PRIMEIRO] = [1, 2]; // batedores, pelo lugar na fila
const TODOS = [...COMBATENTES, CHEFE];
const distancia = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

teste('da direita para a esquerda: leque, batedor, batedor, jato e o chefe à frente', () => {
  assert.deepEqual(EQUIPA.map((p) => p.papel), ['bombito', 'batedor', 'batedor', 'bombito', 'chefe']);
  assert.deepEqual(EQUIPA.map((p) => Boolean(p.leque)), [true, false, false, false, false]);
  assert.deepEqual(BOMBITOS, [0, 3]);
  assert.deepEqual(BATEDORES, [1, 2]);
  for (const s of aCombater) {
    const xs = TODOS.map((i) => posturaEm(i, s).base.x);
    for (let i = 1; i < 5; i += 1) {
      assert.ok(xs[i - 1] - xs[i] > 1.45, `${s.toFixed(2)} s: ${(xs[i - 1] - xs[i]).toFixed(2)} m entre ${i - 1} e ${i}`);
    }
  }
});

teste('avançam sempre para a esquerda, sem saltos e sempre à vista', () => {
  for (const i of TODOS) {
    for (const s of tempos.slice(1)) {
      const antes = posturaEm(i, s - PASSO).base;
      const agora = posturaEm(i, s).base;
      const v = Math.hypot(agora.x - antes.x, agora.z - antes.z) / PASSO;
      const quando = `${i}, ${s.toFixed(2)} s`;
      assert.ok(agora.x <= antes.x + 1e-9, `${quando}: anda para a direita`);
      assert.ok(v < (s < COMBATE ? 0.6 : 2.3), `${quando}: ${v.toFixed(2)} m/s`);
      assert.ok(Math.abs(agora.rumo - antes.rumo) / PASSO < 240 * RAD, `${quando}: roda depressa demais`);
      assert.ok(Math.abs(agora.x) + 0.5 < MEIA_VISTA, `${quando}: fora da vista (${agora.x.toFixed(2)})`);
    }
    assert.ok(Math.abs(posturaEm(i, COMBATE).base.x - EQUIPA[i].ate) < 1e-9);
  }
});

teste('o chefe para e vira-se, e só depois passam os outros, pelo lado do fogo', () => {
  const chefe = posturaEm(CHEFE, COMBATE).base;
  for (const s of tempos.filter((t) => t >= COMBATE)) {
    const agora = posturaEm(CHEFE, s).base;
    assert.ok(Math.hypot(agora.x - chefe.x, agora.z - chefe.z) < 1e-9, 'o chefe saiu do lugar');
  }
  for (const i of COMBATENTES) {
    const passa = tempos.find((s) => posturaEm(i, s).base.x <= chefe.x);
    assert.ok(passa > viradoEm(CHEFE) - 0.6, `${i} passa aos ${passa.toFixed(2)} s, antes de o chefe se virar`);
    assert.ok(posturaEm(i, passa).base.z < chefe.z - 0.9, `${i} passa a ${(chefe.z - posturaEm(i, passa).base.z).toFixed(2)} m do chefe`);
  }
});

teste('a fila, a partir do chefe: jato, leque, batedor e batedor, todos virados para a direita', () => {
  const bases = TODOS.map((i) => posturaEm(i, FILA_PRONTA).base);
  for (const i of TODOS) assert.ok(Math.abs(bases[i].rumo + 90 * RAD) < 1e-6, `${i}: rumo ${bases[i].rumo / RAD}`);
  const ordem = [...TODOS].sort((a, b) => bases[b].x - bases[a].x);
  assert.deepEqual(ordem, [CHEFE, 3, 0, 2, 1]);
  for (let j = 1; j < 5; j += 1) {
    assert.ok(bases[ordem[j - 1]].x - bases[ordem[j]].x > 1.1, 'a fila está apertada');
    assert.ok(Math.abs(bases[ordem[j]].z - bases[CHEFE].z) < 0.3, 'não está atrás do chefe');
  }
  // O jato é o primeiro a chegar, e o leque entra no espaço que os batedores deixaram.
  const chega = (i) => tempos.find((s) => Math.abs(posturaEm(i, s).base.x - bases[i].x) < 0.01);
  assert.ok(chega(3) < chega(2) && chega(2) < chega(1) && chega(2) < chega(0));
  // Passam por 0 (virados para o fogo), para ficarem de costas para quem vê.
  for (const i of TODOS) {
    for (const s of tempos) {
      const rumo = posturaEm(i, s).base.rumo / RAD;
      assert.ok(rumo >= -90.001 && rumo < 125, `${i}, ${s.toFixed(2)} s: ${rumo.toFixed(0)} graus`);
    }
  }
});

teste('a fila fica pronta cerca de 10 s depois do combate', () => {
  assert.ok(FILA_PRONTA - COMBATE < 11.5, `${(FILA_PRONTA - COMBATE).toFixed(1)} s`);
});

teste('o andar até à fila é acelerado, mas não é correr', () => {
  for (const i of COMBATENTES) {
    for (const s of tempos.filter((x) => x > COMBATE && x < viradoEm(i))) {
      const [a, b] = [s, s + PASSO].map((x) => posturaEm(i, x).base);
      if (Math.hypot(a.x - b.x, a.z - b.z) / PASSO < 0.05) continue; // a virar-se no lugar
      const porMinuto = ((passosEm(i, s + PASSO) - passosEm(i, s)) / PASSO) * 2 * 60;
      assert.ok(porMinuto < 150, `${i}, ${s.toFixed(2)} s: ${porMinuto.toFixed(0)} passos por minuto`);
    }
  }
});

teste('na fila, ficam todos com o joelho direito em terra, menos o chefe', () => {
  for (const i of TODOS) {
    const { base, pernas } = posturaEm(i, FILA_PRONTA);
    assert.equal(joelhoEmTerra(i, FILA_PRONTA), i !== CHEFE);
    assert.equal(joelhoEmTerra(i, COMBATE), false);
    const [, direito] = naCena(base, pernas[1].joelho);
    const [, esquerdo] = naCena(base, pernas[0].joelho);
    // A perna tem cerca de 9 cm de raio no joelho.
    if (i !== CHEFE) assert.ok(direito > 0.03 && direito < 0.12 && esquerdo > 0.35, `${i}: ${direito.toFixed(2)} e ${esquerdo.toFixed(2)}`);
    else assert.ok(direito > 0.35);
  }
});

teste('os bombitos deixam de bombear e arrumam a agulheta na mochila antes de chegarem ao chefe', () => {
  for (const i of BOMBITOS) {
    const passa = tempos.find((s) => posturaEm(i, s).base.x <= posturaEm(CHEFE, s).base.x + 0.4);
    assert.equal(agulhetaArrumada(i, passa), 1, `${i}, aos ${passa.toFixed(2)} s`);
    for (const s of tempos.filter((x) => x > passa)) {
      // Vista da mochila, a agulheta fica parada.
      const p = posturaEm(i, s);
      const ponta = naCena(p.base, p.agulheta.ponta);
      assert.ok(distancia(ponta, naMochila(p.mochila, [0.22, 0.54, 0.21])) < 1e-6, `${i}, ${s.toFixed(2)} s`);
    }
  }
});

teste('as mochilas não saltam, cabem na mão de quem as segura e ficam no chão, junto dos batedores', () => {
  const pega = [0, 0.62, 0.21];
  for (const i of BOMBITOS) {
    const { tirar, entrega, pousada, mao, outra, recebe } = MOCHILAS[i];
    assert.equal(recebe, PRIMEIRO); // leva os dois bombitos
    const passo = 0.002;
    for (let s = COMBATE; s < FILA_PRONTA + 0.2; s += passo) {
      const antes = posturaEm(i, s - passo).mochila;
      const agora = posturaEm(i, s).mochila;
      const quando = `${i}, ${s.toFixed(3)} s`;
      for (const ponto of [pega, [0.17, 0.08, 0.3]]) {
        const v = distancia(naMochila(antes, ponto), naMochila(agora, ponto)) / passo;
        assert.ok(v < 4.5, `${quando}: ${v.toFixed(1)} m/s`);
        if (s - passo > pousada) assert.ok(v < 1e-6, `${quando}: mexe-se no chão`);
      }
      assert.equal(antes.escala, agora.escala);
      const naMao = (quem, qual) => {
        const p = posturaEm(quem, s);
        return distancia(naCena(p.base, p.bracos[qual].mao), naMochila(agora, pega));
      };
      if (s > tirar && s < entrega) assert.ok(naMao(i, mao) < 0.02, `${quando}: a pega está a ${naMao(i, mao).toFixed(3)} m de quem a entrega`);
      if (s > entrega && s < pousada) assert.ok(naMao(recebe, outra) < 0.02, `${quando}: a pega está a ${naMao(recebe, outra).toFixed(3)} m de quem a recebe`);
    }
    const { mochila } = posturaEm(i, FILA_PRONTA);
    const [x, fundo, z] = naMochila(mochila, [0, 0.08, 0.21]);
    assert.ok(Math.abs(fundo) < 0.01, `${i}: fundo a ${fundo.toFixed(3)} m do chão`);
    const { base } = posturaEm(recebe, FILA_PRONTA);
    assert.ok(Math.hypot(x - base.x, z - base.z) < 1.1, `${i}: longe do batedor`);
  }
});

teste('o chefe entrega a ferramenta ao segundo batedor, que a pousa, e fica com as mãos livres', () => {
  const { recebe, estender, entrega, pousada } = ENTREGA_DA_FERRAMENTA;
  assert.equal(recebe, ULTIMO); // leva as ferramentas
  assert.ok(pousada < FILA_PRONTA);
  assert.ok(estender > COMBATE && entrega > viradoEm(CHEFE), 'entrega-a antes de se virar');
  const pontos = (s) => {
    const { cabo, dir } = ferramentaEm(s);
    return [cabo, cabo.map((v, j) => v + dir[j] * COMPRIMENTO_DA_FERRAMENTA)];
  };
  const daMao = (quem, qual, s) => {
    const p = posturaEm(quem, s);
    const mao = naCena(p.base, p.bracos[qual].mao);
    const { cabo, dir } = ferramentaEm(s);
    const ao = mao.reduce((total, v, j) => total + (v - cabo[j]) * dir[j], 0);
    return distancia(mao, cabo.map((v, j) => v + dir[j] * ao)); // distância ao cabo
  };
  const passo = 0.002;
  for (let s = COMBATE; s < FILA_PRONTA + 0.2; s += passo) {
    const [antes, agora] = [pontos(s - passo), pontos(s)];
    const quando = `${s.toFixed(3)} s`;
    agora.forEach((ponto, j) => {
      const v = distancia(ponto, antes[j]) / passo;
      assert.ok(v < 5, `${quando}: ${v.toFixed(1)} m/s`);
      if (s - passo > pousada + 0.3) assert.ok(v < 1e-6, `${quando}: mexe-se no chão`);
      assert.ok(ponto[1] > -0.01, `${quando}: enterrada`);
    });
    if (s > estender && s < entrega) assert.ok(daMao(CHEFE, 0, s) < 0.02, `${quando}: a ${daMao(CHEFE, 0, s).toFixed(3)} m do chefe`);
    if (s > entrega && s < pousada) assert.ok(daMao(recebe, 0, s) < 0.02, `${quando}: a ${daMao(recebe, 0, s).toFixed(3)} m do batedor`);
  }
  for (const [, y] of pontos(FILA_PRONTA)) assert.ok(y < 0.08, `fica a ${y.toFixed(2)} m do chão`);
  const { base } = posturaEm(recebe, FILA_PRONTA);
  for (const [x, , z] of pontos(FILA_PRONTA)) assert.ok(Math.hypot(x - base.x, z - base.z) < 1.3, 'longe do batedor');
});

teste('os dois batedores ficam deitados no chão, junto do segundo, parados e à vista', () => {
  for (const i of BATEDORES) {
    const pontas = (s) => {
      const { cabo, dir } = batedorNaCena(i, s);
      return [cabo, cabo.map((v, j) => v + dir[j] * COMPRIMENTO_DO_BATEDOR)];
    };
    for (const s of [FILA_PRONTA, FILA_PRONTA + 0.2]) {
      pontas(s).forEach((p, j) => {
        assert.ok(p[1] > 0 && p[1] < 0.06, `${i}: a ${p[1].toFixed(3)} m do chão`);
        assert.ok(Math.abs(p[0]) < MEIA_VISTA, `${i}: fora da vista (${p[0].toFixed(2)})`);
        assert.ok(distancia(p, pontas(FILA_PRONTA)[j]) < 1e-9);
      });
      const { base } = posturaEm(ULTIMO, s);
      const meio = pontas(s)[0].map((v, j) => (v + pontas(s)[1][j]) / 2);
      assert.ok(Math.hypot(meio[0] - base.x, meio[2] - base.z) < 0.8, `${i}: longe do segundo`);
    }
    const passo = 0.002;
    for (let s = COMBATE; s < FILA_PRONTA; s += passo) {
      const [antes, agora] = [pontas(s - passo), pontas(s)];
      agora.forEach((p, j) => {
        assert.ok(p[1] > -0.01, `${i}, ${s.toFixed(2)} s: cabo enterrado (${p[1].toFixed(2)})`);
        const v = distancia(p, antes[j]) / passo;
        assert.ok(v < 8, `${i}, ${s.toFixed(3)} s: ${v.toFixed(1)} m/s`);
      });
    }
  }
});

teste('depois do combate, os batedores e a ferramenta vão na horizontal, sempre na mão de alguém', () => {
  const daMao = (quem, qual, ponto, s) => {
    const p = posturaEm(quem, s);
    return distancia(naCena(p.base, p.bracos[qual].mao), ponto);
  };
  for (let s = COMBATE + 0.85; s < FILA_PRONTA; s += 0.02) {
    for (const i of BATEDORES) {
      const { dir, mao } = batedorNaCena(i, s);
      assert.ok(Math.abs(dir[1]) < 0.12, `${i}, ${s.toFixed(2)} s: ${dir[1].toFixed(2)}`);
      const quem = i === PRIMEIRO && s < PASSAR_BATEDOR ? PRIMEIRO : ULTIMO;
      // Entre a passagem e a mão do segundo, o batedor do primeiro vem a deslizar.
      const aPassar = i === PRIMEIRO && s > PASSAR_BATEDOR && s < PASSAR_BATEDOR + 0.8;
      if (!aPassar && s < viradoEm(ULTIMO) + 0.6 + 0.55) {
        assert.ok(daMao(quem, 1, mao, s) < 0.16, `${i}, ${s.toFixed(2)} s: a ${daMao(quem, 1, mao, s).toFixed(2)} m da mão`);
      }
    }
    if (s > ENTREGA_DA_FERRAMENTA.entrega) {
      assert.ok(Math.abs(ferramentaEm(s).dir[1]) < 0.12, `${s.toFixed(2)} s: ferramenta`);
    }
  }
  // Quando o batedor passa de um para o outro, a mão do segundo chega ao cabo.
  const { cabo, dir } = batedorNaCena(PRIMEIRO, PASSAR_BATEDOR);
  const p = posturaEm(ULTIMO, PASSAR_BATEDOR);
  const mao = naCena(p.base, p.bracos[1].mao);
  const ao = Math.max(0, mao.reduce((total, v, j) => total + (v - cabo[j]) * dir[j], 0));
  const falta = distancia(mao, cabo.map((v, j) => v + dir[j] * ao));
  assert.ok(falta < 0.3, `a mão do segundo fica a ${falta.toFixed(2)} m do cabo`);
});

teste('as ferramentas levadas na horizontal não tocam em ninguém', () => {
  for (const s of tempos.filter((x) => x > COMBATE + 0.85)) {
    const bases = TODOS.map((i) => posturaEm(i, s).base);
    for (const i of BATEDORES) {
      const leva = i === PRIMEIRO && s < PASSAR_BATEDOR ? PRIMEIRO : ULTIMO;
      const { cabo, dir } = batedorNaCena(i, s);
      for (const outro of TODOS.filter((j) => j !== leva && !(i === PRIMEIRO && j === PRIMEIRO && s < PASSAR_BATEDOR + 0.8) && !(j === ULTIMO && Math.abs(s - PASSAR_BATEDOR) < 0.8))) {
        for (let d = 0; d <= COMPRIMENTO_DO_BATEDOR; d += 0.1) {
          const longe = Math.hypot(cabo[0] + dir[0] * d - bases[outro].x, cabo[2] + dir[2] * d - bases[outro].z);
          // No chão, podem ficar ao lado dos pés.
          const limite = cabo[1] < 0.3 ? 0.2 : 0.3;
          assert.ok(longe > limite, `${s.toFixed(2)} s: o batedor ${i} a ${longe.toFixed(2)} m de ${outro}`);
        }
      }
    }
  }
});

teste('a passagem do lado do fogo fica livre até passar o último', () => {
  const ultimo = 1; // vai para o fim da fila
  for (const s of tempos.filter((x) => x > COMBATE + 2)) {
    for (const i of TODOS) {
      const p = posturaEm(i, s);
      if (p.base.z < passagemZ + 1.2) continue; // ainda vai na passagem
      const pontos = [...p.pernas.flatMap((l) => [l.joelho, l.tornozelo])];
      if (p.ferramenta && s > ENTREGA_DA_FERRAMENTA.pousada) {
        pontos.push(p.ferramenta.cabo, p.ferramenta.cabo.map((v, j) => v + p.ferramenta.dir[j] * COMPRIMENTO_DA_FERRAMENTA));
      }
      for (const ponto of pontos) {
        const [x, , z] = naCena(p.base, ponto);
        for (const outro of TODOS.filter((j) => j !== i)) {
          const b = posturaEm(outro, s).base;
          if (b.z > passagemZ + 0.05) continue;
          assert.ok(Math.hypot(x - b.x, z - b.z) > 0.5, `${s.toFixed(2)} s: ${i} tapa a passagem a ${outro}`);
        }
      }
    }
  }
  assert.ok(posturaEm(ultimo, FILA_PRONTA).base.x < posturaEm(2, FILA_PRONTA).base.x);
});

teste('nunca se tocam, nem quando passam pelo chefe', () => {
  for (const s of tempos) {
    const b = TODOS.map((i) => posturaEm(i, s).base);
    for (const i of TODOS) {
      for (const j of TODOS.slice(i + 1)) {
        const d = Math.hypot(b[i].x - b[j].x, b[i].z - b[j].z);
        assert.ok(d > 0.95, `${s.toFixed(2)} s: ${i} e ${j} a ${d.toFixed(2)} m`);
      }
    }
  }
});

teste('as oliveiras não estão no caminho, e a zona de aterragem fica livre', () => {
  const { x, z, rotor } = ATERRAGEM;
  const rumo = HELICOPTERO.rumo * RAD;
  const cauda = [x - HELICOPTERO.tras * Math.cos(rumo), z + HELICOPTERO.tras * Math.sin(rumo)];
  for (const [ox, oz, , escala] of OLIVEIRAS) {
    const copa = COPA * escala;
    assert.ok(Math.hypot(ox - x, oz - z) > rotor + copa, `oliveira ${ox} debaixo do rotor`);
    assert.ok(Math.hypot(ox - cauda[0], oz - cauda[1]) > 1 + copa, `oliveira ${ox} na cauda`);
    for (const s of tempos) {
      for (const i of TODOS) {
        const b = posturaEm(i, s).base;
        const d = Math.hypot(ox - b.x, oz - b.z);
        assert.ok(d > copa + 0.3, `oliveira ${ox}: ${i} a ${d.toFixed(2)} m aos ${s.toFixed(1)} s`);
      }
    }
  }
  const { base } = posturaEm(CHEFE, FILA_PRONTA);
  assert.ok(Math.hypot(base.x - x, base.z - z) > rotor + 3, 'o chefe está perto demais das pás');
  assert.ok(cauda[0] < 11.4, `a cauda fica fora da vista (${cauda[0].toFixed(2)})`);
});

teste('os pés não escorregam, há sempre um no chão, e param com os dois no chão', () => {
  for (const i of TODOS) {
    for (const s of tempos.slice(1)) {
      const apoios = [0, 1].filter((qual) => {
        const antes = peEm(i, qual, s - PASSO);
        const agora = peEm(i, qual, s);
        const d = distancia(antes.ponto, agora.ponto);
        if (antes.apoiado && agora.apoiado) assert.ok(d < 1e-9, `${i}, ${s.toFixed(2)} s: escorrega ${d}`);
        if (antes.apoiado && agora.apoiado) assert.equal(antes.rumo, agora.rumo, `${i}, ${s.toFixed(2)} s: o pé roda no chão`);
        assert.ok(d < 0.2, `${i}, ${s.toFixed(2)} s: salto de ${d.toFixed(3)} m`);
        return agora.apoiado;
      });
      assert.ok(apoios.length >= 1, `${i}, ${s.toFixed(2)} s: os dois pés no ar`);
      if (s > FILA_PRONTA) assert.equal(apoios.length, 2);
    }
  }
});

teste('os ossos têm sempre o mesmo tamanho, e os pés e as mãos chegam ao sítio certo', () => {
  EQUIPA.forEach((_, i) => {
    for (const s of tempos) {
      const p = posturaEm(i, s);
      const quando = `${i}, ${s.toFixed(2)} s`;
      p.pernas.forEach(({ anca, joelho, tornozelo }, qual) => {
        assert.ok(Math.abs(distancia(anca, joelho) - OSSOS.coxa) < 1e-6, quando);
        assert.ok(Math.abs(distancia(joelho, tornozelo) - OSSOS.perna) < 1e-6, quando);
        const falta = distancia(tornozelo, p.pernas[qual].alvo);
        // A ponta do pé fica onde estaria com o pé assente, mesmo com o calcanhar levantado.
        if (peEm(i, qual, s).apoiado && peEm(i, qual, s).ponta === undefined) {
          const { rodar, ponta } = p.pernas[qual];
          const frente = 0.18 * Math.cos(ponta) - 0.09 * Math.sin(ponta);
          const bico = [tornozelo[0] - frente * Math.sin(rodar),
            tornozelo[1] - 0.18 * Math.sin(ponta) - 0.09 * Math.cos(ponta),
            tornozelo[2] - frente * Math.cos(rodar)];
          const { ponto, rumo } = peEm(i, qual, s);
          const { escala } = p.base;
          const certo = [ponto[0] - 0.18 * escala * Math.sin(rumo), ponto[1], ponto[2] - 0.18 * escala * Math.cos(rumo)];
          const fora = distancia(naCena(p.base, bico), certo);
          assert.ok(fora < 0.006, `${quando}: a ponta do pé ${qual} foge ${fora.toFixed(3)} m`);
        }
        assert.ok(falta < 0.005, `${quando}: o pé ${qual} falha por ${falta.toFixed(3)} m`);
        assert.ok(joelho[2] < (anca[2] + tornozelo[2]) / 2 + 1e-6, `${quando}: o joelho dobra para trás`);
      });
      p.bracos.forEach(({ ombro, cotovelo, mao }, qual) => {
        assert.ok(Math.abs(distancia(ombro, cotovelo) - OSSOS.braco) < 1e-6, quando);
        assert.ok(Math.abs(distancia(cotovelo, mao) - OSSOS.antebraco) < 1e-6, quando);
        const falta = distancia(mao, p.maos[qual]);
        assert.ok(falta < 0.005, `${quando}: a mão ${qual} falha por ${falta.toFixed(3)} m`);
      });
    }
  });
});

teste('o corpo sobe e desce sem solavancos, incluindo na borda do terreno ardido', () => {
  const altura = (i, s) => {
    const { base, tronco } = posturaEm(i, s);
    return base.y + base.escala * tronco.bacia[1];
  };
  for (const i of TODOS) {
    for (const s of tempos.slice(1)) {
      const v = Math.abs(altura(i, s) - altura(i, s - PASSO)) / PASSO;
      // Ao ajoelhar, o corpo desce depressa de propósito.
      const aAjoelhar = altura(i, s) < 0.8 && s > COMBATE + 4 && !joelhoEmTerra(i, s - PASSO);
      const limite = s > COMBATE ? 0.8 : 0.6; // no andar acelerado, há mais passos por segundo
      assert.ok(v < (aAjoelhar ? 1 : limite), `${i}, ${s.toFixed(2)} s: ${v.toFixed(2)} m/s`);
    }
  }
});

teste('cinemática inversa: estica-se quando o alvo está longe, sem valores inválidos', () => {
  const { meio, fim } = doisOssos([0, 0, 0], [0, -5, 0], 0.4, 0.4, [0, 0, -1]);
  assert.ok([...meio, ...fim].every(Number.isFinite));
  assert.ok(Math.abs(fim[1] + 0.8) < 0.01);
});

teste('cada um leva só o equipamento que lhe cabe', () => {
  EQUIPA.forEach(({ papel }, i) => {
    const { batedor, agulheta, mangueira } = posturaEm(i, 1);
    assert.equal(Boolean(batedor), papel === 'batedor');
    assert.equal(Boolean(agulheta && mangueira), papel === 'bombito');
  });
});

teste('os batedores batem ao mesmo tempo, junto à frente do fogo, e levantam o batedor', () => {
  const [a, b] = BATEDORES;
  for (const s of aCombater) {
    assert.ok(Math.abs(posturaEm(a, s).batedor.levantado - posturaEm(b, s).batedor.levantado) < 1e-9);
    for (const i of BATEDORES) {
      const { base, batedor } = posturaEm(i, s);
      const [x, y, z] = naCena(base, batedor.ponta);
      assert.ok(y > 0, `${i}, ${s.toFixed(2)} s: a ponta está dentro do chão`);
      if (batedor.levantado < 0.01) {
        assert.ok(y < 0.35, `${i}, ${s.toFixed(2)} s: bate a ${y.toFixed(2)} m do chão`);
        assert.ok(Math.abs(z - linhaDoFogo(x)) < 0.6, `${i}: bate a ${(z - linhaDoFogo(x)).toFixed(2)} m da linha`);
      }
    }
  }
  const golpes = tempos.filter((t) => t < GOLPE).map(batedorLevantado);
  assert.ok(Math.min(...golpes) < 0.01 && Math.max(...golpes) > 0.99);
});

teste('os jatos saem da agulheta, descem e chegam ao chão nas chamas', () => {
  for (const i of BOMBITOS) {
    for (const s of aCombater) {
      const { base, agulheta } = posturaEm(i, s);
      assert.ok(distancia(jatoEm(i, s, 0), naCena(base, agulheta.ponta)) < 1e-9);
      const [x, y, z] = jatoEm(i, s, VOO);
      assert.ok(Math.abs(y) < 0.3, `${i}, ${s.toFixed(2)} s: acaba a ${y.toFixed(2)} m do chão`);
      assert.ok(Math.abs(z - frenteDoFogo(x)) < 1.3, `${i}, ${s.toFixed(2)} s: a ${(z - frenteDoFogo(x)).toFixed(2)} m das chamas`);
      const agua = aguaDoBombito(i, s);
      assert.ok(agua > 0.2 && agua <= 1);
    }
  }
});

teste('o leque sai mais devagar e cai mais perto do que o jato', () => {
  const alcance = (i) => distancia(jatoEm(i, 5, 0), jatoEm(i, 5, VOO));
  assert.ok(alcance(0) < alcance(3) * 0.8);
});

teste('no instante 0 já estão a combater, e no fim param', () => {
  for (const i of COMBATENTES) {
    assert.equal(trabalho(i, 0), 1);
    assert.equal(trabalho(i, COMBATE + 5), 0);
  }
  assert.ok(batedorLevantado(0) > 0.5);
  for (const i of BOMBITOS) {
    assert.ok(aguaDoBombito(i, 0) > 0.5, `${i}: ${aguaDoBombito(i, 0).toFixed(2)}`);
    assert.equal(aguaDoBombito(i, COMBATE + 5), 0);
  }
});
