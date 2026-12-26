// Testes do ambiente: node tests/ambiente.test.mjs

import assert from 'node:assert/strict';

globalThis.location ??= { search: '' };
const {
  COM_O_RADIO, TROCA, ambienteEm, cantoDasCigarras, cantoDosGrilos, saltoNaEmenda,
} = await import('../../public/torre/ambiente.js');
const { MARCOS, PAGINAS, percursoEm } = await import('../../public/torre/percurso.js');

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

const em = (pagina) => ambienteEm(percursoEm(pagina / PAGINAS));

teste('grilos até ao 1.º andar, cigarras a partir do 2.º, e a troca nas escadas', () => {
  for (const p of [0, 2, 4.68, 8, TROCA.inicio]) assert.deepEqual(em(p), { grilos: 1, cigarras: 0 }, `página ${p}`);
  for (const p of [TROCA.fim, 13, 15.9, 20.0]) assert.deepEqual(em(p), { grilos: 0, cigarras: 1 }, `página ${p}`);
  let anterior = 0;
  for (let p = TROCA.inicio; p <= TROCA.fim; p += 0.05) {
    const { grilos, cigarras } = em(p);
    assert.ok(cigarras >= anterior - 1e-12, `as cigarras não recuam a ${p.toFixed(2)}`);
    assert.ok(Math.abs(grilos + cigarras - 1) < 1e-12, `a soma fica em 1 a ${p.toFixed(2)}`);
    anterior = cigarras;
  }
});

teste('a troca é nas escadas do 2.º andar (os pés sobem entre as duas páginas)', () => {
  const [a, b] = [TROCA.inicio, TROCA.fim].map((p) => percursoEm(p / PAGINAS).pes[1]);
  assert.ok(b - a > 2, `sobe ${(b - a).toFixed(2)} m`);
});

teste('não há ambiente com os binóculos levantados, na galeria nem no final', () => {
  for (let p = 0; p <= PAGINAS; p += 0.01) {
    const percurso = percursoEm(p / PAGINAS);
    const { grilos, cigarras } = ambienteEm(percurso);
    if ((percurso.comBinoculos?.binoculos ?? 0) >= 0.5 || p >= MARCOS.carrossel.levantado) {
      assert.equal(grilos + cigarras, 0, `página ${p.toFixed(2)}`);
    }
  }
  assert.equal(em(MARCOS.final.inicio).cigarras, 0);
  assert.equal(em(PAGINAS).cigarras, 0);
});

teste('volta a haver cigarras na mesa, entre as cenas', () => {
  for (const { mesa } of MARCOS.visitas) {
    const p = (mesa.inicio + mesa.fim) / 2;
    assert.equal(em(p).cigarras, 1, `mesa em ${p}`);
  }
});

teste('com o rádio, o ambiente baixa cerca de 10 dB', () => {
  assert.ok(Math.abs(20 * Math.log10(COM_O_RADIO) + 10) < 1e-9);
});

for (const [nome, gerar] of [['grilos', cantoDosGrilos], ['cigarras', cantoDasCigarras]]) {
  teste(`${nome}: o buffer repete-se sem emenda, sem valores inválidos e sem saturar`, () => {
    const taxa = 22050;
    const { canais, duracao } = gerar(taxa);
    assert.equal(canais[0].length, Math.round(duracao * taxa));
    for (const canal of canais) {
      let pico = 0;
      let soma = 0;
      for (const v of canal) {
        assert.ok(Number.isFinite(v));
        pico = Math.max(pico, Math.abs(v));
        soma += v * v;
      }
      assert.ok(pico < 0.9, `pico ${pico.toFixed(3)}`);
      assert.ok(Math.sqrt(soma / canal.length) > 0.003, 'tem som');
      // O salto do fim para o início não é maior do que os saltos de dentro.
      assert.ok(saltoNaEmenda(canal) <= 1, `emenda ${saltoNaEmenda(canal).toFixed(3)}`);
    }
  });
}

teste('as cigarras ouvem-se de vez em quando: três cantos curtos, com silêncio pelo meio', () => {
  const taxa = 22050;
  const { canais, duracao } = cantoDasCigarras(taxa);
  const janela = Math.floor(taxa / 4); // 0,25 s
  const comSom = [];
  for (let i = 0; i + janela <= canais[0].length; i += janela) {
    let soma = 0;
    for (let j = i; j < i + janela; j += 1) soma += canais[0][j] ** 2 + canais[1][j] ** 2;
    comSom.push(Math.sqrt(soma / (2 * janela)) > 0.002);
  }
  const fracao = comSom.filter(Boolean).length / comSom.length;
  assert.ok(fracao < 0.5, `cantam ${(100 * fracao).toFixed(0)}% do tempo`);
  let cantos = 0;
  comSom.forEach((v, i) => { if (v && !comSom[i - 1]) cantos += 1; });
  assert.equal(cantos, 3, 'três cantos separados');
  assert.ok(!comSom[0] && !comSom.at(-1), 'o loop começa e acaba em silêncio');
  assert.ok(duracao >= 30, 'loop longo, para não se notar a repetição');
});

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exitCode = 1;
}
