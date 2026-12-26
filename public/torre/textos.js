// Textos da cena, por chave e por língua.
// Em inglês: ?lang=en no endereço.

const TEXTOS = {
  pt: {
    inicio: 'O início.',
    passos: 'Os primeiros passos.',
    consola: 'Nintendo Family Computer: a primeira consola.',
    familia: 'A mãe, o pai e a irmã recém-nascida.',
    subida: 'Os verões passavam-se na vigia.',
    megadrive: 'Sega Mega Drive: o meu salto para os 16 bits.',
    pc: 'AMD K6-2 350 MHz: O CPU do primeiro computador.',
    varanda: 'Num dia limpo, conseguimos ver até ao infinito.',
    recruta: 'Força Aérea: recruta e curso.',
    fap: 'Força Aérea: operador informático.',
    gnr: 'GNR: Serviço Territorial.',
    ueps: 'GNR: Unidade de Emergência, Proteção e Socorro.',
    casamento: 'O casamento.',
    filha: 'Nascimento da filha.',
    filho: 'Nascimento do filho.',
    transferencia: 'Mudança de rumo.',
    codigo: 'Engenharia Informática.',
    norte: 'Norte.',
  },
  en: {
    inicio: 'The beginning.',
    passos: 'First steps.',
    consola: 'Nintendo Family Computer: the first console.',
    familia: 'Mum, dad and my newborn sister.',
    subida: 'Summers were spent at the fire lookout.',
    megadrive: 'Sega Mega Drive: my jump to 16 bits.',
    pc: 'AMD K6-2 350 MHz: The CPU of my first computer.',
    varanda: 'On a clear day, we can see all the way to infinity.',
    recruta: 'Air Force: basic training and course.',
    fap: 'Air Force: IT operator.',
    gnr: 'GNR (National Republican Guard): Patrol Service.',
    ueps: 'GNR (National Republican Guard): Emergency, Protection and Rescue Unit.',
    casamento: 'The wedding.',
    filha: "Daughter's birth .",
    filho: "Son's birth.",
    transferencia: 'Change of direction.',
    codigo: 'Computer Engineering.',
    norte: 'North.',
  },
};

const PAPEL = {
  pt: 'Papel: Desenvolvimento de ponta a ponta, desde a arquitetura até ao alojamento. ',
  en: 'Role: End-to-end development, from architecture to hosting.',
};

