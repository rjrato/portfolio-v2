import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface PrivacySectionProps {
  dict: Translations["privacy"];
  lang: Locale;
}

export function PrivacySection({ dict, lang }: PrivacySectionProps) {
  return (
    <section className="py-12 md:py-20">
      <div className="container px-6 md:px-12 xl:px-16">
        <div className="max-w-180 mx-auto">
          <Link
            href={`/${lang}/portfolio`}
            className="inline-flex items-center gap-2 py-2 mb-10 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {dict.back}
          </Link>

          <p className="text-primary font-mono text-sm mb-2">{dict.eyebrow}</p>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">{dict.title}</h1>
          <div className="w-20 h-1 bg-primary rounded-full mb-6" />
          <p className="text-sm text-muted-foreground mb-8">{dict.updated}</p>
          <p className="text-foreground leading-relaxed text-base md:text-lg">{dict.intro}</p>

          {dict.sections.map(({ heading, paragraphs, items }) => (
            <div key={heading} className="mt-10 space-y-4 text-muted-foreground leading-relaxed">
              <h2 className="text-xl font-semibold text-foreground">{heading}</h2>
              {paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {items.length > 0 && (
                <ul className="list-disc space-y-2 pl-5 marker:text-primary">
                  {items.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
