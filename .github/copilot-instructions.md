# GitHub Copilot Instructions — Personal Landing + Blog

## Language

The web is **in English**. All UI text, labels, error messages, ARIA attributes, comments in components, and content must be written in English. Developer-facing comments in TypeScript/Astro files may also be in English.

**One exception: the home film (The Route) also exists in Spanish** at `/es/`. Its words live in `src/data/journeyCopy.ts` under `en` and `es`; every key must exist in both (a test checks it). Visitors whose first browser language is Spanish are sent to the Spanish film unless they picked a language with the switch (stored as `route:lang`). `/cv`, the blog and the CV data stay English only, and the Spanish film shows the English highlights as they are.

---

## Tech Stack

- **Astro 6** (static output)
- **Tailwind CSS v4** via `@tailwindcss/vite` plugin
- **@tailwindcss/typography** for blog prose styles
- **TypeScript** — strict mode, always typed props and data
- **Content Collections** (Astro) for the blog

---

## Project Structure

```
astro/src/
├── components/
│   ├── atoms/          # Smallest reusable UI primitives
│   ├── molecules/      # Combinations of atoms
│   └── organisms/      # Full, self-contained UI sections
├── content/
│   └── blog/           # Markdown blog posts
├── data/               # Single source of truth for typed site data
├── layouts/
│   └── BaseLayout/     # Root HTML shell, used by every page
├── pages/
│   ├── _partials/      # Page-specific sections (not globally reusable)
│   └── blog/           # Blog routes
└── styles/
    └── global.css      # @theme, global utilities, keyframes
```

Every component lives in its own folder with an `index.astro` file:

```
components/atoms/NeonButton/
└── index.astro          ✅ correct

components/atoms/NeonButton.astro  ❌ wrong
```

---

## Atomic Design — Component Hierarchy

### Atoms (`src/components/atoms/`)
The smallest, most reusable primitives. They have no dependencies on other components.

| Component     | Purpose                                      |
|---------------|----------------------------------------------|
| `NeonBadge`   | Colored pill/square tag (tech, category, etc)|
| `NeonButton`  | CTA button — renders `<a>` or `<button>`     |
| `SectionTitle`| Section heading with decorative neon line    |

### Molecules (`src/components/molecules/`)
Combinations of atoms that represent a distinct piece of UI. They may import atoms but not organisms.

| Component       | Purpose                              |
|-----------------|--------------------------------------|
| `TimelineItem`  | Single experience entry              |
| `EducationCard` | Single education entry               |
| `SkillCategory` | Skill group with tag cloud           |
| `ContactCard`   | Contact link card with icon          |
| `PostCard`      | Blog post preview card               |

### Organisms (`src/components/organisms/`)
Self-contained, globally reused UI sections. They may import atoms and molecules.

| Component   | Purpose                                |
|-------------|----------------------------------------|
| `Navbar`    | Fixed navigation with scroll-spy       |
| `Footer`    | Site footer                            |
| `Particles` | Animated background particles          |

### Page Partials (`src/pages/_partials/`)
Page-level sections that are **not globally reusable** — they belong to a specific page. Each partial may import atoms and molecules.

```
_partials/
├── RouteFilm/      # The Route (home): every chapter as real HTML, driven by src/scripts/journey/
├── About/
├── Experience/
├── Education/
├── Skills/
├── Contact/
├── CvHeader/       # /cv page header: name, role, "Watch The Route", CV download
└── RouteScene/     # /cv WebGL climbing-wall backdrop (decorative)
```

`src/pages/cv.astro` is the text-first profile at `/cv`, built from the About, Experience, Education, Skills and Contact partials plus `CvHeader`. It must stay complete and readable without JavaScript. Keep the section anchors stable: `#about`, `#experience`, `#education`, `#skills`, `#contact`. Navbar section links point to `/cv#…`.

### Film, wall or text (`src/lib/view.ts`)

Each visit gets one version: the film on `/`, `/cv` with the climbing wall, or `/cv` as plain text. `decideView` (head, free signals) → `gpuVerdict` (after paint, before three.js) → `frameVerdict` (median frame time while running). `decideView` and `runHead` are inlined into the `<head>` with `toString`: keep them self-contained (no imports or outside helpers). `?view=film|wall|text` forces a version and sticks; `?view=auto` resets. Crawlers are never redirected.

### `/cv` climbing wall

`/cv` renders a UV-lit climbing wall behind the content (`_partials/RouteScene/` + `src/scripts/routeScene.ts`, plain WebGL2 `three`, loaded with a dynamic `import()` once the page is idle):

