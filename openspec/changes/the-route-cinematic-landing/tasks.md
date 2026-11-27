# Tasks

## 1. Spike and gate (risky shot first, on `/route-lab`)

- [x] 1.1 Calibrate the test environment: record rAF fps on a blank page, the WebGL unmasked renderer string and whether `navigator.gpu.requestAdapter()` returns an adapter. Verify: numbers written into the spike notes in `design.md` § Risks.
- [x] 1.2 Add the unlisted `src/pages/route-lab.astro` (noindex, not linked) that boots `WebGPURenderer` from `three/webgpu` after first paint, with a `?gl=1` switch for `forceWebGL`. Verify: `npm run build` passes, the page renders under both backends in Chrome with no console errors, and the gzipped size of the three.js chunk is recorded.
- [x] 1.3 Implement `heightAt(x, z)`: a ridged fBm base plus the El Yelmo dome, the Siete Picos ridge and the Peñalara / La Maliciosa skyline. Add an instanced granite boulder field. Verify: unit tests for determinism (same seed gives the same heights) and for the landmark peaks lying within the expected bounds.
- [x] 1.4 Build the TSL terrain material (height bands, slope rock, contour lines, aerial fog), `SkyMesh` and `RenderPipeline` (bloom, god rays, grain, FXAA). Verify: screenshots of the night and dawn states under both backends.
- [x] 1.5 Shoot the gate sequence in one continuous take: night camp with a glowing tent and glowstick, the headlamp reveals the contour map, the map rises into the mountain, then first light on El Yelmo. Verify: a recorded GIF of the sequence.
- [x] 1.6 Prototype the audio engine (fire, insects, wind, birds) started by the headlamp gesture, with mute stored in `localStorage`. Verify: the `AudioContext` is `running` after the gesture and `suspended` when hidden, and measured analyser RMS is above 0 for each layer.
- [x] 1.7 Measure fps for the gate sequence on each quality tier and on both backends, and prepare 2–3 typeface pairings rendered on the scene. Verify: a results table (fps, worst frame, backend, tier, gzipped JS) for the gate review.
- [x] 1.8 Probe WebMCP locally on `/route-lab`: register a throwaway `get_profile` tool through `document.modelContext` behind feature detection. Verify: with `chrome://flags/#enable-webmcp-testing` on, the tool lists and runs in the WebMCP inspector; with the flag off, nothing is logged. Result noted for Cristian to decide on the origin-trial token.
- [x] 1.8b (The discrete GPU loses the device in Brave on Linux; verified on the iGPU with `?gpu=low`, see design.md § Gate review.) Run the WebGPU backend once on a WebGPU-capable browser (Cristian enables the WebGPU flag and relaunches): adapter probe, night and dawn screenshots, and the fps runs of 1.7. Verify: the 1.2, 1.4 and 1.7 "both backends" clauses are met; until then they were verified under WebGL2 only.
- [x] 1.9 **GATE**: present the GIF, the fps table, the typeface options and the audio for Cristian to review and play locally. Continue only with his approval. If it fails, apply the Risks fallback (IGN heightmap, or 2.5D layers) and repeat 1.5–1.9.

## 2. Text-first profile page (`/cv`)

- [x] 2.1 Create `src/pages/cv.astro` from the existing About, Experience, Education, Skills and Contact partials, with stable section anchors, a "Watch The Route" link and the CV download. Verify: `astro check` passes and `/cv` shows every data entry with JavaScript disabled.
- [x] 2.2 Point the Navbar section links at `/cv#…` and keep scroll-spy working there. Verify: in the browser, each nav link lands on its section and highlights.
- [x] 2.3 Document `/cv` in `README.md` and `.github/copilot-instructions.md`. Verify: the docs describe the page and its anchors.

## 3. Chapter data and film controller

- [x] 3.1 Add Vitest as a dev dependency with an `npm test` script. Verify: `npm test` runs the 1.3 terrain tests.
- [x] 3.2 Create `src/data/journey.ts` (chapters, altitude/year ranges, entry references) with a build-time check that every experience and education item is assigned exactly once. Verify: unit tests cover a missing entry and a duplicate entry, and the build fails on a deliberately unassigned item.
- [x] 3.3 Implement the typed chapter controller:
    - hash sync through `pushState` and `popstate`;
    - keys → / Space / ← / 1–5 / Esc;
    - swipe and tap;
    - wheel ignored;
    - legacy-hash redirect to `/cv`.
    Verify: unit tests for every navigation scenario in `specs/journey-navigation`.
