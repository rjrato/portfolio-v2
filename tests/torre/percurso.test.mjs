// Testes do percurso e do ciclo dos binóculos: node tests/percurso.test.mjs
// Não precisam de browser. As imagens verificam-se à parte.

import assert from 'node:assert/strict';
import {
  CAMPO, CORPO, INICIO_NEVOA, calcularLentes, campoOlhoNu, fichaAoLado, gestoDosBinoculos, nevoaDosBinoculos,
} from '../../public/torre/binoculos.js';
import { CENAS, RUMOS } from '../../public/torre/lugares.js';
import {
  CUPULA, MEDIDAS, MESA, POSTO, POSTO_OESTE, VARANDA, pontoDaMesa,
} from '../../public/torre/medidas.js';
import {
  AMOSTRAS_MAX, BRILHO, CARROSSEL, FINAL, MARCOS, PAGINAS, percursoEm,
} from '../../public/torre/percurso.js';
import { direcaoSol, formatarHora, horaDoAno, posicaoSol } from '../../public/torre/sol.js';
import { suavizar } from '../../public/torre/util.js';

// textos.js lê a língua do endereço, que não existe no Node.
globalThis.location ??= { search: '' };
const { textoDoAno } = await import('../../public/torre/textos.js');

const RAD = Math.PI / 180;
const N = 40000;
const quadros = Array.from({ length: N + 1 }, (_, i) => percursoEm(i / N));
const ENTRADA = 15.9;
const MOURA = MARCOS.visitas.find(({ lugar }) => lugar === 'moura');
const FIM_MOURA = MOURA.saida;

function teste(nome, funcao) {
  try {
    funcao();
    console.log(`ok    ${nome}`);
  } catch (erro) {
    process.exitCode = 1;
    console.log(`FALHA ${nome}\n      ${erro.message}`);
  }
}

// Parte do retângulo do fumo que fica dentro do ecrã (0 a 1), sem contar com
// os objetos à frente. rx e ry são a posição do rato, de -1 a 1.
function fumoNoEcra(q, lugar, proporcao, rx, ry) {
  const liberdade = 1 - q.pesoOlhar * 0.85;
  const az = (q.azimute + rx * 20 * liberdade) * RAD;
  const el = (q.elevacao - ry * 10 * liberdade) * RAD;
  const rumo = RUMOS[lugar] * RAD;
  const cena = CENAS[lugar];
  const tan = Math.tan((CAMPO / 2) * RAD);
  const passos = 40;
  let dentro = 0;
  for (let i = 0; i <= passos; i += 1) {
    for (let j = 0; j <= passos; j += 1) {
      const lado = -15 + (30 * i) / passos;
      const x = cena.x + Math.cos(rumo) * lado + Math.sin(rumo) * 9 - q.camara[0];
      const y = cena.y - 0.5 + (34 * j) / passos - q.camara[1];
      const z = cena.z + Math.sin(rumo) * lado - Math.cos(rumo) * 9 - q.camara[2];
      const direita = x * Math.cos(az) + z * Math.sin(az);
      const frente = x * Math.sin(az) - z * Math.cos(az);
      const fundo = frente * Math.cos(el) + y * Math.sin(el);
      const cima = y * Math.cos(el) - frente * Math.sin(el);
      if (fundo > 0 && Math.abs(cima) <= fundo * tan && Math.abs(direita) <= fundo * tan * proporcao) dentro += 1;
    }
  }
  return dentro / (passos + 1) ** 2;
}

teste('valores válidos, e o ano nunca recua', () => {
  let anterior = -Infinity;
  for (const q of quadros) {
    const valores = [q.ano, q.era, q.azimute, q.elevacao, q.agulha, q.pesoOlhar, ...q.camara];
    assert.ok(valores.every(Number.isFinite), `página ${q.pagina}`);
    assert.ok(q.ano >= anterior - 1e-9, `o ano recua na página ${q.pagina}`);
    anterior = q.ano;
  }
});

teste('a câmara só salta nas seis trocas dos binóculos junto à janela', () => {
  const saltos = quadros.slice(1).filter((q, i) =>
    Math.hypot(...q.camara.map((v, k) => v - quadros[i].camara[k])) > 0.1);
  assert.equal(saltos.length, 6);
  for (const q of saltos) assert.ok(Math.abs(q.comBinoculos.binoculos - 0.5) < 0.02);
});

teste('até Grândola, a agulha só roda com o olhar parado na mesa', () => {
  const [x, z] = pontoDaMesa(0, 0);
  const mesa = Math.atan2(x - POSTO[0], POSTO[1] - z) / RAD - 720;
  let aRodar = 0;
  quadros.slice(1).forEach((q, i) => {
    const antes = quadros[i];
    if (q.pagina < ENTRADA || q.pagina > CARROSSEL.inicio || Math.abs(q.agulha - antes.agulha) < 1e-9) return;
    aRodar += 1;
    for (const p of [antes, q]) {
      assert.ok(Math.abs(p.azimute - mesa) < 0.01 && Math.abs(p.elevacao + 36) < 0.01,
        `página ${p.pagina.toFixed(3)}: azimute ${p.azimute.toFixed(1)}, elevação ${p.elevacao.toFixed(1)}`);
    }
  });
  assert.ok(aRodar > 100, 'a agulha nunca rodou');
});