// Fichas dos binóculos. Resumem o CV
const FICHAS = {
  pt: {
    ba11: {
      funcao: 'Operador informático',
      local: 'Força Aérea · BA11, Beja · 2007 - 2013',
      pontos: [
        'Service Desk e Active Directory com mais de 500 utilizadores.',
        'Instalação, configuração e manutenção de centenas de dispositivos de rede.',
        'Apoio a exercícios NATO, como o Real Thaw.',
      ],
    },
    salvada: {
      funcao: 'GNR',
      local: 'Posto territorial da Salvada · 2015 - 2018',
      pontos: ['Resposta a mais de 300 ocorrências anuais.'],
    },
    moura: {
      funcao: 'Elemento Operacional UEPS',
      local: 'GNR - UEPS · Moura · desde 2018',
      pontos: [
        'Tripulante das equipas helitransportadas. Missão: primeira intervenção em incêndios rurais.',
        'Mais de 500 missões com uma taxa de sucesso acima de 95%.',
      ],
    },
    // Galeria: o que é, o estado e as tecnologias.
    portefolio: {
      funcao: 'ricardorato.dev',
      local: 'Portefólio pessoal · criado em 2023, renovado em 2026',
      estado: 'Online · código aberto',
      pontos: [
        'Quem sou, o que faço e como me contactar.',
        'Desenvolvimento Full Stack.',
        'Entrada em terminal e a minha história em 3D.',
      ],
      tecnologias: ['Next.js', 'TypeScript', 'Three.js', 'Supabase'],
      papel: PAPEL.pt,
      ligacao: 'ricardorato.dev',
    },
    eatease: {
      funcao: 'Eatease',
      local: 'Desde março de 2025',
      estado: 'Em teste aberto na Google Play',
      pontos: [
        'Planeamento semanal das refeições que gosta, do tempo que tem e das calorias e macros de que precisa.',
        'A lista de compras faz-se sozinha.',
        'Identificação de ingredientes e contagem de macros com recurso a IA.',
      ],
      tecnologias: ['Next.js', 'React Native', 'TypeScript', 'IA', 'Supabase'],
      papel: PAPEL.pt,
      ligacao: 'eatease.eu',
    },
    greenlink: {
      funcao: 'GreenLink',
      local: 'Página lançada em abril de 2026',
      estado: 'Plataforma em curso',
      pontos: [
        'Plataforma soberana, com instâncias a pedido, para todo o ciclo de vida da IA: treino, afinação e inferência.',
        'Projeto aceite no programa NVIDIA Inception.',
      ],
      tecnologias: ['Next.js', 'TypeScript', 'Three.js', 'Supabase', 'Go', 'NVIDIA Stack'],
      papel: PAPEL.pt,
      ligacao: 'greenlink.pt',
    },
    agente: {
      funcao: 'Agente de Procura',
      local: 'Entregue a 4 de maio de 2026',
      estado: 'Concluído',
      pontos: [
        'Drones limpam um derrame de petróleo com o menor número de ações.',
        'A* e Greedy Search com reinícios aleatórios.',
        'Na execução local, resolveu 9 das 10 instâncias e identificou a outra como impossível.',
      ],
      tecnologias: ['A*', 'Greedy Search', 'Bitboards'],
      papel: PAPEL.pt,
      ligacao: 'github.com/rjrato/academic-projects/tree/main/AI',
      textoLigacao: 'GitHub · academic-projects/AI',
    },
  },
  en: {
    ba11: {
      funcao: 'IT operator',
      local: 'Portuguese Air Force · BA11, Beja · 2007 - 2013',
      pontos: [
        'Service Desk and Active Directory with more than 500 users.',
        'Installation, configuration and maintenance of hundreds of network devices.',
        'Support for NATO exercises, such as Real Thaw.',
      ],
    },
    salvada: {
      funcao: 'GNR',
      local: 'Salvada local station · 2015 - 2018',
      pontos: ['Response to more than 300 incidents a year.'],
    },
    moura: {
      funcao: 'UEPS operational member',
      local: 'GNR - UEPS · Moura · since 2018',
      pontos: [
        'Crew member of the helicopter-borne teams. Mission: the initial attack on rural wildfires.',
        'More than 500 missions with a success rate above 95%.',
      ],
    },
    portefolio: {
      funcao: 'ricardorato.dev',
      local: 'Personal portfolio · created in 2023, refreshed in 2026',
      estado: 'Online · open source',
      pontos: [
        'Who I am, what I do and how to reach me.',
        'Full Stack development.',
        'A terminal entrance and my story in 3D.',
      ],
      tecnologias: ['Next.js', 'TypeScript', 'Three.js', 'Supabase'],
      papel: PAPEL.en,
      ligacao: 'ricardorato.dev',
    },
    eatease: {
      funcao: 'Eatease',
      local: 'Since March 2025',
      estado: 'In open testing on Google Play',
      pontos: [
        'Weekly planning of the meals you like, around the time you have and the calories and macros you need.',
        'The shopping list writes itself.',
        'Ingredient identification and macro counting with AI.',
      ],
      tecnologias: ['Next.js', 'React Native', 'TypeScript', 'AI', 'Supabase'],
      papel: PAPEL.en,
      ligacao: 'eatease.eu',
    },
    greenlink: {
      funcao: 'GreenLink',
      local: 'Landing page launched in April 2026',
      estado: 'Platform in progress',
      pontos: [
        'A sovereign platform, with on-demand instances, for the whole AI lifecycle: training, fine-tuning and inference.',
        'Project accepted into the NVIDIA Inception program.',
      ],
      tecnologias: ['Next.js', 'TypeScript', 'Three.js', 'Supabase', 'Go', 'NVIDIA Stack'],
      papel: PAPEL.en,
      ligacao: 'greenlink.pt',
    },
    agente: {
      funcao: 'Search Agent',
      local: 'Submitted on 4 May 2026',
      estado: 'Finished',
      pontos: [
        'Drones clean up an oil spill in the fewest possible actions.',
        'A*, and Greedy Search with random restarts.',
        'In the local run, it solved 9 of 10 instances and identified the other as impossible.',
      ],
      tecnologias: ['A*', 'Greedy Search', 'Bitboards'],
      papel: PAPEL.en,
      ligacao: 'github.com/rjrato/academic-projects/tree/main/AI',
      textoLigacao: 'GitHub · academic-projects/AI',
    },
  },
};

