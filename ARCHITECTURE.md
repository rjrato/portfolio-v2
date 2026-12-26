# ARCHITECTURE.md

> Single source of truth for all architectural decisions in this project.  
> Every structural or tooling decision made during development should be reflected here.  
> Principles: **Clean Code** · **SOLID** · **Consistency over cleverness**

---

## 1. Project Overview

Personal portfolio website that shows work. A terminal-style entry page offers two paths: the portfolio (landing page) or The Tower, a 3D animation of the author's life.

**Target audience:** Recruiters and technical people, mostly arriving from LinkedIn.

**Goals:**
- Let visitors choose how to meet the author
- Showcase projects, with The Tower first
- Provide a simple, secure contact mechanism
- Be maintainable and easy to extend by a solo developer

---

## 2. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router) | React 19, `proxy.ts` instead of `middleware.ts` |
| Language | TypeScript | Strict mode enabled |
| Styling | Tailwind CSS v4 | Configured in `globals.css` (no `tailwind.config.ts`), semantic tokens only |
| UI Components | shadcn/ui (Radix) | Copied into `components/ui/`, fully owned |
| Database | Supabase (PostgreSQL) | `contacts` table only |
| ORM | Drizzle ORM (`postgres-js` driver) | Schema, migrations, and type-safe queries |
| Validation | Zod v4 | Server Actions |
| Email | Resend (hosted templates) | Notification to owner + confirmation to sender |
| Bot protection | Cloudflare Turnstile | Contact form only |
| Analytics | Vercel Analytics | Rendered in production only |
| Deployment | Vercel | Automatic preview deployments |
| i18n | Custom (URL segment + `proxy.ts`) | `pt` (PT-PT) and `en` locales |

---

## 3. Folder Structure

```
portfolio-v2/
├── docs/                                # Specs
├── public/                              # Static assets (project images, icons, logos)
│   └── torre/                           # The Tower — static Three.js animation (see Section 15)
├── tests/torre/                         # Tests of the animation (plain Node)
├── src/
│   ├── app/
│   │   ├── layout.tsx                   # Minimal root layout — imports globals.css, returns children
│   │   ├── globals.css                  # Design tokens, Tailwind v4 theme, container utility
│   │   ├── icon.png / icon.svg / apple-icon.png / favicon.ico / manifest.json
│   │   └── [lang]/                      # Dynamic locale segment (pt, en)
│   │       ├── layout.tsx               # Owns <html>/<body>: fonts, metadata, viewport, Analytics
│   │       ├── page.tsx                 # Entry page — the terminal menu
│   │       ├── privacy/page.tsx         # Privacy policy — linked from the footer, form and confirmation email
│   │       └── portfolio/page.tsx       # Landing page — AuroraBackground + all scroll sections
│   ├── components/
│   │   ├── ui/                          # Primitives — stateless, reusable anywhere
│   │   │   ├── aurora-background.tsx    # WebGL background of the landing page
│   │   │   ├── badge.tsx, button.tsx, card.tsx, input.tsx, label.tsx,
│   │   │   │   select.tsx, spinner.tsx, textarea.tsx, toast.tsx, toaster.tsx
│   │   │   ├── fade-in.tsx              # Scroll-triggered fade wrapper
│   │   │   ├── skill-icon.tsx
│   │   │   ├── social-links.tsx         # Also exports GitHubIcon / LinkedInIcon
│   │   │   ├── terminal-logo.tsx        # Block-letter logo (SVG grid)
│   │   │   ├── turnstile-widget.tsx
│   │   │   ├── typed-text.tsx           # CSS-only typing effect
│   │   │   └── wordmark-logo.tsx        # Inline SVG wordmark
│   │   ├── sections/                    # Scroll sections of the landing page
│   │   │   ├── terminal-section.tsx     # Entry page
│   │   │   ├── terminal-menu.tsx        # Its options: keyboard, loading state
│   │   │   ├── hero-section.tsx
│   │   │   ├── about-section.tsx
│   │   │   ├── skills-section.tsx
│   │   │   ├── projects-section.tsx
│   │   │   ├── project-card.tsx
│   │   │   ├── services-section.tsx     # Standby — not rendered
│   │   │   ├── faq-section.tsx          # Standby — not rendered
│   │   │   ├── contact-section.tsx
│   │   │   └── contact-form.tsx         # Calls the submitContact Server Action via useActionState
│   │   ├── layout/                      # Structural chrome
│   │   │   ├── header.tsx
│   │   │   └── footer.tsx
│   │   └── theme-provider.tsx           # next-themes wrapper (currently not mounted)
│   ├── lib/
│   │   ├── i18n/
│   │   │   ├── config.ts                # locales, defaultLocale, Locale type, isValidLocale()
│   │   │   ├── dictionaries.ts          # getDictionary(lang) — dynamic import; Translations type
│   │   │   └── locales/
│   │   │       ├── pt/                  # PT-PT dictionaries (one file per section + index.ts)
│   │   │       └── en/                  # EN dictionaries (same keys)
│   │   ├── data/
│   │   │   ├── projects.ts              # Static project definitions
│   │   │   ├── skills.ts                # Static skills, grouped by category
│   │   │   └── social.ts                # Social links + resume URL
│   │   ├── supabase/
│   │   │   └── server.ts                # Server Supabase client (anon key)
│   │   ├── client.ts                    # Browser Supabase client (publishable key)
│   │   ├── server.ts                    # Server Supabase client (publishable key)
│   │   ├── proxy.ts                     # updateSession() — Supabase session refresh helper
│   │   └── utils.ts                     # cn()
│   ├── db/
│   │   ├── schema/
│   │   │   ├── index.ts                 # Re-exports all schemas
│   │   │   └── contacts.ts              # contacts table definition
│   │   ├── migrations/                  # Auto-generated by drizzle-kit
│   │   └── index.ts                     # drizzle(postgres(DATABASE_URL), { schema })
│   ├── actions/
│   │   └── contact.ts                   # submitContact Server Action
│   ├── hooks/
│   │   ├── use-mobile.ts                # shadcn helper (currently unused)
│   │   └── use-toast.ts                 # shadcn toast store (currently unused)
│   ├── templates/
│   │   └── emails/                      # Reference copies of the Resend hosted templates
│   └── proxy.ts                         # Request proxy: Supabase session refresh + locale redirect
├── drizzle.config.ts
├── next.config.ts                       # Security headers (CSP)
├── components.json                      # shadcn/ui config
├── postcss.config.mjs
├── eslint.config.mjs
└── tsconfig.json
```