teste('a cena só existe com os binóculos apontados a esse local', () => {
  for (const q of quadros) {
    for (const v of q.visitas) {
      assert.equal(v.cena, q.pelosBinoculos && q.comBinoculos.lugar === v.lugar, `${v.lugar}, ${q.pagina}`);
    }
  }
});

teste('nunca há dois fumos, e pelos binóculos só se vê o de Moura', () => {
  for (const q of quadros) {
    const comFumo = q.visitas.filter((v) => v.fumo).map((v) => v.lugar);
    assert.ok(comFumo.length <= 1, `${comFumo} na página ${q.pagina}`);
    if (q.pelosBinoculos) {
      assert.deepEqual(comFumo, q.comBinoculos.lugar === 'moura' ? ['moura'] : []);
    } else if (q.comBinoculos) {
      assert.deepEqual(comFumo, q.comBinoculos.carrossel ? [] : [q.comBinoculos.lugar]);
    }
  }
});

teste('o fumo só muda fora da vista, ou na troca tapada dos binóculos', () => {
  const mudancas = [];
  quadros.slice(1).forEach((q, i) => {
    const antes = quadros[i];
    q.visitas.forEach((v, k) => {
      if (v.fumo === antes.visitas[k].fumo || q.pelosBinoculos !== antes.pelosBinoculos) return;
      mudancas.push(`${v.lugar} ${q.pagina.toFixed(2)}`);
      for (const p of [antes, q]) {
        for (const proporcao of [1.35, 1.78, 2.4]) {
          for (const rx of [-1, 0, 1]) {
            for (const ry of [-1, 0, 1]) {
              const parte = fumoNoEcra(p, v.lugar, proporcao, rx, ry);
              assert.equal(parte, 0, `${v.lugar}, página ${p.pagina.toFixed(2)}, ${proporcao}:1, rato ${rx} ${ry}: ${parte}`);
            }
          }
        }
      }
    });
  });
  assert.equal(mudancas.length, 6, mudancas.join(', '));
});

teste('o cálculo deteta o fumo quando se olha para ele', () => {
  const emFrente = percursoEm(17.35 / PAGINAS);
  assert.ok(fumoNoEcra(emFrente, 'ba11', 1.78, 0, 0) > 0.5);
});

// --- Gesto dos binóculos ---
const visitaDe = (q) => (q.comBinoculos?.carrossel ? 'carrossel' : q.comBinoculos?.lugar);
const naTroca = (q) => q.comBinoculos?.binoculos ?? 0;

teste('antes da troca não há lentes, e depois não há gesto', () => {
  for (const q of quadros) {
    const gesto = gestoDosBinoculos(q.comBinoculos);
    const lentes = calcularLentes(q.comBinoculos, 1280, 640);
    assert.equal(gesto !== null, q.comBinoculos !== null && !q.pelosBinoculos);
    assert.equal(lentes !== null, q.pelosBinoculos);
  }
});

teste('o gesto começa fora do ecrã e acaba a tapá-lo todo', () => {
  const inicio = gestoDosBinoculos({ binoculos: 1e-4 });
  const tan = Math.tan((CAMPO / 2) * RAD);
  // Topo do modelo com margem, incluindo a mão e a inclinação.
  assert.ok((inicio.y + 0.07) / -inicio.z < -tan, 'os binóculos já se veem no início');
  const fim = gestoDosBinoculos({ binoculos: 0.4999 });
  const meiaAltura = -fim.z * tan;
  assert.ok(meiaAltura < CORPO.meiaAltura - 0.002, `altura ${meiaAltura}`);
  for (const proporcao of [0.46, 1.35, 1.78, 2.4]) {
    assert.ok(meiaAltura * proporcao < CORPO.meiaLargura - 0.01, `largura em ${proporcao}:1`);
  }
  assert.ok(Math.abs(fim.x) < 1e-6 && Math.abs(fim.y) < 1e-6 && Math.abs(fim.inclinacao) < 1e-6);
  assert.ok(fim.luz < 0.01, 'ainda se distingue a cor dos binóculos na troca');
});

