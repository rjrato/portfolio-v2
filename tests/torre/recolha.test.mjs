// Testes da recolha da equipa em Moura (parte 4 da missão): node tests/recolha.test.mjs
// Não precisam de browser.

import assert from 'node:assert/strict';
import { calcularLentes } from '../../public/torre/binoculos.js';
import {
  CHEFE, COMPRIMENTO_DO_BATEDOR, FILA_PRONTA, OSSOS, ZONA_DAS_PAS, batedorNaCena, estaADentro, ferramentaEm, joelhoEmTerra, naCena, naMochila,
  passosEm, peEm, posturaEm,
} from '../../public/torre/equipa.js';
import { ATERRAGEM, HELICOPTERO, OLIVEIRAS, helicopteroEm, valvulaEm, tempoDaPassagem } from '../../public/torre/missao.js';
import {
  ALTURA_PAIRAR, CESTO, EMBARQUES, MAO_NA_TAMPA, PAIRAR, PATINS, PORTAS, POUSADO, T, TROCOS, VOLTA,
  baldeEm, beiraDaTampa, cestoEm, doHelicoptero, pontaDoBalde, portasEm, pousado, vooEm,
} from '../../public/torre/recolha.js';

const [LEQUE, ULTIMO, PRIMEIRO, JATO] = [0, 1, 2, 3];
const TODOS = [0, 1, 2, 3, 4];
const PASSO = 0.02;
const tempos = Array.from({ length: Math.round((T.fim - FILA_PRONTA) / PASSO) }, (_, i) => FILA_PRONTA + i * PASSO);
const distancia = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const nome = (s) => `${s.toFixed(2)} s (estacionário + ${(s - PAIRAR).toFixed(2)})`;
const E = HELICOPTERO.escala;

// Passa um ponto da cena para o helicóptero pousado.
function noHeli([x, y, z]) {
  const [dx, dy, dz] = [(x - POUSADO.x) / E, (y - POUSADO.y) / E, (z - POUSADO.z) / E];
  const r = (HELICOPTERO.rumo * Math.PI) / 180;
  return [dx * Math.cos(r) - dz * Math.sin(r), dy, dx * Math.sin(r) + dz * Math.cos(r)];
}
const mao = (i, qual, s) => {
  const p = posturaEm(i, s);
  return naCena(p.base, p.bracos[qual].mao);
};
const cabeca = (i, s) => {
  const { base, tronco: { bacia, inclinacao, torcao } } = posturaEm(i, s);
  // O capacete fica mais direito do que o tronco.
  const a = 0.56 * Math.sin(inclinacao);
  return naCena(base, [-a * Math.sin(torcao), bacia[1] + 0.56 * Math.cos(inclinacao) + 0.4, -a * Math.cos(torcao)]);
};

function teste(titulo, funcao) {
  try {
    funcao();
    console.log(`ok    ${titulo}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${titulo}\n      ${erro.message}`);
  }
}

teste('os passos seguem a ordem prevista', () => {
  const ordem = ['pairar', 'mandaAoBalde', 'noBalde', 'solto', 'puxado', 'descer', 'pousado', 'abrirCesto',
    'cestoAberto', 'levantarBalde', 'baldeNoCesto', 'abrirTras', 'trasAberta', 'bombitosADentro', 'apanhar',
    'noCesto', 'tudoGuardado', 'cestoFechado', 'batedoresADentro', 'verCesto', 'visto', 'abrirFrente',
    'todosADentro', 'portasFechadas', 'descolar', 'fim'];
  for (let i = 1; i < ordem.length; i += 1) {
    const [a, b] = [ordem[i - 1], ordem[i]];
    assert.ok(Number.isFinite(T[b]), b);
    // O cesto começa a fechar-se um pouco antes de o último objeto assentar.
    assert.ok(T[b] >= T[a], `${a} aos ${T[a].toFixed(2)} e ${b} aos ${T[b].toFixed(2)}`);
  }
  assert.ok(T.pairar > FILA_PRONTA, 'paira antes de a fila estar pronta');
  assert.ok(EMBARQUES[LEQUE].fim <= EMBARQUES[JATO].fim && EMBARQUES[JATO].fim <= T.mandaBatedores + 0.31);
  assert.ok(Math.abs(TROCOS[CHEFE][0].inicio - T.fecharCesto) < 0.8, 'o chefe não sai quando fecham o cesto');
  assert.ok(TROCOS[CHEFE][0].inicio >= T.fecharCesto);
});

