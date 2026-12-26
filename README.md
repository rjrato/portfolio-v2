# ricardorato.dev

Personal portfolio of Ricardo Rato — full stack software engineer. A bilingual (PT/EN) site that opens with a terminal-style menu: visit the portfolio, or explore my story as a real-time 3D animation.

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

- Terminal-style entry page (`/pt`, `/en`) with mouse, touch and keyboard support
- Portfolio (`/{lang}/portfolio`): Hero, About, Skills, Projects, Contact
- **The Tower** (`/torre`): a Three.js animation of my life, from 1-bit graphics to Monte Carlo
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
| `node tests/torre/<name>.test.mjs` | Run one test file of the animation |
| `npx drizzle-kit generate` | Generate a SQL migration after changing `src/db/schema/` |
| `npx drizzle-kit migrate` | Apply pending migrations |

## Project Structure

```
src/
├── app/[lang]/        # Layout, terminal entry page and portfolio/ (the landing page)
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
public/torre/          # The Tower: static Three.js animation, outside Next.js
tests/torre/           # Its tests (plain Node, one process per file)
```

## Editing Content

- **Projects:** add an entry to `src/lib/data/projects.ts` and its title and description (same `id`) to `src/lib/i18n/locales/{pt,en}/projects.ts`. Media goes in `public/`.
- **Skills:** `src/lib/data/skills.ts`
- **Copy (all sections):** `src/lib/i18n/locales/{pt,en}/` — keys must match in both locales.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — architectural decisions, data flow, conventions
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — tokens, typography, layout patterns and components

## Third-party resources

The Tower uses adapted data and sounds, credited inside the animation ("Credits"):

- Terrain: LiDAR Digital Terrain Model, [Direção-Geral do Território](https://cdd.dgterritorio.gov.pt), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), resampled and adapted
- Keystrokes: ["Mechanical-Keyboard: Typing"](https://freesound.org/s/331428/) by M4taiori, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), cut and levelled
- [Three.js](https://threejs.org/) 0.187.0, MIT
- Music created with [ElevenLabs Music](https://elevenlabs.io/music), commercial license

## Deployment

Deployed on Vercel. Set the same environment variables in the Vercel project settings; every push gets a preview deployment.