teste('o ecrã fica todo tapado em menos de 0,03 páginas em cada troca', () => {
  for (const lugar of ['ba11', 'salvada', 'moura', 'carrossel']) {
    const visita = quadros.filter((q) => visitaDe(q) === lugar);
    const meio = (visita[0].pagina + visita.at(-1).pagina) / 2;
    for (const lado of [(p) => p < meio, (p) => p >= meio]) {
      // Sem imagem: já não se vê nada à volta do corpo, ou o círculo tem menos de 1 px.
      const tapados = visita.filter((q) => lado(q.pagina)
        && naTroca(q) > 0.3 && naTroca(q) < 0.7
        && (q.pelosBinoculos
          ? calcularLentes(q.comBinoculos, 1280, 640).raio < 1
          : gestoDosBinoculos(q.comBinoculos).tapado));
      assert.ok(tapados.length > 1, 'o ecrã nunca fica todo tapado');
      const duracao = tapados.at(-1).pagina - tapados[0].pagina;
      assert.ok(duracao <= 0.03, `${lugar}: ${duracao.toFixed(4)} páginas`);
    }
  }
});

teste('a subida e a descida duram pelo menos 0,35 páginas cada', () => {
  for (const lugar of ['ba11', 'salvada', 'moura', 'carrossel']) {
    const comGesto = quadros.filter((q) => visitaDe(q) === lugar && !q.pelosBinoculos);
    const pelos = quadros.find((q) => q.pelosBinoculos && visitaDe(q) === lugar).pagina;
    const subida = comGesto.filter((q) => q.pagina < pelos);
    const descida = comGesto.filter((q) => q.pagina > pelos);
    assert.ok(subida.at(-1).pagina - subida[0].pagina >= 0.35);
    assert.ok(descida.at(-1).pagina - descida[0].pagina >= 0.35);
  }
});

// --- O que os pilares tapam ---
// Pilares e montantes das janelas em planta: [azimute, raio, largura, fundo],
// com as medidas de torre.js. As travessas não contam.
const BARRAS = Array.from({ length: 8 }, (_, k) => [
  [22.5 + 45 * k, CUPULA.APOTEMA / Math.cos(Math.PI / 8) - 0.07, 0.2, 0.12],
  [45 * k, CUPULA.APOTEMA - 0.05, 0.05, 0.04],
]).flat();

function tapado([ex, , ez], px, pz) {
  return BARRAS.some(([az, raio, largura, fundo]) => {
    const s = Math.sin(az * RAD);
    const c = -Math.cos(az * RAD);
    const local = (x, z) => [(x - s * raio) * -c + (z - c * raio) * s, (x - s * raio) * s + (z - c * raio) * c];
    const a = local(ex, ez);
    const b = local(px, pz);
    let entra = 0;
    let sai = 1;
    for (const [i, meia] of [[0, largura / 2], [1, fundo / 2]]) {
      const d = b[i] - a[i];
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(a[i]) > meia) return false;
      } else {
        const t0 = (-meia - a[i]) / d;
        const t1 = (meia - a[i]) / d;
        entra = Math.max(entra, Math.min(t0, t1));
        sai = Math.min(sai, Math.max(t0, t1));
      }
    }
    return entra < sai;
  });
}

// Parte do fumo que se vê da câmara, pesada pela forma da coluna (material.js).
function fumoVisivel(q, lugar) {
  const cena = CENAS[lugar];
  const rumo = RUMOS[lugar] * RAD;
  let total = 0;
  let visto = 0;
  for (let j = 0; j <= 12; j += 1) {
    const y = j / 12;
    const largura = 0.06 + 0.46 * y ** 0.8;
    const alto = (1 - suavizar(0.55, 1, y)) * (1 - 0.5 * y);
    for (let i = 0; i <= 60; i += 1) {
      const x = -1 + (2 * i) / 60;
      const lado = (x - 0.3 * y * y) / largura;
      const peso = Math.exp(-1.6 * lado * lado) * alto * (1 - suavizar(0.85, 1, Math.abs(x)));
      total += peso;
      const px = cena.x + Math.cos(rumo) * 15 * x + Math.sin(rumo) * 9;
      const pz = cena.z + Math.sin(rumo) * 15 * x - Math.cos(rumo) * 9;
      if (!tapado(q.camara, px, pz)) visto += peso;
    }
  }
  return visto / total;
}

// Distância dos pés ao tampo da mesa, em planta.
function distanciaAoTampo([x, , z]) {
  const [ox, oz] = pontoDaMesa(0, 0);
  const eixo = (ponto) => [ponto[0] - ox, ponto[1] - oz];
  const [l, f] = [eixo(pontoDaMesa(1, 0)), eixo(pontoDaMesa(0, 1))];
  const [u, v] = [l, f].map((e) => (x - ox) * e[0] + (z - oz) * e[1]);
  return Math.hypot(Math.max(0, Math.abs(u) - MESA.largura / 2), Math.max(0, Math.abs(v) - MESA.fundo / 2));
}

teste('com o olhar no horizonte, vê-se pelo menos 95% do fumo nos três locais', () => {
  for (const { lugar, chegada } of MARCOS.visitas) {
    // Antes de levantar os binóculos e depois de os baixar.
    for (const p of [0.4, 0.5, 0.6, 2.75, 2.8]) {
      const parte = fumoVisivel(percursoEm((chegada + p) / PAGINAS), lugar);
      assert.ok(parte >= 0.95, `${lugar}, página ${(chegada + p).toFixed(2)}: ${(parte * 100).toFixed(0)}%`);
    }
  }
});

