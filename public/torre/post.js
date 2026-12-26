// O arranque como funções puras: o horário da escrita,
// as teclas e o horário depois do S. Não usa o DOM, a Web Audio API nem o
// Three.js, por isso pode ser testado em Node (tests/post.test.mjs).
// Os textos estão em textos.js e chegam aqui como parâmetros.

// Milissegundos por letra (em média) e entre linhas, o tempo em que só se vê o
// cursor a piscar antes da primeira linha, e quanto varia o intervalo entre
// letras (0 a 1), como na escrita de uma pessoa. Cada letra ouve-se como uma
// tecla, e a um ritmo certo e rápido as teclas soavam a matraca.
// No reinício (R), escreve-se ao dobro da velocidade e sem a espera.
export const RITMO = { letra: 60, linha: 250, espera: 1000, irregular: 0.4 };
export const rapido = (ritmo) => ({ ...ritmo, letra: ritmo.letra / 2, linha: 100, espera: 0 });
export const RITMO_RAPIDO = rapido(RITMO);

// Um valor de 0 a 1, sempre igual para o mesmo n (a escrita não muda entre visitas).
const acaso = (n) => ((Math.imul(n + 1, 2654435761) >>> 0) % 1000) / 1000;

// Uma linha é um texto ou uma lista de segmentos { texto, acao? }. Um segmento
// com "acao" torna-se um botão quando a linha acaba de ser escrita.
export const segmentosDe = (linha) => (typeof linha === 'string' ? [{ texto: linha }] : linha);
export const textoDe = (linha) => segmentosDe(linha).map((s) => s.texto).join('');

// Quantas letras do início da linha aparecem de uma vez:
// numa característica, o nome até aos dois pontos ("Memória: "), e só o valor é
// escrito letra a letra. A pergunta e as respostas (linhas com segmentos) são
// da máquina e aparecem inteiras.
export function fixasDe(linha) {
  if (typeof linha !== 'string') return textoDe(linha).length;
  const doisPontos = linha.indexOf(': ');
  return doisPontos < 0 ? 0 : doisPontos + 2;
}

// Quando começa e acaba cada linha, em ms desde o início da escrita. No início,
// as letras fixas aparecem todas, e o resto, uma a uma. Uma linha vazia só soma
// as pausas entre linhas.
export function horarioDaEscrita(linhas, ritmo = RITMO) {
  let tempo = ritmo.espera ?? 0;
  const horario = linhas.map((linha, i) => {
    if (i > 0) tempo += ritmo.linha;
    const inicio = tempo;
    const fixas = fixasDe(linha);
    // "tempos[k]": ms depois do início da linha em que aparece a letra escrita k + 1.
    const tempos = [];
    let t = 0;
    for (let k = 0; k < textoDe(linha).length - fixas; k += 1) {
      t += ritmo.letra * (1 + (ritmo.irregular ?? 0) * (acaso(i * 997 + k) - 0.5) * 2);
      tempos.push(t);
    }
    tempo += t;
    return { linha, inicio, fixas, tempos, fim: tempo };
  });
  return { linhas: horario, fim: tempo, ritmo };
}

// Quantas letras de cada linha já se veem aos "ms". As linhas que ainda não
// começaram não aparecem.
export function letrasEm(horario, ms) {
  return horario.linhas
    .filter(({ inicio }) => ms >= inicio)
    .map(({ inicio, fixas, tempos }) => fixas + tempos.filter((t) => t <= ms - inicio).length);
}

// Quantas letras já foram escritas à mão (sem as fixas). Cada uma é uma tecla
// que se ouve.
export function teclasEm(horario, ms) {
  return letrasEm(horario, ms).reduce((soma, n, i) => soma + Math.max(0, n - horario.linhas[i].fixas), 0);
}

// Corta os segmentos de uma linha às primeiras "n" letras.
export function cortarSegmentos(linha, n) {
  const cortados = [];
  let resto = n;
  for (const segmento of segmentosDe(linha)) {
    if (resto <= 0) break;
    cortados.push({ ...segmento, texto: segmento.texto.slice(0, resto) });
    resto -= segmento.texto.length;
  }
  return cortados;
}

// Que ação faz uma tecla. "teclas" vem de textos.js e muda com a língua
// (S em português, Y em inglês). Usa-se event.key, e não event.code, porque a
// letra impressa é que conta, em qualquer disposição do teclado.
export function acaoDaTecla(tecla, teclas) {
  if (tecla === 'Escape') return 'saltar';
  if (tecla === ' ' || tecla === 'Enter') return 'acelerar';
  const letra = tecla.length === 1 ? tecla.toLowerCase() : '';
  if (letra === 'l') return 'lingua';
  if (letra === 'm') return 'som'; // liga e desliga todo o som
  return teclas[letra] ?? null;
}

// As ações que valem em cada fase. As respostas só valem depois de a linha
// que as pergunta estar toda escrita.
//   escrita: as características e a pergunta a ser escritas
//   pergunta: à espera de S ou N
//   adiando: "Simulação adiada" a ser escrita
//   adiado: à espera de R
//   arranque: depois do S (verificações, chamada e imagem)
export function proximaFase(fase, acao) {
  if (fase === 'pergunta' && acao === 'sim') return 'arranque';
  if (fase === 'pergunta' && acao === 'nao') return 'adiando';
  if (fase === 'adiado' && acao === 'reiniciar') return 'escrita';
  return fase;
}

// --- Depois do S ---
// Tempos em segundos desde t0, o instante em que toca o relé. As linhas das
// verificações aparecem inteiras, como a saída de uma máquina, antes do bip
// (0,9 s em post() de sons.js). A chamada começa no fim do som das verificações.
export const VERIFICACOES = { primeira: 0.05, entre: 0.2, duracao: 1.6, pausa: 0.2 };
export const APAGAR_ANTES = 0.5; // o texto apaga-se meio segundo antes do metal

// "marcas" vêm de gerarLigacao() (ligacao.js), com tempos desde o início da chamada.
export function planoDoArranque(nLinhas, ligacao) {
  const linhas = Array.from({ length: nLinhas }, (_, i) => VERIFICACOES.primeira + i * VERIFICACOES.entre);
  const chamada = VERIFICACOES.duracao + VERIFICACOES.pausa;
  const marca = (tipo) => chamada + ligacao.marcas.find((m) => m.tipo === tipo).t;
  const metal = marca('metal');
  const fim = marca('fim');
  return {
    linhas,
    chamada,
    apagar: metal - APAGAR_ANTES,
    metal,
    fim,
    grilos: fim - 1, // começam durante o último ruído, como em arranque() de sons.js
  };
}

// Os primeiros blocos aparecem logo a seguir ao metal (1% deles, para se verem
// já no primeiro frame), e a imagem fica completa no fim da chamada.
export const PRIMEIROS = 0.01;

export function aparecerEm(plano, s) {
  if (s <= plano.metal) return 0;
  if (s >= plano.fim) return 1;
  return PRIMEIROS + (1 - PRIMEIROS) * ((s - plano.metal) / (plano.fim - plano.metal));
}

// O estado do ecrã aos "s" segundos depois de t0.
export function arranqueEm(plano, s) {
  return {
    linhas: plano.linhas.filter((t) => s >= t).length,
    texto: s < plano.apagar,
    desenhar: s >= plano.apagar,
    aparecer: aparecerEm(plano, s),
    acabou: s >= plano.fim,
  };
}
