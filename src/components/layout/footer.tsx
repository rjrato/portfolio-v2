"use client";

import Link from "next/link";
import { Heart, Coffee } from "lucide-react";
import { SocialLinks } from "@/components/ui/social-links";
import { WordmarkLogo } from "@/components/ui/wordmark-logo";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface FooterProps {
  dict: Translations["footer"];
  lang: Locale;
}

export function Footer({ dict, lang }: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="py-12 border-border">
      <div className="container px-6 md:px-12 xl:px-16">
        <div className="flex flex-col items-center gap-6">
          {/* Wordmark */}
          <WordmarkLogo className="h-12 sm:h-16 md:h-20 lg:h-24 max-w-full" />

          {/* Social Links */}
          <SocialLinks iconSize="md" />

          {/* Made with */}
          <p className="text-sm text-muted-foreground flex items-center gap-1 flex-wrap justify-center">
            {dict.madeWith}
            <Heart className="h-4 w-4 text-destructive inline" />
            {dict.and}
            <Coffee className="h-4 w-4 text-primary inline" />
          </p>

          {/* Copyright */}
          <p className="text-sm text-muted-foreground">
            &copy; {currentYear} Ricardo Rato. {dict.rights}
          </p>

          <Link
            href={`/${lang}/privacy`}
            className="py-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
          >
            {dict.privacy}
          </Link>
        </div>
      </div>
    </footer>
  );
}
