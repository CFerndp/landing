# Proposal

## Why

The home page is a scroll-driven CV with neon styling. It reads like any other developer page and says nothing about who Cristian is outside work. He wants the site to feel like a short film: a place the visitor steers, rooted in his love of nature and the mountains, while every fact stays readable and indexable.

## What Changes

- The home page (`/`) becomes **The Route**, an interactive, chapter-based 3D film of about 2–3 minutes. His career is told as an ascent of a massif inspired by La Pedriza and the Sierra de Guadarrama, from a night camp in the valley to a sunrise summit.
- The film advances by deliberate visitor actions (click or tap, keys, hold, drag), not by page scroll. It has 5 chapters, each with its own URL hash, and at least 3 moments where the visitor steers.
- The opening is a night camp. The visitor switches on a headlamp; its beam reveals a topographic map with the route drawn on it, and the map rises into the mountain. Neon stays as an accent: the headlamp beam, the route line, the altimeter HUD and a glowstick at the camp.
- A persistent **altimeter** (metres and year) is the film's continuity device across chapters.
- **Synthesised ambient audio** (wind, birds, fire, night insects) built with Web Audio, with no audio files. It starts on the opening gesture, can be muted, remembers that choice and pauses when the tab is hidden.
- A classic, text-first profile page at **`/cv`** holds the full content (about, experience, education, skills, contact). An always-visible "Read as text" link leads there from every chapter. **BREAKING**: deep links such as `/#experience` now redirect to `/cv#experience`.
- New visual identity across the site, blog included: mountain palette and new typefaces, with neon used as an accent and no longer as the base. The blog gets the new palette and type but no 3D.
- The Konami easter egg is kept and re-themed as a night mode with an aurora.
- Experience data: GoodHabitz (Staff Engineer) and Hays are added. This is already on the branch.
- **Search and AI discoverability** are guaranteed, not left to `/cv`. All five chapters are served as real HTML on `/`, so crawlers and visitors without JavaScript read the whole story. Every page gets complete metadata, JSON-LD (`ProfilePage` and `Person`, `BlogPosting` on posts), a sitemap, `robots.txt`, `llms.txt` and a markdown CV.
- **The film must hook, not just look good.** The scene is alive before any click, the opening is short and skippable, every chapter lands a big one-line story beat in the scene within seconds, and each interaction reveals something (a camp lights up with what happened there, each pitch of the wall is a milestone). Richer stories for every job live in the milestone panels.
- **Generative ambient music** (pads and sparse melody, one key and intensity per chapter) plays under the nature sounds, still with no audio files.
- **The film is also in Spanish** at `/es/`, picked from the browser language (English by default) with a visible language switch. `/cv` and the blog stay in English.
- **WebMCP tools** let AI agents in the browser query the profile, experience, skills and blog, open a post, and move the film to a chapter. They use `document.modelContext` when it exists and do nothing otherwise.

### Assumptions (decided by default; open to change)

- The look is **stylised** (topographic ink, painted light, fog, alpenglow), not photoreal. Without modelled assets, procedural photorealism looks fake and weighs a lot.
- Mountain forms are **hand-shaped from noise**, using silhouettes he would recognise: El Yelmo's granite dome, the Siete Picos ridge and the Peñalara / La Maliciosa skyline. A real elevation model (IGN MDT, CC BY 4.0) is optional, needs a download and is only used if he approves.
- The existing `feat/blacklight-route` experiment is not part of this change. Its climbing-hold idea comes back in chapter 4.
- UI copy is in English, as the repo rules require, except the Spanish version of the film (an explicit exception Cristian asked for). `/cv` and the blog are not translated.
- Job stories are adapted from his CV and LinkedIn; no figures are invented.

## Capabilities

### New Capabilities

- `journey-experience`: the chaptered 3D film on `/`, covering chapters, visitor interactions, the altimeter, the opening and the ending call to action.
- `journey-navigation`: how visitors move through the film. Covers input methods, URL hashes, history and back button, skipping to text, and legacy anchor redirects.
- `journey-resilience`: how the film degrades. Covers the no-WebGL fallback, quality tiers, reduced motion, first paint before WebGL, and pausing when the tab is hidden.
- `ambient-audio`: the synthesised soundscape. Covers opt-in start, mute persistence and pausing when hidden.
- `profile-page`: the text-first `/cv` page with all profile content, used for search and assistive technology.
- `search-discoverability`: crawlable HTML for every chapter, metadata, structured data, sitemap, robots, `llms.txt` and the markdown CV.
- `film-language`: English and Spanish versions of the film, chosen from the browser language with a remembered manual switch.
- `webmcp-tools`: the browser tools exposed to AI agents through WebMCP, with their data source, feature detection and origin-trial token.

### Modified Capabilities

None. There are no existing specs.

## Impact

- **Pages:**
  - `src/pages/index.astro` is rewritten as the film.
  - `src/pages/cv.astro` is new and reuses the current partials (About, Experience, Education, Skills, Contact).
- **New code:** `src/scripts/journey/` (scene, chapters, terrain, sky, audio) and new partials for the film's DOM layer (captions, altimeter, controls).
- **Styles:** `src/styles/global.css` `@theme` tokens and fonts are replaced. Navbar, Footer, NeonBadge, NeonButton, SectionTitle, TimelineItem and the blog pages are restyled. Their colours are hardcoded today, so this is a real refactor, not just a token swap.
- **Dependencies:** `three@0.187` (WebGPU renderer with WebGL2 fallback). `@astrojs/sitemap` at build time. No other runtime dependencies; no image, model or audio files.
- **Config:** `site: "https://cferndp.com"` in `astro.config.mjs` for canonical URLs and the sitemap. The WebMCP origin-trial token comes from the optional `PUBLIC_WEBMCP_OT_TOKEN` env var; Cristian registers it after the local test passes.
- **Data:** `src/data/*` stays the single source. Chapter-to-entry mapping is added in a new `src/data/journey.ts`.
- **Docs:** `README.md` and `.github/copilot-instructions.md` are updated for the new structure and conventions.
- **Performance budget:** at most 400 KB of gzipped JS on `/` beyond the baseline, no extra on `/cv` or the blog, and target ≥50 fps on desktop and ≥30 fps on the low tier.
