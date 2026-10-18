/**
 * Projects Data
 * 
 * Estrutura modular para projetos. Para adicionar um novo projeto:
 * 1. Adicione uma nova entrada ao array `projects`
 * 2. Preencha os campos obrigatórios: id, title, stack
 * 3. Opcionalmente adicione: githubUrl, liveUrl, image
 * 4. Adicione a descrição em `src/lib/i18n/locales/{pt,en}/projects.ts`
 *    dentro de `descriptions`, com a mesma chave do `id`
 *
 * Para remover um projeto:
 * 1. Elimine a entrada correspondente do array
 * 2. Elimine a descrição correspondente nos dicionários
 */

export interface Project {
  /** id do projeto */
  id: string;
  /** Título do projeto */
  title: string;
  /** Stack tecnológica (separada por vírgula no display) */
  stack: string[];
  /** URL do repositório GitHub (opcional) */
  githubUrl?: string;
  /** URL do projeto em produção (opcional) */
  liveUrl?: string;
  /** Caminho para imagem/animação do projeto em /public (opcional) */
  image?: string;
}

export const projects: Project[] = [
  {
    id: "eatease",
    title: "Eatease",
    stack: ["React", "TypeScript", "Next.js", "Supabase", "Vercel"],
    liveUrl: "https://eatease.eu",
    image: "/eatease.webp"
  },
  {
    id: "greenlink",
    title: "Greenlink",
    stack: ["React", "TypeScript", "Next.js", "Supabase", "Vercel"],
    liveUrl: "https://greenlink.pt",
    image: "/greenlink.webp"
  },
  {
    id: "aventuras-no-limits",
    title: "Aventura No Limits",
    stack: ["HTML", "CSS", "JavaScript", "Bootstrap"],
    githubUrl: "https://github.com/rjrato/aventuranolimits",
    liveUrl: "https://www.aventurasnolimits.com/",
    image: "/aventuras-no-limits.webp"
  },
  {
    id: "simon-game",
    title: "Simon Game",
    stack: ["JavaScript", "HTML", "CSS", "Game Dev"],
    githubUrl: "https://github.com/rjrato/Simon-Game",
    liveUrl: "https://main.d30vxygnwrd7hy.amplifyapp.com/",
    image: "/simon-game.mp4"
  },
  {
    id: "pong-game",
    title: "Pong Game",
    stack: ["Python", "Tkinter", "Game Dev"],
    githubUrl: "https://github.com/rjrato/Python-Projects/tree/main/Pong%20Game",
    image: "/pong-game.mp4"
  },
  {
    id: "snake-game",
    title: "Snake Game",
    stack: ["Python", "Tkinter", "Game Dev"],
    githubUrl: "https://github.com/rjrato/Python-Projects/tree/main/Snake%20Game",
    image: "/snake-game.mp4"
  },
  {
    id: "turtle-crossing-game",
    title: "Turtle Crossing",
    stack: ["Python", "Tkinter", "Game Dev"],
    githubUrl: "https://github.com/rjrato/Python-Projects/tree/main/Turtle%20Crossing%20Game",
    image: "/turtle-crossing-game.mp4"
  },
  {
    id: "shieldpass-vault",
    title: "ShieldPass Vault",
    stack: ["Python", "Security", "Encryption"],
    githubUrl: "https://github.com/rjrato/Python-Projects/tree/main/ShieldPass%20Vault",
    image: "/shieldpass-vault.webp"
  },
];

/**
 * Retorna todos os projetos
 */
export function getAllProjects(): Project[] {
  return projects;
}

/**
 * Retorna o número total de projetos
 */
export function getProjectsCount(): number {
  return projects.length;
}
