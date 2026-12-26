// O terminal do arranque: escreve as linhas letra a letra, com o
// cursor, e transforma as respostas em botões. O horário e as regras estão em
// post.js (funções puras). Aqui só se mexe no DOM. Não tem relógio próprio:
// main.js chama atualizar(agora) em cada frame, no mesmo ciclo que desenha a cena.
//
// Leitores de ecrã: a linha a ser escrita fica escondida (aria-hidden). Quando
// acaba, é substituída pelo texto inteiro, e a região "log" anuncia-a uma vez.

import {
  RITMO, cortarSegmentos, horarioDaEscrita, letrasEm, proximaFase, rapido, segmentosDe, teclasEm, textoDe,
} from './post.js';

export class Terminal {
  // "aoSim(agora)" é chamado quando se responde que sim (S, ou Y em inglês).
  // "aoTeclar(n, ms)" recebe as letras escritas à mão desde o último frame e os
  // ms entre elas, para se ouvirem as teclas.
  // "ritmo" (post.js) pode mudar-se no endereço, para experimentar (main.js).
  // Com "semPergunta", o arranque segue sozinho depois das características.
  constructor(raiz, textos, { aoSim, aoTeclar = () => {}, ritmo = RITMO, semPergunta = false }) {
    this.semPergunta = semPergunta;
    this.ritmo = ritmo;
    this.raiz = raiz;
    this.textos = textos;
    this.aoSim = aoSim;
    this.aoTeclar = aoTeclar;
    this.fase = 'escrita';
    this.escrita = null; // { horario, inicio, base, teclas }
    this.paragrafos = [];
    this.cursor = document.createElement('span');
    this.cursor.className = 'cursor';
    this.cursor.setAttribute('aria-hidden', 'true');
    raiz.setAttribute('aria-label', textos.rotulo);
    raiz.replaceChildren();
    raiz.append(this.cursor);
    // Um toque ou um clique fora dos botões acaba o texto, como o Espaço.
    raiz.addEventListener('click', (e) => {
      const botao = e.target.closest('button');
      if (botao) this.acao(botao.dataset.acao);
      else this.acao('acelerar');
    });
  }

  // As características, uma linha em branco e a pergunta.
  iniciar(agora, ritmo = this.ritmo) {
    this.fase = 'escrita';
    this.limpar();
    const { caracteristicas, pergunta } = this.textos;
    const linhas = this.semPergunta ? caracteristicas : [...caracteristicas, '', pergunta];
    this.#escrever(linhas, ritmo, agora);
  }

  // Devolve true se a ação foi usada.
  acao(acao, agora = performance.now()) {
    if (acao === 'acelerar') {
      if (!this.escrita) return false;
      this.escrita.inicio = agora - this.escrita.horario.fim;
      this.escrita.teclas = Infinity; // o resto aparece de uma vez, sem teclas
      this.atualizar(agora);
      return true;
    }
    const nova = proximaFase(this.fase, acao);
    if (nova === this.fase) return false;
    this.fase = nova;
    this.#desativarBotoes();
    if (nova === 'adiando') this.#escrever([this.textos.adiado], { ...this.ritmo, espera: 0 }, agora);
    else if (nova === 'escrita') this.iniciar(agora, rapido(this.ritmo)); // R: só o texto, mais depressa
    else if (nova === 'arranque') this.aoSim(agora);
    return true;
  }

  // Escreve as letras que já deviam estar escritas.
  atualizar(agora) {
    if (!this.escrita) return;
    const { horario, inicio, base } = this.escrita;
    const letras = letrasEm(horario, agora - inicio);
    const teclas = teclasEm(horario, agora - inicio);
    if (teclas > this.escrita.teclas) this.aoTeclar(teclas - this.escrita.teclas, horario.ritmo.letra);
    this.escrita.teclas = Math.max(teclas, this.escrita.teclas);
    letras.forEach((n, i) => {
      const { linha } = horario.linhas[i];
      let p = this.paragrafos[base + i];
      if (!p) {
        p = document.createElement('p');
        p.append(document.createElement('span'));
        p.firstChild.setAttribute('aria-hidden', 'true');
        this.raiz.append(p);
        this.paragrafos[base + i] = p;
      }
      if (p.dataset.feita) return;
      if (n >= textoDe(linha).length) {
        this.#terminarLinha(p, linha);
      } else {
        p.firstChild.textContent = cortarSegmentos(linha, n).map((g) => g.texto).join('');
      }
    });
    this.#moverCursor();
    if (agora - inicio >= horario.fim) {
      this.escrita = null;
      if (this.fase === 'escrita' && this.semPergunta) {
        this.fase = 'arranque';
        this.aoSim(agora);
      } else if (this.fase === 'escrita') this.fase = 'pergunta';
      else if (this.fase === 'adiando') this.fase = 'adiado';
    }
  }

  // Uma linha inteira de uma vez, como a saída de uma máquina (as verificações).
  imprimir(texto) {
    const p = document.createElement('p');
    this.raiz.append(p);
    this.paragrafos.push(p);
    this.#terminarLinha(p, texto);
    this.#moverCursor();
  }

  limpar() {
    this.escrita = null;
    for (const p of this.paragrafos) p.remove();
    this.paragrafos = [];
    this.#moverCursor();
  }

  esconder() {
    this.raiz.hidden = true;
  }

  #escrever(linhas, ritmo, agora) {
    this.escrita = { horario: horarioDaEscrita(linhas, ritmo), inicio: agora, base: this.paragrafos.length, teclas: 0 };
    this.atualizar(agora);
  }

  // O texto final: o que é para ler fica visível aos leitores de ecrã, e as
  // respostas passam a botões.
  #terminarLinha(p, linha) {
    p.dataset.feita = '1';
    const partes = segmentosDe(linha).map(({ texto, acao }) => {
      if (!acao) return document.createTextNode(texto);
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.dataset.acao = acao;
      botao.textContent = texto;
      return botao;
    });
    p.replaceChildren(...partes);
  }

  #desativarBotoes() {
    for (const botao of this.raiz.querySelectorAll('button')) botao.disabled = true;
  }

  #moverCursor() {
    (this.paragrafos.at(-1) ?? this.raiz).append(this.cursor);
  }
}