// Controlo da qualidade: o modo escolhido e o nível ativo.
const QUALIDADE = {
  pt: {
    titulo: 'Qualidade',
    auto: 'automática', alta: 'alta', leve: 'leve',
    parada: 'automática parada (MSAA no endereço)',
    msaa: (amostras) => `MSAA ${amostras}×`,
    semMsaa: 'sem MSAA',
    linhas900: 'até 900 linhas',
    linhas720: 'até 720 linhas',
    nivelLeve: 'até 720 linhas, sombras menores',
    nota: 'A qualidade baixou para manter a fluidez. Para ver a mais alta, mude para «alta» no botão acima ou com a tecla Q.',
  },
  en: {
    titulo: 'Quality',
    auto: 'automatic', alta: 'high', leve: 'light',
    parada: 'automatic paused (MSAA set in URL)',
    msaa: (amostras) => `MSAA ${amostras}×`,
    semMsaa: 'no MSAA',
    linhas900: 'up to 900 lines',
    linhas720: 'up to 720 lines',
    nivelLeve: 'up to 720 lines, smaller shadows',
    nota: 'Quality was lowered to keep things smooth. For the highest quality, switch to “high” with the button above or the Q key.',
  },
};

// Os nomes dos lugares são iguais nas duas línguas.
const LUGARES = {
  ba11: 'Base Aérea n.º 11, Beja',
  salvada: 'Salvada',
  moura: 'Moura',
  grandola: 'Grândola',
};

// Cada texto aparece a partir deste ano. A margem de 1e-6, igual à do painel,
// evita que um arredondamento mostre o texto de um ano com o número de outro.
const MOMENTOS = [
  [1986, 'inicio'],
  [1987, 'passos'],
  [1992.9, 'consola'],
  [1993, 'familia'],
  [1993.2, 'subida'],
  [1995.6, 'megadrive'],
  [1996, 'subida'],
  [1999, 'pc'],
  [2000, 'varanda'],
  [2006, 'recruta'],
  [2007 + 5 / 12, 'fap'],
  [2014, 'casamento'],
  [2015, 'gnr'],
  [2015.5, 'filha'], // depois da Salvada, no mesmo ano
  [2015.6, 'gnr'],
  [2018, 'ueps'],
  [2019, 'filho'],
  [2020, 'ueps'],
  [2022, 'transferencia'],
  [2022.3, 'codigo'],
  [2026, 'norte'],
];

