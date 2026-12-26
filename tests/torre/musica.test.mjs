// Testes da música do final: node tests/musica.test.mjs

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

globalThis.location ??= { search: '' };
const { ENTRADA, FUNDO, MUSICA_FINAL, volumeDaMusicaEm } = await import('../../public/torre/musica.js');
const { MARCOS, PAGINAS } = await import('../../public/torre/percurso.js');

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

teste('não se ouve antes de sair para a varanda', () => {
  for (let p = 0; p <= ENTRADA; p += 0.05) assert.equal(volumeDaMusicaEm(p), 0, `página ${p.toFixed(2)}`);
  assert.equal(ENTRADA, MARCOS.saida.andar[0]);
});

teste('entra devagar, fica em fundo na galeria e sobe até a frase surgir', () => {
  let antes = 0;
  for (let p = ENTRADA; p <= PAGINAS; p += 0.01) {
    const v = volumeDaMusicaEm(p);
    assert.ok(v >= antes - 1e-12, `nunca baixa a avançar (página ${p.toFixed(2)})`);
    antes = v;
  }
  for (const { nome, inicio, fim } of MARCOS.carrossel.pausas) {
    assert.ok(Math.abs(volumeDaMusicaEm((inicio + fim) / 2) - FUNDO) < 0.01, `em fundo no ${nome}`);
  }
  assert.ok(Math.abs(20 * Math.log10(FUNDO) + 18) < 1e-9, 'fundo a -18 dB');
  assert.ok(volumeDaMusicaEm(MARCOS.carrossel.fim) > FUNDO, 'sobe com os binóculos em baixo');
  for (let p = MARCOS.final.afastado; p <= PAGINAS; p += 0.05) assert.equal(volumeDaMusicaEm(p), 1, `fixa a ${p.toFixed(2)}`);
});

teste('o troço que se repete fica depois da introdução e tem frases inteiras', () => {
  const { inicio, fim } = MUSICA_FINAL.ciclo;
  assert.ok(inicio > 60 && fim > inicio + 30, 'longo o bastante para não cansar');
  const compasso = (4 * 60) / 71.75;
  const compassos = (fim - inicio) / compasso;
  assert.ok(Math.abs(compassos - Math.round(compassos)) < 0.02 && Math.round(compassos) % 4 === 0, `${compassos.toFixed(3)} compassos`);
  assert.ok(existsSync(new URL(`../../public/torre/${MUSICA_FINAL.ficheiro}`, import.meta.url)), 'o ficheiro existe');
});

if (falhas) {
  console.log(`\n${falhas} falha(s)`);
  process.exitCode = 1;
}