teste('o cálculo deteta o pilar que tapava Moura no posto', () => {
  assert.ok(fumoVisivel({ camara: [POSTO[0], 0, POSTO[1]] }, 'moura') < 0.1);
});

const INICIO_SAIDA = MARCOS.saida.andar[0]; // começa-se a andar para a varanda

teste('até à saída, fica-se no posto, exceto em Moura, que se vê da lateral oeste, sem tocar na mesa nem na parede', () => {
  const [mx, mz] = POSTO_OESTE;
  for (const q of quadros) {
    if (q.pagina < ENTRADA || q.pagina > INICIO_SAIDA) continue;
    const [x, , z] = q.pes;
    if (q.pagina <= MOURA.chegada || q.pagina >= FIM_MOURA + 0.4) assert.ok(Math.hypot(x - POSTO[0], z - POSTO[1]) < 1e-9, `página ${q.pagina}`);
    if (q.pagina >= MOURA.chegada + 0.4 && q.pagina <= FIM_MOURA) {
      assert.ok(Math.hypot(x - mx, z - mz) < 1e-9, `página ${q.pagina}`);
    }
    const parede = Math.min(...Array.from({ length: 8 }, (_, k) =>
      CUPULA.APOTEMA - x * Math.sin(45 * k * RAD) + z * Math.cos(45 * k * RAD)));
    assert.ok(distanciaAoTampo(q.pes) > 0.25, `mesa, página ${q.pagina}: ${distanciaAoTampo(q.pes).toFixed(2)} m`);
    assert.ok(parede > 0.4, `parede, página ${q.pagina}: ${parede.toFixed(2)} m`);
  }
});

// --- Zoom, névoa e datas ---
teste('a primeira imagem pelos binóculos já está ampliada, e o zoom só aproxima', () => {
  for (const [l, a] of [[1280, 640], [1718, 1276], [1200, 500], [390, 844], [360, 640]]) {
    const aOlhoNu = a / 2 / Math.tan((campoOlhoNu(l / a) / 2) * RAD); // píxeis por radiano, ao centro
    let anterior = 0;
    for (const zoom of [0, 0.25, 0.5, 0.75, 1]) {
      const { campo, raioFinal } = calcularLentes({ binoculos: 1, zoom }, l, a);
      const ampliacao = raioFinal / Math.tan((campo / 2) * RAD) / aOlhoNu;
      assert.ok(ampliacao >= 1.5, `${l} × ${a}, zoom ${zoom}: ${ampliacao.toFixed(2)}×`);
      assert.ok(ampliacao > anterior, `${l} × ${a}: o zoom recua`);
      anterior = ampliacao;
    }
  }
});

teste('num ecrã ao alto, o campo abre, mas volta aos 50 graus antes da troca', () => {
  assert.equal(CAMPO, 50);
  for (const proporcao of [1, 1.78, 2.4]) assert.ok(Math.abs(campoOlhoNu(proporcao) - 50) < 1e-9);
  assert.ok(campoOlhoNu(0.46) > 75 && campoOlhoNu(0.46) <= 80 + 1e-9);
  assert.ok(Math.abs(campoOlhoNu(0.46, 0.49) - 50) < 1e-9);
  // Com o campo aberto, os binóculos continuam a entrar por baixo do ecrã.
  const inicio = gestoDosBinoculos({ binoculos: 1e-4 });
  assert.ok((inicio.y + 0.07) / -inicio.z < -Math.tan((campoOlhoNu(0.46) / 2) * RAD));
});

teste('com a ficha por baixo, os círculos ficam ao centro do espaço livre', () => {
  for (const [l, a] of [[320, 568], [375, 667], [412, 915]]) {
    assert.equal(fichaAoLado(l, a), false);
    for (const livre of [a - 140, a * 0.6, a * 0.4]) {
      const { centroX, centroY, raioFinal, separacao } = calcularLentes({ binoculos: 1, zoom: 0 }, l, a, livre);
      assert.ok(Math.abs(centroY - livre / 2) < 1e-9, 'não está ao centro');
      assert.ok(centroY - raioFinal >= 0 && centroY + raioFinal <= livre, 'toca nas caixas');
      assert.ok(centroX - separacao - raioFinal >= 0, 'sai do ecrã');
    }
  }
  assert.equal(fichaAoLado(740, 360), true);
});

