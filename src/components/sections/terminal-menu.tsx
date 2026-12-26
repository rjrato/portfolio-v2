"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { torreUrl } from "@/lib/torre";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface TerminalMenuProps {
  dict: Translations["terminal"];
  lang: Locale;
}

/** Tempo mínimo do estado "A carregar", para não ser só um clarão. */
const MIN_LOADING_MS = 400;

export function TerminalMenu({ dict, lang }: TerminalMenuProps) {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const timerRef = useRef<number | undefined>(undefined);

  const portfolioUrl = `/${lang}/portfolio`;
  const options = [
    { ...dict.portfolio, href: portfolioUrl },
    { ...dict.story, href: torreUrl(lang, { start: true }) },
  ];

  useEffect(() => {
    router.prefetch(portfolioUrl);
  }, [router, portfolioUrl]);

  // Ao voltar atrás, o browser pode repor a página tal como estava, ainda "a carregar".
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      window.clearTimeout(timerRef.current);
      setChosen(null);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.repeat) return;

      if (e.key === "1" || e.key === "2") {
        e.preventDefault();
        linkRefs.current[Number(e.key) - 1]?.click();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const count = linkRefs.current.length;
        const step = e.key === "ArrowDown" ? 1 : -1;
        linkRefs.current[(active + step + count) % count]?.focus();
      } else if (e.key === "Enter" && e.target === document.body) {
        // Com o foco num link, o Enter já é do link.
        e.preventDefault();
        linkRefs.current[active]?.click();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [active]);

  const handleChoose = (e: MouseEvent, index: number) => {
    // Abrir noutro separador ou janela continua a ser com o browser.
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (chosen !== null) return;

    setActive(index);
    setChosen(index);
    const { href } = options[index];
    timerRef.current = window.setTimeout(() => {
      // A animação está fora do Next, por isso é uma navegação normal.
      if (index === 0) router.push(href);
      else window.location.assign(href);
    }, MIN_LOADING_MS);
  };

  return (
    <>
      <nav aria-label={dict.menuLabel}>
        <ol className="space-y-1 md:space-y-2">
          {options.map((option, i) => {
            const isActive = i === active;
            return (
              <li key={option.href}>
                <a
                  ref={(el) => {
                    linkRefs.current[i] = el;
                  }}
                  href={option.href}
                  onClick={(e) => handleChoose(e, i)}
                  onFocus={() => chosen === null && setActive(i)}
                  onPointerEnter={() => chosen === null && setActive(i)}
                  className={cn(
                    "flex w-fit gap-3 rounded-md py-2 pr-3 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring",
                    chosen !== null && chosen !== i && "opacity-40"
                  )}
                >
                  <span aria-hidden="true" className={cn("text-primary", !isActive && "invisible")}>
                    ›
                  </span>
                  <span>
                    <span
                      className={cn(
                        "block text-base transition-colors md:text-lg",
                        isActive && "text-primary"
                      )}
                    >
                      [{i + 1}] {option.label}
                    </span>
                    <span className="block text-sm leading-relaxed text-terminal-muted">
                      {option.description}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="mt-4 text-base md:mt-6 md:text-lg">
        <p aria-hidden="true" className="flex h-7 items-center gap-3">
          <span className="text-terminal-muted">&gt;</span>
          {chosen === null ? (
            <span className="terminal-cursor h-5 w-2.5 bg-primary" />
          ) : (
            <span>{chosen + 1}</span>
          )}
        </p>
        <p role="status" className="h-7 text-primary">
          {chosen !== null && (
            <>
              {dict.loading} {options[chosen].label}{" "}
              <span aria-hidden="true" className="terminal-spinner" />
            </>
          )}
        </p>
      </div>
    </>
  );
}
