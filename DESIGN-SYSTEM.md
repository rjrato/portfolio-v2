# DESIGN-SYSTEM.md

> Design system for the ricardorato.dev portfolio.  
> Generated from the Claude Design handoff and implemented in the Next.js 16 codebase.  
> **Visual source of truth:** this file + `src/app/globals.css`.

---

## 1. Principles

- **Dark-only.** There is a single set of colour tokens (in `:root`), tuned for a dark UI. No light theme is implemented yet.
- **A single accent.** All brand colour is `oklch(0.65 0.18 250)` — a medium cobalt blue. There is no second brand colour.
- **Semantic tokens, always.** Never use raw Tailwind (`bg-zinc-900`, `text-white`). Always `bg-background`, `text-foreground`, `text-primary`, etc.
- **Blue-tinted neutrals.** All greys use hue 250 with chroma ~0.02, giving the UI a cool, technical tone.

---

## 2. Colours

All tokens are declared in `:root` and mapped to Tailwind colours via `@theme inline` in `globals.css`.

### Accent / Primary

| Token | Value | Usage |
|---|---|---|
| `--primary` | `oklch(0.65 0.18 250)` | Buttons, links, eyebrows, highlighted icons, hover states |
| `--primary-foreground` | `oklch(0.98 0 0)` | Text on primary backgrounds |
| `--accent` | `oklch(0.65 0.18 250)` | Same as primary (shadcn accent slot) |
| `--ring` | `oklch(0.65 0.18 250)` | Focus ring |

### Surfaces

| Token | Value | Usage |
|---|---|---|
| `--background` | `oklch(0.12 0.02 250)` | Page background (also the base colour of the Aurora background) |
| `--card` / `--popover` | `oklch(0.15 0.02 250)` | Cards, popovers |
| `bg-card/50` | card at 50% opacity | Project, service and FAQ cards |
| `bg-card/30` | card at 30% opacity | Contact form panel |
| `bg-card/60` | card at 60% opacity | Services CTA panel |
| `--secondary` / `--input` | `oklch(0.20 0.02 250)` | Skill badges, inputs, retainer cards (`bg-secondary/30`–`/50`) |
| `--muted` | `oklch(0.25 0.02 250)` | Muted surface |
| `--border` | `oklch(0.30 0.02 250)` | Borders |

### Text

| Token | Value | Usage |
|---|---|---|
| `text-foreground` | `oklch(0.95 0.01 250)` | Primary text |
| `text-muted-foreground` | `oklch(0.65 0.01 250)` | Secondary text, body paragraphs |
| `text-primary` | — | Eyebrow labels, links, accent text |

### Status

| Token | Value | Usage |
|---|---|---|
| `--destructive` | `oklch(0.577 0.245 27.325)` | Form errors, required-field asterisks, Heart icon in the footer |

### Terminal

| Token | Value | Usage |
|---|---|---|
| `--terminal` | `oklch(0.155 0 0)` | Entry page background |
| `--terminal-foreground` | `oklch(0.88 0 0)` | Entry page text |
| `--terminal-muted` | `oklch(0.65 0 0)` | Descriptions, hint and links |

Neutral greys, on purpose: the entry page must look like a terminal, not like the landing page. Only for the entry page.

### Other

- `--chart-1…5` and `--sidebar-*` tokens exist (shadcn defaults re-tinted to hue 250) but are not used by any component.
- `::selection` uses `--primary` / `--primary-foreground`.
- Custom WebKit scrollbar: track `--background`, thumb `--border`, thumb hover `--muted-foreground`.
- Browser `theme-color` (viewport metadata): `#0f172a`.

### Radius

`--radius: 0.625rem`, with `radius-sm` → `radius-4xl` derived from it.

---

## 3. Typography

### Families

| Token | Declared in `globals.css` | Usage |
|---|---|---|
| `font-sans` / `--font-sans` | `'Geist', sans-serif` | Headings, body, general UI |
| `font-mono` / `--font-mono` | `'Geist Mono', 'JetBrains Mono', monospace` | Eyebrow labels, category headers, stack badges, prices |
| `--font-heading` | `var(--font-sans)` | Headings |

`[lang]/layout.tsx` loads, via `next/font/google`: **Geist** (`--font-sans`), **Inter** (`--font-inter`) and **JetBrains Mono** (`--font-jetbrains-mono`). Geist Mono is not loaded by the app.