teste('a névoa esconde os edifícios no início e desaparece antes do fim do zoom', () => {
  const visivel = (zoom) => Math.exp(
    -nevoaDosBinoculos({ binoculos: 1, zoom }) * (112 - INICIO_NEVOA)
  );
  assert.ok(visivel(0) < 0.06, `início: ${visivel(0)}`);
  assert.equal(nevoaDosBinoculos({ binoculos: 1, zoom: 0.9 }), 0);
  for (let z = 0.05; z <= 1; z += 0.05) assert.ok(visivel(z) >= visivel(z - 0.05));
  // A olho nu não há névoa, nem durante o gesto.
  assert.equal(nevoaDosBinoculos(null), 0);
  assert.equal(nevoaDosBinoculos({ binoculos: 0.49, zoom: 0 }), 0);
});

teste('entra-se em 2006, e com os binóculos na BA11 já é 2007 ou depois', () => {
  const entrada = percursoEm(ENTRADA / PAGINAS);
  assert.ok(Math.abs(entrada.ano - 2006) < 1e-6);
  assert.equal(formatarHora(horaDoAno(entrada.ano)), '10h14');
  for (const q of quadros) {
    if (q.comBinoculos?.lugar === 'ba11') assert.ok(q.ano >= 2007.4, `página ${q.pagina}: ${q.ano}`);
  }
  assert.notEqual(textoDoAno(2006), textoDoAno(2007.5));
  assert.match(textoDoAno(2006.5), /recruta/);
  assert.match(textoDoAno(2007.5), /operador informático/);
});

teste('a data de 2007 não altera o ano antes de entrar na cúpula', () => {
  // De 1999 (13,2) a 2006 (15,9), com inclinação zero nos dois extremos.
  const meio = percursoEm((13.2 + 15.9) / 2 / PAGINAS).ano;
  assert.ok(Math.abs(meio - 2002.5) < 1e-6, `a meio: ${meio}`);
});

teste('em 1999 não há olhar forçado nem paragem: sobe-se e segue-se pela varanda', () => {
  // O movimento é fluido do 1.º andar até à porta. A única pausa é a de 14,4,
  // onde se vê a porta.
  const troco = quadros.filter((q) => q.pagina >= 11.9 && q.pagina <= 13.3);
  assert.ok(troco.every((q) => q.pesoOlhar === 0), 'ainda há um olhar forçado');
  for (let p = 10.2; p < 14.0; p += 0.05) { // depois, trava para a pausa da porta
    const [a, b] = [p, p + 0.05].map((x) => percursoEm(x / PAGINAS).distancia);
    assert.ok((b - a) / 0.05 > 0.5, `página ${p.toFixed(2)}: quase parado (${((b - a) / 0.05).toFixed(2)} m/página)`);
  }
  // No topo, o olhar desce um pouco (perspetiva).
  assert.ok(percursoEm(12.4 / PAGINAS).elevacao <= -8);
  // Na varanda, roda sempre para a esquerda até à porta: passa por Grândola e,
  // enquanto se anda para oeste, olha para onde se anda (a menos de 25 graus).
  let passouGrandola = false;
  for (let p = 11.95; p < 14.7; p += 0.05) {
    const [a, b] = [p - 0.05, p].map((x) => percursoEm(x / PAGINAS));
    assert.ok(b.azimute < a.azimute - 0.1, `página ${p.toFixed(2)}: o olhar parou de rodar`);
    if (b.azimute <= RUMOS.grandola - 360) passouGrandola = true;
    if (p >= 12.8 && p <= 13.9) {
      const c = percursoEm((p + 0.01) / PAGINAS);
      const anda = Math.atan2(c.pes[0] - b.pes[0], -(c.pes[2] - b.pes[2])) / RAD;
      const diferenca = ((((b.azimute - anda) % 360) + 540) % 360) - 180;
      assert.ok(Math.abs(diferenca) < 25, `página ${p.toFixed(2)}: olha ${diferenca.toFixed(0)} graus ao lado do caminho`);
    }
  }
  assert.ok(passouGrandola);
  assert.equal(percursoEm(14.7 / PAGINAS).azimute, -585); // virado para dentro, à porta
});

// --- Galeria dos projetos ---
const noCarrossel = quadros.filter((q) => q.pelosBinoculos && q.comBinoculos.carrossel);

teste('a galeria e o percurso respeitam os limites de scroll', () => {
  const { inicio, fim, pausas } = CARROSSEL;
  assert.ok(fim - inicio <= 3.5, `total: ${(fim - inicio).toFixed(2)}`);
  pausas.slice(1).forEach((p, i) => assert.ok(p.inicio - pausas[i].inicio <= 0.6));
  // A cena final tem no máximo 3 páginas, e o total fica abaixo de 36.
  const final = MARCOS.final;
  assert.ok(PAGINAS - final.inicio <= 3 + 1e-9, `${PAGINAS - final.inicio}`);
  assert.ok(PAGINAS < 36, `${PAGINAS}`);
});