teste('a segunda volta começa e acaba fora da vista mais larga, sem saltos, e não se repete', () => {
  const { campo, separacao, raioFinal } = calcularLentes({ binoculos: 1, zoom: 0 }, 1718, 1276);
  const RAD = Math.PI / 180;
  const raio = Math.tan((campo / 2) * RAD) * 110.5;
  const meia = (separacao / raioFinal) * raio + raio + Math.tan(20 * (campo / 50 / 2) * RAD) * 110.5;
  const entra = vooEm(VOLTA.inicio + 1e-6);
  const sai = vooEm(T.fim - 1e-6);
  assert.ok(entra.x - HELICOPTERO.frente > meia, `entra em ${entra.x.toFixed(1)}, vista ${meia.toFixed(1)}`);
  assert.ok(sai.x + HELICOPTERO.tras < -meia, `sai em ${sai.x.toFixed(1)}`);
  for (let s = 0; s < 400; s += 0.5) {
    const naPassagem = helicopteroEm(s).visivel;
    assert.equal(vooEm(s).visivel, naPassagem || (s > VOLTA.inicio && s < T.fim), `${s} s`);
  }
  for (let s = VOLTA.inicio + PASSO; s < T.fim; s += PASSO) {
    const [a, b] = [vooEm(s - PASSO), vooEm(s)];
    assert.ok(b.x <= a.x + 1e-9, `${nome(s)}: anda para a direita`);
    assert.ok(Math.abs(b.y - a.y) / PASSO < 7, `${nome(s)}: ${((b.y - a.y) / PASSO).toFixed(1)} m/s na vertical`);
    for (const k of ['inclinacao', 'balanco']) {
      assert.ok(Math.abs(b[k] - a[k]) / PASSO < 0.8, `${nome(s)}: ${k} muda ${((b[k] - a[k]) / PASSO).toFixed(2)} rad/s`);
    }
  }
});

teste('paira a 1,5 m, pousa direito em cima dos patins e nunca entra no chão nem nas oliveiras', () => {
  const patins = (s) => Math.min(...[-1.75, 1.55].map((x) => doHelicoptero(vooEm(s), [x, PATINS.y, -PATINS.lado])[1]));
  for (let s = VOLTA.inicio; s < T.fim; s += PASSO) assert.ok(patins(s) > -1e-9, `${nome(s)}: ${patins(s).toFixed(3)} m`);
  for (const s of [PAIRAR, PAIRAR + 3, T.descer]) assert.ok(Math.abs(patins(s) - ALTURA_PAIRAR) < 1e-6);
  for (const s of [T.pousado, T.noCesto, T.descolar]) {
    assert.ok(Math.abs(patins(s)) < 1e-6);
    assert.ok(Math.abs(vooEm(s).inclinacao) < 1e-9);
    assert.equal(vooEm(s).x, ATERRAGEM.x);
  }
  for (let s = VOLTA.inicio; s < T.fim; s += 0.05) {
    const voo = vooEm(s);
    const fundo = s < T.solto ? baldeEm(s).fundo : [voo.x, patins(s), voo.z];
    for (const [x, z, , escala] of OLIVEIRAS) {
      if (Math.hypot(x - fundo[0], z - fundo[2]) < 1.9 * escala + 0.6) {
        assert.ok(fundo[1] > 3.6 * escala, `${nome(s)}: toca na oliveira ${x}`);
      }
    }
  }
});

teste('na passagem, o balde fica onde sempre esteve', () => {
  for (let s = 6.6; s < 16.4; s += 0.1) {
    const { x, y, z } = valvulaEm(tempoDaPassagem(s));
    const { fundo, cabos } = baldeEm(s);
    assert.ok(distancia(fundo, [x, y, z]) < 1e-9, `${s.toFixed(1)} s`);
    assert.equal(cabos, 1);
  }
});

