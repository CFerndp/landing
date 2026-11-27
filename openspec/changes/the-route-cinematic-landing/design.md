# Design

## Context

See proposal.md for the motivation. Current state that shapes the approach:

- **Site:** Astro 6 static site with Tailwind 4. Content is typed in `src/data/*`, and page sections are `.astro` partials under `src/pages/_partials/`.
- **Styling:** components hardcode neon hex values (`#00e5ff`, `#ff2d95`, …) in scoped styles, and `global.css` owns the theme, keyframes and the Konami egg.
- **three.js 0.187** is installed and verified in `node_modules`:
  - `three/webgpu` exports `WebGPURenderer`, which falls back to a WebGL2 backend on its own (or always, with `forceWebGL`);
  - `RenderPipeline` replaces the deprecated `PostProcessing` since r183;
  - TSL display nodes exist for bloom, god rays, film grain and FXAA;
  - `SkyMesh` and `WaterMesh` are the node-material versions of the sky and water objects.
- **Measurements:** in this environment a simple WebGL scene ran at about 50 fps, and a heavy procedural terrain demo (MONOLITH) ran at 19 fps. Performance has to be measured from day one.

## Goals / Non-Goals

**Goals:**
- One renderer path (WebGPU with automatic WebGL2) with shaders written once in TSL.
- The film is a thin state machine over a single persistent 3D scene. Chapters are camera, light and audio states, not separate scenes to load.
- Every fact lives in the DOM. The canvas is decorative.

**Non-Goals:**
- Photoreal terrain, imported models or textures.
- Free-roam navigation (walking the camera anywhere). Interactions are constrained per chapter.
- A CMS or editable chapter content beyond `src/data/`.
- 3D on the blog. `/cv` has only a decorative climbing-wall backdrop (below), never the film.

## Decisions

### 1. One world, five camera "shots"

A single massif is built once. Each chapter defines a shot:
- camera path (a `CatmullRomCurve3` plus look target);
- time of day (sun elevation);
- fog density;
- active interaction;
- audio mix;
- altimeter values.

Chapter changes tween between shots over 1.6–2.4 s with eased dolly or crane moves. With reduced motion they cross-fade instead.

- **Why:** shared geometry, no loading between chapters, and continuous camera moves read as cinema.
- **Alternative:** separate scenes per chapter, as the reference does. Rejected: duplicated assets, hard cuts and higher memory use.

### 2. Terrain: hand-shaped landmarks on a noise base

The heightfield combines a ridged fBm base, in the same family as Landscape Forge and MONOLITH, with analytic landmark functions:
- **El Yelmo:** a granite dome with a flattened top and its characteristic crack;
- **Siete Picos:** seven teeth along a ridge;
- **Peñalara / La Maliciosa:** the background skyline.

La Pedriza boulders are instanced, displaced icospheres (the hold-generator technique from `feat/blacklight-route`, reused).

- **Why:** recognisable silhouettes at no download cost and no licence question.
- **Alternative:** an IGN MDT heightmap, the real terrain under CC BY 4.0. Kept as an option behind the same `heightAt(x, z)` interface. It needs his approval, a download and attribution.

### 3. Look: painted topographic light

- **Terrain material:** a TSL node material with:
  - height-band tint (pine, meadow, granite, snow);
  - slope-based rock;
  - contour lines drawn from height using `fract` on altitude and screen-space derivatives;
  - aerial-perspective fog.
- **Contour lines** are strong in the camp and map shots and fade to subtle as day breaks. That is the map-to-mountain link.
- **Post:** `RenderPipeline` with bloom (neon accents and the sun), sun rays at dawn, light film grain and FXAA. The sun rays are screen-space: a radial blur of the unoccluded sky around the sun's screen position. three's `GodraysNode` was rejected because it needs a full shadow-map setup, too costly for integrated GPUs.
- **Palette tokens:**
  - night slate `#141a2b`, pine `#2f4a3a`, granite `#b9ad9c`;
  - alpenglow `#f2a0a8`, dawn gold `#f6c56b`;
  - neon accents: headlamp cyan `#00e5ff` and route pink `#ff2d95`, kept from the current brand.
- **Type:** Bricolage Grotesque for display and text, and JetBrains Mono for altitudes and dates (chosen at the gate).

### 4. Chapter map (data → scene)

The new `src/data/journey.ts` lists the chapters with:
- `id`;
- `title`;
- an altitude/year range;
- `entries`: references to experience and education items.