teste('cada projeto para no centro da galeria, sobre o negro e com a ficha visível', () => {
  assert.equal(CARROSSEL.pausas.length, 4);
  CARROSSEL.pausas.forEach(({ nome, inicio, fim }, i) => {
    assert.ok(fim - inicio >= 0.3 - 1e-9);
    const parados = noCarrossel.filter((q) => q.pagina > inicio && q.pagina < fim);
    assert.ok(parados.length > 100);
    for (const q of parados) {
      const { lugar, ficha, galeria } = q.comBinoculos;
      assert.equal(lugar, nome);
      assert.ok(Math.abs(galeria.posicao - i) < 1e-9 && galeria.negro === 1);
      assert.ok(ficha > 1 - 1e-9);
    }
  });
});

teste('na galeria, a câmara não sai do sítio e o olhar fica no brilho', () => {
  for (const q of noCarrossel) {
    assert.ok(Math.hypot(q.camara[0] - VARANDA[0], q.camara[2] - VARANDA[1]) < 1e-9);
    assert.ok(Math.abs(q.camara[1] - noCarrossel[0].camara[1]) < 1e-9);
    assert.equal(q.recuo, 0);
    assert.ok(Math.abs(q.azimute + 720 - BRILHO.rumo) < 1e-6, `página ${q.pagina}`);
  }
});

teste('os painéis passam sempre da direita para a esquerda', () => {
  noCarrossel.slice(1).forEach((q, i) => {
    assert.ok(q.comBinoculos.galeria.posicao >= noCarrossel[i].comBinoculos.galeria.posicao - 1e-9, `página ${q.pagina}`);
  });
});

teste('a ficha muda de projeto quando já não se vê', () => {
  let trocas = 0;
  noCarrossel.slice(1).forEach((q, i) => {
    if (q.comBinoculos.lugar === noCarrossel[i].comBinoculos.lugar) return;
    trocas += 1;
    assert.ok(q.comBinoculos.ficha < 0.01 && noCarrossel[i].comBinoculos.ficha < 0.01);
  });
  assert.equal(trocas, 3);
});

teste('com os binóculos na cara, só há a galeria, e nenhum painel aparece antes', () => {
  for (const q of quadros) {
    const v = q.visitas.find((x) => x.carrossel);
    assert.equal(v.galeria.negro, v.binoculos >= 0.5 ? 1 : 0, `página ${q.pagina}`);
    // Um painel a mais de 1,2 do centro está fora do ecrã (galeria.js).
    if (v.galeria.negro < 1) assert.ok(v.galeria.posicao <= -1.2 || v.galeria.posicao >= 3 + 1.2, `página ${q.pagina}`);
  }
});

teste('nenhum pilar ou montante tapa o brilho, visto da varanda', () => {
  for (const lado of [-0.5, 0, 0.5]) assert.ok(!tapado([VARANDA[0], 0, VARANDA[1]], BRILHO.x + lado, BRILHO.z));
});

// --- Cena final ---
teste('a névoa só começa depois do último projeto, nunca recua e fecha antes de a câmara sair dos olhos', () => {
  let anterior = 0;
  for (const q of quadros) {
    if (q.pagina <= CARROSSEL.fim) assert.equal(q.futuro, 0, `página ${q.pagina}`);
    assert.ok(q.futuro >= anterior - 1e-12 && q.futuro <= 1, `página ${q.pagina}`);
    anterior = q.futuro;
    if (q.pagina > MARCOS.final.inicio && q.recuo > 0) assert.equal(q.futuro, 1, `página ${q.pagina}`);
  }
});

teste('o plano final é o do início da abertura: 6,5 m atrás, 1,9 m acima dos pés e o mesmo olhar', () => {
  const [inicio, fim] = [quadros[0], quadros.at(-1)];
  assert.equal(fim.recuo, inicio.recuo);
  assert.ok(Math.abs(fim.camara[1] - fim.pes[1] - (inicio.camara[1] - inicio.pes[1])) < 1e-9);
  assert.equal(fim.elevacao, inicio.elevacao);
  assert.ok(Math.abs(((fim.azimute - inicio.azimute) % 360 + 360) % 360) < 1e-9, 'virado para o mesmo lado');
  // A câmara afasta-se em linha reta para trás: só muda o z (para sul) e a altura.
  for (const q of quadros.filter((x) => x.pagina > MARCOS.final.inicio)) {
    assert.ok(Math.abs(q.camara[0] - VARANDA[0]) < 1e-9 && q.camara[2] >= VARANDA[1] - 1e-9);
  }
});

teste('a frase só aparece no plano final, e fica até ao fim', () => {
  for (const q of quadros) if (q.recuo < 6.5 - 1e-9 || q.pagina < MARCOS.final.inicio) assert.ok(q.frase < 0.5, `página ${q.pagina}`);
  assert.equal(quadros.at(-1).frase, 1);
});

