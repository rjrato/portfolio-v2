import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { PrivacySection } from "@/components/sections/privacy-section";
import { Footer } from "@/components/layout/footer";
import type { Locale } from "@/lib/i18n/config";

interface PrivacyPageProps {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: PrivacyPageProps): Promise<Metadata> {
  const { lang } = await params;
  const { privacy } = await getDictionary(lang as Locale);
  return { title: `${privacy.title} | Ricardo Rato`, description: privacy.intro };
}

export default async function PrivacyPage({ params }: PrivacyPageProps) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);

  return (
    <div className="min-h-screen">
      <main>
        <PrivacySection dict={dict.privacy} lang={lang as Locale} />
      </main>
      <Footer dict={dict.footer} lang={lang as Locale} />
    </div>
  );
}