---

## 4. Routing & i18n

```
/{lang}             → Entry page: terminal menu with two options
/{lang}/portfolio   → Landing page, a single scroll page
/{lang}/privacy     → Privacy policy (update it when a service or a collected field changes)
/torre              → The Tower (redirects to /torre/index.html)
```

The entry page never scrolls into the landing page: opening it takes a choice. Being separate routes, the back button, direct links and use without JavaScript all work. Landing sections are reached by in-page anchors (`#about`, `#skills`, `#projects`, `#contact`).

The root `src/app/layout.tsx` is intentionally minimal (it only imports `globals.css` and returns `children`), because `[lang]/layout.tsx` owns the `<html>` and `<body>` elements.

**Proxy** (`src/proxy.ts`). Next.js 16 renamed Middleware to Proxy; the file exports a `proxy` function. It runs two steps in sequence:
1. `updateSession()` from `src/lib/proxy.ts` refreshes the Supabase session cookies.
2. If the path has no locale prefix, it redirects to `/${defaultLocale}${pathname}`. There is no `Accept-Language` detection.

The matcher skips `_next`, `api`, `torre/`, `manifest.json`, `favicon.ico`, `images`, `icons` and static media files (`webp`, `png`, `jpg`, `jpeg`, `gif`, `svg`, `mp4`, `webm`, `ico`).

```typescript
// src/lib/i18n/config.ts
export const locales = ["pt", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
```

**Dictionaries** live in `src/lib/i18n/locales/{pt,en}/` as TypeScript files (not JSON), one file per section (`nav`, `language`, `terminal`, `hero`, `about`, `skills`, `projects`, `services`, `faq`, `contact`, `footer`) combined in `index.ts`. `getDictionary(lang)` in `src/lib/i18n/dictionaries.ts` uses dynamic `import()` and is called only in Server Components (and in the Server Action, for the confirmation email copy). Unknown locales fall back to `pt`.