teste('o balde assenta antes do estacionário, não é arrastado e nunca salta nem entra no chão', () => {
  const assente = tempos.length && Array.from({ length: 400 }, (_, i) => VOLTA.inicio + i * 0.02).find((s) => baldeEm(s).fundo[1] < 1e-6);
  assert.ok(assente < PAIRAR, `${nome(assente)}`);
  for (let s = assente; s < T.solto; s += 0.02) {
    assert.ok(distancia(baldeEm(s).fundo, [ATERRAGEM.x, 0, ATERRAGEM.z]) < 1e-6, `${nome(s)}: é arrastado`);
  }
  const passo = 0.002;
  for (let s = VOLTA.emCima; s < T.cestoFechado; s += passo) {
    const [a, b] = [baldeEm(s - passo), baldeEm(s)];
    const cimo = (m) => [m.fundo[0] - Math.sin(m.inclinacao), m.fundo[1] + Math.cos(m.inclinacao), m.fundo[2]];
    assert.ok(distancia(a.fundo, b.fundo) / passo < 6, `${nome(s)}: ${(distancia(a.fundo, b.fundo) / passo).toFixed(1)} m/s`);
    assert.ok(distancia(cimo(a), cimo(b)) / passo < 6.5, `${nome(s)}: o cimo salta`);
    assert.ok(Math.abs(a.cabos - b.cabos) / passo < 2.5 && Math.abs(a.largura - b.largura) / passo < 1, `${nome(s)}: cabos ou largura`);
    assert.ok(b.fundo[1] > -1e-6, `${nome(s)}: ${b.fundo[1].toFixed(3)} m`);
  }
});

teste('o balde sai de baixo do helicóptero antes de ele descer, e fica às 9 h do piloto', () => {
  const { fundo } = baldeEm(T.descer);
  const [, , lado] = noHeli(fundo);
  assert.ok(lado < -PATINS.lado - 0.6 / E - 0.3, `a ${lado.toFixed(2)}`);
  for (const i of [LEQUE, JATO]) {
    const { base } = posturaEm(i, T.descer);
    assert.ok(noHeli([base.x, 0, base.z])[2] < -PATINS.lado - 0.5, `${i} debaixo do helicóptero`);
    const meio = T.puxado + 1;
    assert.ok(joelhoEmTerra(i, meio), `${i} não está ajoelhado`);
  }
});

teste('por baixo do helicóptero, vão baixos: não batem nos patins nem na barriga', () => {
  for (const s of tempos.filter((x) => x < T.puxado)) {
    for (const i of [LEQUE, JATO]) {
      const [x, y, z] = cabeca(i, s);
      const [a, , c] = noHeli([x, 0, z]);
      if (a < -2.2 || a > 2.2 || Math.abs(c) > 1.9) continue;
      assert.ok(y < ALTURA_PAIRAR, `${i}, ${nome(s)}: cabeça a ${y.toFixed(2)} m`);
    }
  }
});

teste('andam depressa, sem correr: há sempre um pé no chão, que não escorrega', () => {
  for (const i of TODOS) {
    for (const s of tempos) {
      if (s >= EMBARQUES[i].inicio) break;
      const pes = [0, 1].map((qual) => {
        const antes = peEm(i, qual, s - PASSO);
        const agora = peEm(i, qual, s);
        const d = distancia(antes.ponto, agora.ponto);
        if (antes.apoiado && agora.apoiado) {
          assert.ok(d < 1e-9 && Math.abs(antes.rumo - agora.rumo) < 1e-9, `${i}, ${nome(s)}: o pé ${qual} escorrega ${d.toFixed(4)}`);
        }
        assert.ok(d < 0.26, `${i}, ${nome(s)}: salto de ${d.toFixed(3)} m`);
        return agora.apoiado;
      });
      assert.ok(pes[0] || pes[1], `${i}, ${nome(s)}: os dois pés no ar`);
      const [a, b] = [posturaEm(i, s - PASSO).base, posturaEm(i, s).base];
      const v = Math.hypot(a.x - b.x, a.z - b.z) / PASSO;
      assert.ok(v < 2.9, `${i}, ${nome(s)}: ${v.toFixed(2)} m/s`);
      const porMinuto = ((passosEm(i, s) - passosEm(i, s - PASSO)) / PASSO) * 120;
      assert.ok(porMinuto < 215, `${i}, ${nome(s)}: ${porMinuto.toFixed(0)} passos por minuto`);
    }
    // Nos percursos longos, o passo médio é rápido, mas não é o de uma corrida.
    for (const t of TROCOS[i].filter((x) => x.metros > 4)) {
      const media = (t.ciclos * 120) / (t.fim - t.inicio);
      assert.ok(media < 175, `${i}: ${media.toFixed(0)} passos por minuto em média`);
    }
  }
});