teste('com movimento reduzido, o afastamento é um corte escondido pelo negro', () => {
  const reduzidos = quadros.map((q) => percursoEm(q.t, { reduzido: true }));
  let cortes = 0;
  reduzidos.slice(1).forEach((q, i) => {
    const antes = reduzidos[i];
    const salto = Math.hypot(...q.camara.map((v, k) => v - antes.camara[k]));
    if (q.pagina > MARCOS.final.inicio && salto > 0.1) {
      cortes += 1;
      assert.ok(q.negro > 0.999 && antes.negro > 0.999, `página ${q.pagina}`);
    }
    // Fora do afastamento, tudo é igual ao movimento normal.
    if (q.negro === 0 && (q.pagina < MARCOS.final.nevoaFechada || q.pagina > MARCOS.final.afastado)) {
      assert.deepEqual(q.camara, quadros[i + 1].camara);
    }
  });
  assert.equal(cortes, 1);
  assert.ok(quadros.every((q) => q.negro === 0), 'sem movimento reduzido, não há negro');
});

teste('a criança em píxeis só existe na abertura', () => {
  for (const q of quadros) if (q.pagina >= MARCOS.final.inicio) assert.ok(!q.abertura);
  assert.ok(quadros[0].abertura);
});

teste('depois da galeria, o olhar roda para norte', () => {
  const ultimo = quadros.at(-1);
  assert.ok(Math.abs(ultimo.azimute + 720 - RUMOS.norte) < 1e-6, `${ultimo.azimute}`);
  assert.ok(!ultimo.comBinoculos);
});

// --- Saída para a varanda ---
// Distância, em planta, de um ponto a um segmento.
function aoSegmento(px, pz, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const k = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * k, pz - az - dz * k);
}

// Uma direção (x, z) no referencial da porta, passada para o mundo.
const FACE_DA_PORTA = -1.75 * Math.PI;
const daPorta = (x, z) => [
  x * Math.cos(FACE_DA_PORTA) + z * Math.sin(FACE_DA_PORTA),
  z * Math.cos(FACE_DA_PORTA) - x * Math.sin(FACE_DA_PORTA),
];
// Folha aberta, com as medidas de torre.js.
const DOBRADICA = [0.46, 0.1 - CUPULA.APOTEMA];
const ABERTA = Math.PI + 2.25;
const FOLHA = [
  daPorta(...DOBRADICA),
  daPorta(DOBRADICA[0] + Math.cos(ABERTA) * 0.86, DOBRADICA[1] - Math.sin(ABERTA) * 0.86),
];

teste('a saída passa pela porta, longe dos pilares, da folha, da mesa e das guardas', () => {
  const saida = quadros.filter((q) => q.pagina >= INICIO_SAIDA);
  const raioDosPilares = CUPULA.APOTEMA / Math.cos(Math.PI / 8) - 0.07;
  const pilares = [292.5, 337.5].map((az) =>
    [Math.sin(az * RAD) * raioDosPilares, -Math.cos(az * RAD) * raioDosPilares]);
  const menor = { pilar: 9, folha: 9, mesa: 9, guarda: 9 };
  for (const q of saida) {
    const [x, , z] = q.pes;
    // 0,12 m é a distância do centro do pilar ao canto.
    for (const [px, pz] of pilares) menor.pilar = Math.min(menor.pilar, Math.hypot(x - px, z - pz) - 0.12);
    menor.folha = Math.min(menor.folha, aoSegmento(x, z, ...FOLHA));
    menor.mesa = Math.min(menor.mesa, distanciaAoTampo(q.pes));
    menor.guarda = Math.min(menor.guarda, x + MEDIDAS.LADO, z + MEDIDAS.FUNDO);
  }
  const texto = JSON.stringify(menor);
  assert.ok(menor.pilar > 0.3 && menor.folha > 0.3 && menor.mesa > 0.25 && menor.guarda > 0.3, texto);
  const fim = saida.at(-1).pes;
  assert.ok(Math.hypot(fim[0] - VARANDA[0], fim[2] - VARANDA[1]) < 1e-9);
});

teste('só se anda para a varanda com o olhar virado quase para a porta', () => {
  quadros.slice(1).forEach((q, i) => {
    const antes = quadros[i];
    if (q.pagina <= INICIO_SAIDA || Math.hypot(q.pes[0] - antes.pes[0], q.pes[2] - antes.pes[2]) < 1e-9) return;
    const direcao = Math.atan2(q.pes[0] - antes.pes[0], antes.pes[2] - q.pes[2]) / RAD - 720;
    assert.ok(Math.abs(q.azimute - direcao) < 65, `página ${q.pagina.toFixed(2)}: ${(q.azimute - direcao).toFixed(0)}`);
  });
});

teste('a saída e a galeria não rodam mais depressa do que o resto do percurso', () => {
  let antesDaSaida = 0;
  let depois = 0;
  quadros.slice(1).forEach((q, i) => {
    const velocidade = Math.abs(q.azimute - quadros[i].azimute) / (q.pagina - quadros[i].pagina);
    if (q.pagina <= FIM_MOURA) antesDaSaida = Math.max(antesDaSaida, velocidade);
    else depois = Math.max(depois, velocidade);
  });
  assert.ok(depois <= antesDaSaida, `${depois.toFixed(0)} e ${antesDaSaida.toFixed(0)} graus por página`);
});

