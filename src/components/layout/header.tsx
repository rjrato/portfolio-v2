"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { WordmarkLogo } from "@/components/ui/wordmark-logo";
import { SocialLinks } from "@/components/ui/social-links";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface HeaderProps {
  dict: Translations;
  lang: Locale;
}

const navItems = ["about", "skills", "projects", "services", "faq", "contact"] as const;

export function Header({ dict, lang }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  useEffect(() => {
    let lastY = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      setIsScrolled(currentY > 20);
      if (currentY < 20) {
        setIsVisible(true);
      } else {
        setIsVisible(currentY < lastY);
      }
      lastY = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isMobileMenuOpen]);

  const scrollToSection = (sectionId: string) => {
    setIsMobileMenuOpen(false);
    requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    });
  };

  const pathname = usePathname();

  return (
    <>
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        isScrolled && !isMobileMenuOpen
          ? "bg-background/80 backdrop-blur-md border-b border-border"
          : "bg-transparent",
        isVisible || isMobileMenuOpen ? "translate-y-0" : "-translate-y-full"
      )}
    >
      <nav className="container px-6 md:px-12 xl:px-16">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <a
            href="#"
            className="inline-flex items-center"
            aria-label="ricardorato.dev"
            onClick={(e) => {
              e.preventDefault();
              setIsMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <WordmarkLogo className="h-6" />
          </a>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item}
                onClick={() => scrollToSection(item)}
                className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary/50"
              >
                {dict.nav[item]}
              </button>
            ))}
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-2">
            {/* Language Switcher — desktop only */}
            <div className="hidden md:flex items-center gap-1 border border-border rounded-md px-2 py-1.5 font-mono text-xs">
              <Link
                href={pathname.replace(`/${lang}`, "/pt")}
                className={cn(
                  "px-1 transition-colors",
                  lang === "pt"
                    ? "text-foreground font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                PT
              </Link>
              <span className="text-muted-foreground">/</span>
              <Link
                href={pathname.replace(`/${lang}`, "/en")}
                className={cn(
                  "px-1 transition-colors",
                  lang === "en"
                    ? "text-foreground font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                EN
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-10 w-10 relative z-10"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
              <span className="sr-only">Toggle menu</span>
            </Button>
          </div>
        </div>
      </nav>

    </header>

    {/* Mobile Fullscreen Menu — rendered at body level to escape header's transform-induced containing block */}
    {mounted && isMobileMenuOpen &&
      createPortal(
        <div
          id="mobile-menu"
          className="md:hidden fixed inset-0 z-40 w-screen h-dvh bg-background/95 backdrop-blur-2xl animate-in fade-in duration-300 overflow-y-auto overflow-x-hidden"
        >
          <div className="flex flex-col items-center justify-center min-h-full w-full gap-10 px-6 pt-20 pb-12">
            <nav className="flex flex-col items-center gap-6">
              {navItems.map((item, i) => (
                <button
                  key={item}
                  onClick={() => scrollToSection(item)}
                  className="text-2xl font-light tracking-tight text-foreground/90 hover:text-primary transition-colors animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both"
                  style={{ animationDelay: `${100 + i * 60}ms` }}
                >
                  {dict.nav[item]}
                </button>
              ))}
            </nav>

            <div
              className="flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both"
              style={{ animationDelay: `${100 + navItems.length * 60}ms` }}
            >
              <SocialLinks iconSize="lg" />
            </div>

            <div
              className="flex items-center gap-1 border border-border rounded-md px-3 py-2 font-mono text-sm animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both"
              style={{ animationDelay: `${160 + navItems.length * 60}ms` }}
            >
              <Link
                href={pathname.replace(`/${lang}`, "/pt")}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  "px-2 transition-colors",
                  lang === "pt"
                    ? "text-foreground font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                PT
              </Link>
              <span className="text-muted-foreground">/</span>
              <Link
                href={pathname.replace(`/${lang}`, "/en")}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  "px-2 transition-colors",
                  lang === "en"
                    ? "text-foreground font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                EN
              </Link>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
