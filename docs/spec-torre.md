# Spec: Torre — entrada em terminal e animação 3D

> **Estado:** aprovada pelo autor a 24 de dezembro de 2026. Fase 1 aprovada a 25 de dezembro. Fase 2 aprovada para publicação a 26 de dezembro.
> **Revista a 25 de dezembro**, depois de o autor experimentar: o terminal passa a ser uma página própria (ver secção 14).
> **Ramo:** `torre` · **Data:** 24 de dezembro de 2026
> Se uma decisão mudar, esta spec muda antes do código.

## 1. Objetivo

O portfolio passa a servir para **mostrar trabalho**, e não para vender serviços. Quem chega, sobretudo pelo LinkedIn, tem de perceber em poucos segundos quem é o autor e escolher como o quer conhecer:

1. **Portfolio:** a landing page atual, com menos secções.
2. **A história em 3D:** a animação da torre, já feita em Three.js.

| Visitante | Precisa de |
|---|---|
| Recrutador com pressa, muitas vezes no telemóvel | Nome, função, projetos e CV sem esperar |
| Pessoa técnica (frontend, jogos, gráficos) | Chegar à animação com um clique |
| Quem vem da animação | Voltar ao site e encontrar o contacto |

**A pergunta que o ramo tem de responder:** a entrada em terminal resulta, ou atrapalha? Por isso, a fase 1 constrói só o necessário para a experimentar.

### Fora do âmbito
- Converter a animação para React ou usá-la como página principal.
- Mudar o percurso, o ritmo, os textos da história ou as cenas da animação.
- Alterar a base de dados ou os templates de email alojados no Resend.
- A página `/{lang}/privacy`, para onde o email de confirmação aponta e que não existe. É um problema anterior, a tratar à parte.

## 2. Decisões

| # | Decisão | Razão |
|---|---|---|
| D1 | O terminal é uma página própria, em `/{lang}`, sem landing por baixo. A landing fica em `/{lang}/portfolio` | Um scroll por acaso não é uma escolha. Com duas páginas, o botão "voltar", os links diretos e o uso sem JavaScript funcionam |
| D2 | A landing volta a abrir com o hero | O terminal deixa de mostrar a função, por isso é o hero que apresenta o autor |
| D3 | As opções chamam-se "Portfolio" e "A minha história em 3D" | Dizem o que se ganha, não o formato |
| D4 | O projeto chama-se **Torre** ("The Tower" em inglês) e o endereço é `/torre` | É o nome que o autor sempre usou |
| D5 | A animação é servida como ficheiros estáticos, a partir de `public/torre/` | O `main.js` tem listeners globais sem limpeza e não deve partilhar a página com o React |
| D6 | `3D/` fica intacta e ignorada pelo Git. `public/torre/` é a cópia que evolui | `3D/` é a versão entregue e tem ficheiros privados |
| D7 | Serviços e FAQ deixam de se mostrar, mas os ficheiros ficam | Ficam em standby |
| D8 | A animação pode usar `localStorage` para a qualidade e o som | Exceção à regra do projeto, limitada a `/torre` |
| D9 | Nenhuma dependência nova no `package.json` | O Three.js já vem incluído na animação |

## 3. Stack e comandos

Next.js 16.2.4 (App Router), React 19.2.4, TypeScript, Tailwind v4. A animação usa Three.js 0.187.0 em JavaScript puro, sem build.

```bash
npm run dev         # http://localhost:3000
npm run build
npm run lint
npx tsc --noEmit
node tests/torre/<nome>.test.mjs   # testes da animação, um processo por ficheiro
```

**Ponto de partida (24 dez):** o `tsc` passa. O `lint` falha com 15 erros, todos em `3D/`. Em `src/` há só um aviso antigo, em `use-toast.ts`.

## 4. Estrutura

```text
docs/spec-torre.md                          esta spec
public/torre/                               cópia de 3D/simulacao/, sem docs/
tests/torre/                                cópia de 3D/tests/, com os caminhos ajustados
src/app/[lang]/page.tsx                     só o terminal
src/app/[lang]/portfolio/page.tsx           novo: a landing
src/components/sections/terminal-section.tsx   novo: o terminal
src/components/sections/terminal-menu.tsx      novo: as opções e o teclado (client)
src/components/ui/terminal-logo.tsx            novo: logótipo em blocos, a cores
src/components/ui/typed-text.tsx               novo: escreve uma linha
src/lib/i18n/locales/{pt,en}/terminal.ts       novo: textos do terminal
src/lib/torre.ts                               novo: torreUrl(lang, { start })
```