// O arranque, nas duas línguas. Um segmento com "acao" torna-se um botão.
// "teclas" liga a letra impressa (event.key) à ação.
const POST = {
  pt: {
    caracteristicas: [
      'Memória: associativa.',
      'Processamento: rápido.',
      'Armazenamento: seletivo.',
      'Características: pensamento crítico, determinação, curiosidade.',
      'Temperamento: reservado.',
      'A melhorar: perfecionismo excessivo.',
    ],
    pergunta: [
      { texto: 'Confirma que a simulação pode ser iniciada? ' },
      { texto: 'SIM (S)', acao: 'sim' },
      { texto: ' | ' },
      { texto: 'NÃO (N)', acao: 'nao' },
    ],
    adiado: [{ texto: 'Simulação adiada. ' }, { texto: 'Reiniciar (R)', acao: 'reiniciar' }],
    teclas: { s: 'sim', n: 'nao', r: 'reiniciar' },
    rotulo: 'Arranque da simulação',
    aMedir: 'A medir a placa gráfica…',
    qualidadeMedida: (nivel, ms) => `Qualidade: ${nivel} (${ms} ms por imagem)`,
    qualidadeNaVisita: 'Qualidade: automática, medida durante a visita',
    qualidadeEscolhida: (modo) => `Qualidade: ${modo}`,
    webgl: 'WebGL2: ok',
    gpu: (nome) => `GPU: ${nome ?? 'não revelada'}`,
    carregamento: (ms) => `Carregamento: ${ms} ms`,
    shaders: (n, ms) => `Shaders: ${n} programas em ${ms} ms`,
  },
  en: {
    caracteristicas: [
      'Memory: associative.',
      'Processing: fast.',
      'Storage: selective.',
      'Traits: critical thinking, determination, curiosity.',
      'Temperament: reserved.',
      'Improving: excessive perfectionism.',
    ],
    pergunta: [
      { texto: 'Confirm the simulation may start? ' },
      { texto: 'YES (Y)', acao: 'sim' },
      { texto: ' | ' },
      { texto: 'NO (N)', acao: 'nao' },
    ],
    adiado: [{ texto: 'Simulation postponed. ' }, { texto: 'Restart (R)', acao: 'reiniciar' }],
    teclas: { y: 'sim', n: 'nao', r: 'reiniciar' },
    rotulo: 'Simulation start-up',
    aMedir: 'Measuring the graphics card…',
    qualidadeMedida: (nivel, ms) => `Quality: ${nivel} (${ms} ms per frame)`,
    qualidadeNaVisita: 'Quality: automatic, measured during the visit',
    qualidadeEscolhida: (modo) => `Quality: ${modo}`,
    webgl: 'WebGL2: ok',
    gpu: (nome) => `GPU: ${nome ?? 'not disclosed'}`,
    carregamento: (ms) => `Loading: ${ms} ms`,
    shaders: (n, ms) => `Shaders: ${n} programs in ${ms} ms`,
  },
};

// A barra de comandos do fundo: textos, botões e dicas (só com teclado e rato).
// O que vem antes dos dois pontos num botão é a tecla, que não se mostra em ecrãs de toque.
const BARRA = {
  pt: {
    visita: ['Scroll: avançar', { dica: '↑/↓: avançar/recuar' }, { dica: 'Rato: olhar' }, { dica: 'H: esconder' },
      { botao: 'detalhes', texto: 'T: detalhes técnicos' }, { botao: 'recomecar', texto: 'R: recomeçar' },
      { botao: 'lingua', texto: 'L: English' }, { botao: 'creditos', texto: 'Créditos' }],
    post: [{ botao: 'saltar', texto: 'Esc: saltar' }, { dica: 'Espaço: acelerar' }, { botao: 'lingua', texto: 'L: English' }],
    rotulo: 'Comandos',
  },
  en: {
    visita: ['Scroll: move on', { dica: '↑/↓: forward/back' }, { dica: 'Mouse: look' }, { dica: 'H: hide' },
      { botao: 'detalhes', texto: 'T: technical details' }, { botao: 'recomecar', texto: 'R: restart' },
      { botao: 'lingua', texto: 'L: Português' }, { botao: 'creditos', texto: 'Credits' }],
    post: [{ botao: 'saltar', texto: 'Esc: skip' }, { dica: 'Space: speed up' }, { botao: 'lingua', texto: 'L: Português' }],
    rotulo: 'Commands',
  },
};

// Em Node (testes), não há endereço: fica o português.
const pedida = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
export const lingua = Object.hasOwn(TEXTOS, pedida) ? pedida : 'pt';

export const textosDoPost = (l = lingua) => POST[l];
export const textosDaBarra = (l = lingua) => BARRA[l];

// A frase do final e o botão que aparece com ela.
const FINAL = {
  pt: { frase: 'O futuro ainda está por calcular.', recomecar: 'Recomeçar' },
  en: { frase: 'The future is still being computed.', recomecar: 'Restart' },
};
export const textosDoFinal = (l = lingua) => FINAL[l];

