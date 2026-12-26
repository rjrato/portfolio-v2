import Link from "next/link";
import { TerminalLogo } from "@/components/ui/terminal-logo";
import { TypedText } from "@/components/ui/typed-text";
import { TerminalMenu } from "@/components/sections/terminal-menu";
import { cn } from "@/lib/utils";
import { resumeUrl, socialLinks } from "@/lib/data/social";
import { locales, type Locale } from "@/lib/i18n/config";
import type { Translations } from "@/lib/i18n/dictionaries";

interface TerminalSectionProps {
  dict: Translations["terminal"];
  lang: Locale;
}

const LINK_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 outline-none transition-colors hover:text-terminal-foreground focus-visible:ring-2 focus-visible:ring-ring";

export function TerminalSection({ dict, lang }: TerminalSectionProps) {
  const links = [
    ...(resumeUrl ? [{ name: dict.resume, url: resumeUrl }] : []),
    ...socialLinks,
  ];

  return (
    <section className="flex min-h-svh flex-col font-mono text-terminal-foreground">
      {/* Fixo, para cobrir também a zona da barra de endereço no telemóvel. */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-terminal" />

      <div className="container flex grow flex-col px-6 pt-4 pb-1 md:px-12 md:pt-10 md:pb-6 xl:px-16">
        <div className="my-auto">
          <h1 className="sr-only">{dict.name}</h1>
          <TerminalLogo className="mb-6 max-w-3xl md:mb-12" />

          <p className="mb-3 text-base md:mb-4 md:text-lg">
            <TypedText text={dict.question} />
          </p>
          <TerminalMenu dict={dict} lang={lang} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 text-sm text-terminal-muted">
          <p>
            <span className="pointer-coarse:hidden">{dict.hint}</span>
            <span className="hidden pointer-coarse:inline">{dict.hintTouch}</span>
          </p>
          <div className="-mx-2 flex flex-wrap items-center">
            {links.map((link) => (
              <a
                key={link.name}
                href={link.url}
                target={link.url.startsWith("mailto:") ? undefined : "_blank"}
                rel="noopener noreferrer"
                className={LINK_CLASS}
              >
                {link.name}
              </a>
            ))}
            <nav aria-label={dict.languageLabel} className="flex">
              {locales.map((locale) => (
                <Link
                  key={locale}
                  href={`/${locale}`}
                  hrefLang={locale}
                  aria-current={locale === lang ? "true" : undefined}
                  className={cn(
                    LINK_CLASS,
                    "uppercase",
                    locale === lang &&
                      "font-bold text-terminal-foreground underline underline-offset-4"
                  )}
                >
                  {locale}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
