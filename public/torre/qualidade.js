// Escolha automática da qualidade. Não usa Three.js nem relógios: recebe os
// tempos e as medições de fora, por isso pode ser testada em Node.
// A qualidade só muda a nitidez. A câmara, o ano e o conteúdo dependem só de t.

// Do melhor para o mais leve. "linhas" é um máximo: nunca aumenta a resolução.
// Nenhum máximo é inferior a 720, por isso as eras de baixa resolução não mudam.
// O Blinn-Phong só muda se o ecrã tiver 720 linhas ou menos: aí é nativo e usa MSAA.
export const NIVEIS = [
  { nome: 'msaa', msaa: true, linhas: Infinity, ladoSombra: 2048 },
  { nome: 'semMsaa', msaa: false, linhas: Infinity, ladoSombra: 2048 },
  { nome: 'linhas900', msaa: false, linhas: 900, ladoSombra: 2048 },
  { nome: 'linhas720', msaa: false, linhas: 720, ladoSombra: 2048 },
  { nome: 'leve', msaa: false, linhas: 720, ladoSombra: 1024 },
];

export const MODOS = ['auto', 'alta', 'leve'];

// Limites em milissegundos. Os valores vêm das medições em docs/processo.md.
export const LIMITES = {
  medicoes: 30,          // medições por decisão
  ignoradas: 10,         // as primeiras depois de uma mudança não contam
  descer: 15.5,          // mediana da GPU a partir da qual se desce
  perdeFrames: 17.5,     // com os binóculos, média dos intervalos a partir da qual se desce
  subir: 9,              // abaixo disto há folga para experimentar o nível acima
  esperaSubir: 10000,    // tempo seguido com folga antes de subir
  prova: 15000,          // se descer neste tempo depois de subir, o nível falhou
  bloqueio: 120000,      // tempo até voltar a tentar um nível que falhou
  intervaloNormal: 40,   // acima disto, a página pode estar abrandada
  ocupacao: 0.5,         // fração mínima do intervalo com a GPU ocupada
  arranque: 16,          // limite do teste do arranque, que inclui CPU e GPU
  aquecimento: 800,      // tempo a desenhar antes desse teste
};

// O que um nível faz num frame. "pedido" descreve o frame sem limites:
// { linhas, altura, sombra, amostras }.
function efeito(nivel, { linhas, altura, sombra, amostras }) {
  const reais = Math.min(linhas, nivel.linhas, altura);
  const msaa = nivel.msaa && amostras > 0 && reais >= altura;
  return `${reais} ${msaa} ${sombra > 0 ? nivel.ladoSombra : 0}`;
}

// O nível mais próximo que muda este frame (sentido: 1 desce, -1 sobe).
// Devolve null se nenhum fizer diferença. Assim, saltam-se o MSAA fora da
// resolução nativa e os níveis com mais linhas do que o ecrã.
export function nivelVizinho(indice, sentido, pedido) {
  const atual = efeito(NIVEIS[indice], pedido);
  for (let i = indice + sentido; i >= 0 && i < NIVEIS.length; i += sentido) {
    if (efeito(NIVEIS[i], pedido) !== atual) return i;
  }
  return null;
}

// Só está reduzida se um nível melhor mudar este frame.
export const qualidadeReduzida = (indice, pedido) => nivelVizinho(indice, -1, pedido) !== null;

// Numa página abrandada pelo browser, uma GPU integrada pode demorar muito mais
// a desenhar o mesmo frame. Se a GPU for mesmo a causa da demora, está ocupada
// durante a maior parte do intervalo.
export function medicaoFiavel(gpu, intervalo) {
  if (!Number.isFinite(gpu) || !Number.isFinite(intervalo) || gpu <= 0) return false;
  return intervalo <= LIMITES.intervaloNormal || gpu >= intervalo * LIMITES.ocupacao;
}

// Teste do arranque, para quando não há extensão de medição. "medir" recebe um
// nível e devolve os ms por frame. Começa no mais leve e para no primeiro que
// falhar, para o teste ser curto nas máquinas lentas.
export function escolherNoArranque(medir) {
  let escolhido = NIVEIS.length - 1;
  for (let i = NIVEIS.length - 1; i >= 0; i -= 1) {
    if (medir(NIVEIS[i]) > LIMITES.arranque) break;
    escolhido = i;
  }
  return escolhido;
}

export class Qualidade {
  constructor(indice = 0) {
    this.indice = indice;
    this.bloqueios = NIVEIS.map(() => -Infinity); // até quando cada nível não é tentado
    this.subiuEm = -Infinity;
    this.binoculos = false;
    this.limpar();
  }

  // Esquece as medições, mas mantém o nível e os bloqueios.
  limpar() {
    this.valores = [];
    this.intervalos = [];
    this.porIgnorar = LIMITES.ignoradas;
    this.folgaDesde = null;
  }

  // Muda de nível sem passar pelas regras (por exemplo, depois do arranque).
  definir(indice) {
    this.indice = indice;
    this.subiuEm = -Infinity;
    this.limpar();
  }

  // Recebe a medição de um frame. Devolve true se o nível mudou.
  // "agora", "gpu" e "intervalo" estão em ms. "vistaCompleta" indica que o
  // frame mostra o custo do nível por inteiro: só nesses casos se pode subir.
  // Com os binóculos, só se desce se também se perderem frames. Uma GPU integrada
  // com folga baixa a frequência e demora mais, mesmo sem perder o ritmo.
  registar({ agora, gpu, intervalo, pedido, vistaCompleta, binoculos = false }) {
    if (!medicaoFiavel(gpu, intervalo)) return false;
    // As medições com e sem binóculos não se misturam.
    if (binoculos !== this.binoculos) {
      this.binoculos = binoculos;
      this.limpar();
    }
    const abaixo = nivelVizinho(this.indice, 1, pedido);
    const acima = vistaCompleta ? nivelVizinho(this.indice, -1, pedido) : null;
    if (!vistaCompleta) this.folgaDesde = null;
    // Se nenhum nível muda este frame, a medição não ajuda a escolher.
    if (abaixo === null && acima === null) {
      this.limpar();
      return false;
    }
    if (this.porIgnorar > 0) {
      this.porIgnorar -= 1;
      return false;
    }
    this.valores.push(gpu);
    this.intervalos.push(intervalo);
    if (this.valores.length < LIMITES.medicoes) return false;

    // A mediana resiste a picos isolados, ao contrário da média.
    const mediana = this.valores.sort((a, b) => a - b)[this.valores.length >> 1];
    // A mediana não serve: com 1 frame perdido em cada 5, fica nos 16,7 ms.
    const intervaloMedio = this.intervalos.reduce((a, b) => a + b, 0) / this.intervalos.length;
    this.valores = [];
    this.intervalos = [];

    if (mediana > LIMITES.descer) {
      this.folgaDesde = null;
      if (abaixo === null) return false;
      if (binoculos && intervaloMedio <= LIMITES.perdeFrames) return false;
      if (agora - this.subiuEm < LIMITES.prova) {
        this.bloqueios[this.indice] = agora + LIMITES.bloqueio;
      }
      this.definir(abaixo);
      return true;
    }

    if (mediana >= LIMITES.subir || acima === null) {
      this.folgaDesde = null;
      return false;
    }
    this.folgaDesde ??= agora;
    if (agora - this.folgaDesde < LIMITES.esperaSubir || agora < this.bloqueios[acima]) return false;
    this.definir(acima);
    this.subiuEm = agora;
    return true;
  }
}