- Scrolling lowers the camera down the wall: the top is today, the floor is the first job.
- Every experience card carries `data-route-hold="<date>"`; the scene adds one glowing hold per card, at the height the camera reaches when that card is centred, linked by a rope. A new entry in `experience.ts` adds a hold automatically.
- From 1240 px with room beside the text, sections use a left column, the wall shows on the right and clicking a hold scrolls to its card (`html[data-route="interactive"]`). Narrower screens get an ambient backdrop under a dark veil: no date tags, a faint rope, nothing clickable (`data-route="ambient"`).
- Fallbacks: no WebGL → the canvas stays hidden; reduced motion → no easing, parallax or dust; the loop pauses when the tab is hidden.
- The canvas is `aria-hidden`; never put content in it. The page passes `particles={false}` to `BaseLayout`.

**Rule:** if a component is used in more than one page, it belongs in `components/`. If it is specific to one page, it belongs in `_partials/`.

---

## CSS Architecture

### Rule: No separate CSS files

Never create a `styles.css` file alongside a component. All component styles live in a `<style>` block inside the `.astro` file. Astro automatically scopes these styles via a hash attribute — no class collisions.

```astro
<!-- ✅ correct -->
<div class="card">...</div>

<style>
  .card {
    background: var(--card-bg);
    border-radius: 8px;
  }
</style>
```

```astro
<!-- ❌ wrong -->
---
import "./styles.css";
---
```

### Rule: Hybrid CSS strategy

Use **Astro scoped `<style>`** for component-specific visual styles (neon glows, animations, layout unique to that component).

Use **Tailwind utility classes** for structural, spacing, and layout rules that are generic (`flex`, `grid`, `gap-*`, `p-*`, `max-w-*`, etc.).

```astro
<!-- ✅ Tailwind for structure, scoped <style> for neon effects -->
<div class="flex flex-col gap-4 p-6">
  <span class="glow-label">...</span>
</div>

<style>
  .glow-label {
    color: #00e5ff;
    text-shadow: 0 0 10px rgba(0, 229, 255, 0.5);
  }
</style>
```

### Rule: Global CSS only for truly global things

`src/styles/global.css` contains only:
- `@import "tailwindcss"` and `@plugin "@tailwindcss/typography"`
- `@theme` — neon color palette and font tokens
- `:root` — CSS custom properties (`--card-bg`, `--glass`)
- Base reset and `body`/`html` styles
- Animated background grid
- `@keyframes` declarations
- `.reveal` / `.stagger-*` scroll animation utilities (hidden only under `.js`, which `BaseLayout` sets, so content stays visible without JavaScript; the observer lives in `BaseLayout`)
- `.typewriter` animation utility
- `.neon-card` utility (glass card base)
- `.neon-list` utility (arrow bullet list)
- `.prose` typography overrides for the blog
- Easter egg styles

Do **not** add component-specific styles to `global.css`.

### Design tokens (`@theme`)

All neon colors and fonts are registered as Tailwind tokens:

```css
@theme {
  --color-neon-blue:   #00e5ff;
  --color-neon-green:  #39ff14;
  --color-neon-pink:   #ff2d95;
  --color-neon-purple: #bf5fff;
  --color-dark-bg:     #0a0a0f;

  --font-orbitron: 'Orbitron', sans-serif;
  --font-rajdhani: 'Rajdhani', sans-serif;
  --font-mono:     'Share Tech Mono', monospace;
}
```

Use these via Tailwind classes (`text-neon-blue`, `bg-dark-bg`, `font-orbitron`) instead of hardcoding hex values in templates.

---

## Data Layer (`src/data/`)

All typed site content lives here. Components never hardcode data — they always import from `src/data/`.

| File               | Contains                                      |
|--------------------|-----------------------------------------------|
| `profile.ts`       | Name, bio, stats, details, interests          |
| `experience.ts`    | Work history entries (each with a stable `id`) |
| `education.ts`     | Education entries (each with a stable `id`)   |
| `journey.ts`       | The Route: chapters, altimeter values and which entry goes in which chapter |
| `logos.ts`         | Logo file, source and terms per experience / education id (files in `public/logos/`); entries without one get a monogram |
| `journeyCopy.ts`   | The Route's words in English and Spanish: UI strings, chapter beats and ledes, entry headlines and stories |
| `skills.ts`        | Skill categories and tags                     |
| `contact.ts`       | Contact links                                 |
| `categories.ts`    | Blog categories — **single source of truth**  |

### The Route (`journey.ts`) and the chapter controller

The home film tells the career in five chapters: `camp`, `valley`, `trail`, `wall`, `summit`. `src/data/journey.ts` maps every experience and education entry, by `id`, to **exactly one** chapter. The module validates itself when it loads, so the build fails if an entry is missing, duplicated or unknown, or if the altimeter does not rise from one chapter to the next. Entries whose date ends in "Present" (other than the current role) are shown at the summit as "Still on the rope".

