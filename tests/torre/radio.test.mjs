// Testes do rádio: node tests/radio.test.mjs

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

// textos.js lê a língua do endereço, que não existe no Node.
globalThis.location ??= { search: '' };
const { LENTO, criarControloDoRadio, ficheiroDaVoz } = await import('../../public/torre/radio.js');
const { MARCOS, PAGINAS, RADIO, percursoEm } = await import('../../public/torre/percurso.js');
const { DESTINOS } = await import('../../public/torre/saltos.js');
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

const textos = { casamento: /casamento/, filha: /filha/, filho: /filho/ };

teste('cada zona tem o seu ano parado, o seu texto e o olhar na mesa sem mexer', () => {
  // A filha toca em 2015,5: vê-se 2015, depois da Salvada.
  assert.deepEqual(RADIO.map(({ ano }) => Math.floor(ano)), [2014, 2015, 2019]);
  for (const { chave, ano, inicio, fim } of RADIO) {
    assert.ok(fim - inicio >= 0.25, `${chave}: zona curta`);
    const [a, b] = [inicio, fim].map((p) => percursoEm(p / PAGINAS));
    for (const q of [a, b, percursoEm((inicio + fim) / 2 / PAGINAS)]) {
      assert.equal(q.ano, ano, `${chave}: ano ${q.ano}`);
      assert.match(textoDoAno(q.ano), textos[chave]);
      assert.equal(q.elevacao, -36, `${chave}: o olhar não está na mesa`);
      assert.equal(q.pesoOlhar, 1, `${chave}: o rato ainda mexe o olhar`);
      assert.equal(q.comBinoculos, null);
      q.camara.forEach((v, i) => assert.ok(Math.abs(v - a.camara[i]) < 1e-9, `${chave}: a câmara mexe`));
    }
    // Só dentro da zona.
    assert.equal(percursoEm((inicio + fim) / 2 / PAGINAS).radio, chave);
    assert.equal(percursoEm((inicio - 0.02) / PAGINAS).radio === chave, false);
    assert.equal(percursoEm((fim + 0.02) / PAGINAS).radio === chave, false);
  }
});

teste('uma por pausa: 2014 antes da Salvada, 2015 entre a Salvada e Moura, 2019 depois de Moura, e menos de 36 páginas', () => {
  const [salvada, moura] = ['salvada', 'moura'].map((l) => MARCOS.visitas.find(({ lugar }) => lugar === l));
  assert.ok(RADIO[0].inicio >= salvada.mesa.inicio && RADIO[0].fim <= salvada.chegada);
  assert.ok(RADIO[1].inicio >= moura.mesa.inicio && RADIO[1].inicio >= salvada.saida + MARCOS.descerOlhar);
  assert.ok(RADIO[1].fim <= moura.chegada);
  assert.ok(RADIO[2].inicio >= moura.saida + MARCOS.descerOlhar && RADIO[2].fim < MARCOS.saida.olhar[0]);
  assert.ok(PAGINAS < 36, `${PAGINAS}`);
});

teste('os textos seguem casamento, GNR, filha, GNR e UEPS, sem voltar atrás', () => {
  const ordem = [];
  for (let p = RADIO[0].inicio; p <= moura_chegada(); p += 0.01) {
    const chave = Object.keys(textos).find((c) => textos[c].test(textoDoAno(percursoEm(p / PAGINAS).ano))) ?? 'outro';
    if (ordem.at(-1) !== chave) ordem.push(chave);
  }
  assert.deepEqual(ordem, ['casamento', 'outro', 'filha', 'outro']);
  assert.equal(Math.floor(percursoEm(MARCOS.visitas[1].saida / PAGINAS).ano), 2015, 'a Salvada acaba em 2015');
});
function moura_chegada() {
  return MARCOS.visitas.find(({ lugar }) => lugar === 'moura').chegada;
}

teste('nenhum atalho acaba dentro de uma zona', () => {
  for (const { nome, pagina } of DESTINOS) {
    assert.ok(RADIO.every(({ inicio, fim }) => pagina < inicio || pagina > fim), nome);
  }
});

teste('começa parado na zona, não recomeça dentro dela e para ao sair', () => {
  const radio = criarControloDoRadio();
  assert.deepEqual(radio({ zona: null, velocidade: 0, salto: false }), {});
  // A passar depressa, não toca.
  assert.deepEqual(radio({ zona: 'casamento', velocidade: LENTO * 4, salto: false }), {});
  assert.deepEqual(radio({ zona: 'casamento', velocidade: LENTO / 2, salto: false }), { tocar: 'casamento' });
  assert.deepEqual(radio({ zona: 'casamento', velocidade: LENTO / 2, salto: false }), {});
  radio.terminou();
  // Acabou: mexer dentro da zona não recomeça.
  assert.deepEqual(radio({ zona: 'casamento', velocidade: 0, salto: false }), {});
  // Sai e volta: recomeça.
  assert.deepEqual(radio({ zona: null, velocidade: 0, salto: false }), {});
  assert.deepEqual(radio({ zona: 'casamento', velocidade: 0, salto: false }), { tocar: 'casamento' });
  // Passa para a zona seguinte: para uma e começa a outra.
  assert.deepEqual(radio({ zona: 'filha', velocidade: 0, salto: false }), { parar: 'casamento', tocar: 'filha' });
  assert.deepEqual(radio({ zona: null, velocidade: 1, salto: false }), { parar: 'filha' });
});

teste('durante um salto, não toca, e o que estava a tocar para', () => {
  const radio = criarControloDoRadio();
  assert.deepEqual(radio({ zona: 'filho', velocidade: 0, salto: true }), {});
  assert.deepEqual(radio({ zona: 'filho', velocidade: 0, salto: false }), { tocar: 'filho' });
  assert.deepEqual(radio({ zona: 'filho', velocidade: 0, salto: true }), { parar: 'filho' });
});

teste('cada acontecimento tem a gravação nas duas línguas, e o ficheiro existe', () => {
  for (const { chave } of RADIO) {
    for (const lingua of ['pt', 'en']) {
      const ficheiro = ficheiroDaVoz(chave, lingua);
      assert.ok(ficheiro, `${chave} (${lingua}): sem gravação`);
      assert.ok(existsSync(new URL(`../../public/torre/${ficheiro}`, import.meta.url)), `${ficheiro} não existe`);
    }
  }
  assert.equal(ficheiroDaVoz('outro', 'pt'), null);
});

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo ok');
process.exitCode = falhas ? 1 : 0;
