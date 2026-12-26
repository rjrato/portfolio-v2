// Testes dos atalhos (saltos.js): node tests/saltos.test.mjs

import assert from 'node:assert/strict';
import { MARCOS, PAGINAS, percursoEm } from '../../public/torre/percurso.js';
import { DESTINOS, DURACAO_MAXIMA, planearSalto, saltoEm } from '../../public/torre/saltos.js';

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

const ORIGENS = Array.from({ length: Math.floor(PAGINAS / 0.1) + 1 }, (_, i) => i * 0.1);
const em = (pagina) => percursoEm(pagina / PAGINAS);
const mod360 = (a) => ((a % 360) + 360) % 360;

teste('há sete destinos, pela ordem das teclas, e cada um tem os binóculos levantados', () => {
  assert.deepEqual(DESTINOS.map((d) => d.nome), ['ba11', 'salvada', 'moura', 'portefolio', 'eatease', 'greenlink', 'agente']);
  for (const d of DESTINOS) {
    const p = em(d.pagina);
    assert.ok(p.pelosBinoculos && p.comBinoculos.lugar === d.nome, d.nome);
    assert.ok(p.comBinoculos.aproximar > 0.99, `${d.nome}: aproximar ${p.comBinoculos.aproximar}`);
  }
});

teste('de qualquer página, o salto acaba no destino e não passa dos 3 segundos', () => {
  for (const p of ORIGENS) {
    for (const d of DESTINOS) {
      const plano = planearSalto(p, d);
      assert.ok(plano.duracao <= DURACAO_MAXIMA + 1e-9, `${p} -> ${d.nome}: ${plano.duracao.toFixed(2)} s`);
      const fim = saltoEm(plano, plano.duracao + 0.01);
      assert.ok(fim.acabou && Math.abs(fim.pagina - d.pagina) < 1e-9, `${p} -> ${d.nome}: ${fim.pagina}`);
      assert.equal(fim.preto, 0);
    }
  }
});

teste('nos cortes escondidos, a câmara, o olhar e a era são iguais dos dois lados', () => {
  let cortes = 0;
  for (const p of ORIGENS) {
    for (const d of DESTINOS) {
      const { trechos } = planearSalto(p, d);
      trechos.forEach((t, i) => {
        if (t.corte !== 'escondido') return;
        cortes += 1;
        const antes = i > 0 ? trechos[i - 1].ate : p;
        const [a, b] = [em(antes), em(trechos[i + 1].de)];
        a.camara.forEach((v, k) => assert.ok(Math.abs(v - b.camara[k]) < 1e-6, `${p} -> ${d.nome}: câmara`));
        assert.ok(Math.abs(mod360(a.azimute) - mod360(b.azimute)) < 1e-6, `${p} -> ${d.nome}: azimute`);
        assert.ok(Math.abs(a.elevacao - b.elevacao) < 1e-6, `${p} -> ${d.nome}: elevação`);
        assert.ok(Math.abs(a.era - b.era) < 0.1, `${p} -> ${d.nome}: era ${a.era.toFixed(2)} e ${b.era.toFixed(2)}`);
        // Com tolerância: p / PAGINAS * PAGINAS pode dar uma página um pouco abaixo da pedida.
        assert.ok(a.pesoOlhar > 1 - 1e-6 && b.pesoOlhar > 1 - 1e-6, `${p} -> ${d.nome}: o olhar não está preso à mesa`);
      });
    }
  }
  assert.ok(cortes > 50, `${cortes} cortes escondidos`);
});