**Ficheiros alterados:** `[lang]/page.tsx`, `[lang]/layout.tsx`, `header.tsx`, `about-section.tsx`, `projects-section.tsx`, `project-card.tsx`, `contact-form.tsx`, `actions/contact.ts`, `data/projects.ts`, dicionários, `globals.css`, `proxy.ts`, `next.config.ts`, `eslint.config.mjs`, `ARCHITECTURE.md`, `DESIGN-SYSTEM.md` e `README.md`.

`hero-section.tsx` continua a ser usado, agora em `/{lang}/portfolio`.

## 5. O terminal

### 5.1 Composição

```text
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│   <RicardoRato />        (blocos: sinais a azul, nome claro)  │
│                                                              │
│   Hello! How would you like to meet me?                      │
│                                                              │
│   › [1] Portfolio                                            │
│         Projects, experience and contact                     │
│     [2] My story in 3D                                       │
│         From 1980s pixels to modern graphics · best on       │
│         desktop, with sound                                  │
│                                                              │
│   > █                                                        │
│                                                              │
│   Press 1 or 2, or simply click   Resume  GitHub  LinkedIn  PT  EN  │
└──────────────────────────────────────────────────────────────┘
```

### 5.2 Textos

| Chave | PT | EN |
|---|---|---|
| `question` | Olá! Como me queres conhecer? | Hello! How would you like to meet me? |
| `portfolio.label` | Portfolio | Portfolio |
| `portfolio.description` | Projetos, percurso e contacto | Projects, experience and contact |
| `story.label` | A minha história em 3D | My story in 3D |
| `story.description` | Dos píxeis dos anos 80 aos gráficos de hoje · melhor em computador, com som | From 1980s pixels to modern graphics · best on desktop, with sound |
| `loading` | A carregar | Loading |
| `hint` | Carrega em 1 ou 2, ou simplesmente clica | Press 1 or 2, or simply click |
| `hintTouch` | Toca numa opção | Tap an option |
| `resume` | Currículo | Resume |

### 5.3 Aspeto
- Fundo próprio, liso e quase preto, com os tokens `--terminal*`. O `AuroraBackground` só existe na landing. Sem janela falsa, botões de macOS ou efeito de ecrã antigo.
- Texto em cinza claro, nome do logótipo a branco e azul do site (`text-primary`) no logótipo, na opção ativa e no cursor. O âmbar fica reservado à animação.
- Tipo de letra monoespaçado em todo o terminal. Os links do fundo são texto, sem ícones.
- A opção ativa tem `›` além da cor, para não depender só dela.
- **Logótipo:** letras de blocos, com `<`, `/` e `>` a azul. É desenhado em SVG a partir de uma grelha, porque a fonte carregada não tem os caracteres de bloco e as letras desalinhavam. É o mesmo em todos os ecrãs, desde 320 px.
- Altura do ecrã, sem scroll. Só em ecrãs muito baixos, ou com zoom, a página cresce para nada ficar cortado.

### 5.4 Movimento
- Só a pergunta se escreve letra a letra, em **800 ms no máximo**. O resto aparece logo e já funciona.
- O espaço da pergunta e o do estado "A carregar" estão reservados desde o início, para nada saltar.
- O cursor azul pisca enquanto espera por uma escolha, também com `prefers-reduced-motion`: é o sinal de que o terminal está à espera e não há deslocação. Nesse modo, a pergunta aparece inteira.

### 5.5 Interação

| Ação | Resultado |
|---|---|
| Clique ou toque na opção 1, ou tecla `1` | Abre `/{lang}/portfolio` |
| Clique ou toque na opção 2, ou tecla `2` | Abre a animação no mesmo separador |
| `↑` / `↓` | Muda de opção |
| `Enter` | Abre a opção ativa |
| `Tab` | Percorre as opções e os links |
| Scroll | Nada |