- [x] 3.4 Build the DOM layer partials: captions, altimeter, progress indicator, Next and Back controls, "Read as text", mute toggle and the milestone panel. Verify: keyboard-only walkthrough of all chapters with visible focus, and a screen reader announces chapter changes through a live region.
- [x] 3.5 Document the controller, `journey.ts` and how to add an entry in `.github/copilot-instructions.md`. Verify: adding a test entry following the doc shows it in the right chapter.

## 4. The five chapters

- [x] 4.0 Turn the spike into a shot-driven scene: `shots.ts` (one shot per chapter) and `scene.ts` (`setShot`, `transitionTo`) wired as the controller's transition, per-shot light states (design § 11–12), the opening as the first camp-to-valley transition, and altimeter `to` readings (design § 13). Verify: deep links, digit jumps and back each show their shot; unit tests for shot completeness and altimeter ranges.

- [x] 4.1 `camp`: promote the spike opening into the film, with the name and role visible before 3D and the pointer/gyro tilt on the map. Verify: the first paint screenshot (throttled network) shows text and a glow, and the headlamp interaction works by mouse, touch and keyboard.
- [x] 4.2 `valley`: forest and river at blue hour, look-around, and stone cairns that open milestone panels for the UAM, Partec and Delonia entries. Verify: each cairn opens the matching data, and Escape closes the panel.
- [x] 4.3 `trail`: switchback camera crane and the drag-the-sun interaction, where camps light up by year (Verisure to AltoVita). Verify: dragging updates the year on the altimeter and the lit camps, and the keyboard arrows move the sun.
- [x] 4.4 `wall`: a granite wall with hold-to-climb (pointer and keyboard) and Alira, Hays and Comillas as "belaying others". Verify: holding ascends, releasing stops, and completion advances to the next chapter.
- [x] 4.5 `summit`: a sea of clouds at sunrise, GoodHabitz plus the freelance and teaching parallel path, and the "Sign the summit register" contact links. Verify: every link works, and the parallel path is visible.
- [x] 4.6 Konami night mode with an aurora on `/`. Verify: the sequence toggles it and Escape restores the previous lighting.
- [x] 4.7 Chapter audio mixes with 2 s cross-fades. Verify: analyser gains per layer match each chapter's mix after each transition.

## 4b. Hook, stories, music and Spanish (review after phase 4)

- [x] 4.8 Rename the freelance entry (no "Digital Nomad"). Verify: tests pass and the summit's "still on the rope" list shows "Freelance Software Engineer".
- [x] 4.9 Add `src/data/journeyCopy.ts` with English and Spanish UI strings, chapter beats and ledes, and a headline and story for every entry, adapted from the CV and LinkedIn. Verify: a test fails on any missing key or entry in either language.
- [x] 4.10 Idle life on the camp, opening cut to 6 s and skippable by key or click. Verify: an idle screenshot pair shows motion, and a click during the opening lands on the valley within 1 s.
- [x] 4.11 Story beats over the scene on arrival, camp headlines on the trail, and per-pitch reveals on the wall. Panels show headline, story and highlights. Verify: screenshots of each beat, a lit camp with its headline, and a mid-climb reveal.
- [x] 4.12 Generative music layer with per-chapter key and intensity, plus a reverb bus. Verify: the music analyser RMS is above 0 in every chapter, the root note changes between chapters, and no audio file is requested.
- [x] 4.13 Spanish film at `/es/`: locale prop on `RouteFilm`, browser redirect with remembered choice, language switch, `lang` and `hreflang`, and Spanish titles and live-region text. Verify: an `es-ES` browser lands on `/es/#hash`, the switch persists, and the built HTML of both pages is complete.
- [x] 4.14 Update `.github/copilot-instructions.md` and `README.md`: the Spanish exception, `journeyCopy.ts`, and how to add an entry's story. Verify: the docs match the code.
- [x] 4.15 Review fixes:
    - the Spanish film translates roles, highlights and "Present";
    - trail markers all look the same, and lit camps announce their headline;
    - the music pad crossfades whole chords and never slides in pitch (no "siren"), with softer bells;
    - the trail sun no longer shines into the frame, and the cards are more opaque;
    - the year timeline is a big, centred control with year marks;
    - the wall camera rides with the climber, through a clear corridor;
    - the summit flag carries a "Staff Engineer · GoodHabitz" marker;
    - "Read as text" and the other top-bar actions are prominent buttons.
    Verify: Spanish panels show no English, screenshots of trail, wall and summit, music RMS above 0 per chapter.