teste('o sol não salta no corte escondido: a hora começa na de origem e acaba na do destino', () => {
  for (const p of ORIGENS) {
    for (const d of DESTINOS.filter((x) => x.grupo === 'carreira')) {
      const plano = planearSalto(p, d);
      const corte = plano.trechos.findIndex((t) => t.corte === 'escondido');
      if (corte < 0) continue;
      const seguinte = plano.trechos[corte + 1];
      const antes = plano.trechos[corte].anoAntes;
      const logo = saltoEm(plano, seguinte.inicio + 1e-6);
      assert.ok(Math.abs(logo.anoDoSol - antes) < 0.01, `${p} -> ${d.nome}: ${logo.anoDoSol} e ${antes}`);
      // No fim da pausa na mesa, já é o ano verdadeiro, e depois deixa de ser forçado.
      const { mesa } = MARCOS.visitas.find((v) => v.lugar === d.nome);
      for (let s = seguinte.inicio; s <= seguinte.inicio + seguinte.duracao; s += 0.01) {
        const r = saltoEm(plano, s);
        if (r.pagina >= mesa.fim) assert.ok(Math.abs(r.anoDoSol - em(r.pagina).ano) < 1e-6, `${p} -> ${d.nome}: ${r.pagina}`);
      }
    }
  }
});

teste('a agulha forçada começa onde estava e acaba no rumo do destino', () => {
  for (const p of ORIGENS) {
    for (const d of DESTINOS.filter((x) => x.grupo === 'carreira')) {
      const plano = planearSalto(p, d);
      const corte = plano.trechos.findIndex((t) => t.corte === 'escondido');
      if (corte < 0) continue;
      const seguinte = plano.trechos[corte + 1];
      const logo = saltoEm(plano, seguinte.inicio + 1e-6);
      assert.ok(Math.abs(logo.agulha - plano.trechos[corte].agulhaAntes) < 0.5, `${p} -> ${d.nome}: começa em ${logo.agulha}`);
      const fim = saltoEm(plano, seguinte.inicio + seguinte.duracao - 1e-6);
      assert.ok(Math.abs(fim.agulha - em(d.pagina).agulha) < 0.5, `${p} -> ${d.nome}: acaba em ${fim.agulha}`);
    }
  }
});

teste('não se passa por outras ocorrências com os binóculos levantados', () => {
  for (const p of ORIGENS) {
    const origem = em(p).comBinoculos?.lugar;
    for (const d of DESTINOS) {
      const plano = planearSalto(p, d);
      for (let s = 0; s <= plano.duracao; s += 0.02) {
        const { pagina } = saltoEm(plano, s);
        for (const v of em(pagina).visitas) {
          if (v.binoculos <= 0 || v.carrossel) continue;
          assert.ok(v.lugar === origem || v.lugar === d.nome, `${p} -> ${d.nome}: passa por ${v.lugar} na página ${pagina.toFixed(2)}`);
        }
      }
    }
  }
});

teste('entre dois projetos, os binóculos ficam levantados', () => {
  const projetos = DESTINOS.filter((d) => d.grupo === 'projetos');
  for (const a of projetos) {
    for (const b of projetos) {
      const plano = planearSalto(a.pagina, b);
      for (let s = 0; s <= plano.duracao; s += 0.02) {
        const { pagina, preto } = saltoEm(plano, s);
        assert.equal(preto, 0);
        assert.ok(em(pagina).pelosBinoculos, `${a.nome} -> ${b.nome}: ${pagina.toFixed(2)}`);
      }
    }
  }
});

teste('entre ocorrências, os binóculos baixam e voltam a subir', () => {
  const carreira = DESTINOS.filter((d) => d.grupo === 'carreira');
  for (const a of carreira) {
    for (const b of carreira) {
      if (a === b) continue;
      const plano = planearSalto(a.pagina, b);
      let baixou = false;
      for (let s = 0; s <= plano.duracao; s += 0.02) {
        if (!em(saltoEm(plano, s).pagina).comBinoculos) baixou = true;
      }
      assert.ok(baixou, `${a.nome} -> ${b.nome}`);
    }
  }
});

teste('da abertura, há um negro, e na cúpula já se está virado para o rumo', () => {
  for (const d of DESTINOS) {
    const plano = planearSalto(1, d);
    assert.equal(plano.trechos[0].corte, 'negro', d.nome);
    const depois = em(plano.trechos[1].de);
    assert.ok(d.grupo === 'carreira' ? depois.naCupula : !depois.naCupula || depois.pagina >= MARCOS.carrossel.inicio, d.nome);
  }
});