// As ligações ao site, na mesma língua.
const SITE = {
  pt: { titulo: 'Torre · Ricardo Rato', idioma: 'pt-PT', voltar: 'Voltar ao site', conversar: 'Vamos conversar', erro: 'Esta animação precisa de WebGL2.\nVerifica se a aceleração gráfica do browser está ativa.', inicio: '/pt', contacto: '/pt/portfolio#contact' },
  en: { titulo: 'The Tower · Ricardo Rato', idioma: 'en', voltar: 'Back to site', conversar: "Let's talk", erro: 'This animation needs WebGL2.\nCheck that graphics acceleration is on in your browser.', inicio: '/en', contacto: '/en/portfolio#contact' },
};
export const textosDoSite = (l = lingua) => SITE[l];

// As eras gráficas. A "legenda" vê-se sempre, por baixo da história. O resto só
// aparece com os detalhes técnicos abertos.
const ERAS_GRAFICAS = {
  pt: {
    umBit: { legenda: '1 bit, como nos anos 80', nome: 'Microcomputador', tecnica: '1 bit por píxel: cada bloco de 8 × 8 só pode ter 2 tons.' },
    oitoBits: { legenda: '8 bits', nome: '8 bits', tecnica: 'Paleta de 4 cores, 120 linhas, faces planas, sem textura filtrada.' },
    dezasseisBits: { legenda: '16 bits', nome: '16 bits', tecnica: 'Paleta de 512 cores (3 bits por canal), 224 linhas e luz em 4 tons, como na pixel art.' },
    primeiro3D: { legenda: 'primeiro 3D', nome: 'Primeiro 3D', tecnica: 'Vértices presos à grelha, textura afim sem filtragem, luz por vértice (Gouraud).' },
    blinnPhong: { legenda: '3D dos anos 2000', nome: 'Blinn-Phong', tecnica: 'Luz por píxel, texturas filtradas, vidro transparente e brilho de plástico.' },
    pbr: { legenda: '3D atual', nome: 'PBR', tecnica: 'GGX, cor linear, HDR com tone mapping, sombras e perspetiva aérea.' },
  },
  en: {
    umBit: { legenda: '1-bit, 1980s style', nome: 'Home computer', tecnica: '1 bit per pixel: each 8 × 8 block can only use 2 tones.' },
    oitoBits: { legenda: '8-bit', nome: '8-bit', tecnica: '4-colour palette, 120 lines, flat faces, no texture filtering.' },
    dezasseisBits: { legenda: '16-bit', nome: '16-bit', tecnica: '512-colour palette (3 bits per channel), 224 lines and 4-tone lighting, as in pixel art.' },
    primeiro3D: { legenda: 'early 3D', nome: 'Early 3D', tecnica: 'Vertices snapped to the grid, unfiltered affine textures, per-vertex lighting (Gouraud).' },
    blinnPhong: { legenda: '2000s 3D', nome: 'Blinn-Phong', tecnica: 'Per-pixel lighting, filtered textures, transparent glass and plastic-looking highlights.' },
    pbr: { legenda: 'modern 3D', nome: 'PBR', tecnica: 'GGX, linear colour, HDR with tone mapping, shadows and aerial perspective.' },
  },
};
export const textosDaEra = (chave, l = lingua) => ERAS_GRAFICAS[l][chave];

// O painel dos detalhes técnicos (tecla T).
const DETALHES = {
  pt: {
    graficos: 'Gráficos', transicao: 'em transição', maximo: 'máx.: Hz do ecrã', semAcesso: 'sem acesso',
    imagem: 'Imagem', triangulos: 'Triâng.', desenhos: 'Desenhos',
    atalhos: 'Shift + 1 a 6: eras · Q: qualidade',
    medir: 'Medir as eras', aMedir: (era) => `A medir: ${era}...`, ecra: 'Ecrã', a: 'a', alvo: 'Para 60 FPS: até 16,7 ms',
  },
  en: {
    graficos: 'Graphics', transicao: 'in transition', maximo: 'max: screen Hz', semAcesso: 'no access',
    imagem: 'Image', triangulos: 'Triangles', desenhos: 'Draws',
    atalhos: 'Shift + 1 to 6: eras · Q: quality',
    medir: 'Measure the eras', aMedir: (era) => `Measuring: ${era}...`, ecra: 'Screen', a: 'to', alvo: 'For 60 FPS: up to 16.7 ms',
  },
};
export const textosDosDetalhes = (l = lingua) => DETALHES[l];