- **Estado "A carregar":** ao escolher, a linha de comando mostra o número da opção e, por baixo, "A carregar Portfolio" com um indicador. Fica até a página seguinte aparecer, com um mínimo de 400 ms para se conseguir ler. Não mostra percentagens, porque não há um valor real para mostrar.
- Depois de escolher, as outras teclas e cliques nas opções são ignorados. Ao voltar atrás, o terminal está de novo à espera.
- Ctrl, Alt, Meta ou Shift mantêm o comportamento normal do browser, como abrir noutro separador.

### 5.6 Acessibilidade
- As opções são `<a href>` verdadeiros, dentro de um `<nav>` com nome. Funcionam sem JavaScript.
- O `h1` é "Ricardo Rato", só para leitores de ecrã e motores de busca. O logótipo tem `aria-hidden`.
- O leitor de ecrã recebe a pergunta uma vez, e o estado "A carregar" é anunciado (`role="status"`).
- Alvos de toque com pelo menos 44 px, foco sempre visível e contraste AA.

### 5.7 Cabeçalho
O `Header` só existe na landing. O seu logótipo leva ao terminal.

### 5.8 Estilo de código

```tsx
// src/components/sections/terminal-section.tsx
import { TerminalLogo } from "@/components/ui/terminal-logo";
import { TerminalMenu } from "@/components/sections/terminal-menu";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface TerminalSectionProps {
  dict: Translations["terminal"];
  lang: Locale;
}

export function TerminalSection({ dict, lang }: TerminalSectionProps) {
  return (
    <section className="flex min-h-svh flex-col bg-terminal font-mono text-terminal-foreground">
      <div className="container px-6 md:px-12 xl:px-16">
        <h1 className="sr-only">{dict.name}</h1>
        <TerminalLogo />
        <TerminalMenu dict={dict} lang={lang} />
      </div>
    </section>
  );
}
```

Componentes em kebab-case, imports com `@/`, `page.tsx` só com composição e chaves iguais nos dois dicionários.

## 6. A Torre em `/torre`

### 6.1 Ficheiros
Copiar `3D/simulacao/` para `public/torre/`, **exceto `simulacao/docs/`** (4,3 MB de imagens de trabalho). Copiar `3D/tests/` para `tests/torre/`, trocando `../simulacao/` por `../../public/torre/`.

**Nunca copiar** outra coisa de `3D/`: tem textos pessoais, fotografias de terceiros e material da UC, e a própria animação apresenta este repositório como código aberto. Antes do primeiro commit, rever a lista de ficheiros e procurar dados pessoais nos comentários.

### 6.2 Endereços
- **`next.config.ts`:** redirecionar `/torre` para `/torre/index.html`. Os redirects correm antes do proxy.
- **`src/proxy.ts`:** excluir `torre/` do matcher. Hoje, `.html`, `.js`, `.css`, `.mp3` e `.wav` seriam redirecionados para `/en/torre/...`.
- **`index.html`:** o import map passa de `/vendor/three/...` para `./vendor/three/...`.
- **`eslint.config.mjs`:** ignorar `3D/**`, `public/torre/**` e `tests/torre/**`.
- **CSP:** não deve precisar de mudanças. Confirmar na consola.

O link vem sempre de `torreUrl(lang)`, porque a animação abre em português por omissão:

| Origem | Endereço |
|---|---|
| PT | `/torre/index.html` |
| EN | `/torre/index.html?lang=en` |
| Qualquer link do site (terminal, Sobre, cartão) | o mesmo, com `inicio=1` |

Usa-se `<a>`, e não `<Link>`, porque a animação está fora do Next.

### 6.3 Mudanças na animação
As specs da animação estão fechadas. Aprovar esta spec autoriza **apenas** estas mudanças, e só em `public/torre/`:

1. **Título** da página: "Torre · Ricardo Rato" ou "The Tower · Ricardo Rato".
2. **Voltar ao site:** link sempre visível, também no arranque, para `/{lang}`.
3. **Final:** "Vamos conversar" ("Let's talk") ao lado de "Recomeçar", para `/{lang}/portfolio#contact`.
4. **Painel e detalhes técnicos** (revisto a 25 de dezembro): a história passa a título do painel, e a era fica numa legenda pequena ("Gráficos: 16 bits"). A técnica da era, os FPS, a qualidade e "Medir as eras" ficam escondidos e abrem com o botão ou a tecla **T**. Mudar a qualidade com Q também os abre, para se ver o resultado. Tudo em PT e EN.
5. **Créditos:** painel acessível com a DGT (CC-BY 4.0), as teclas de M4taiori (CC-BY 3.0), o Three.js (MIT) e as músicas (ElevenLabs), com as licenças e a indicação das adaptações.
6. **Arranque com `inicio=1`:** a escolha no terminal do site já é o consentimento, por isso a pergunta "Confirma que a simulação pode ser iniciada?" desaparece. As características escrevem-se na mesma e a simulação arranca logo a seguir. Se o browser ainda não deixar tocar som, arranca em silêncio, e o som da visita entra no primeiro clique ou tecla.

   Uma visita direta a `/torre`, sem `inicio=1`, mantém a pergunta: ali ainda ninguém escolheu nada, e a resposta desbloqueia o som.