### Size scale

| Context | Tailwind classes |
|---|---|
| Hero name (h1) | `text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight` |
| Hero title (h2) | `text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-muted-foreground` |
| Section heading (h2) | `text-3xl md:text-4xl lg:text-5xl font-bold` |
| Sub-section heading (h3) | `text-2xl md:text-3xl font-bold` (Retainer, CTA up to `lg:text-4xl`) |
| Project card title | `text-2xl font-semibold` |
| Service card title | `text-xl md:text-2xl font-semibold` |
| Eyebrow | `text-sm font-mono text-primary` |
| Category header | `text-sm font-mono text-primary uppercase tracking-wider` |
| Body | `text-base md:text-lg leading-relaxed text-muted-foreground` |
| Badge / small mono | `text-xs font-mono` |

---

## 4. Section Pattern

Every marketing section follows the same skeleton:

```tsx
<section id="..." className="py-20 md:py-32">
  <div className="container px-6 md:px-12 xl:px-16">
    {/* Section header */}
    <p className="text-primary font-mono text-sm mb-2">{dict.title}</p>
    <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">{dict.heading}</h2>
    <div className="w-20 h-1 bg-primary rounded-full" />

    {/* Content */}
  </div>
</section>
```

**Rules:**
- `py-20 md:py-32` on every section (80px → 128px). The Hero is the exception: `min-h-screen`, vertically centred.
- Header order is always Eyebrow → H2 → Accent bar (`w-20 h-1 bg-primary rounded-full`).
- Sections have no background of their own — they sit directly on the Aurora background. Surfaces come from the cards inside them.

**Two header layouts:**

| Layout | Sections | Structure |
|---|---|---|
| Sticky two-column | About, Skills, Projects | `grid lg:grid-cols-2 gap-12 lg:gap-20 items-start`; the left column (header) is `lg:sticky lg:top-32`, content on the right |
| Centred | Services, FAQ, Contact | `text-center mb-16` (Contact: `mb-12`), accent bar wrapped in `flex justify-center mb-6`, followed by a subheadline in `text-muted-foreground` |

---

## 5. Container

Configured via `@utility container` in `globals.css`:

```css
@utility container {
  max-width: 1200px;
  margin-inline: auto;
}
```

Horizontal padding is applied directly in the components:

```
px-6            → 24px  (mobile)
md:px-12        → 48px  (tablet)
xl:px-16        → 64px  (wide desktop)
```

`html` and `body` use `overflow-x: clip`, and `html` has `scroll-behavior: smooth`.

---

## 6. Components

### Wordmark / Logo

`WordmarkLogo` (`components/ui/wordmark-logo.tsx`) is an **inline SVG component** (not an `<img>` pointing to `/public`):
- Letters `RicardoRato` in white
- `<`, `/` and `>` symbols in `#0D92F8` (hard-coded, close to primary)
- `viewBox="0 0 817 120"`, `w-auto`; height set by the caller

```tsx
<WordmarkLogo className="h-6" />                                        // Header
<WordmarkLogo className="h-12 sm:h-16 md:h-20 lg:h-24 max-w-full" />    // Footer
```

### Terminal (entry page)

- Full screen (`min-h-svh`), `font-mono`, solid `bg-terminal`, no Aurora, no fake window chrome
- `TerminalLogo`: block letters drawn as SVG from a grid, name in white, symbols in `primary`, dimmed shadow. SVG because the loaded font has no block characters
- Active option in `text-primary` **and** marked with `›`. The blinking `primary` cursor means "waiting for a choice", so it also blinks with reduced motion
- After a choice: the option number at the prompt and "Loading …" with a spinner, for at least 400ms

### Header

- `fixed top-0 z-50`, height `h-16 md:h-20`
- Transparent at the top; after 20px of scroll becomes `bg-background/80 backdrop-blur-md border-b border-border`
- **Hides on scroll down, reappears on scroll up** (`-translate-y-full` ↔ `translate-y-0`)
- Only on the landing page
- Wordmark on the left (links to the terminal), nav buttons in the centre (smooth-scroll to section ids), `PT / EN` language switcher on the right (`font-mono text-xs`, active locale `font-bold text-foreground`)
- **Mobile:** hamburger button opens a fullscreen menu rendered via `createPortal` into `document.body` (`bg-background/95 backdrop-blur-2xl`). Nav items, social links and language switcher fade/slide in with a 60ms stagger. Body scroll is locked while open; `Escape` closes it.