// Os créditos obrigatórios: autor, licença e o que foi adaptado.
const CREDITOS = {
  pt: {
    titulo: 'Créditos',
    fechar: 'Fechar',
    licenca: 'Licença',
    itens: [
      { nome: 'Relevo: Modelo Digital do Terreno LiDAR, Direção-Geral do Território (2024-2025)', ligacao: 'https://cdd.dgterritorio.gov.pt', licenca: 'CC BY 4.0', texto: 'https://creativecommons.org/licenses/by/4.0/', nota: 'Adaptado: dados reamostrados, em alturas relativas à torre e com as distâncias longas encurtadas.' },
      { nome: 'Teclas do arranque: "Mechanical-Keyboard: Typing", de M4taiori (Freesound)', ligacao: 'https://freesound.org/s/331428/', licenca: 'CC BY 3.0', texto: 'https://creativecommons.org/licenses/by/3.0/', nota: 'Adaptado: 8 teclas recortadas, com volume igualado e tom variável.' },
      { nome: 'Three.js 0.187.0', ligacao: 'https://threejs.org/', licenca: 'MIT', texto: './vendor/three/LICENSE' },
      { nome: 'Músicas: criadas com ElevenLabs Music', ligacao: 'https://elevenlabs.io/music', nota: 'Licença comercial do plano Starter. Volume igualado e a música do final encurtada.' },
    ],
    resto: 'As vozes do rádio são gravações próprias. As texturas, a restante geometria e os outros sons são gerados por código.',
  },
  en: {
    titulo: 'Credits',
    fechar: 'Close',
    licenca: 'License',
    itens: [
      { nome: 'Terrain: LiDAR Digital Terrain Model, Direção-Geral do Território, Portugal (2024-2025)', ligacao: 'https://cdd.dgterritorio.gov.pt', licenca: 'CC BY 4.0', texto: 'https://creativecommons.org/licenses/by/4.0/', nota: 'Adapted: data resampled, as heights relative to the tower and with long distances shortened.' },
      { nome: 'Start-up keystrokes: "Mechanical-Keyboard: Typing" by M4taiori (Freesound)', ligacao: 'https://freesound.org/s/331428/', licenca: 'CC BY 3.0', texto: 'https://creativecommons.org/licenses/by/3.0/', nota: 'Adapted: 8 keystrokes cut out, levelled and played at varying pitch.' },
      { nome: 'Three.js 0.187.0', ligacao: 'https://threejs.org/', licenca: 'MIT', texto: './vendor/three/LICENSE' },
      { nome: 'Music: created with ElevenLabs Music', ligacao: 'https://elevenlabs.io/music', nota: 'Starter plan commercial license. Volume levelled and the final track shortened.' },
    ],
    resto: 'The radio voices are my own recordings. Textures, the remaining geometry and the other sounds are generated by code.',
  },
};
export const textosDosCreditos = (l = lingua) => CREDITOS[l];

// O botão do som, no canto inferior direito.
const SOM = {
  pt: { nome: 'Som', ligado: 'M: som ligado', desligado: 'M: som desligado' },
  en: { nome: 'Sound', ligado: 'M: sound on', desligado: 'M: sound off' },
};
export const textosDoSom = (l = lingua) => SOM[l];