teste('as pernas chegam aos pés, e o corpo não dá solavancos', () => {
  for (const i of TODOS) {
    let antes = null;
    for (const s of tempos) {
      if (estaADentro(i, s)) break;
      const p = posturaEm(i, s);
      p.pernas.forEach(({ anca, joelho, tornozelo, alvo }, qual) => {
        assert.ok(Math.abs(distancia(anca, joelho) - OSSOS.coxa) < 1e-6);
        assert.ok(distancia(tornozelo, alvo) < 0.02, `${i}, ${nome(s)}: o pé ${qual} falha por ${distancia(tornozelo, alvo).toFixed(3)} m`);
      });
      const altura = p.base.y + p.base.escala * p.tronco.bacia[1];
      if (antes !== null) {
        const v = Math.abs(altura - antes) / PASSO;
        assert.ok(v < (s > EMBARQUES[i].inicio ? 2.6 : 1.8), `${i}, ${nome(s)}: ${v.toFixed(2)} m/s`);
      }
      antes = altura;
    }
  }
});

teste('as mãos e a cabeça não dão saltos', () => {
  for (const i of TODOS) {
    for (const s of tempos) {
      if (estaADentro(i, s)) break;
      for (const qual of [0, 1]) {
        const v = distancia(mao(i, qual, s - 0.005), mao(i, qual, s)) / 0.005;
        assert.ok(v < 9, `${i}, ${nome(s)}: a mão ${qual} a ${v.toFixed(1)} m/s`);
      }
      const [a, b] = [posturaEm(i, s - 0.005), posturaEm(i, s)];
      const roda = Math.abs(a.base.rumo + a.tronco.torcao + a.olhar[0] - b.base.rumo - b.tronco.torcao - b.olhar[0]) / 0.005;
      assert.ok(roda < 12, `${i}, ${nome(s)}: a cabeça roda a ${roda.toFixed(1)} rad/s`);
    }
  }
});

teste('baixados, o cotovelo dobra para trás e as mãos ficam à frente', () => {
  for (const i of TODOS) {
    for (const s of tempos) {
      if (s >= EMBARQUES[i].inicio) break;
      const { base, bracos } = posturaEm(i, s);
      if (Math.hypot(base.x - ATERRAGEM.x, base.z - ATERRAGEM.z) > ZONA_DAS_PAS || joelhoEmTerra(i, s)) continue;
      // Para a frente é -Z.
      bracos.forEach(({ ombro, cotovelo, mao: ponta }, qual) => {
        // Com a mão perto da altura do ombro (nos cabos e na beira do balde), o
        // cotovelo fica naturalmente para fora ou à frente.
        if (ponta[1] > ombro[1] - 0.15) return;
        const meio = (ombro[2] + ponta[2]) / 2;
        assert.ok(cotovelo[2] > meio - 0.06, `${i}, ${nome(s)}: o cotovelo ${qual} está ${(meio - cotovelo[2]).toFixed(2)} m à frente`);
        assert.ok(ponta[2] < ombro[2] + 0.1, `${i}, ${nome(s)}: a mão ${qual} está ${(ponta[2] - ombro[2]).toFixed(2)} m atrás do ombro`);
      });
    }
  }
});

