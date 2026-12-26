// Testes do arranque: node tests/post.test.mjs
// O horário da escrita, as teclas e o horário depois do S são funções puras.

import assert from 'node:assert/strict';
import {
  RITMO, RITMO_RAPIDO, PRIMEIROS, acaoDaTecla, aparecerEm, arranqueEm, cortarSegmentos, fixasDe,
  horarioDaEscrita, letrasEm, planoDoArranque, proximaFase, teclasEm, textoDe,
} from '../../public/torre/post.js';
import { textosDoPost } from '../../public/torre/textos.js';
import { gerarLigacao } from '../../public/torre/ligacao.js';

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}
      ${erro.message}`);
  }
}

// As mesmas linhas que terminal.js escreve: as características, uma linha em
// branco e a pergunta.
const linhasDe = (l) => [...textosDoPost(l).caracteristicas, '', textosDoPost(l).pergunta];

// 60 ms por letra: a pergunta aparece aos 12,2 s em português.
teste('a pergunta aparece antes dos 13 s, nas duas línguas', () => {
  for (const l of ['pt', 'en']) {
    const horario = horarioDaEscrita(linhasDe(l));
    const pergunta = horario.linhas.at(-1);
    assert.ok(pergunta.inicio < 13000, `${l}: ${pergunta.inicio} ms`);
    console.log(`      ${l}: pergunta aos ${(pergunta.inicio / 1000).toFixed(1)} s, escrita aos ${(horario.fim / 1000).toFixed(1)} s`);
  }
});

teste('o reinício escreve o mesmo texto mais depressa', () => {
  const normal = horarioDaEscrita(linhasDe('pt'));
  const rapido = horarioDaEscrita(linhasDe('pt'), RITMO_RAPIDO);
  assert.ok(rapido.fim < normal.fim / 2, `${rapido.fim} e ${normal.fim}`);
});

teste('só o cursor no primeiro segundo; depois as letras uma a uma, e cada linha só começa depois da pausa', () => {
  const horario = horarioDaEscrita(['abc', 'de'], { ...RITMO, irregular: 0 });
  const e = RITMO.espera;
  assert.equal(e, 1000);
  assert.deepEqual(letrasEm(horario, e - 1), []);
  assert.deepEqual(letrasEm(horario, e), [0]);
  assert.deepEqual(letrasEm(horario, e + RITMO.letra), [1]);
  assert.deepEqual(letrasEm(horario, e + 3 * RITMO.letra), [3]);
  assert.deepEqual(letrasEm(horario, e + 3 * RITMO.letra + RITMO.linha - 1), [3]);
  assert.deepEqual(letrasEm(horario, e + 3 * RITMO.letra + RITMO.linha), [3, 0]);
  assert.deepEqual(letrasEm(horario, horario.fim), [3, 2]);
  assert.deepEqual(letrasEm(horario, Infinity), [3, 2]);
});

teste('o nome da característica aparece de uma vez, e só o valor é escrito', () => {
  assert.equal(fixasDe('Memória: fotográfica'), 'Memória: '.length);
  assert.equal(fixasDe('sem nome'), 0);
  const horario = horarioDaEscrita(['Memória: fotográfica'], { ...RITMO, espera: 0, irregular: 0 });
  assert.deepEqual(letrasEm(horario, 0), ['Memória: '.length]);
  assert.deepEqual(letrasEm(horario, RITMO.letra), ['Memória: f'.length]);
  assert.equal(horario.fim, 'fotográfica'.length * RITMO.letra);
  assert.equal(teclasEm(horario, horario.fim), 'fotográfica'.length);
});

teste('o intervalo entre letras varia, mas fica dentro do limite e com a média certa', () => {
  const horario = horarioDaEscrita(linhasDe('pt'));
  const intervalos = horario.linhas.flatMap(({ tempos }) => tempos.map((t, k) => t - (tempos[k - 1] ?? 0)));
  const { letra, irregular } = RITMO;
  for (const d of intervalos) assert.ok(d >= letra * (1 - irregular) - 1e-9 && d <= letra * (1 + irregular) + 1e-9, `${d}`);
  const media = intervalos.reduce((a, b) => a + b, 0) / intervalos.length;
  assert.ok(Math.abs(media - letra) < letra * 0.05, `média ${media}`);
  assert.ok(new Set(intervalos.map(Math.round)).size > 10, 'não varia');
  assert.deepEqual(horarioDaEscrita(linhasDe('pt')), horario, 'muda entre chamadas');
});

teste('a pergunta e a resposta aparecem inteiras, sem teclas', () => {
  for (const l of ['pt', 'en']) {
    const { pergunta, adiado } = textosDoPost(l);
    for (const linha of [pergunta, adiado]) {
      const horario = horarioDaEscrita([linha], { ...RITMO, espera: 0 });
      assert.equal(horario.fim, 0);
      assert.deepEqual(letrasEm(horario, 0), [textoDe(linha).length]);
      assert.equal(teclasEm(horario, 0), 0);
    }
  }
});

teste('as teclas que se ouvem são as letras escritas à mão', () => {
  const linhas = linhasDe('pt');
  const horario = horarioDaEscrita(linhas);
  const valores = textosDoPost('pt').caracteristicas.map((c) => c.slice(fixasDe(c)).length);
  assert.equal(teclasEm(horario, horario.fim), valores.reduce((a, b) => a + b, 0));
  assert.equal(teclasEm(horario, 0), 0);
});

teste('a escrita nunca anda para trás', () => {
  const horario = horarioDaEscrita(linhasDe('pt'));
  let antes = 0;
  for (let ms = 0; ms <= horario.fim + 100; ms += 7) {
    const total = letrasEm(horario, ms).reduce((a, b) => a + b, 0);
    assert.ok(total >= antes, `${ms} ms`);
    antes = total;
  }
  assert.equal(antes, linhasDe('pt').map(textoDe).join('').length);
});

teste('os botões só ficam inteiros no fim da linha', () => {
  const pergunta = textosDoPost('pt').pergunta;
  const n = textoDe(pergunta).length;
  const quase = cortarSegmentos(pergunta, n - 1);
  assert.equal(quase.at(-1).acao, 'nao');
  assert.equal(quase.at(-1).texto, 'NÃO (N');
  assert.deepEqual(cortarSegmentos(pergunta, n), pergunta);
  assert.deepEqual(cortarSegmentos(pergunta, 0), []);
});

teste('as teclas seguem a língua: S e Y para sim, N, R, L, Esc, Espaço e Enter', () => {
  const pt = textosDoPost('pt').teclas;
  const en = textosDoPost('en').teclas;
  assert.equal(acaoDaTecla('s', pt), 'sim');
  assert.equal(acaoDaTecla('S', pt), 'sim');
  assert.equal(acaoDaTecla('y', pt), null);
  assert.equal(acaoDaTecla('y', en), 'sim');
  assert.equal(acaoDaTecla('s', en), null);
  for (const teclas of [pt, en]) {
    assert.equal(acaoDaTecla('n', teclas), 'nao');
    assert.equal(acaoDaTecla('r', teclas), 'reiniciar');
    assert.equal(acaoDaTecla('L', teclas), 'lingua');
    assert.equal(acaoDaTecla('m', teclas), 'som');
    assert.equal(acaoDaTecla('M', teclas), 'som');
    assert.equal(teclas.m, undefined); // o M nunca é uma resposta do arranque
    assert.equal(acaoDaTecla('Escape', teclas), 'saltar');
    assert.equal(acaoDaTecla(' ', teclas), 'acelerar');
    assert.equal(acaoDaTecla('Enter', teclas), 'acelerar');
    assert.equal(acaoDaTecla('Shift', teclas), null);
  }
});

teste('as letras das teclas estão escritas nos botões', () => {
  for (const l of ['pt', 'en']) {
    const textos = textosDoPost(l);
    for (const [letra, acao] of Object.entries(textos.teclas)) {
      const segmento = [...textos.pergunta, ...textos.adiado].find((s) => s.acao === acao);
      assert.ok(segmento.texto.endsWith(`(${letra.toUpperCase()})`), `${l}: ${segmento.texto}`);
    }
  }
});

teste('S e N só valem com a pergunta escrita, e R só depois de "adiada"', () => {
  assert.equal(proximaFase('escrita', 'sim'), 'escrita');
  assert.equal(proximaFase('escrita', 'nao'), 'escrita');
  assert.equal(proximaFase('pergunta', 'sim'), 'arranque');
  assert.equal(proximaFase('pergunta', 'nao'), 'adiando');
  assert.equal(proximaFase('pergunta', 'reiniciar'), 'pergunta');
  assert.equal(proximaFase('adiando', 'reiniciar'), 'adiando');
  assert.equal(proximaFase('adiado', 'reiniciar'), 'escrita');
  assert.equal(proximaFase('adiado', 'sim'), 'adiado');
  assert.equal(proximaFase('arranque', 'reiniciar'), 'arranque');
});

const plano = planoDoArranque(5, gerarLigacao({ versao: 'curta' }));

teste('depois do S: as verificações antes do bip, e o texto apaga-se antes do metal', () => {
  assert.ok(plano.linhas.at(-1) < 0.9, `última linha aos ${plano.linhas.at(-1)} s`);
  assert.ok(plano.apagar > plano.chamada && plano.apagar < plano.metal);
  assert.ok(plano.metal < plano.fim);
  console.log(`      metal aos ${plano.metal.toFixed(3)} s e fim aos ${plano.fim.toFixed(3)} s depois do relé`);
});

teste('os primeiros blocos aparecem no primeiro frame depois do metal', () => {
  assert.equal(aparecerEm(plano, plano.metal), 0);
  assert.ok(aparecerEm(plano, plano.metal + 1 / 60) >= PRIMEIROS);
  assert.equal(aparecerEm(plano, plano.fim), 1);
  assert.equal(aparecerEm(plano, plano.fim + 10), 1);
  let antes = 0;
  for (let s = plano.metal; s <= plano.fim; s += 0.01) {
    const a = aparecerEm(plano, s);
    assert.ok(a >= antes && a <= 1, `${s}`);
    antes = a;
  }
});

teste('o ecrã nunca fica com texto e imagem ao mesmo tempo', () => {
  for (let s = 0; s <= plano.fim + 1; s += 0.01) {
    const e = arranqueEm(plano, s);
    assert.ok(!(e.texto && e.desenhar), `${s}`);
    assert.ok(e.texto || e.desenhar, `${s}`);
    if (e.aparecer > 0) assert.ok(e.desenhar, `${s}`);
  }
  assert.equal(arranqueEm(plano, plano.fim).acabou, true);
});
