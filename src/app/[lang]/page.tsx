import { getDictionary } from "@/lib/i18n/dictionaries";
import { TerminalSection } from "@/components/sections/terminal-section";
import type { Locale } from "@/lib/i18n/config";

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);

  return (
    <main>
      <TerminalSection dict={dict.terminal} lang={lang as Locale} />
    </main>
  );
}