teste('ninguém se toca, e todos ficam à vista', () => {
  for (const s of tempos) {
    const fora = TODOS.filter((i) => s < EMBARQUES[i].inicio);
    for (const i of fora) {
      const a = posturaEm(i, s).base;
      assert.ok(Math.abs(a.x) < 10, `${i}, ${nome(s)}: x = ${a.x.toFixed(2)}`);
      for (const j of fora.filter((k) => k > i)) {
        const b = posturaEm(j, s).base;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(d > 0.55, `${nome(s)}: ${i} e ${j} a ${d.toFixed(2)} m`);
      }
    }
  }
});

teste('depois de pousar, ninguém atravessa o helicóptero nem o cesto', () => {
  for (const s of tempos.filter((x) => x > T.descer)) {
    for (const i of TODOS.filter((k) => s < EMBARQUES[k].inicio)) {
      const { base } = posturaEm(i, s);
      const [a, , c] = noHeli([base.x, 0, base.z]);
      if (a > -2.3 && a < 2.9) {
        const limite = a > CESTO.de - 0.2 && a < CESTO.ate + 0.1 ? CESTO.dobradica - 2 * CESTO.raio : -PATINS.lado;
        assert.ok(c < limite - 0.15 || c > 1.3, `${i}, ${nome(s)}: a ${c.toFixed(2)}, limite ${limite.toFixed(2)}`);
      }
    }
  }
});

teste('as mãos tocam no balde, na tampa e no material', () => {
  const perto = (a, b, limite, texto) => assert.ok(distancia(a, b) < limite, `${texto}: ${distancia(a, b).toFixed(2)} m`);
  for (let s = T.puxado - 1.1; s < T.puxado - 0.2; s += 0.1) {
    const { fundo } = baldeEm(s);
    for (const i of [LEQUE, JATO]) {
      const centro = [0, 1].map((qual) => mao(i, qual, s)).reduce((a, b) => a.map((v, j) => (v + b[j]) / 2));
      perto(centro, [fundo[0] + (i === LEQUE ? -0.4 : 0.4), 1.04, fundo[2]], 0.15, `${i}, ${nome(s)}, a puxar`);
    }
  }
  for (let s = T.aLevar; s < T.largarBalde; s += 0.1) {
    for (const i of [LEQUE, JATO]) {
      const centro = [0, 1].map((qual) => mao(i, qual, s)).reduce((a, b) => a.map((v, j) => (v + b[j]) / 2));
      perto(centro, pontaDoBalde(i, s), 0.16, `${i}, ${nome(s)}, a levar`);
    }
  }
  for (const [i, s] of [[JATO, T.abrirCesto], [JATO, T.cestoAberto], [ULTIMO, T.fecharCesto], [ULTIMO, T.cestoFechado], [CHEFE, T.verCesto + 0.2]]) {
    perto(mao(i, 1, s), beiraDaTampa(MAO_NA_TAMPA[i], s), 0.14, `${i}, ${nome(s)}, na tampa`);
  }
  const PEGA = [0, 0.62, 0.21];
  const naMochilaDe = (dona, s) => naMochila(posturaEm(dona, s).mochila, PEGA);
  for (let s = T.apanhar; s < T.guardar; s += 0.1) {
    // O primeiro leva as duas mochilas, e o último, as ferramentas.
    perto(mao(PRIMEIRO, 0, s), naMochilaDe(JATO, s), 0.14, `${nome(s)}, mochila do jato`);
    perto(mao(PRIMEIRO, 1, s), naMochilaDe(LEQUE, s), 0.14, `${nome(s)}, mochila do leque`);
    if (s > T.apanhar + 0.2) {
      perto(mao(ULTIMO, 1, s), batedorNaCena(ULTIMO, s).mao, 0.14, `${nome(s)}, batedor do último`);
      perto(mao(ULTIMO, 1, s), batedorNaCena(PRIMEIRO, s).mao, 0.24, `${nome(s)}, batedor do primeiro`);
      const { cabo, dir } = ferramentaEm(s);
      perto(mao(ULTIMO, 0, s), cabo.map((v, j) => v + dir[j] * 0.45), 0.16, `${nome(s)}, ferramenta`);
    }
  }
});