7. **Erro:** sem WebGL2, a mensagem inclui o link para o site.
8. **Ficha do ricardorato.dev:** deixa de falar em consultoria, e as capturas mostram o site novo.
9. **Barra de comandos:** ganha "T: detalhes técnicos" e "Créditos". Os atalhos das eras e da qualidade passam para os detalhes, e em ecrãs de toque escondem-se os que precisam de teclado ou rato.

Os links têm de funcionar com rato, teclado e toque, sem mexer no scroll nem disparar atalhos.

### 6.4 Telemóvel
A opção 2 avisa que a experiência é melhor em computador, mas não a bloqueia.

**Revisto a 26 de dezembro**, depois de o autor experimentar no telemóvel. Até 700 px de largura, ou num telemóvel deitado:
- A caixa dos atalhos e a da história começam fechadas. Ficam os botões "Carreira & Projetos" e "Percurso · ano", que abrem uma de cada vez. Escolher um atalho fecha a caixa.
- A barra fica só com "Scroll: avançar" e "Créditos", também nos binóculos. No arranque, fica só "Saltar".
- Não se mostram teclas, a língua nem os detalhes técnicos: a língua vem do link do site.
- Uma caixa aberta toma o lugar da ficha.
- Os binóculos e a galeria ficam ao centro do espaço livre por cima das caixas e deslocam-se quando estas abrem ou fecham. Deitado, a ficha fica ao lado.
- Ao alto, o campo de visão vertical abre de 50 até 80 graus, para a imagem não parecer ampliada.
- Arrastar o dedo para os lados roda o olhar. Na vertical, continua a ser scroll.

## 7. A landing

### 7.1 Secções
Em `/{lang}/portfolio`. Ordem: hero, Sobre, Competências, Projetos, Contacto, rodapé.

Serviços e FAQ saem de `page.tsx` e do menu. Os componentes e os textos ficam no repositório, sem alterações.

**Hero:** "Crio aplicações web e mobile, da ideia ao lançamento. Movido pela curiosidade, pelo sol e por café." / "I build web and mobile apps, from idea to launch. Fueled by curiosity, sunshine and coffee."

Em português, a página trata o visitante por "tu", como o terminal.

### 7.2 Sobre
- Acrescentar a formação: "Estou a concluir a licenciatura em Engenharia Informática, com fim previsto para julho de 2027." / "I am completing a degree in Computer Engineering, expected in July 2027."
- Depois do parágrafo sobre a Força Aérea e a GNR, um botão só com contorno: **"Ver a minha história em 3D →"** / **"See my story in 3D →"**. A seta é azul, e só a citação final usa barra e itálico.

### 7.3 Projetos

| Ordem | `id` | PT / EN | Etiqueta | Links |
|---|---|---|---|---|
| 1 | `torre` | Torre / The Tower | — | animação |
| 2 | `eatease` | Eatease | — | eatease.eu |
| 3 | `greenlink` | Greenlink | — | greenlink.pt |
| 4 | `aventuras-no-limits` | Aventuras no Limits | Freelance | site e GitHub atuais |
| 5 | `agente-procura` | Agente de Procura / Search Agent | — | `github.com/rjrato/academic-projects/tree/main/AI` |