A build-time check fails if any data item is unassigned (spec: *Every entry has a place*). The draft mapping:

| Chapter | Altitude · years | Entries | Interaction |
|---|---|---|---|
| `camp` | 1,050 m · — | name, role, location | turn on headlamp; tilt map with pointer or gyro |
| `valley` | 1,200 m · 2011–2018 | UAM (both degrees), Partec, Delonia | look around; select stone cairns |
| `trail` | 1,450–1,750 m · 2018–2023 | Verisure, Axel Springer, TaxDown, Ekonoke, AltoVita | drag the sun; camps light up by year |
| `wall` | 1,750–2,050 m · 2024–2026 | Alira Health, Hays, Comillas (as "belaying others") | hold to climb |
| `summit` | 2,428 m · 2026 | GoodHabitz, plus freelance and Comillas as the parallel path; contact | free look; "Sign the summit register" |

The 2,428 m summit is Peñalara's height, a quiet nod to the inspiration.

### 5. DOM layer and state machine

The `.astro` partials render the captions, altimeter, progress indicator, controls, panels and the "Read as text" link as real HTML. A small typed controller owns `currentChapter`:
- syncs `location.hash` through `pushState` and `popstate`;
- maps input (keys, swipe, wheel ignored);
- emits chapter events to the scene and audio modules.

The scene module never owns content.

- **Why:** accessible, crawlable (every chapter is in the served HTML, Decision 8), and the film degrades cleanly to the 2D fallback, which reuses the same controller.

### 6. Fallback and quality tiers

The film boots as follows:
1. Check WebGPU, then WebGL2.
2. Dynamically `import("three/webgpu")` after first paint.
3. Run a 2 s frame-rate probe to pick a tier:
   - **High:** DPR ≤ 1.5, bloom and god rays, grass.
   - **Medium:** DPR 1.25, bloom only, fewer boulders.
   - **Low:** DPR 1, no post-processing, no grass.

A sustained drop below 30 fps steps down one tier. With no 3D, an inline SVG topographic map, generated at build time from the same `heightAt` function, carries the chapters.

### 7. Audio synthesised with Web Audio

- **Layers:**
  - fire: filtered noise with random crackle impulses;
  - insects: amplitude-modulated high sine clusters;
  - wind: band-passed noise with a slow LFO;
  - birds: frequency-modulated chirps on a scheduler.
- Each chapter defines layer gains, and chapter changes ramp the gains over 2 s.
- The `AudioContext` is created on the headlamp gesture, suspended when the page is hidden, and the mute state is stored in `localStorage`.
- **Alternative:** recorded loops. Rejected: about 1–3 MB of downloads and licensing, against the weight budget.

### 8. Content served twice: HTML first, film on top

`/` renders every chapter as a `<section>` with its heading, caption and entries, generated from `journey.ts` and `src/data`. Without JavaScript the sections stack as a readable page. When the film boots, the controller marks one section current and hides the rest visually and makes them `inert` (so keyboard and screen readers only reach the current chapter), never with `display: none` before boot, so crawlers and the no-JS case see everything. The scene reads positions from the data, not from the DOM.