teste('em 2026, na varanda, fica-se ao sol e a sombra cabe na laje, a apontar para norte', () => {
  const sol = posicaoSol(horaDoAno(2026));
  const [dx, dy, dz] = direcaoSol(sol);
  const beiral = CUPULA.APOTEMA + 0.65;
  let aoSol = 0;
  let total = 0;
  for (let lado = -0.25; lado <= 0.251; lado += 0.05) {
    for (let h = 0; h <= 1.75; h += 0.05) {
      total += 1;
      // A cobertura, de baixo para cima (torre.js): 15 a 43 cm acima do lintel.
      const livre = [0.15, 0.29, 0.43].every((cobertura) => {
        const k = (CUPULA.LINTEL + cobertura - h) / dy;
        const [x, z] = [VARANDA[0] + lado + dx * k, VARANDA[1] + dz * k];
        return Array.from({ length: 8 }, (_, i) => x * Math.sin(45 * i * RAD) - z * Math.cos(45 * i * RAD))
          .some((distancia) => distancia > beiral);
      });
      if (livre) aoSol += 1;
    }
  }
  assert.ok(aoSol / total > 0.95, `${(100 * aoSol / total).toFixed(0)}% ao sol`);
  assert.ok(Math.abs(dx) < 0.01 && dz > 0);
  const ponta = VARANDA[1] - 1.75 / Math.tan(sol.altura * RAD);
  assert.ok(ponta > -(MEDIDAS.FUNDO + 0.15), `a sombra acaba em z = ${ponta.toFixed(2)}`);
});

teste('o brilho só aparece no clique, sem fumo', () => {
  for (const q of quadros) {
    if (q.pagina < BRILHO.aparece[0]) assert.equal(q.brilho, 0, `página ${q.pagina}`);
    assert.ok(!(q.brilho > 0 && q.visitas.some((v) => v.fumo)), `fumo e brilho na página ${q.pagina}`);
  }
  assert.equal(quadros.at(-1).brilho, 1);
});

teste('cada projeto aparece no seu ano', () => {
  const anos = CARROSSEL.pausas.map((p) => Math.floor(percursoEm(p.inicio / PAGINAS).ano + 1e-6));
  assert.deepEqual(anos, [2023, 2025, 2026, 2026]);
});

// --- Painel do Agente de Procura (agente.js) ---
const { INSTANCIAS, RESULTADOS, instanciaEm } = await import('../../public/torre/agente.js');

teste('o agente: dez tabuleiros de 8 × 8, o resultado do relatório e um ciclo inteiro', () => {
  assert.equal(INSTANCIAS.length, 10);
  for (const casas of INSTANCIAS) assert.match(casas, /^[ pPTBCD]{64}$/);
  // Do relatório: custo total 200, e só a instância 8 é impossível.
  assert.equal(RESULTADOS.reduce((s, [, , custo]) => s + (custo ?? 0), 0), 200);
  assert.deepEqual(RESULTADOS.map(([, , c], i) => (c === null ? i + 1 : 0)).filter(Boolean), [8]);
  // Cada instância fica 8 s, e o ciclo de 80 s recomeça na primeira.
  assert.equal(instanciaEm(0), 0);
  assert.equal(instanciaEm(79.999), 9);
  assert.equal(instanciaEm(80), 0);
});

// --- Névoa calculada ---
teste('a névoa calculada: entra com a lisa fechada, e N duplica em passos iguais de página', () => {
  const fechada = FINAL.inicio + FINAL.nevoa;
  const afastado = fechada + FINAL.afastar;
  const em = (pagina) => percursoEm(pagina / PAGINAS);
  // Antes de a névoa lisa fechar, não há névoa calculada.
  for (let p = 30; p <= fechada; p += 0.05) assert.equal(em(p).calculada, 0, `página ${p}`);
  assert.equal(em(fechada).futuro, 1);
  assert.equal(em(fechada).amostras, 1);
  assert.equal(em(fechada + 0.3).calculada, 1);
  assert.ok(Math.abs(em(afastado).amostras - AMOSTRAS_MAX) < 1e-9);
  assert.ok(Math.abs(em(PAGINAS).amostras - AMOSTRAS_MAX) < 1e-9);
  // log2(N) é linear nas páginas, e nunca desce.
  const passo = FINAL.afastar / 6;
  for (let k = 0; k <= 6; k += 1) {
    assert.ok(Math.abs(Math.log2(em(fechada + k * passo).amostras) - k) < 1e-9, `k = ${k}`);
  }
  let antes = 0;
  for (let p = fechada; p <= PAGINAS; p += 0.01) {
    assert.ok(em(p).amostras >= antes);
    antes = em(p).amostras;
  }
});
