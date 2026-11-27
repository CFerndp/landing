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
components/atoms/Button/
└── index.astro          ✅ correct

components/atoms/Button.astro  ❌ wrong
```

---

## Atomic Design — Component Hierarchy

### Atoms (`src/components/atoms/`)
The smallest, most reusable primitives. They have no dependencies on other components.

| Component     | Purpose                                      |
|---------------|----------------------------------------------|
| `Badge`       | Accent pill/square tag (tech, category, etc) |
| `Button`      | Action — `<a>` or `<button>`, solid/outline  |
| `SectionTitle`| Section heading with a short accent rule     |
| `SeoMeta`     | Head tags: canonical, OG, Twitter, JSON-LD   |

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
- The canvas is `aria-hidden`; never put content in it. The page passes `view` to `BaseLayout` so the head script decides wall or text.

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

Use **Astro scoped `<style>`** for component-specific visual styles (accents, transitions, layout unique to that component).

Use **Tailwind utility classes** for structural, spacing, and layout rules that are generic (`flex`, `grid`, `gap-*`, `p-*`, `max-w-*`, etc.).

```astro
<!-- ✅ Tailwind for structure, scoped <style> for the look -->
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
- `@theme` — the film palette and font tokens
- `:root` — derived properties (`--card-bg`, `--card-border`, `--muted`, `--faint`)
- Base reset, `body`/`html` styles and focus ring
- `@keyframes` declarations
- `.reveal` / `.stagger-*` scroll animation utilities (hidden only under `.js`, which `BaseLayout` sets, so content stays visible without JavaScript; the observer lives in `BaseLayout`)
- `.card` utility (slate card with a hairline border)
- `.bullet-list` utility (dot bullets)
- `.prose` typography overrides for the blog
- Easter egg styles

Do **not** add component-specific styles to `global.css`.

### Design tokens (`@theme`)

The site shares the film's palette: night slate and paper, with neon only as accents.

```css
@theme {
  --color-slate: #141a2b;      /* page background */
  --color-slate-deep: #0d1220; /* cards, wall background */
  --color-slate-line: #26304a;
  --color-granite: #b9ad9c;    /* hairlines */
  --color-paper: #ece7de;      /* text */
  --color-cyan: #00e5ff;       /* links, primary action */
  --color-pink: #ff2d95;       /* the rope */
  --color-gold: #f6c56b;       /* dates, years */
  --color-violet: #bf5fff;     /* education */
  --color-alpenglow: #f2a0a8;

  --font-display: "Bricolage Grotesque", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

Components take an `Accent` (`src/lib/accent.ts`: `cyan | pink | gold | violet`) and set `--accent: var(--color-<accent>)`. Headings are sentence case, with no uppercase tracking or glows. Mono is only for dates and data.

## BaseLayout

`src/layouts/BaseLayout/index.astro` is the root shell used by every page. It includes:

- Global CSS import
- Fonts (Bricolage Grotesque, JetBrains Mono), `SeoMeta` and the WebMCP feature check
- `view` prop: the film/wall/text head script, for pages with the climbing wall (`/cv`)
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

The background is the flat slate from the tokens; there is no particle layer.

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
| Component folders  | PascalCase            | `Button/`                |
| Component files    | always `index.astro`  | `Button/index.astro`     |
| Data files         | camelCase             | `categories.ts`          |
| Exported types     | PascalCase            | `type Category`          |
| Exported constants | SCREAMING_SNAKE_CASE  | `CATEGORY_MAP`           |
| CSS classes        | kebab-case BEM-lite   | `.post-card__title`      |
| Tailwind classes   | inline in template    | `class="flex gap-4"`     |

---

## What NOT to do

- ❌ Create `styles.css` files alongside components
- ❌ Hardcode colors like `#00e5ff` in components or pages — use `var(--color-cyan)` or Tailwind tokens (`text-cyan`, `bg-slate`, `font-display`). The film (`RouteFilm`) and the canvas scripts keep their own palettes.
- ❌ Duplicate type definitions or label/color maps across files — extract to `src/data/`
- ❌ Add component-specific styles to `global.css`
- ❌ Use Spanish (or any non-English) text in the UI, ARIA attributes, or component code
- ❌ Skip the `Props` interface in component frontmatter
- ❌ Place globally reusable components inside `pages/_partials/`
- ❌ Place page-specific sections inside `src/components/`