**To add an entry:**
1. Add it to `experience.ts` or `education.ts` with a new, unique kebab-case `id`.
2. Add `exp("<id>")` or `edu("<id>")` to the `entries` of the chapter it belongs to in `journey.ts` (by years: valley 2011–2018, trail 2018–2023, wall 2024–2026, summit = current role).
3. Optionally add its logo to `public/logos/` and `logos.ts` (SVG or WebP, light-background friendly, with its source and terms; check SVGs have no scripts or external references).
4. Add its `headline` and `story` under `entries` in `journeyCopy.ts`, in **both** `en` and `es`. Keep stories factual: adapt the CV, don't invent figures.
5. Run `npm test` and `npm run build`. They fail with a message naming the entry if step 2 or 4 is missing.

The film page shell is `src/layouts/FilmLayout/` (language redirect, metadata, `hreflang`, scene boot), used once per language. The sound is all synthesised: `audio.ts` (nature layers) and `music.ts` (generative pads and bells; each shot in `shots.ts` sets its key and intensity). Never add audio files.

The film's DOM layer is `src/pages/_partials/RouteFilm/`: every chapter is a real `<section id="<chapter>">` with all its entries, so the page reads without JavaScript. `src/scripts/journey/film.ts` turns it into the film, and `src/scripts/journey/controller.ts` owns navigation:
- The URL hash is the current chapter (`#valley`). Each change pushes a history entry, and back/forward move between chapters.
- Keys: → or Space for next, ← for back, 1–5 to jump, Esc to close a panel. Swipe and tap work on touch. The mouse wheel never changes chapter.
- Old anchors (`#about`, `#experience`, …) redirect to `/cv#…`.
- `goTo(id, source)` resolves after the scene transition; the scene and the WebMCP tools use it too.

The controller has no DOM access; test it with `controller.test.ts`.

### Single source of truth principle

When a concept (like blog categories) is used in multiple places, define it **once** in a data file and import it everywhere else. Never duplicate enums, labels, or color maps across files.

```typescript
// ✅ src/data/categories.ts — defined once
export const CATEGORIES = [
  { value: "tech",       label: "Tech",       color: "blue"   },
  { value: "personal",   label: "Personal",   color: "purple" },
  { value: "adventures", label: "Adventures", color: "green"  },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES = CATEGORIES.map(c => c.value) as unknown as [Category, ...Category[]];
export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c])) as Record<Category, (typeof CATEGORIES)[number]>;
```

```typescript
// ✅ Consumed in content schema
import { CATEGORY_VALUES, DEFAULT_CATEGORY } from "./data/categories";
category: z.enum(CATEGORY_VALUES).optional().default(DEFAULT_CATEGORY),

// ✅ Consumed in a component
import { CATEGORY_MAP, type Category } from "../../../data/categories";
const cat = CATEGORY_MAP[category];
// → cat.label, cat.color
```

---

## Component Props

Always define an explicit `Props` interface in the frontmatter. Use TypeScript types imported from `src/data/` when applicable.

```astro
---
import type { ExperienceItem } from "../../../data/experience";

interface Props {
  item: ExperienceItem;
  class?: string;
}

const { item, class: className = "" } = Astro.props;
---
```

For polymorphic components (e.g., heading level), use a string union and a dynamic tag:

```astro
---
type HeadingLevel = "h1" | "h2" | "h3";
interface Props { as?: HeadingLevel; }
const { as: Tag = "h2" } = Astro.props;
---
<Tag>...</Tag>
```

For optional animations, expose a `reveal` boolean prop:

```astro
interface Props { reveal?: boolean; }
const { reveal = true } = Astro.props;
---
<Tag class={reveal ? "reveal" : ""}>...</Tag>
```

---

## Blog — Content Collections

Posts live in `src/content/blog/*.md`. The schema is defined in `src/content.config.ts`.

### Frontmatter schema

```yaml
---
title: "Post title"
description: "One-sentence summary for SEO and post cards."
pubDate: 2026-05-01
category: tech          # tech | personal | adventures
tags: ["React", "TypeScript"]
minutesRead: 8           # optional
draft: false             # optional, defaults to false
---
```

### Adding a new category

Edit **only** `src/data/categories.ts`. Add a new entry to the `CATEGORIES` array. Everything else (schema validation, filter buttons, badge colors) updates automatically.

### Images in blog posts

Images for a post live in `public/blog/[post-slug]/`. They are served at the root, so they are referenced in Markdown with an absolute path:

```
public/
└── blog/
    └── my-post-slug/
        ├── screenshot-1.png
        └── screenshot-2.png
```

```markdown
![Alt text describing the image](/blog/my-post-slug/screenshot-1.png)
*Caption shown below the image in italics.*
```

