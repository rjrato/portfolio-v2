import { torreUrl } from "@/lib/torre";
import type { Locale } from "@/lib/i18n/config";
import type { Translations } from "@/lib/i18n/dictionaries";

/**
 * Projects Data
 *
 * Para adicionar um projeto:
 * 1. Adicione uma entrada ao array `projects` (id e stack são obrigatórios)
 * 2. Adicione o título e a descrição, com a mesma chave do `id`, em
 *    `src/lib/i18n/locales/{pt,en}/projects.ts` (`titles` e `descriptions`)
 *
 * Para remover um projeto, elimine a entrada e os textos nos dois dicionários.
 */

type ProjectTexts = Translations["projects"];

export interface Project {
  /** id do projeto */
  id: keyof ProjectTexts["titles"];
  /** Etiqueta ao lado do título (opcional) */
  label?: keyof ProjectTexts["labels"];
  /** Stack tecnológica (separada por vírgula no display) */
  stack: string[];
  /** URL do repositório GitHub (opcional) */
  githubUrl?: string;
  /** URL do projeto em produção (opcional). Uma função, se depender da língua */
  liveUrl?: string | ((lang: Locale) => string);
  /** Caminho para imagem/animação do projeto em /public (opcional). Uma função, se tiver texto traduzido */
  image?: string | ((lang: Locale) => string);
  /** Dimensões reais do ficheiro. Reservam o espaço, para a página não saltar ao carregar */
  imageSize?: { width: number; height: number };
}

export const projects: Project[] = [
  {
    id: "torre",
    stack: ["Three.js", "WebGL2", "GLSL", "JavaScript", "Web Audio"],
    liveUrl: (lang) => torreUrl(lang, { start: true }),
    image: "/torre-eras.webp",
    imageSize: { width: 1600, height: 750 },
  },
  {
    id: "eatease",
    stack: ["React", "TypeScript", "Next.js", "Supabase", "Vercel"],
    liveUrl: "https://eatease.eu",
    image: "/eatease.webp",
    imageSize: { width: 1827, height: 849 },
  },
  {
    id: "greenlink",
    stack: ["React", "TypeScript", "Next.js", "Supabase", "Vercel"],
    liveUrl: "https://greenlink.pt",
    image: "/greenlink.webp",
    imageSize: { width: 1283, height: 823 },
  },
  {
    id: "aventuras-no-limits",
    label: "freelance",
    stack: ["HTML", "CSS", "JavaScript", "Bootstrap"],
    githubUrl: "https://github.com/rjrato/aventuranolimits",
    liveUrl: "https://www.aventurasnolimits.com/",
    image: "/aventuras-no-limits.webp",
    imageSize: { width: 1654, height: 780 },
  },
  {
    id: "agente-procura",
    stack: ["A*", "Greedy Search", "Bitboards"],
    githubUrl: "https://github.com/rjrato/academic-projects/tree/main/AI",
    image: (lang) => `/agente-procura-${lang}.webp`,
    imageSize: { width: 1600, height: 1000 },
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