- **Torre:** "O meu percurso contado numa animação 3D em tempo real. Sobe-se a torre de vigia onde passei os verões, e os gráficos evoluem de 1 bit até Monte Carlo." / "My journey as a real-time 3D animation. You climb the fire lookout where I spent my summers while the graphics evolve from 1-bit to Monte Carlo." Stack: Three.js, WebGL2, GLSL, JavaScript, Web Audio.
- **Agente:** "Drones limpam um derrame de petróleo com o menor número de ações, usando A* e Greedy Search com reinícios aleatórios." / "Drones clean up an oil spill in the fewest possible actions, using A* and Greedy Search with random restarts." Stack: A*, Greedy Search, Bitboards.
- O nome atual, "Aventura No Limits", passa a "Aventuras no Limits".
- Os títulos passam para os dicionários, porque dois são traduzidos.
- O cartão inteiro é clicável. O da Torre abre no mesmo separador, para o botão "voltar" do browser funcionar.
- Saem de `projects.ts` e dos dicionários: `simon-game`, `pong-game`, `snake-game`, `turtle-crossing-game` e `shieldpass-vault`. O código continua no GitHub.
- Imagens novas em WebP, com menos de 200 KB: uma da Torre (a mesma vista em duas eras) e uma do Agente por língua, porque o painel tem texto.

### 7.4 Contacto
"Serviço de interesse" passa a **"Motivo do contacto"** / **"Reason for contact"**:

| Valor | PT | EN |
|---|---|---|
| `job-opportunity` | Oportunidade de emprego | Job opportunity |
| `project` | Projeto | Project |
| `other` | Outro | Other |

- Subtítulo: "Tens uma vaga, um projeto ou só uma boa pergunta? Escreve-me." / "Got a role, a project or just a good question? Drop me a line."
- O formulário e o Zod mudam juntos. A coluna `service` e a variável do email mantêm o nome, por isso **não há migração** e os contactos antigos ficam como estão.

### 7.5 Metadados
Título, Open Graph e Twitter passam a "Ricardo Rato | Full Stack Software Engineer". Descrição: "Full stack software engineer. See my projects, or explore my story as a real-time 3D animation." Retiram-se as referências a consultoria.

## 8. Plano e tarefas

A fase 1 responde à pergunta do ramo. **A fase 2 só começa se o autor aprovar o terminal.**

### Fase 1: experimentar a entrada
- [x] **T1. Servir a animação.** Cópia, redirect, proxy, import map e lint.
  - *Aceitação:* `/torre` abre em PT e EN, sem erros na consola nem pedidos falhados.
  - *Verificar:* `lint`, os 18 testes da animação e uma visita com som.
- [x] **T2. Terminal.** Componentes, textos e `torreUrl`, no lugar do hero.
  - *Aceitação:* tudo na secção 5, exceto o cabeçalho.
  - *Verificar:* teclado, movimento reduzido, sem JavaScript, e 320, 768, 1024 e 1440 px.
- [x] **T3. Cabeçalho.** Escondido no terminal.
  - *Verificar:* Tab, scroll nos dois sentidos e menu do telemóvel.
- [ ] **T4. Ida e volta.** `inicio=1`, "Voltar ao site" e "Vamos conversar".
  - *Verificar:* com e sem som desbloqueado, no Chrome, Edge e Firefox.
  - *Estado (24 dez):* feito e verificado no Chrome, com som. Falta o Edge, o Firefox, o arranque com o som bloqueado e um telemóvel real.

**Acrescentado durante a T4:** as imagens dos projetos têm agora as dimensões em `projects.ts` (`imageSize`). Sem elas, a página crescia ao carregar e `#contact` parava na FAQ.

- [x] **T4b. Ajustes do autor (25 dez).** Terminal em página própria, hero de volta, fundo, logótipo a cores, cursor e estado "A carregar" (secção 14).
  - *Verificar:* as duas opções com rato e teclado, voltar atrás a partir das duas, `/{lang}/portfolio#contact`, e 320, 768 e 1440 px.

**Ponto de decisão:** o autor experimenta e, se possível, pede a duas pessoas, uma delas não técnica, que abram o site sem explicações. Decide: aprovar, ajustar ou voltar ao hero.

### Fase 2: conteúdo
- [x] **T5.** Retirar Serviços e FAQ da página e do menu.
- [x] **T6.** Projetos, etiqueta e imagens.
- [x] **T7.** Sobre e metadados.
- [x] **T8.** Formulário e Server Action. *Falta um envio real, que só se faz com autorização do autor.*
- [x] **T9.** Painel novo, detalhes técnicos, ficha, créditos e erro sem WebGL2 na animação.
- [x] **T10.** Atualizar `ARCHITECTURE.md`, `DESIGN-SYSTEM.md` e `README.md`, incluindo a exceção do `localStorage`.

