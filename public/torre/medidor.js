// Valores do painel, atualizados enquanto a cena corre. Para comparar eras,
// usar custo() em main.js. Mede três coisas em cada frame:
//   intervalo: tempo entre frames. Fica limitado pelo ecrã (16,7 ms a 60 Hz),
//              por isso esconde o custo real.
//   CPU:       tempo que o JavaScript demora a preparar e a enviar o frame.
//   GPU:       tempo que a placa gráfica demora a desenhá-lo, se o browser o permitir.

const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;

const resumir = (v) => (v.length ? { media: media(v) } : null);

export class Medidor {
  // "aoMedir" recebe cada tempo da GPU e os dados do frame a que pertence.
  constructor(gl, aoMedir = () => {}) {
    this.gl = gl;
    this.aoMedir = aoMedir;
    // Para testar o modo sem medição: ?gpu=0 no endereço.
    const desligada = new URLSearchParams(location.search).get('gpu') === '0';
    this.ext = desligada ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.pendentes = [];
    this.ultimo = null;
    this.recentes = { intervalo: [], cpu: [], gpu: [] };
  }

  get temGPU() {
    return Boolean(this.ext);
  }

  // Ao mudar de nível ou de era, os tempos anteriores deixam de contar,
  // incluindo os que a GPU ainda não devolveu.
  limpar() {
    this.#apagarPendentes();
    this.recentes = { intervalo: [], cpu: [], gpu: [] };
  }

  #apagarPendentes() {
    for (const { query } of this.pendentes) this.gl.deleteQuery(query);
    this.pendentes = [];
  }

  #guardar(tipo, valor) {
    const lista = this.recentes[tipo];
    lista.push(valor);
    if (lista.length > 60) lista.shift();
  }

  iniciar(agora) {
    const intervalo = this.ultimo === null ? NaN : agora - this.ultimo;
    // Uma pausa longa significa que o separador esteve escondido.
    if (intervalo < 500) this.#guardar('intervalo', intervalo);
    this.ultimo = agora;
    this.intervalo = intervalo;
    this.#recolher(agora);

    this.query = null;
    if (this.ext && this.pendentes.length < 12) {
      this.query = this.gl.createQuery();
      this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.query);
    }
    this.inicioCPU = performance.now();
  }

  // "dados" fica associado a este frame, porque o tempo da GPU só chega mais tarde.
  terminar(dados) {
    this.#guardar('cpu', performance.now() - this.inicioCPU);
    if (this.query) {
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.pendentes.push({ query: this.query, intervalo: this.intervalo, dados });
    }
  }

  // Os resultados da GPU chegam alguns frames mais tarde.
  // Esperar por eles bloquearia a CPU, por isso só se leem quando estão prontos.
  #recolher(agora) {
    if (!this.ext) return;
    const { gl } = this;
    // "Disjoint": algo interferiu (por exemplo, a frequência da GPU mudou)
    // e os tempos pendentes deixam de ser fiáveis.
    if (gl.getParameter(this.ext.GPU_DISJOINT_EXT)) {
      this.#apagarPendentes();
      return;
    }
    while (
      this.pendentes.length &&
      gl.getQueryParameter(this.pendentes[0].query, gl.QUERY_RESULT_AVAILABLE)
    ) {
      const { query, intervalo, dados } = this.pendentes.shift();
      const gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query);
      this.#guardar('gpu', gpu);
      // Pode chamar limpar(). Nesse caso, a lista fica vazia e o ciclo acaba.
      this.aoMedir({ agora, gpu, intervalo, dados });
    }
  }

  atual() {
    return {
      intervalo: resumir(this.recentes.intervalo),
      cpu: resumir(this.recentes.cpu),
      gpu: resumir(this.recentes.gpu),
    };
  }
}