- **JSON-LD** is built at build time by one helper (`src/lib/structuredData.ts`) from `src/data`, used by `/`, `/cv` and the post layout.
- **Crawl files:** `@astrojs/sitemap` for `sitemap.xml`; static `robots.txt`; `llms.txt` and `cv.md` as Astro endpoints rendered from `src/data`, so they never drift.
- **Share image:** a still captured from the film at the summit shot, committed as `public/og.png` (the only image the film work adds, outside the film's own budget).
- **Why:** AI crawlers do not run JavaScript, and Google indexes rendered content more reliably when it is in the HTML. A `/cv` page alone would leave the home page thin.

### 9. WebMCP layer

A tiny inline check in `BaseLayout` runs `if ("modelContext" in document)` and only then dynamically imports `src/scripts/webmcp/`. The module registers the tools with one `AbortController` per page, aborted on `pagehide` (the site has no client router).

- Tool handlers call pure functions in `src/lib/profileQuery.ts` over `src/data`, shared with the Vitest parity test.
- `go_to_chapter` calls the chapter controller's `goTo(id)` and awaits its `transitionend` promise, so agents and visitors share one path.
- The origin-trial token comes from `import.meta.env.PUBLIC_WEBMCP_OT_TOKEN` and renders as `<meta http-equiv="origin-trial">` only when set.
- **Local test:** `chrome://flags/#enable-webmcp-testing` on localhost (a secure context), checked with the WebMCP inspector before Cristian registers the token.
- **Why:** the draft spec is small, and exposing read-only facts is low-risk. Feature detection keeps the cost at one `in` check for everyone else.

### 10. Routing and restyle

- `/cv` reuses the current About, Experience, Education, Skills and Contact partials.
- `/` handles legacy hashes on load and redirects to `/cv#…`.
- The restyle is its own phase:
  - new `@theme` tokens;
  - `NeonBadge` and `NeonButton` become generic `Badge` and `Button` with accent variants;
  - hardcoded hexes are replaced with tokens.
- Particles are removed from `BaseLayout`; `/cv` and the blog use the flat slate background. Headings are sentence case in Bricolage Grotesque (no uppercase tracking, no glows); JetBrains Mono only for dates and data. The wall keeps its UV neon, on the slate-deep background.
- `/cv` keeps the UV-lit climbing wall from the `feat/blacklight-route` experiment (`RouteScene` partial, `src/scripts/routeScene.ts`, plain WebGL2 `three`):
  - scrolling lowers the camera down the wall; each experience card owns one glowing hold, today at the top and the first job at the foot;
  - from 1240 px with room beside the text column, the wall sits on the right and its holds are clickable (they scroll to the card);
  - narrower screens get an ambient backdrop behind a dark veil: no date tags, a faint rope, nothing clickable;
  - it loads after the page is idle, only when WebGL2 exists, and pauses when the tab is hidden; the text never depends on it.

## Risks / Trade-offs

- **[The WebGPU path renders differently from WebGL2, or the WebGL2 backend is slower]** → The spike tests both (`forceWebGL`) and compares screenshots and fps before any chapter work.
- **[The procedural mountain looks generic, not like Pedriza]** → The spike's gate includes a dawn shot of the El Yelmo dome. If it fails, either fall back to the IGN heightmap (with his approval) or go to 2.5D layered silhouettes.
- **[Frame rate under the 50 fps target]** → Quality tiers, instancing and capped DPR, and contour lines in the shader instead of geometry. Measure each chapter as it lands.
- **[Frame rates measured under browser automation are not representative]** → Calibrate with a blank-page rAF probe and the GPU adapter string. Ask him to confirm on his own machine and a real phone.
- **[Audio cannot be heard during development]** → Verify the `AudioContext` state and signal levels in code. He reviews by ear at the gate.
- **[Losing scroll-based SEO content on `/`]** → Every chapter is served as HTML on `/` (Decision 8), `/cv` holds the full text, and both carry JSON-LD. Lighthouse SEO 100 is a gate.
- **[WebMCP churn]** → The API is a Community Group draft behind an origin trial (Chrome 149–162), and `navigator.modelContext` was already deprecated for `document.modelContext`. All calls sit behind one adapter in `src/scripts/webmcp/`, so a rename touches one file. If the trial ends without shipping, the layer stays inert.
- **[Hidden chapter text read as cloaking]** → The hidden chapters are the same content a visitor reaches with Next, and the no-JS view shows all of it. No text exists only for crawlers.
- **[Breaking old `/#section` links]** → Redirect on load (spec: *Legacy anchor redirects*).

### Spike notes (task 1.1, 2026-11-26)

| Probe | Result |
|---|---|
| Browser | Brave 157 (Chromium 157), driven by the Chrome extension |
| Blank-page rAF | 56.5 fps over 3 s, worst frame 19.5 ms |
| WebGL2 renderer | ANGLE (Intel, Mesa Intel Graphics RPL-S, OpenGL ES 3.2) |
| WebGPU | `navigator.gpu` exists, but `requestAdapter()` returns `null`, so here the WebGL2 backend is what runs |
| WebMCP | `document.modelContext` absent (flag off); `navigator.modelContext` absent; secure context on localhost |

Task 1.4: night and dawn rendered with no console errors under WebGL2, at 55 fps with full post-processing at 2508×885 px (DPR 1). Task 1.7 results (WebGL2 backend, Brave 157, Intel RPL-S iGPU, 2508×885 px CSS viewport, 14 s gate sequence, first 30 frames excluded). The display is 60 Hz at DPR 1, so runs at native DPR are capped at 60 fps by vsync; the forced-DPR rows push each tier to its pixel-ratio cap, as a HiDPI visitor would get.

| Tier and pixel ratio | Render size | Mean frame | Avg fps | p95 frame | Worst frame |
|---|---|---|---|---|---|
| High @ 1 (vsync-capped) | 2508×885 | 16.7 ms | 60 | 17.4 ms | 19.6 ms |
| Medium @ 1 (vsync-capped) | 2508×885 | 16.7 ms | 60 | 17.5 ms | 19.7 ms |
| Low @ 1 (vsync-capped) | 2508×885 | 16.7 ms | 60 | 16.8 ms | 18 ms |
| **High @ 1.5** | 3762×1328 | 23.3 ms | 43 | 38.9 ms | 41.1 ms |
| **Medium @ 1.25** | 3135×1106 | 17.6 ms | 56.8 | 34 ms | 37.8 ms |
| High @ 1, sun in frame, rays on | 2508×885 | 22.9 ms | 43.6 | 37 ms | 39.1 ms |
| **High @ 1.5, sun in frame, rays on** | 3762×1328 | 52.3 ms | **19.1** | 66.7 ms | 83.3 ms |

- The sun stays out of frame in the gate sequence, so the ray graph is off there. Before graphs were swapped, the sequence ran at 32.6 fps (32 ray samples) and 38 fps (16 samples) at DPR 1.
- Swapping to the ray graph mid-film caused no compile hitch: the frames around the swap were 12–40 ms.
- **Finding:** full-resolution sun rays are too expensive for integrated GPUs at HiDPI.
- **Gate decision (Cristian):** render the rays at reduced resolution. Both ray passes now run at a quarter of the drawing-buffer resolution, and the samples went back to 32. Measured in the same session at High @ 1.5 with the sun in frame: 33.7 ms per frame with the rays off and 35.6 ms with them on, so the rays add about 2 ms, against about 29 ms at full resolution. The look is unchanged.
- After the WebGPU flag was enabled, absolute numbers on this machine dropped for every tier, including the tier without rays (Medium @ 1: 60 → 46.8 fps; High @ 1 sequence: 60 → 45.1 fps; blank page still 60.4 fps). The code path did not change, so that is the environment. Compare costs within one session, not across sessions.

### Gate review (task 1.9, 2026-11-26)

- **Typeface:** option 2, Bricolage Grotesque (display and text) with JetBrains Mono (altitudes, dates). It replaces the open question in § 3.
- **Sun rays:** reduced resolution (above).
- **Commits:** one per phase.
- **WebGPU (task 1.8b):** with the flag on, Brave 157 picks the NVIDIA RTX 4070 Laptop GPU (Intel iGPU for WebGL2). The device is lost on canvas presentation (Dawn Vulkan `ImportMemory`: "Requested allocation size … is smaller than the image requires"), even for a bare clear pass at 800×600 without three.js. It is a browser or driver fault on this Linux hybrid-GPU setup, not in the scene. Consequences:
  - The renderer now handles device loss: it stops, disposes, restarts on a fresh canvas with WebGL2 (a canvas cannot change context type), and remembers the failure for the session so the next load goes straight to WebGL2.
  - With `powerPreference: "low-power"` (the Intel iGPU, `/route-lab?gpu=low`), WebGPU runs without loss. Measured in one session on the same GPU at DPR 1: WebGPU 57.2 fps (p95 22 ms) against WebGL2 59.9 fps (p95 17.9 ms) for the gate sequence. Night and dawn render the same under both backends. This closes 1.8b.
  - After the fix (dispose the lost renderer), the in-page WebGL2 fallback runs at 60 fps, the same as booting WebGL2 directly, so no page reload is needed.
  - The default stays the browser's choice of adapter. Forcing low-power would avoid the loss here, but it would also deny the discrete GPU to machines where it works.

Scene chunk: 243 KB gzipped (budget 400 KB), loaded after first paint. The post pipeline swaps to a graph without sun rays whenever the sun is out of frame, because the ray pass is the main cost.

Consequence: the WebGPU path cannot be measured on this machine; Cristian checks it on a WebGPU-capable browser at the gate. Origin-trial tokens are a Chrome and Edge mechanism; whether Brave honours them or ships WebMCP is unverified.

### 11. Light arc: a two-day ascent

The gate opening ended in full dawn, but the valley needs blue hour and the summit a sunrise. One arc fixes both: the climb takes two days.

| Chapter | Light | Why |
|---|---|---|
| `camp` | Deep night, stars, headlamp | The opening |
| `valley` | Blue hour before dawn | The map has risen and the world is still quiet |
| `trail` | Day, driven by the visitor dragging the sun | Years pass as the sun moves |
| `wall` | Dusk into night on the granite | The hard part, climbed late (bivouac) |
| `summit` | Sunrise above a sea of clouds | The second morning |

**Consequence for the opening (needs Cristian's OK):** the camp-to-valley transition now ends at blue hour, not at full dawn on El Yelmo. First sun on the massif moves to the trail chapter, and the full sunrise to the summit.

The atmosphere takes a per-shot light state (sun elevation and azimuth, sun and sky colours, fog, stars, contour glow) instead of a single night-to-dawn value, and tweens between states.

### 12. Shots and scene

`src/scripts/journey/shots.ts` defines one `Shot` per chapter (camera position and target, light state, active interaction). `scene.ts` owns the renderer, the world and the current shot: `setShot(id)` jumps (deep links, reduced motion) and `transitionTo(change)` tweens and resolves when done. That function is the controller's `transition` hook, so keys, the progress bar, history and WebMCP all play the same shots. The opening is the first camp-to-valley transition: Next, → or the headlamp button all play it, and input queues behind it.

Chapter interactions are DOM controls placed over the scene by projecting world positions (cairn buttons, a range input for the sun, a hold-to-climb button). There is no raycasting: everything stays keyboard- and screen-reader-operable.

### 13. Altimeter ranges

Each chapter has an arrival reading (`metres`, `year`), which rises strictly from chapter to chapter. Interactive chapters also have a `to` reading the interaction drives toward: the trail goes from 1,450 m in 2018 to 1,750 m in 2023 as the sun is dragged, and the wall from 1,750 m in 2024 to 2,050 m in 2026 as the visitor climbs. The `to` values never pass the next chapter's arrival reading.

### 14. Hook first (review after phase 4)

Cristian worried the film would bore people. The diagnosis: the first seconds were static, the opening took 10 s, and each chapter was a text card over scenery. The changes:
- **Idle life:** the camp breathes (slow camera drift, flickering fire, stars, faint contour lines) before any click.
- **Short, skippable opening:** 6 s, and any key or click during it jumps to the end.
- **Story beats:** each chapter has one big line, placed over the scene as the camera lands, before the card fades in. Cards keep a 2–3 sentence lede and the entry list.
- **Payoff interactions:** a camp lighting up on the trail shows its headline beside it; the wall climb reveals one wall entry per pitch.
- **Depth on demand:** every entry gets a headline and a story paragraph in its milestone panel. The text is adapted from the CV and LinkedIn, and no figures are invented.

### 15. Copy model and languages

Film copy lives in `src/data/journeyCopy.ts`, keyed by locale (`en`, `es`):
- the UI strings;
- each chapter's title, beat and lede;
- each entry's headline and story.

A test fails if any key is missing in either language. Entry facts (role, company, dates, highlights) still come from `experience.ts` and `education.ts`; the Spanish film shows them as they are (English highlights), so `/cv` stays the single source for the CV.

`/es/` is a static page built from the same `RouteFilm` partial with `locale="es"`. An inline script in the `<head>` of `/` sends visitors to `/es/` (hash kept) when `navigator.languages[0]` starts with `es` and no manual choice is stored. The switch stores the choice in `localStorage` (`route:lang`). Both pages carry `hreflang` alternates. The WebMCP tools keep returning English data.

### 16. Generative music

A music layer joins the soundscape:
- **Pad:** detuned saw and triangle voices through a low-pass filter, with a convolution reverb whose impulse is generated as decaying noise.
- **Chords:** a slow progression of 8–12 s per chord.
- **Melody:** sparse pentatonic notes from a soft FM "bell".

Each chapter sets the root, the scale, the intensity and the note density:
- camp: low, sparse, minor;
- valley: soft;
- trail: brighter, major;
- wall: tense suspended chords;
- summit: fullest, rising.

Chapter changes ramp the music bus and glide to the new chord. Nature layers drop to about 60 % so the music carries the film.

### 17. Review after phase 4b

- **Spanish completeness:** roles, highlights and "Present" are translated in `journeyCopy.ts`, so the Spanish film shows no English. `/cv` keeps the English originals.
- **Music:** a chord change starts fresh voices with a 3 s attack and 5 s release; pitches never glide, because gliding read as a siren. The bells use a harmonic 2:1 FM ratio with a small index.
- **Readability:** the beat and the toasts sit on a dark translucent plate. The trail sun stays behind the camera, without a sun disc or rays.
- **Interaction clarity:** the trail's year timeline is a large, centred control with year marks that pulses until it is first moved. The wall camera follows the climber from out and above the face, through a corridor kept clear of boulders and trees.
- **Less-interactive path:** "Read as text" is the primary button in the top bar, next to the prompt "Prefer plain text?"

### 18. One route, one climber

The camera no longer cuts between unrelated shots. A pink climber light travels one route, `route.ts`, built from five stretches in order:
1. **valley:** from the tent through the cairns in year order;
2. **trail:** past the six camps, which now rise north-east of El Yelmo;
3. **approach:** to the foot of the face;
4. **wall:** up the face;
5. **ridge:** north to the flag on Peñalara.

The route is drawn as a faint line over the map from the first frame, which is the "route on the map" of the original concept. A pink tube grows behind the climber.

**Position along the route:** the position is `s` in 0..5. Each chapter has a rest position: camp 0, valley 1, trail 1 (start), wall 3 (foot), summit 5.
- Transitions animate `s` from where the climber is to the next chapter's rest position.
- On the trail, the sun maps to `s` 1..2 and lights each camp as the climber passes it.
- On the wall, the climb maps to `s` 3..4.

**Camera:** during travel it blends towards the climber so the climber stays in frame. On the wall it rides with the climber.

**Companions:** ongoing entries (freelance from 2019, teaching from 2025) join the climber as small orbiting lights at their camp or pitch, and stay to the summit.

### Phase 4 measurements (2026-11-26)

WebGL2 on the Intel iGPU, high tier, static shot per chapter, 2.5 s each, same session:

| Shot | DPR 1 mean / p95 | DPR 1.5 mean / p95 |
|---|---|---|
| camp | 16.7 / 18.4 ms | — |
| valley (forest, river, cairns) | 16.7 / 17.2 ms | 27.0 / 38.5 ms |
| trail (camps, noon light) | 16.7 / 17.1 ms | 23.9 / 37.5 ms |
| wall | 16.7 / 17.3 ms | — |
| summit (cloud sea, sun rays) | 17.0 / 20.0 ms | 31.7 / 39.3 ms |

At DPR 1 every shot is vsync-capped at 60 fps. At DPR 1.5 the summit is the heaviest at about 32 fps, so the runtime step-down (task 5.1) matters on HiDPI laptops with integrated GPUs. The scene chunk is 252 KB gzipped (budget 400 KB).

### 19. Three versions, chosen by the device

Cristian asked for the site to pick, at load, one of: the film (`/`), `/cv` with the climbing wall, or `/cv` as plain text. Speed comes first, so the checks go from free to costly and stop as early as they can:

1. **Head (blocking, < 1 ms, 1.3 KB gzipped):** `decideView` in `src/lib/view.ts`, inlined with `toString` so the tests cover the shipped code. In order: crawler (never redirected), `?view=`, a choice by hand, a cached downgrade (versioned, 14 days), Save-Data, connection type, `deviceMemory`, `hardwareConcurrency`. Missing signals count as unknown. It runs before the Spanish redirect, so there is at most one hop.
2. **After first paint, before any three.js:** one WebGL2 context with `failIfMajorPerformanceCaveat`, plus the unmasked renderer string. No WebGL, or a software renderer (SwiftShader, llvmpipe), means plain text.
3. **While running:** the median frame time over 90 frames after a 30-frame warm-up, restarted when the tab is hidden. Over 50 ms moves the film to the wall, and the wall to plain text. The downgrade is cached.

Reduced motion: Cristian chose `/cv` with the wall for these visitors (checked in the head, after Save-Data and slow networks). Before handing over, the film lowers its own cost: phones and ≤ 4-core machines start on `medium`, and under 25 fps (40 ms, so a device capped at 30 Hz is left alone) it drops to pixel ratio 1, then turns off post-processing; under 20 fps it drops everything at once. Frames only count while the page is visible and focused, because background and occluded windows get throttled rAF without `document.hidden`.

## Migration Plan

1. Build the spike on a separate route (`/route-lab`, not linked or indexed) and keep `/` unchanged until the gate passes.
2. Add `/cv` before replacing `/`, so the text content never disappears.
3. Swap `/` to the film, add the legacy-hash redirects, then restyle.
4. **Rollback:** the change lives on `feat/la-ruta`. Reverting the `/` swap commit restores the old home, because `/cv` and the data are independent.

## Open Questions

- The IGN heightmap: only if the hand-shaped landmarks fail the gate.