teste('os batedores e a ferramenta do chefe vão sempre na horizontal', () => {
  for (let s = T.apanhar; s < T.cestoFechado; s += 0.02) {
    for (const i of [ULTIMO, PRIMEIRO]) {
      const { dir } = batedorNaCena(i, s);
      assert.ok(Math.abs(dir[1]) < 0.1, `${i}, ${nome(s)}: ${dir[1].toFixed(2)}`);
      assert.ok(Math.abs(distancia(dir, [0, 0, 0]) - 1) < 1e-9);
    }
    assert.ok(Math.abs(ferramentaEm(s).dir[1]) < 0.1, `${nome(s)}: ferramenta`);
  }
});

teste('a caminho do cesto, os cabos dos batedores não tocam em ninguém nem no cesto', () => {
  const beiraDoCesto = pousado([0, CESTO.y, 0])[1];
  for (let s = T.apanhado; s < T.guardar; s += 0.02) {
    const outros = [PRIMEIRO, CHEFE].map((j) => posturaEm(j, s).base);
    for (const i of [ULTIMO, PRIMEIRO]) {
      const { cabo, dir } = batedorNaCena(i, s);
      for (let d = 0; d <= COMPRIMENTO_DO_BATEDOR; d += 0.1) {
        const ponto = cabo.map((v, j) => v + dir[j] * d);
        for (const b of outros) {
          const longe = Math.hypot(ponto[0] - b.x, ponto[2] - b.z);
          assert.ok(longe > 0.5, `${nome(s)}: o batedor ${i} a ${longe.toFixed(2)} m de alguém`);
        }
        // Só passa por cima do cesto, já aberto, e fora da fuselagem e dos patins.
        const [a, , c] = noHeli(ponto);
        if (a < CESTO.de || a > 2.6) continue;
        if (a > CESTO.ate) assert.ok(c < -PATINS.lado, `${nome(s)}: o batedor ${i} toca no helicóptero`);
        else if (c > CESTO.dobradica - 2 * CESTO.raio) {
          assert.ok(ponto[1] > beiraDoCesto + 0.05 && c < noHeli(beiraDaTampa(a, s))[2],
            `${nome(s)}: o batedor ${i} toca no cesto`);
        }
      }
    }
  }
});

teste('na zona das pás, vão todos com a silhueta reduzida', () => {
  const emPe = cabeca(CHEFE, T.pousado + 3); // o chefe, ainda longe
  for (const i of TODOS) {
    for (const s of tempos.filter((x) => x > PAIRAR && x < EMBARQUES[i].inicio)) {
      const { base } = posturaEm(i, s);
      if (Math.hypot(base.x - ATERRAGEM.x, base.z - ATERRAGEM.z) > ZONA_DAS_PAS) continue;
      const alto = cabeca(i, s)[1] / base.escala;
      assert.ok(alto < emPe[1] - 0.2, `${i}, ${nome(s)}: ${alto.toFixed(2)} m (de pé: ${emPe[1].toFixed(2)})`);
    }
  }
});

teste('há um espaço livre entre o cesto e a porta, e ninguém passa por cima do cesto', () => {
  assert.ok((PORTAS.tras.de - CESTO.ate) * E > 0.25, 'o espaço até ao vão é pequeno demais');
  for (const i of TODOS) {
    const { inicio, fim } = EMBARQUES[i];
    for (let s = inicio - 0.5; s < fim; s += 0.01) {
      const { base } = posturaEm(i, s);
      const [a] = noHeli([base.x, base.y, base.z]);
      // 25 cm de meio corpo.
      if (s >= inicio) assert.ok(a - 0.25 / E > CESTO.ate, `${i}, ${nome(s)}: ${a.toFixed(2)}`);
    }
  }
});

