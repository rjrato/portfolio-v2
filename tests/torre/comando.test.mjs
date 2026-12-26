// Testes do comando de cada época: node tests/comando.test.mjs

import assert from 'node:assert/strict';

// textos.js lê a língua do endereço, que não existe no Node.
globalThis.location ??= { search: '' };
const {
  DESENHOS, MINIMO, SOLTAR, assinaladoNoAno, comandoDoAno, criarDirecao,
} = await import('../../public/torre/comando.js');
const { percursoEm } = await import('../../public/torre/percurso.js');
const { textoDoAno } = await import('../../public/torre/textos.js');

let falhas = 0;
function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    falhas += 1;
    console.log(`FALHA ${nome}\n      ${erro.message.split('\n').join('\n      ')}`);
  }
}

const N = 20000;
const quadros = Array.from({ length: N + 1 }, (_, i) => percursoEm(i / N));

teste('cada comando aparece no seu ano e dá lugar à agulha em 2006', () => {
  const esperado = [[1992, null], [1992.95, 'oitoBits'], [1994, 'oitoBits'], [1995.7, 'dezasseisBits'],
    [1998.9, 'dezasseisBits'], [1999, 'teclado'], [2005.9, 'teclado'], [2006, null], [2026, null]];
  for (const [ano, nome] of esperado) assert.equal(comandoDoAno(ano), nome, `${ano}`);
  // Na cúpula (agulha), já não há comando.
  assert.ok(quadros.every((q) => !q.naCupula || comandoDoAno(q.ano) === null));
});

teste('o 1999 assinalado e as setas chegam na mesma imagem, a avançar e a recuar', () => {
  // Os dois dependem só do ano, por isso recuar é ler a lista ao contrário.
  // O destaque acaba em 2000 (o texto seguinte) e as setas em 2006.
  const pc = (ano) => assinaladoNoAno(ano) && /AMD/.test(textoDoAno(ano));
  const setas = (ano) => comandoDoAno(ano) === 'teclado';
  let chegadas = 0;
  for (let i = 1; i < quadros.length; i += 1) {
    const [a, b] = [quadros[i - 1].ano, quadros[i].ano];
    if (setas(a) !== setas(b) && setas(b)) {
      chegadas += 1;
      assert.ok(!pc(a) && pc(b), `página ${quadros[i].pagina}: as setas sem o 1999 assinalado`);
    }
    if (pc(a) !== pc(b) && pc(b)) assert.ok(!setas(a) && setas(b), `página ${quadros[i].pagina}: o 1999 sem as setas`);
  }
  assert.equal(chegadas, 1);
});

teste('só os acontecimentos dos comandos ficam assinalados', () => {
  const assinalados = new Set(quadros.filter((q) => assinaladoNoAno(q.ano)).map((q) => textoDoAno(q.ano)));
  assert.equal(assinalados.size, 3);
  for (const texto of assinalados) assert.match(texto, /consola|16 bits|AMD/);
});

teste('os desenhos: linhas iguais, cores definidas, cruz de cima e de baixo, sem letras', () => {
  for (const [nome, { linhas, cores }] of Object.entries(DESENHOS)) {
    assert.ok(linhas.every((l) => l.length === linhas[0].length), `${nome}: linhas com larguras diferentes`);
    const usadas = new Set(linhas.join('').replace(/\./g, ''));
    for (const c of usadas) assert.ok(cores[c], `${nome}: falta a cor de "${c}"`);
    assert.ok(usadas.has('U') && usadas.has('D'), `${nome}: falta a direção`);
  }
});

// Simula o ciclo de main.js a 60 Hz: o scroll é amortecido com 1 - e^(-6 dt).
function simular(passos, { reduzido = false } = {}) {
  const direcao = criarDirecao();
  const dt = 1 / 60;
  let pagina = 10;
  let agora = 0;
  const saida = [];
  for (const [destino, segundos] of passos) {
    for (let k = 0; k < segundos * 60; k += 1) {
      pagina += (destino - pagina) * (reduzido ? 1 : 1 - Math.exp(-dt * 6));
      agora += dt * 1000;
      saida.push({ agora, direcao: direcao(pagina, agora) });
    }
  }
  return saida;
}

teste('a avançar, cima; a recuar, baixo; ao parar, larga em menos de 1 s', () => {
  const s = simular([[10, 0.5], [11, 3], [10, 3]]);
  const em = (seg) => s[Math.round(seg * 60) - 1].direcao;
  assert.equal(em(0.5), null);
  assert.equal(em(0.6), 'cima');
  assert.equal(em(3.4), null, 'ainda premido muito depois de chegar');
  assert.equal(em(3.6), 'baixo');
  assert.equal(em(6.5), null);
  const largou = s.findIndex((q, i) => i > 30 && q.direcao === null) / 60 - 0.5;
  assert.ok(largou < 1.0, `larga ${largou.toFixed(2)} s depois`);
});

teste('com movimento reduzido (corte), fica premido só SOLTAR ms', () => {
  const s = simular([[10, 0.5], [11, 1]], { reduzido: true });
  const premidos = s.filter((q) => q.direcao === 'cima').length;
  assert.ok(premidos >= 1 && premidos <= Math.ceil((SOLTAR / 1000) * 60) + 1, `${premidos} imagens`);
  assert.ok(MINIMO > 0);
});

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo ok');
process.exitCode = falhas ? 1 : 0;