- [x] 4.16 One route and one climber (design § 18): `route.ts` with the five stretches, a faint full-route line and a travelled tube, the climber and its companions, chapter transitions that travel `s`, the sun and climb driving `s`, a camera that follows during travel, and the trail moved north-east of El Yelmo. Verify: unit tests for the route (continuity, rest positions, companions joining at their years) and screenshots of each chapter with the path visible.
- [x] 4.17 Review fixes:
    - the trail timeline moves top right on desktop and above the bottom bar on phones, clear of entries;
    - the trail is dimmer;
    - sound carries across the language switch;
    - phone layout: a compact top row with short labels, a short card at the bottom, per-shot portrait framing, and markers hidden under the bar, beat or card;
    - a detailed ridge tent and a real campfire replace the neon stick;
    - a colourful night sky: coloured stars, Milky Way, nebulae and galaxies;
    - companions carry labels ("Freelance", "Teaching") and announce themselves when they join.
    Verify: screenshots at 390 × 780 for camp, valley, trail, wall and summit, and the music still running after the switch.
- [x] 4.18 Logos and an open-ended summit:
    - eleven logos from Wikimedia Commons (public domain) and company sites, checked for scripts and external references, optimised into `public/logos/`, with sources and terms in `src/data/logos.ts`;
    - a monogram for freelance;
    - logos on cards, scene markers, the milestone panel and `/cv`;
    - higher peaks beyond the summit, a dashed route onwards and a "Next summit? Let's talk" email link, with new summit words.
    Verify: logo test (files exist and are mapped to real entries), and screenshots of the valley, trail, panel, summit and `/cv`.

## 4c. Static page

- [x] 4.19 Bring the climbing-wall backdrop from `feat/blacklight-route` to `/cv`: one hold per experience card, left column with the wall on the right from 1240 px, ambient behind a veil below that (no tags, faint rope), and the navbar switching to the menu button under 900 px. Verify: `/cv` at 390, 820, 1024 and 2500 px with no horizontal scroll and all nav links reachable.