// O nome de um nível de qualidade, igual ao do botão.
export function nomeDoNivel(nivel, amostras) {
  const textos = QUALIDADE[lingua];
  if (nivel === 'msaa') return amostras > 0 ? textos.msaa(amostras) : textos.semMsaa;
  return { semMsaa: textos.semMsaa, linhas900: textos.linhas900, linhas720: textos.linhas720, leve: textos.nivelLeve }[nivel];
}
export const nomeDoModo = (modo) => QUALIDADE[lingua][modo];

export function chaveDoAno(ano) {
  return MOMENTOS.findLast(([inicio]) => ano + 1e-6 >= inicio)?.[1] ?? 'inicio';
}

export function textoDoAno(ano) {
  return TEXTOS[lingua][chaveDoAno(ano)];
}

// O ano em que começa um texto. O comando (comando.js) muda nestes anos.
export function inicioDoMomento(chave) {
  return MOMENTOS.find(([, c]) => c === chave)[0];
}

// A etiqueta dos acontecimentos assinalados e o nome de cada comando para os
// leitores de ecrã.
const COMANDO = {
  pt: {
    etiqueta: 'novo comando',
    nomes: { oitoBits: 'Comando de 8 bits', dezasseisBits: 'Comando de 16 bits', teclado: 'Setas do teclado' },
  },
  en: {
    etiqueta: 'new controller',
    nomes: { oitoBits: '8-bit controller', dezasseisBits: '16-bit controller', teclado: 'Arrow keys' },
  },
};
export const textosDoComando = (l = lingua) => COMANDO[l];

export function nomeDoLugar(lugar) {
  return LUGARES[lugar] ?? '';
}

export function textoDaQualidade({ modo, parada, nivel, amostras }) {
  const textos = QUALIDADE[lingua];
  const nomes = {
    msaa: amostras > 0 ? textos.msaa(amostras) : textos.semMsaa,
    semMsaa: textos.semMsaa,
    linhas900: textos.linhas900,
    linhas720: textos.linhas720,
    leve: textos.nivelLeve,
  };
  return `${textos.titulo}: ${parada ? textos.parada : textos[modo]}
${nomes[nivel]}`;
}

export function textoDaNota() {
  return QUALIDADE[lingua].nota;
}

// O menu de atalhos: nomes curtos (visíveis) e completos (leitores de ecrã).
const MENU = {
  pt: {
    titulo: 'Atalhos',
    historia: 'Percurso',
    grupos: { carreira: 'Carreira', projetos: 'Projetos' },
    nomes: {
      ba11: { curto: 'FAP-BA11', completo: 'Força Aérea, Base Aérea n.º 11, Beja' },
      salvada: { curto: 'GNR-PTER Salvada', completo: 'GNR, posto territorial da Salvada' },
      moura: { curto: 'GNR-UEPS', completo: 'GNR, UEPS, Moura' },
      portefolio: { curto: 'ricardorato.dev', completo: 'Projeto ricardorato.dev' },
      eatease: { curto: 'Eatease', completo: 'Projeto EatEase' },
      greenlink: { curto: 'GreenLink', completo: 'Projeto GreenLink' },
      agente: { curto: 'Agente de Procura', completo: 'Projeto Agente de Procura' },
    },
  },
  en: {
    titulo: 'Shortcuts',
    historia: 'Journey',
    grupos: { carreira: 'Career', projetos: 'Projects' },
    nomes: {
      ba11: { curto: 'FAP-BA11', completo: 'Air Force, Air Base 11, Beja' },
      salvada: { curto: 'GNR-PTER Salvada', completo: 'GNR, Salvada local station' },
      moura: { curto: 'GNR-UEPS', completo: 'GNR, UEPS, Moura' },
      portefolio: { curto: 'ricardorato.dev', completo: 'Project ricardorato.dev' },
      eatease: { curto: 'EatEase', completo: 'Project EatEase' },
      greenlink: { curto: 'GreenLink', completo: 'Project GreenLink' },
      agente: { curto: 'Search Agent', completo: 'Project Search Agent' },
    },
  },
};

export function textosDoMenu() {
  return MENU[lingua];
}

export function fichaDoLugar(lugar) {
  return FICHAS[lingua][lugar] ?? null;
}