### Hero

- Greeting (mono, primary) → Name + `<span className="text-primary">.</span>` → Title → Subtitle → CTAs → Social links
- CTAs: primary button (scrolls to `#contact`) and outline button linking to the resume (`NEXT_PUBLIC_RESUME`)
- Bouncing `ArrowDown` scroll indicator at the bottom, scrolls to `#about`

### Project Card

```tsx
<Card className="group bg-card/50 border-border hover:border-primary/50 transition-all duration-300 flex flex-col">
```

- `Folder` icon in `text-primary` at the top left
- The title link covers the whole card (`after:absolute after:inset-0`); the icons sit above it with `z-10`
- Optional `Badge variant="outline"` next to the title (e.g. Freelance)
- GitHub + `ExternalLink` icons at the top right, hover `text-primary`
- Title switches to `text-primary` on hover via `group-hover:text-primary`
- **Media zone:** `rounded-lg border border-border bg-card`. Renders a muted, looping, autoplaying `<video>` for `.mp4`/`.webm`, an `<img>` otherwise, or an `ImageIcon` + "preview" placeholder when there is no media
- Stack badges in the footer: `Badge variant="secondary"` with `text-xs font-mono bg-secondary/50`

### Skill Badge

```tsx
<div className="flex items-center gap-3 px-5 py-4 bg-secondary/50 rounded-lg border border-border hover:border-primary/50 hover:bg-secondary group">
  <SkillIcon className="h-6 w-6 text-primary group-hover:scale-110 transition-transform" />
  <span className="text-base font-medium text-foreground">{name}</span>
</div>
```

Badges are grouped by category in a `grid grid-cols-2 gap-3`, under a category header.

> Service Card, Retainer Card, Services CTA and FAQ Accordion are in standby: not rendered.

### Service Card

- `bg-card/50 border border-border rounded-xl p-6 md:p-8 hover:border-primary/50`, laid out in `grid md:grid-cols-2`
- Icon tile `w-12 h-12 rounded-lg bg-primary/10 text-primary`; starting price in `font-mono text-primary` at the top right
- Title → italic tagline → description → `Check`-icon list
- Footer separated by `border-t`: typical range (`Wallet`) and timeline (`Clock`) in `text-xs font-mono`, plus a pricing note

### Retainer Card

- `bg-secondary/30 border border-border rounded-xl hover:border-primary/40`, two columns (`max-w-3xl`)
- Plan name + price (`font-mono text-primary`) separated by a bottom border, then a `Check`-icon list

### Services CTA

- `bg-card/60 border border-border rounded-2xl p-8 md:p-12 text-center`
- Primary button (with `ArrowRight`) and outline button, both scroll to `#contact`

### FAQ Accordion

- Items grouped by category (`services`, `maintenance`), `max-w-3xl mx-auto`
- Item: `border border-border rounded-xl bg-card/50`; open state `border-primary/50`, question in `text-primary`
- Toggle tile `w-8 h-8 rounded-md` with `Plus`/`Minus`; open state `bg-primary text-primary-foreground`
- Height animation via `grid-rows-[0fr]` ↔ `grid-rows-[1fr]` + opacity, 300ms. Only one item open at a time

### Contact Form

- Wrapped in `bg-card/30 border border-border rounded-xl p-6 md:p-8`, `max-w-180` centred
- Inputs: `bg-secondary/50 border-border focus:border-primary`; required asterisk in `text-destructive`
- Field errors in `text-destructive text-xs`; server error with `AlertCircle`
- Turnstile widget centred, `theme="dark"`
- Full-width submit button with `Send` icon / `Spinner` while pending
- Success state replaces the form: `CheckCircle` (`h-16 w-16 text-primary`) + message

### AuroraBackground

Animated background of the landing page (`components/ui/aurora-background.tsx`). A WebGL fragment shader on an opaque `<canvas>` (`fixed inset-0 -z-10 h-full w-full pointer-events-none`, `aria-hidden`), mounted in `[lang]/portfolio/page.tsx`. The terminal does not use it.

It renders slow-moving, **neutral grey clouds** (two layers of domain-warped fbm noise) over the page background, plus static film grain to prevent banding and a soft vignette. No accent colour is involved. The cloud field moves with **scroll parallax** (`uv.y -= scroll * 0.4`) — it does not react to the mouse.