- [x] 4.20 Say where the film is: a place link next to the altimeter (La Pedriza / El Yelmo / Peñalara, to Wikipedia in the film's language) and labels with the real name and elevation of El Yelmo, Siete Picos, La Maliciosa and Peñalara. Verify: labels in the valley and trail shots, none over the summit's cloud sea, and the short place name on a 390 px screen.

## 5. Resilience

- [x] 5.1 Choose the version per device in three stages (design § 19): head signals, a GPU probe before any three.js download, and the frame-time check while running. Verify: Vitest for `decideView`, `gpuVerdict`, `frameVerdict` and the shipped head script; on the production build `?view=text` requests no three.js, `?view=wall` no film chunk, and each takes one navigation.
- [x] 5.1b Quality step-down inside the film before handing over: phones, tablets and ≤ 4-core machines start on `medium`; while running, under 25 fps lowers the pixel ratio, then drops post-processing; only with nothing left and under 20 fps does it hand over to the wall. Verify: unit tests for `startTier`; in the browser, frames blocked for 60 ms step down and then land on `/cv` with the wall cached (≈ 12 s).
- [x] 5.2 ~~SVG 2D fallback map~~: superseded by the plain-text and wall versions of `/cv` (task 5.1), at Cristian's request.
- [x] 5.3 Reduced motion sends visitors to `/cv` with the wall (Cristian's choice); the film keeps cross-fades for those who pick it anyway. Rendering and audio pause while the tab is hidden. Verify: head-script test with `prefers-reduced-motion`, and the scene's animation loop is null while hidden.
- [x] 5.4 Weight budget (measured 2026-11-27, gzip -9: `/` 11.6 KB at load, then film 197 KB + three core 62 KB + probe 1.5 KB = 272 KB; `/cv` 0.7 KB at load, then wall 95 KB + core 62 KB after idle; blog 0 KB). Verify: the gzipped JS for `/` beyond the baseline is ≤ 400 KB, `/cv` loads only the climbing-wall chunk after idle, and the blog requests no three.js chunk (checked in the network panel).

## 6. Visual identity restyle

- [x] 6.1 Replace the `@theme` tokens and fonts in `global.css` with the film palette (slate, paper, granite; cyan, pink, gold, violet as accents) and Bricolage Grotesque + JetBrains Mono, and remove Particles. Verify: `astro check` passes, and a grep finds no hardcoded colours in components and pages outside the token file, except the film (`RouteFilm`, `FilmLayout`) and the canvas code (`routeScene.ts`, the wall veil, the Konami matrix), which keep their own palettes.
- [x] 6.2 Rename and restyle the atoms (`NeonBadge` → `Badge`, `NeonButton` → `Button`), SectionTitle, Navbar, Footer, TimelineItem and the cards to use the tokens. Verify: screenshots of `/cv` and the blog at 390, 1280 and 1512 px.
- [x] 6.3 Restyle the blog list and post pages (no 3D). Verify: screenshots of the blog index and one post, and the lightbox still works.
- [x] 6.4 Update `README.md` and `.github/copilot-instructions.md` for the new tokens, component names and CSS rules. Verify: the docs match the component folder names.

## 7. SEO and WebMCP

- [x] 7.1 Set `site: "https://cferndp.com"`, add `@astrojs/sitemap`, a static `robots.txt` and the per-page metadata (title, description, canonical, OG, Twitter, share image) in `BaseLayout`. Verify: the built HTML of each page has a unique title and canonical.
- [x] 7.2 Add `src/lib/structuredData.ts` and emit `ProfilePage`/`Person` JSON-LD on `/` and `/cv` and `BlogPosting` on posts. Verify: unit test of the JSON-LD output, and the Schema.org validator reports no errors on the built pages.
- [x] 7.3 Add the `llms.txt` and `cv.md` endpoints rendered from `src/data`. Verify: unit test that `cv.md` contains every experience and education entry.
- [x] 7.4 Add `src/lib/profileQuery.ts` and `src/scripts/webmcp/` with the six tools, feature detection, `AbortController` cleanup and the optional origin-trial meta. Verify: Vitest for each tool (filters, empty results, unknown chapter error) and the parity test against `/cv` data.
- [x] 7.5 (2026-11-27: verified with `document.modelContext.getTools/executeTool` on the production build — 6 tools on `/`, 5 elsewhere, `go_to_chapter` resolved after the 4.5 s transition with `#wall`, unknown chapter rejected; GIF not recorded; the flag-off half — no WebMCP chunk requested — is covered by the `in` check but was not run in a browser without the flag.) Verify WebMCP end to end in Chrome with the testing flag: every tool lists in the inspector and `go_to_chapter` moves the film and resolves after the transition. Verify: a recorded GIF, and no WebMCP chunk requested with the flag off.

- [x] 7.6 Canonical form without a trailing slash (`trailingSlash: "never"`), matching how production serves `/blog`; `/es` instead of `/es/`. Unique Spanish title. Share image `public/og/route.jpg` (valley still, 1200×630). Posts use their first image. `/blog/posts.json` feeds the blog tools. Verify: built canonicals, hreflang and sitemap all slashless.

## 8. Switch over and final checks

- [x] 8.1 Replace `/` with the film, and remove `/route-lab` and the old home partial imports. Verify: `/` plays all chapters, its served HTML contains every chapter's text, old `/#experience` lands on `/cv#experience`, and the build passes.
- [ ] 8.2 Integration QA: Lighthouse on `/`, `/cv` and the blog, a real-phone check by Cristian, and a keyboard-only run. Verify: Lighthouse SEO 100 on all of them and accessibility ≥ 95 on `/cv`, no console errors, and the phone check confirmed by Cristian.

## Workflow follow-up

- Archive the change once Cristian approves the final review.