**Dependências:** T4 depende de T1 e T2; T3 depende de T2. Na fase 2, T10 é a última. **A T9 tem de estar feita antes de publicar**, porque inclui os créditos obrigatórios.

## 9. Testes

O portfolio não tem framework de testes, e esta spec não acrescenta nenhum.

- **Em cada tarefa:** `lint`, `tsc --noEmit` e `build`.
- **Animação:** os 19 testes em Node, sempre que `public/torre/` mudar.
- **Browser:** os percursos de cada tarefa, em PT e EN, com a consola aberta.
- **Formulário:** validação e envio só com autorização do autor, porque um envio escreve na base de dados e manda emails.

## 10. Critérios de sucesso

- [ ] O logótipo, a pergunta e as duas opções veem-se sem scroll a 320 × 568, 768 × 1024 e 1440 × 900.
- [ ] As duas opções funcionam com rato, toque, teclado e sem JavaScript.
- [ ] A pergunta acaba de se escrever em 800 ms, sem mover o resto da página.
- [ ] A página inicial não descarrega ficheiros de `/torre/` antes de o visitante escolher.
- [ ] No Lighthouse móvel: acessibilidade ≥ 95, CLS < 0,1 e LCP < 2,5 s.
- [ ] `/torre`, `/torre/` e `/torre/index.html` abrem a animação.
- [ ] Da animação volta-se ao site e ao contacto na mesma língua.
- [ ] Escrever `1`, `2`, `r` ou `l` no formulário só escreve essas letras.
- [ ] Não há links para `#services` nem `#faq`.
- [ ] `git ls-files` não mostra nada de `3D/`.
- [ ] `lint`, `tsc`, `build` e os testes da animação passam.
- [ ] Na experiência com pessoas, ninguém fica sem saber o que fazer no primeiro ecrã.

## 11. Limites

**Sempre**
- Trabalhar no ramo `torre`, uma tarefa de cada vez.
- Ler o guia em `node_modules/next/dist/docs/` antes de usar uma API do Next.
- Rever `git status` antes de cada commit.

**Perguntar primeiro**
- Commit, push, pull request ou publicação.
- Dependências novas ou mudanças na base de dados.
- Qualquer mudança na animação fora da secção 6.3.
- Apagar ficheiros, incluindo os vídeos dos projetos retirados e o `hero-section.tsx`.

**Nunca**
- Alterar `3D/` ou publicar ficheiros seus fora de `simulacao/`.
- Pôr no repositório ou no site dados pessoais que o autor não tenha aprovado.
- Editar `public/torre/vendor/`.

## 12. Riscos

| Risco | Resposta |
|---|---|
| O terminal afasta quem não é técnico | Opções em linguagem simples, links diretos para `/{lang}/portfolio` e teste com pessoas |
| O som não passa de uma página para a outra | Arranca em silêncio, e o som entra no primeiro gesto (6.3) |
| Animação pesada em portáteis fracos | A qualidade automática já existe, e só carrega quem a escolhe |
| `public/torre/` e `3D/` divergem | É intencional: `3D/` é a versão entregue (D6) |
| A galeria da animação mostra o site antigo | Refazer a captura do ricardorato.dev depois da fase 2 |

## 13. Respostas do autor (24 de dezembro)

1. **Nome em inglês:** "The Tower".
2. **Segunda pergunta:** eliminada para quem escolhe a animação no terminal (6.3).
3. **Licenciatura:** "julho de 2027" / "expected July 2027" pode aparecer no site.
4. **Imagem do Agente:** o painel que aparece na animação.

## 14. Ajustes do autor (25 de dezembro)

Depois de experimentar a primeira versão:

1. O scroll não leva à landing: só a opção 1 a abre.
2. O terminal tem fundo próprio, diferente do da landing.
3. O logótipo passa a letras de blocos com as cores do original.
4. Sai "Ricardo Rato / Full Stack Software Engineer". Fica só "Hello! How would you like to meet me?".
5. O cursor azul pisca, a sinalizar que espera por uma escolha.
6. Ao escolher, aparece um estado "A carregar".

O autor tinha dúvidas entre abrir a landing no hero ou no Sobre. Ficou o hero (D2), a confirmar por ele ao experimentar.