**Rule:** Dictionary keys must be identical across all locales. The shared `Translations` type is inferred from the PT locale (`typeof pt`), and components type their props with it (e.g. `Translations["contact"]`).

**Locale switching:** the header language switcher replaces the `/${lang}` prefix in the current pathname. The locale is always in the URL — never in state or `localStorage`.

---

## 5. Static Data — Projects, Skills, Social

Projects, skills and social links are static TypeScript files in `src/lib/data/`. No database involvement — edit the files directly.

```typescript
// src/lib/data/projects.ts
export interface Project {
  id: keyof ProjectTexts["titles"];         // Slug — must exist in the dictionaries
  label?: keyof ProjectTexts["labels"];     // e.g. "freelance"
  stack: string[];
  githubUrl?: string;
  liveUrl?: string | ((lang: Locale) => string);
  image?: string | ((lang: Locale) => string);  // Path in /public — .webp/.png/.jpg image, or .mp4/.webm video
  imageSize?: { width: number; height: number }; // Reserves the space, so anchors land right
}

export const projects: Project[] = [
  {
    id: "greenlink",
    stack: ["React", "TypeScript", "Next.js", "Supabase", "Vercel"],
    liveUrl: "https://greenlink.pt",
    image: "/greenlink.webp",
  },
  // ...
];
```

**Project titles and descriptions are translated**, so they live in the dictionaries (`src/lib/i18n/locales/{pt,en}/projects.ts`, under `titles` and `descriptions`), keyed by the project `id`. To add a project: add both texts in both locales, then the entry in `projects.ts`. To remove one, delete them all.

**Why slugs instead of numeric IDs:** Sequential numbers break when items are removed or reordered. Slugs are stable, human-readable, and URL-safe.

**Skills** (`skills.ts`) have `name`, `icon` (a key resolved by `SkillIcon`) and `category` (`languages | frontend | backend | tools | emerging`). Category labels come from the dictionary.

**Social links** (`social.ts`) power `SocialLinks` (GitHub, LinkedIn, Email). The resume link comes from `NEXT_PUBLIC_RESUME`.

---

## 6. Database — Contacts Only

The only table in the database is `contacts`.

```typescript
// src/db/schema/contacts.ts
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const contacts = pgTable("contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  service: text("service").notNull(),   // Reason for contact (older rows: service of interest)
  message: text("message").notNull(),
  locale: text("locale").default("en"), // Locale the form was submitted from
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Contact = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
```

**Retention:** the `delete-old-contacts` job (`pg_cron`, migration `0002`) runs daily and permanently deletes messages older than 12 months, as the privacy policy promises. It does not run while the free Supabase project is paused.

**Migrations** live in `src/db/migrations/` (`0000` creates the table, `0001` adds `locale`) and are managed by Drizzle Kit:

```bash
npx drizzle-kit generate   # Generate SQL migration from schema
npx drizzle-kit migrate    # Apply pending migrations to the DB
```

Never modify the Supabase schema via the Dashboard — all changes go through the Drizzle schema files so Git history is the source of truth.

---

## 7. Contact Form Flow

The contact form is the only feature that touches the backend.

**Fields:**
- Name (required, 2–50 characters)
- Email (required, valid email)
- Reason for contact (required) — `job-opportunity`, `project`, `other`. Sent as `service`, the name of the database column and of the email variable
- Message (required, at least 10 characters)
- Hidden: `locale` (current `lang`) and `turnstileToken`

The submit button stays disabled until a Turnstile token exists and a reason is selected.

**Flow** (`src/actions/contact.ts` → `submitContact`):

```
User submits form (useActionState in contact-form.tsx)
  → Zod validates all fields                         → field errors returned to the form
  → Turnstile token verified with Cloudflare siteverify → serverError on failure
  → Insert row into contacts (Drizzle)
  → In parallel (Promise.all), via Resend hosted templates:
      • notification to the owner     (template "ricardorato-income-message")
      • confirmation to the sender    (template "ricardorato-form-auto-response",
                                       copy taken from dict.contact.confirmationEmail in the submitted locale)
  → Return { success: true }
```

