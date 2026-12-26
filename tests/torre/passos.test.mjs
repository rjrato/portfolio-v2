// Testes dos passos: node tests/passos.test.mjs

import assert from 'node:assert/strict';

globalThis.location ??= { search: '' };
const {
  MAXIMO_POR_SEGUNDO, PASSADA, chaoEm, criarControloDosPassos, passoEm, subidaNoVao,
} = await import('../../public/torre/passos.js');
const { MARCOS, PAGINAS, RADIO, percursoEm } = await import('../../public/torre/percurso.js');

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

const em = (pagina) => percursoEm(pagina / PAGINAS);
const passos = (a, b, d = 0.002) => {
  let n = 0;
  let antes = passoEm(em(a));
  for (let p = a + d; p <= b; p += d) {
    const agora = passoEm(em(p));
    n += Math.abs(agora - antes);
    antes = agora;
  }
  return n;
};

teste('na abertura, cada passo é um fotograma da criança (sprites.js usa a mesma passada)', () => {
  assert.equal(PASSADA.abertura, 0.32);
  for (const p of [1, 2, 3, 6, 9, 13]) {
    const percurso = em(p);
    assert.equal(passoEm(percurso), Math.floor(percurso.distancia / 0.32), `página ${p}`);
  }
});

teste('há passos a andar: caminho, escadas, varanda e cúpula', () => {
  assert.ok(passos(0.52, 3.38) > 20, `caminho: ${passos(0.52, 3.38)}`);
  assert.ok(passos(4.68, 6.3) >= 14, `1.º vão: ${passos(4.68, 6.3)}`);
  assert.ok(passos(10.1, 11.9) >= 14, `2.º vão: ${passos(10.1, 11.9)}`);
  assert.ok(passos(11.9, 15.9) > 10, `varanda: ${passos(11.9, 15.9)}`);
  const moura = MARCOS.visitas.find((v) => v.lugar === 'moura');
  assert.ok(passos(moura.chegada, moura.saida + 1) >= 1, 'para o lado oeste da mesa e de volta');
  assert.ok(passos(MARCOS.saida.andar[0], MARCOS.saida.andar[1]) >= 3, 'saída para a varanda');
});

teste('nas pausas não há passos: família, rádio, galeria e final', () => {
  assert.equal(passos(3.4, 4.68), 0, 'família');
  for (const { chave, inicio, fim } of RADIO) assert.equal(passos(inicio, fim), 0, chave);
  assert.equal(passos(MARCOS.saida.andar[1], PAGINAS), 0, 'varanda até ao fim');
});

teste('o número do passo é contínuo na entrada da cúpula', () => {
  const e = MARCOS.entradaCupula;
  assert.equal(passoEm(em(e - 0.001)), passoEm(em(e + 0.001)));
});

teste('chão: terra, degraus e patamar (também no 2.º andar)', () => {
  assert.equal(chaoEm(em(1)), 'terra');
  assert.equal(chaoEm(em(5.5)), 'degrau');
  assert.equal(chaoEm(em(8.5)), 'patamar');
  assert.equal(chaoEm(em(11)), 'degrau');
  assert.equal(chaoEm(em(13)), 'patamar');
  assert.equal(chaoEm(em(20)), 'patamar');
});

teste('nas escadas, a subida vai de 0 a 1 em cada vão e cresce com a altura', () => {
  for (const [a, b] of [[4.68, 6.3], [10.1, 11.9]]) {
    let antes = -1;
    for (let p = a; p <= b; p += 0.01) {
      const percurso = em(p);
      if (chaoEm(percurso) !== 'degrau') continue;
      const s = subidaNoVao(percurso);
      assert.ok(s >= antes && s >= 0 && s <= 1, `página ${p.toFixed(2)}: ${s}`);
      antes = s;
    }
    assert.ok(antes > 0.95, `chega ao topo: ${antes}`);
  }
  assert.equal(subidaNoVao(em(8.5)), 0);
});

teste(`no máximo ${MAXIMO_POR_SEGUNDO} passos por segundo, e nenhum em saltos`, () => {
  const controlo = criarControloDosPassos();
  let tocados = 0;
  // Scroll muito rápido no caminho, a 60 Hz, durante 1,2 s: cerca de 18
  // passadas por segundo, sem sair do caminho.
  let passadas = 0;
  for (let i = 0; i <= 72; i += 1) {
    const p = 0.6 + i * 0.03;
    if (i > 0) passadas += Math.abs(passoEm(em(p)) - passoEm(em(p - 0.03)));
    if (controlo({ percurso: em(p), agora: i / 60, salto: false })) tocados += 1;
  }
  assert.ok(passadas > 1.2 * 15, `o teste passa ${passadas} passadas`);
  assert.ok(tocados <= 1.2 * MAXIMO_POR_SEGUNDO + 1, `${tocados} passos em 1,2 s`);
  assert.ok(tocados >= 1.2 * MAXIMO_POR_SEGUNDO - 3, `${tocados} passos em 1,2 s`);

  const outro = criarControloDosPassos();
  outro({ percurso: em(1), agora: 0, salto: false });
  assert.equal(outro({ percurso: em(1.2), agora: 1, salto: true }), null, 'salto dos atalhos');
  assert.equal(outro({ percurso: em(9), agora: 2, salto: false }), null, 'a página mudou de repente');
});

teste('a recuar também há passos (a descer), e a criança pisa mais leve', () => {
  const controlo = criarControloDosPassos();
  controlo({ percurso: em(2.0), agora: 0, salto: false });
  let passo = null;
  for (let p = 2.0, s = 0; !passo; p -= 0.01, s += 0.5) passo = controlo({ percurso: em(p), agora: s, salto: false });
  assert.equal(passo.descer, true);
  assert.equal(passo.chao, 'terra');
  assert.ok(passo.forca < 0.7, `criança: ${passo.forca}`);
  const adulto = criarControloDosPassos();
  adulto({ percurso: em(MARCOS.saida.andar[0] + 0.3), agora: 0, salto: false });
  let outro = null;
  for (let p = MARCOS.saida.andar[0] + 0.3, s = 0; !outro && p < PAGINAS; p += 0.01, s += 0.5) {
    outro = adulto({ percurso: em(p), agora: s, salto: false });
  }
  assert.equal(outro.forca, 1);
  assert.equal(outro.chao, 'patamar');
});

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exitCode = 1;
}
