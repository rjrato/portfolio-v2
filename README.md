# ricardorato.dev

Personal portfolio of Ricardo Rato — software engineering and AI consulting. A single bilingual (PT/EN) landing page presenting services, skills and past projects, with a contact form that stores leads and sends emails.

**Live:** [ricardorato.dev](https://ricardorato.dev)

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router) + React 19 + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)
- [Supabase](https://supabase.com) (PostgreSQL) + [Drizzle ORM](https://orm.drizzle.team)
- [Zod](https://zod.dev) for Server Action validation
- [Resend](https://resend.com) for transactional emails
- [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) for bot protection
- [Vercel](https://vercel.com) hosting + Vercel Analytics

## Features

- Single scroll page: Hero, About, Skills, Projects, Services, FAQ, Contact
- Custom i18n with the locale in the URL (`/pt`, `/en`) and typed dictionaries
- Contact form: Zod validation → Turnstile verification → saved to Postgres → owner notification + sender confirmation emails
- WebGL animated background, scroll-triggered fade-ins
- Dark theme built on semantic design tokens

## Getting Started

### Prerequisites

- Node.js 20+
- A Supabase project (Postgres connection string)
- Resend and Cloudflare Turnstile accounts (for the contact form)

### Setup

```bash
npm install
```

Create a `.env` file in the project root (`drizzle-kit` reads `.env`, not `.env.local`):

```bash
DATABASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=        # optional — only read by src/lib/supabase/server.ts
RESEND_API_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_RESUME=
```

See [ARCHITECTURE.md § Environment Variables](ARCHITECTURE.md#12-environment-variables) for what each one does.

Apply the database migrations and start the dev server:

```bash
npx drizzle-kit migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you will be redirected to the default locale.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npx drizzle-kit generate` | Generate a SQL migration after changing `src/db/schema/` |
| `npx drizzle-kit migrate` | Apply pending migrations |

## Project Structure

```
src/
├── app/[lang]/        # Locale-scoped layout and the landing page
├── components/
│   ├── ui/            # Reusable primitives (shadcn/ui + custom)
│   ├── sections/      # Landing page sections
│   └── layout/        # Header and footer
├── lib/
│   ├── i18n/          # Locale config and PT/EN dictionaries
│   └── data/          # Static projects, skills and social links
├── db/                # Drizzle schema and migrations
├── actions/           # Server Actions (contact form)
└── proxy.ts           # Supabase session refresh + locale redirect
```

## Editing Content

- **Projects:** add an entry to `src/lib/data/projects.ts` and its description (same `id`) to `src/lib/i18n/locales/{pt,en}/projects.ts`. Media goes in `public/`.
- **Skills:** `src/lib/data/skills.ts`
- **Copy (all sections, services, FAQ):** `src/lib/i18n/locales/{pt,en}/` — keys must match in both locales.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — architectural decisions, data flow, conventions
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — tokens, typography, layout patterns and components

## Deployment

Deployed on Vercel. Set the same environment variables in the Vercel project settings; every push gets a preview deployment.