Errors returned by Resend (`{ error }`) are only logged and the submission still succeeds; any thrown error (DB or Resend) returns a generic `serverError` — even if the row was already inserted. Sender (`noreply@ricardorato.dev`) and owner recipient (`projects@ricardorato.dev`) are hard-coded in the action. Local copies of both templates are kept in `src/templates/emails/` for reference.

**State type:**

```typescript
export type ContactFormState = {
  success?: boolean;
  errors?: z.ZodFormattedError<ContactFormData>;
  serverError?: string;
};
```

---

## 8. Component Classification Rules

When deciding where a component lives, apply this rule:

> **"Can this component be dropped into any page without changes?"**

| Answer | Location | Examples |
|---|---|---|
| Yes — no business logic, no page context | `components/ui/` | Button, Card, Input, SocialLinks, TurnstileWidget, FadeIn, AuroraBackground, TerminalLogo |
| No — knows about services, contacts, or a specific page | `components/sections/` | TerminalSection, HeroSection, ProjectCard, ContactForm |
| It's structural chrome | `components/layout/` | Header, Footer |

**Rule:** `page.tsx` files contain zero logic. They only call `getDictionary` and compose section components, passing each its dictionary slice.

```tsx
// src/app/[lang]/portfolio/page.tsx (abridged)
export default async function PortfolioPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);

  return (
    <div className="min-h-screen">
      <AuroraBackground />
      <Header dict={dict} lang={lang as Locale} />
      <main>
        <FadeIn><HeroSection dict={dict.hero} lang={lang as Locale} /></FadeIn>
        <FadeIn><AboutSection dict={dict.about} lang={lang as Locale} /></FadeIn>
        <FadeIn><SkillsSection dict={dict.skills} /></FadeIn>
        <FadeIn><ProjectsSection dict={dict.projects} lang={lang as Locale} /></FadeIn>
        <FadeIn><ContactSection dict={dict.contact} lang={lang as Locale} /></FadeIn>
      </main>
      <Footer dict={dict.footer} />
    </div>
  );
}
```

**React 19 params:** route params are `Promise<{ lang: string }>`. Unwrap with `await params` in async Server Components, or `use(params)` otherwise (as in `[lang]/layout.tsx`).

---

## 9. Theming

The site is **dark-only**. All colour tokens are defined once in `:root` in `globals.css` and exposed to Tailwind via `@theme inline`. See `DESIGN-SYSTEM.md` for the full token list.

**Rule (non-negotiable):** Never use raw Tailwind colour classes like `bg-zinc-900` or `text-white` in components. Always use semantic tokens: `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-card`, etc.

Because every component uses semantic tokens, adding a light theme later only requires a second set of variable values (e.g. under a `.light`/`.dark` selector) plus a toggle — no component changes. `next-themes` is installed and wrapped in `components/theme-provider.tsx`, but it is not mounted and there is no theme toggle yet.

---

## 10. Services & FAQ Content (standby)

> Not rendered since December 2026: the site shows work instead of selling services. The components and texts are kept, unchanged.

Services are **content, not data**: they live entirely in the dictionaries (`src/lib/i18n/locales/{pt,en}/services.ts`) so every field is translated. The section dictionary contains:

- `section`, `headline` (array of lines), `subheadline`, `intro_note`
- `services[]` — `id`, `name`, `tagline`, `description`, `includes[]`, `starting_price`, `typical_range`, `typical_timeline`, `pricing_note`
- `retainer` — `retainer` (eyebrow), `title`, `description`, `plans[]` (`name`, `price`, `includes[]`)
- `cta` — `headline`, `description`, `primary_button.label`, `secondary_button.label`

`ServicesSection` maps each service `id` to a Lucide icon (`landing-websites`, `web-apps-mvps`, `mobile-apps`, `ai-features-automation`).

The FAQ (`faq.ts`) follows the same approach: `section`, `headline`, `subheadline`, `categories` (`services`, `maintenance`) and `items[]` (`id`, `category`, `question`, `answer`).

The contact form's reasons are defined separately: the values are hard-coded in `contact-form.tsx` and in the Zod enum in `src/actions/contact.ts`, and the labels come from `dict.contact.form.reasons`.

---