**Characteristics:**
- Base colour read at runtime from `--background` via a 1×1 canvas probe (adapts if the token changes; falls back to `rgb(15, 23, 42)`)
- DPR capped at 1.0 on coarse pointers (touch) and 1.5 otherwise; `powerPreference: "low-power"`, `alpha: false`
- Pauses rendering while `document.hidden`
- Respects `prefers-reduced-motion` (single static render, no RAF loop)
- Resizes via `ResizeObserver`; all GL resources are released on unmount

```tsx
// src/app/[lang]/portfolio/page.tsx
<div className="min-h-screen">
  <AuroraBackground />
  <Header … />
  <main>…</main>
</div>
```

> **Important:** the page wrapper in `[lang]/portfolio/page.tsx` and the sections must not use an opaque `bg-background`, or they would cover the canvas. The solid fallback colour comes from `<html className="bg-background">`; the canvas paints over it. Translucent surfaces (`bg-card/50`, `bg-background/80`, …) keep working on top of the aurora.

### Blockquote (About)

```tsx
<blockquote className="border-l-4 border-primary pl-6 py-2 mt-8">
  <p className="text-xl md:text-2xl font-medium text-foreground italic">{dict.quote}</p>
</blockquote>
```

### Social Links

`SocialLinks` renders GitHub, LinkedIn (inline SVG icons) and Email (Lucide `Mail`) as `text-muted-foreground hover:text-primary p-2 rounded-md hover:bg-secondary/50`. Sizes: `sm` (`h-4`), `md` (`h-5`, default), `lg` (`h-6`).

### Footer

Centred column: Wordmark → Social links → "Made with" line → copyright.

```tsx
<Heart className="h-4 w-4 text-destructive inline" />
<Coffee className="h-4 w-4 text-primary inline" />
```

---

## 7. Animations

Provided by `tw-animate-css` (imported in `globals.css`):

| Class | Usage |
|---|---|
| `animate-in fade-in slide-in-from-bottom-4 duration-500` | Entry fade-up (Hero elements) |
| `delay-100` … `delay-500` | Stagger on Hero entries |
| `animate-in fade-in slide-in-from-bottom-3 fill-mode-both` + inline `animationDelay` | Mobile menu items stagger |
| `animate-bounce` | Scroll indicator (Hero) |
| `transition-all duration-300` | Card hover states, header show/hide |
| `transition-colors` | Link and button hover states |

### FadeIn (scroll-triggered)

Client Component wrapper that uses `IntersectionObserver` to fade sections in and out as the user scrolls. Every section in `[lang]/portfolio/page.tsx` (including the Hero) is wrapped in a `<FadeIn>`.

```tsx
import { FadeIn } from "@/components/ui/fade-in"

<FadeIn>
  <AboutSection dict={dict.about} lang={lang} />
</FadeIn>
```

**Props:**

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Content to animate |
| `className` | `string` | `""` | Extra classes on the wrapper div |
| `delay` | `number` | `0` | Transition delay in ms (for manual stagger) |

**Behaviour:** `opacity 0 → 1` + `translateY(2rem) → none` over 0.6s ease. Threshold: 10% visible in the viewport. It fades back out when the section leaves the viewport (works for both scroll directions).

---

## 8. i18n and Copy

- Two locales: `pt` (PT-PT) and `en`. The default locale is set in `src/lib/i18n/config.ts`.
- In Portuguese, address the visitor as "tu".
- Eyebrow labels use a `// ` prefix (e.g. `"// About me"`, `"// Sobre mim"`).
- The name is always rendered as `Ricardo Rato` + `<span className="text-primary">.</span>`.
- Footer: `"Made with"` + Heart (destructive) + `"and"` + Coffee (primary).
- No emoji in the UI. Heart and Coffee are Lucide icons, not emoji.

---

## 9. Never Do

- ❌ Raw colour utilities: `bg-zinc-900`, `text-white`, `border-gray-200`
- ❌ A second brand colour (green, orange, etc.)
- ❌ Emoji in the UI (Heart/Coffee in the footer are Lucide icons)
- ❌ Opaque `bg-background` on page wrappers or sections (hides the Aurora background)
- ❌ Logic in `page.tsx` — section composition only
- ❌ Relative imports (`../../`) — always `@/`
- ❌ Scroll sections as their own routes (`/about`, `/skills`) — everything lives in `[lang]/portfolio/page.tsx`