**Caption convention:** write a *single italicised paragraph* (`*...*`) on the very next line after the image. The global CSS rule `.prose p:has(> img) + p:has(> em:only-child)` styles it as a dimmed monospace caption automatically.

**File naming:** use `kebab-case` for image filenames. Be descriptive — `coolify-service-config.png` not `screenshot1.png`.

**Format:** prefer `.png` for UI screenshots, `.jpg`/`.webp` for photos. Keep images under 500 KB; run through a compressor (e.g. `squoosh.app`) before committing.

Do **not** place post images inside `src/` — they must live in `public/blog/[slug]/` to be served correctly.

---

## Search, AI and WebMCP

- `astro.config.mjs` sets `site: "https://cferndp.com"` and `trailingSlash: "never"` (production serves `/cv`, `/blog` without a redirect). `@astrojs/sitemap` writes `sitemap-index.xml`; `public/robots.txt` points to it.
- Every page's `<head>` goes through `components/atoms/SeoMeta`: description, canonical, Open Graph, Twitter card, hreflang, JSON-LD and the optional WebMCP origin-trial meta (`PUBLIC_WEBMCP_OT_TOKEN` at build time). The default share image is `public/og/route.jpg` (1200×630); posts use their first image.
- `src/lib/profileQuery.ts` is the single source for `/cv.md`, `/llms.txt`, `src/lib/structuredData.ts` (ProfilePage/Person, BlogPosting) and the WebMCP tools. `src/lib/posts.ts` builds the post summaries; `/blog/posts.json` serves them to the browser.
- WebMCP (`src/scripts/webmcp/`): `tools.ts` defines `get_profile`, `get_experience`, `get_skills`, `list_blog_posts`, `open_blog_post` and, on the film, `go_to_chapter`; `register.ts` loads only when `"modelContext" in document`.


When data changes, `/cv.md`, `llms.txt`, JSON-LD and the tools follow automatically. A new page needs a unique `title` and `description` on its layout; a new public data field belongs in `profileQuery.ts` first.

---

## BaseLayout

`src/layouts/BaseLayout/index.astro` is the root shell used by every page. It includes:

- Global CSS import
- Font preloads (Orbitron, Rajdhani, Share Tech Mono)
- `<Particles />` organism — background animation (pages with their own WebGL backdrop, like `/cv`, pass `particles={false}`)
- Konami code easter egg script

When creating a new page, always wrap it with `BaseLayout`:

```astro
---
import BaseLayout from "../layouts/BaseLayout/index.astro";
import Navbar from "../components/organisms/Navbar/index.astro";
import Footer from "../components/organisms/Footer/index.astro";
---
<BaseLayout title="Page Title" description="Page description">
  <Navbar />
  <main>...</main>
  <Footer />
</BaseLayout>
```

Do **not** add `<Particles />` manually to pages — it is already included in `BaseLayout`.

---

## Scroll Reveal Animations

Elements that should animate in on scroll get the `reveal` class. Stagger delays are available via `stagger-1` through `stagger-5`.

```astro
<div class="reveal stagger-2">...</div>
```

The `IntersectionObserver` that triggers these is registered in `BaseLayout`, so it runs on every page automatically.

The `SectionTitle` atom includes `reveal` by default. Pass `reveal={false}` for titles that must be visible immediately (e.g., the first element above the fold on a page that doesn't scroll to reveal it).

---

## Naming Conventions

| Thing              | Convention            | Example                  |
|--------------------|-----------------------|--------------------------|
| Component folders  | PascalCase            | `NeonButton/`            |
| Component files    | always `index.astro`  | `NeonButton/index.astro` |
| Data files         | camelCase             | `categories.ts`          |
| Exported types     | PascalCase            | `type Category`          |
| Exported constants | SCREAMING_SNAKE_CASE  | `CATEGORY_MAP`           |
| CSS classes        | kebab-case BEM-lite   | `.post-card__title`      |
| Tailwind classes   | inline in template    | `class="flex gap-4"`     |

---

## What NOT to do

- ❌ Create `styles.css` files alongside components
- ❌ Hardcode colors like `#00e5ff` in component templates — use `var(--color-neon-blue)` or Tailwind tokens
- ❌ Duplicate type definitions or label/color maps across files — extract to `src/data/`
- ❌ Add component-specific styles to `global.css`
- ❌ Use Spanish (or any non-English) text in the UI, ARIA attributes, or component code
- ❌ Add `<Particles />` manually to a page — it lives in `BaseLayout`
- ❌ Skip the `Props` interface in component frontmatter
- ❌ Place globally reusable components inside `pages/_partials/`
- ❌ Place page-specific sections inside `src/components/`