teste('o material não salta, não entra no chão e cabe no cesto antes de se deixar de desenhar', () => {
  const passo = 0.002;
  const pontos = (s) => {
    const l = [];
    for (const i of [LEQUE, JATO]) {
      const { mochila } = posturaEm(i, s);
      l.push(naMochila(mochila, [0, 0.62, 0.21]), naMochila(mochila, [0.17, 0.08, 0.3]));
    }
    for (const i of [ULTIMO, PRIMEIRO]) {
      const { base, batedor } = posturaEm(i, s);
      l.push(naCena(base, batedor.tras), naCena(base, batedor.ponta));
    }
    const { cabo, dir } = ferramentaEm(s);
    l.push(cabo, cabo.map((v, j) => v + dir[j] * 0.9));
    return l;
  };
  for (const [de, ate] of [[T.apanhar - 0.3, T.apanhado + 0.5], [T.guardar - 0.2, T.cestoFechado]]) {
    let antes = pontos(de);
    for (let s = de + passo; s < ate; s += passo) {
      const agora = pontos(s);
      agora.forEach((p, j) => {
        const v = distancia(p, antes[j]) / passo;
        assert.ok(v < 8, `${nome(s)}: o ponto ${j} a ${v.toFixed(1)} m/s`);
        assert.ok(p[1] > -0.02, `${nome(s)}: o ponto ${j} está a ${p[1].toFixed(2)} m`);
      });
      antes = agora;
    }
  }
  const folga = 0.12; // no referencial do helicóptero (10 cm na cena)
  const { fundo } = baldeEm(T.cestoFechado - 1e-6);
  const doBombito = [LEQUE, JATO].flatMap((i) => {
    const { base, agulheta, mangueira } = posturaEm(i, T.cestoFechado);
    return [agulheta.tras, agulheta.ponta, ...mangueira].map((p) => naCena(base, p));
  });
  const todos = [...pontos(T.cestoFechado), ...doBombito, fundo, pontaDoBalde(LEQUE, T.cestoFechado - 1e-6)];
  todos.forEach((p, j) => {
    const [a, b, c] = noHeli(p);
    assert.ok(a > CESTO.de - folga && a < CESTO.ate + folga, `o ponto ${j} sai do cesto ao comprido (${a.toFixed(2)})`);
    const r = Math.hypot((c - CESTO.dobradica + CESTO.raio) / CESTO.raio, (b - CESTO.y) / (CESTO.raio * 0.85));
    assert.ok(r < 1 + folga / CESTO.raio, `o ponto ${j} sai do cesto (${r.toFixed(2)})`);
  });
  assert.equal(posturaEm(LEQUE, T.cestoFechado - 0.01).materialEscondido, false);
  assert.equal(posturaEm(LEQUE, T.cestoFechado + 0.01).materialEscondido, true);
  assert.equal(cestoEm(T.cestoFechado), 0);
});

teste('cada um só deixa de se desenhar depois de estar todo dentro da cabina', () => {
  // Meia largura, fundo e teto da fuselagem nessa zona (intervencao.js).
  const [LADO, FUNDO, TETO] = [0.86, -0.92, 1.0];
  for (const i of TODOS) {
    const s = EMBARQUES[i].fim - 1e-6;
    assert.equal(posturaEm(i, s).escondida, false);
    assert.equal(posturaEm(i, s + 1e-5).escondida, true);
    const p = posturaEm(i, s);
    const pontos = [...p.pernas.flatMap((l) => [l.anca, l.joelho, l.tornozelo]),
      ...p.bracos.flatMap((b) => [b.ombro, b.cotovelo, b.mao])].map((x) => naCena(p.base, x));
    pontos.push(cabeca(i, s));
    for (const ponto of pontos) {
      const [a, b, c] = noHeli(ponto);
      assert.ok(a > -1.2 && a < 1.9, `${i}: fora ao comprido (${a.toFixed(2)})`);
      assert.ok(b > FUNDO && b < TETO, `${i}: fora em altura (${b.toFixed(2)})`);
      assert.ok(Math.abs(c) < LADO, `${i}: fora para o lado (${c.toFixed(2)})`);
    }
  }
});

teste('cada um passa pelo vão da sua porta', () => {
  for (const i of TODOS) {
    const { inicio, fim, porta } = EMBARQUES[i];
    for (let s = inicio; s < fim; s += 0.01) {
      const { base } = posturaEm(i, s);
      const [a, , c] = noHeli([base.x, base.y, base.z]);
      if (c < -0.98 || c > -0.8) continue;
      assert.ok(a > PORTAS[porta].de - 0.05 && a < PORTAS[porta].ate + 0.05, `${i}: entra em ${a.toFixed(2)}`);
    }
  }
});