## 11. Security Headers

`next.config.ts` sets a `Content-Security-Policy` header on every route:

| Directive | Allows |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self' 'unsafe-inline' 'unsafe-eval'`, `challenges.cloudflare.com` |
| `style-src` | `'self' 'unsafe-inline'` |
| `img-src` | `'self' data: blob: https:` |
| `font-src` | `'self' data:` |
| `frame-src` | `challenges.cloudflare.com` |
| `connect-src` | `'self'`, `challenges.cloudflare.com`, `*.supabase.co` (https + wss), `vitals.vercel-insights.com` |
| `worker-src` | `blob:` |

Any new third-party script, iframe or API call must be added here.

---

## 12. Environment Variables

```bash
# Database (Drizzle)
DATABASE_URL=                          # Postgres connection string

# Supabase (session refresh in proxy.ts / Supabase clients)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=  # Used by src/lib/proxy.ts, client.ts, server.ts
NEXT_PUBLIC_SUPABASE_ANON_KEY=         # Only used by src/lib/supabase/server.ts (currently unused)

# Resend
RESEND_API_KEY=

# Cloudflare Turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# Content
NEXT_PUBLIC_RESUME=                    # URL of the resume (terminal and Hero)
```

Store them in `.env` (`drizzle-kit` loads `.env`, not `.env.local`). Variables prefixed with `NEXT_PUBLIC_` are exposed to the client bundle. All others are server-only. `src/db/index.ts` throws at import time if `DATABASE_URL` is missing.

---

## 13. Key Conventions

- **Imports:** Always use the `@/` alias, never relative paths (`../../`)
- **Component files:** kebab-case (`contact-form.tsx`), never PascalCase filenames
- **Exported components:** PascalCase named exports (`export function ContactForm`)
- **Types:** Co-located with their source (e.g. `Project` in `projects.ts`, `Translations` in `dictionaries.ts`) or inferred (`z.infer<>`, `$inferSelect`) — never duplicated
- **Server Actions:** All in `src/actions/`, always marked `'use server'`, always validate with Zod before any DB/email call
- **No logic in `page.tsx`:** Pages are composition only — they call `getDictionary` and render section components
- **Semantic tokens only:** Never raw Tailwind colour utilities in components (see Section 9)
- **Drizzle for all DB writes:** Never use the Supabase JS client for database queries — Drizzle only. The Supabase client is reserved for Auth and Storage if added in the future
- **Project IDs:** String slugs, never numeric sequences
- **No `localStorage`:** Locale lives in the URL; there is no other persisted client state. The only exception is The Tower, which stores the visitor's quality and sound choices

---

## 14. What This Project Deliberately Excludes

| Feature | Decision | Reason |
|---|---|---|
| Admin panel | ❌ Not built | Projects are static files; contacts are readable via the Supabase Dashboard |
| Authentication | ❌ Not built | No protected routes required |
| CMS | ❌ Not built | Low content change frequency; code edits are sufficient |
| Light mode | ❌ Not built | Dark-only; token architecture allows adding it without component changes |
| Analytics | ✅ Vercel Analytics | Single component in `[lang]/layout.tsx`, production only |

---

## 15. The Tower (`/torre`)

A scroll-driven Three.js animation of the author's life, originally a Computer Graphics university project. Spec: `docs/spec-torre.md`.

- **Static, outside Next.js and React.** Plain JavaScript modules in `public/torre/`, with Three.js vendored in `public/torre/vendor/` (never edit). Its global listeners have no clean-up, so it must not share a page with React.
- **Links** always come from `torreUrl(lang, { start })` in `src/lib/torre.ts`, and use `<a>`, not `<Link>`. `start` adds `inicio=1`, which skips the start-up question for visitors who already chose the animation.
- **`next.config.ts`** redirects `/torre` to `/torre/index.html`, and the proxy matcher skips `torre/`.
- **Technical details** (era techniques, FPS, quality) are hidden until the visitor presses `T`. The credits required by the licenses are in the "Credits" dialog.
- **ESLint** ignores `public/torre/` and `tests/torre/`. Run each `tests/torre/*.test.mjs` with Node after changing the animation.
- `3D/` is the version delivered to the university: git-ignored, never edited or published.
