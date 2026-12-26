import type { Locale } from "@/lib/i18n/config";

interface TorreUrlOptions {
  /** Salta a pergunta do arranque: o visitante já escolheu a animação. */
  start?: boolean;
}

/** Endereço da animação 3D (estática, em public/torre), na língua do site. */
export function torreUrl(lang: Locale, { start = false }: TorreUrlOptions = {}) {
  const params = new URLSearchParams();
  // A animação abre em português por omissão.
  if (lang !== "pt") params.set("lang", lang);
  if (start) params.set("inicio", "1");
  const query = params.toString();
  return `/torre/index.html${query ? `?${query}` : ""}`;
}