teste('a porta de trás, aberta, passa por fora da tampa aberta', () => {
  // A beira da tampa é a parte dela mais afastada da fuselagem à altura da porta.
  const [, , beira] = noHeli(beiraDaTampa(CESTO.ate, T.cestoAberto));
  // Posição para o lado da chapa na ponta de baixo, onde fica mais perto da fuselagem.
  const CHAPA = 0.85;
  assert.ok(PORTAS.tras.afasta + CHAPA > -beira + 0.02, `${(PORTAS.tras.afasta + CHAPA).toFixed(2)} e ${(-beira).toFixed(2)}`);
});

teste('as duas portas fecham-se ao mesmo tempo, e só depois o helicóptero descola', () => {
  for (let s = T.fecharPortas; s <= T.portasFechadas; s += 0.05) {
    assert.ok(Math.abs(portasEm.tras(s) - portasEm.frente(s)) < 1e-9, nome(s));
  }
  assert.equal(portasEm.tras(T.portasFechadas), 0);
  assert.ok(T.descolar >= T.portasFechadas);
  for (const i of TODOS) {
    const aberta = portasEm[EMBARQUES[i].porta];
    assert.ok(aberta(EMBARQUES[i].inicio) > 0.99, `${i} entra com a porta fechada`);
    for (let s = EMBARQUES[i].inicio; s < EMBARQUES[i].fim; s += 0.05) assert.ok(aberta(s) > 0.99);
  }
  assert.ok(TODOS.every((i) => estaADentro(i, T.fecharPortas)));
});

teste('os sinais do chefe: braços ao nível dos ombros, depois a descer, e pulsos cruzados', () => {
  const maos = (s) => [0, 1].map((qual) => mao(CHEFE, qual, s));
  const ombros = (s) => {
    const p = posturaEm(CHEFE, s);
    return p.bracos.map((b) => naCena(p.base, b.ombro));
  };
  for (const s of [PAIRAR + 0.1, PAIRAR + 3, T.mandaPousar - 0.2]) {
    maos(s).forEach((m, j) => {
      assert.ok(Math.abs(m[1] - ombros(s)[j][1]) < 0.12, `${nome(s)}: ${(m[1] - ombros(s)[j][1]).toFixed(2)} m`);
      assert.ok(distancia(m, ombros(s)[j]) > 0.6, `${nome(s)}: o braço ${j} não está esticado`);
    });
  }
  const alturas = Array.from({ length: 100 }, (_, i) => maos(T.mandaPousar + 0.1 + (i * (T.pousado - T.mandaPousar - 0.2)) / 100)[0][1]);
  let descidas = 0;
  for (let i = 1; i < alturas.length - 1; i += 1) if (alturas[i] < alturas[i - 1] && alturas[i] <= alturas[i + 1]) descidas += 1;
  assert.ok(descidas >= 2, `${descidas} movimentos para baixo`);
  const [esquerda, direita] = maos(T.pousado + 0.8);
  assert.ok(direita[1] < esquerda[1] - 0.03, 'o pulso direito não está por baixo do esquerdo');
  assert.ok(distancia(esquerda, direita) < 0.25 && esquerda[1] > 0.75 && esquerda[1] < 1.1);
  // Os braços estão livres: já não tem a ferramenta.
  for (const { cabo } of [ferramentaEm(PAIRAR)]) assert.ok(cabo[1] < 0.1);
});

teste('no fim, ficam só as fumarolas', () => {
  for (const s of [T.fim, T.fim + 1, 120, 300]) {
    assert.equal(vooEm(s).visivel, false);
    for (const i of TODOS) {
      assert.equal(posturaEm(i, s).escondida, true);
      assert.equal(posturaEm(i, s).materialEscondido, true);
    }
    assert.equal(baldeEm(s).visivel, false);
  }
  assert.equal(Number.isFinite(pousado([0, 0, 0])[0]), true);
});
