# cferndp — Personal Landing & Blog

Personal developer landing page and technical blog. Built as a static site: the home page is The Route, a 3D film of my career as a climb through La Pedriza, and `/cv` and the blog share its night palette.

---

## Stack

| Tool | Version | Role |
|---|---|---|
| [Astro](https://astro.build) | 6 | Static site framework |
| [Tailwind CSS](https://tailwindcss.com) | 4 | Utility-first styling via `@tailwindcss/vite` |
| [@tailwindcss/typography](https://tailwindcss.com/docs/typography-plugin) | 0.5 | Blog prose styles |
| TypeScript | strict | Type safety across all components and data |

---

## Getting Started

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static output → ./dist/
npm run preview   # preview the production build locally
```

---

## Project Structure

```
src/
├── components/
│   ├── atoms/              # Smallest reusable primitives
│   │   ├── Badge/          # Accent pill/square tag
│   │   ├── Button/         # Action (renders <a> or <button>), solid or outline
│   │   ├── SectionTitle/   # Heading with a short accent rule
│   │   └── SeoMeta/        # Head tags: canonical, OG, Twitter, JSON-LD
│   ├── molecules/          # Combinations of atoms
│   │   ├── ContactCard/    # Contact link with icon
│   │   ├── EducationCard/  # Education entry card
│   │   ├── PostCard/       # Blog post preview card
│   │   ├── SkillCategory/  # Skill group with tag cloud
│   │   └── TimelineItem/   # Work experience entry
│   └── organisms/          # Self-contained globally reused sections
│       ├── Footer/
│       └── Navbar/         # Fixed nav with scroll-spy active link
├── content/
│   └── blog/               # Markdown blog posts
├── data/                   # Single source of truth for all site content
│   ├── categories.ts       # Blog categories (value, label, color)
│   ├── contact.ts
│   ├── education.ts
│   ├── experience.ts
│   ├── profile.ts
│   └── skills.ts
├── layouts/
│   └── BaseLayout/         # Root HTML shell — used by every page
├── pages/
│   ├── _partials/          # Page-specific sections (not globally reusable)
│   │   ├── About/
│   │   ├── Contact/
│   │   ├── CvHeader/
│   │   ├── Education/
│   │   ├── Experience/
│   │   ├── RouteFilm/      # The Route's DOM layer (every chapter as real HTML)
│   │   ├── RouteScene/     # /cv WebGL climbing-wall backdrop
│   │   └── Skills/
│   ├── blog/
│   │   ├── index.astro     # Blog listing with category filters
│   │   └── [slug].astro    # Individual post page
│   ├── cv.astro            # Text-first profile (/cv)
│   ├── es/index.astro      # The Route, Spanish
│   └── index.astro         # Home: The Route, English
├── styles/
│   └── global.css          # @theme tokens, keyframes, global utilities
└── content.config.ts       # Content Collection schema
```

Every component lives in its own folder with a single `index.astro` entry point.

---

## Writing Blog Posts

Create a Markdown file in `src/content/blog/`:

```markdown
---
title: "Post title"
description: "One-sentence summary shown in post cards and SEO."
pubDate: 2026-06-01
category: tech
tags: ["React", "TypeScript"]
minutesRead: 8
draft: false
---

Post content here...
```

### Categories

| Value | Label | Color |
|---|---|---|
| `tech` | Tech | Blue |
| `personal` | Personal | Purple |
| `adventures` | Adventures | Green |

Categories are defined **once** in `src/data/categories.ts`. Adding a new entry there automatically updates the schema validation, filter buttons, and badge colors.

### Drafts

Set `draft: true` to exclude a post from the listing and builds. Remove or set to `false` to publish.

---

## Architecture Decisions

### Atomic Design

Components follow a strict three-tier hierarchy:

- **Atoms** — no dependencies on other components, fully reusable
- **Molecules** — compose atoms, never import organisms
- **Organisms** — self-contained sections used across multiple pages
- **`_partials/`** — page-specific sections that do not belong in the global component tree

### CSS Strategy

- **Scoped `<style>`** inside each `.astro` file for component-specific visual styles (accents, transitions, layout)
- **Tailwind utilities** inline in templates for structural rules (`flex`, `grid`, `gap-*`, `p-*`, etc.)
- **`global.css`** only for truly global rules: `@theme` tokens, `@keyframes`, base reset, scroll reveal utilities, and blog prose overrides
- No separate `styles.css` files alongside components — ever

### Data Layer

All site content is typed and centralized in `src/data/`. Components never hardcode copy or configuration — they import from data files. When a concept (categories, skill colors, contact links) is needed in more than one place, it is defined once and imported everywhere.

### The Route (home film)

The home film tells the career as a climb in five chapters, rendered with three.js over real HTML (every chapter reads without JavaScript). Chapter data is in `src/data/journey.ts`, its words in English and Spanish in `src/data/journeyCopy.ts`, the scene in `src/scripts/journey/` and the page shell in `src/layouts/FilmLayout/`. Spanish browsers get the Spanish version; a switch lets visitors choose. Sound and music are generated in the browser.

### Profile page (`/cv`)

`/cv` is the complete, text-first profile: about, experience, education, skills and contact, rendered from `src/data/`. It reads fully without JavaScript and is the page assistive technology and search engines rely on. Its sections have stable anchors:

| Anchor | Section |
|---|---|
| `/cv#about` | About |
| `/cv#experience` | Experience |
| `/cv#education` | Education |
| `/cv#skills` | Skills |
| `/cv#contact` | Contact |

The header links back to the home film ("Watch The Route") and offers the CV PDF. The navbar section links point here.

### Search, AI and WebMCP

- `astro.config.mjs` sets `site: "https://cferndp.com"` and `trailingSlash: "never"` (production serves `/cv`, `/blog` without a redirect). `@astrojs/sitemap` writes `sitemap-index.xml`; `public/robots.txt` points to it.
- Every page's `<head>` goes through `components/atoms/SeoMeta`: description, canonical, Open Graph, Twitter card, hreflang, JSON-LD and the optional WebMCP origin-trial meta (`PUBLIC_WEBMCP_OT_TOKEN` at build time). The default share image is `public/og/route.jpg` (1200×630); posts use their first image.
- `src/lib/profileQuery.ts` is the single source for `/cv.md`, `/llms.txt`, `src/lib/structuredData.ts` (ProfilePage/Person, BlogPosting) and the WebMCP tools. `src/lib/posts.ts` builds the post summaries; `/blog/posts.json` serves them to the browser.
- WebMCP (`src/scripts/webmcp/`): `tools.ts` defines `get_profile`, `get_experience`, `get_skills`, `list_blog_posts`, `open_blog_post` and, on the film, `go_to_chapter`; `register.ts` loads only when `"modelContext" in document`.

### BaseLayout

Every page wraps its content with `BaseLayout`. The layout automatically provides:

- Global CSS and font loading
- Fonts (Bricolage Grotesque, JetBrains Mono), `SeoMeta` and the WebMCP feature check
- Konami code easter egg 🐕
- A `js` class on `<html>` and the scroll-reveal observer: `.reveal` content is only hidden when scripts run, so every page stays readable without JavaScript

---

## Copilot Instructions

Architecture conventions for AI-assisted development are documented in [`.github/copilot-instructions.md`](.github/copilot-instructions.md).