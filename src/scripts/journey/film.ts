import type { ChapterId } from "../../data/journey";
import { browserHistory, createChapterController, gestureToCommand, keyToCommand, type ChapterChange, type ChapterController } from "./controller";

export interface FilmAudio {
    readonly muted: boolean;
    setMuted(muted: boolean): void;
}

export interface FilmMarker {
    id: string;
    x: number;
    y: number;
    visible: boolean;
    /** Lit trail camps show their headline next to the label. */
    lit?: boolean;
    /** A companion light travelling with the climber. */
    companion?: boolean;
    /** A named peak label. */
    peak?: boolean;
}

interface RuntimeCopy {
    soundOn: string;
    soundOff: string;
    announceChapter: string;
    nightOn: string;
    nightOff: string;
    holdToClimb: string;
    onTop: string;
    joins: string;
    name: string;
}

const LANG_KEY = "route:lang";

export interface FilmOptions {
    /** Plays the scene transition for a chapter change; resolves when it ends. */
    transition?: (change: ChapterChange) => Promise<void>;
    /** A milestone panel opened for an entry. */
    onEntry?: (id: string) => void;
    /** Skips the transition that is playing (the opening), jumping to its end. */
    onSkip?: () => void;
    /** Konami code typed (`true`), or Escape pressed while it was on (`false`). */
    onNightMode?: (on: boolean) => void;
    /** Wall interaction: the climb reached `progress` (0..1). */
    onClimb?: (progress: number) => void;
    /** Trail interaction: the sun control moved to `progress` (0..1). */
    onSun?: (progress: number) => void;
    /** Called once, on the visitor's first deliberate action (click, tap or key). Audio may start here. */
    onFirstGesture?: () => void;
}

export interface Film {
    controller: ChapterController;
    /** Shows the mute control once audio exists. */
    attachAudio(audio: FilmAudio): void;
    /** Places the marker buttons over the scene (CSS pixels); markers not listed are hidden. */
    setMarkers(markers: FilmMarker[]): void;
}

const INTERACTIVE = "a, button, input, select, textarea, dialog, [data-interactive]";
const FORM_CONTROLS = "input, select, textarea, [contenteditable], [role='slider']";
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA"];
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Turns the stacked chapter sections into the film. Without this, the page stays a readable document. */
export function mountFilm(root: HTMLElement, options: FilmOptions = {}): Film {
    const sections = new Map<ChapterId, HTMLElement>();
    root.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el) => sections.set(el.dataset.chapter as ChapterId, el));
    const q = <T extends Element>(selector: string) => root.querySelector<T>(selector) as T;
    const words = JSON.parse(q<HTMLScriptElement>("[data-film-copy]").textContent ?? "{}") as RuntimeCopy;
    const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
    const toast = q<HTMLElement>("[data-film-toast]");
    const skipHint = root.querySelector<HTMLElement>("[data-film-skip]");
    let toastTimer = 0;
    function showToast(text: string) {
        toast.textContent = text;
        toast.classList.add("is-shown");
        clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toast.classList.remove("is-shown"), 2600);
    }

    const hud = q<HTMLElement>("[data-film-hud]");
    const back = q<HTMLButtonElement>("[data-film-back]");
    const next = q<HTMLButtonElement>("[data-film-next]");
    const metres = q<HTMLElement>("[data-altimeter-metres]");
    const year = q<HTMLElement>("[data-altimeter-year]");
    const placeLink = q<HTMLAnchorElement>("[data-place-link]");
    const placeName = q<HTMLElement>("[data-place-name]");
    const placeRegion = q<HTMLElement>("[data-place-region]");
    const announce = q<HTMLElement>("[data-film-announce]");
    const panel = q<HTMLDialogElement>("[data-film-panel]");
    const mute = q<HTMLButtonElement>("[data-film-mute]");
    const start = q<HTMLButtonElement>("[data-film-start]");
    const progress = [...root.querySelectorAll<HTMLAnchorElement>("[data-progress]")];
    const sunInput = root.querySelector<HTMLInputElement>("[data-sun-input]");
    const markerLayer = q<HTMLElement>("[data-film-markers]");
    const markerButtons = new Map<string, HTMLElement>();
    const companionLabels = new Map<string, HTMLElement>();
    root.querySelectorAll<HTMLElement>("[data-companion]").forEach((el) => companionLabels.set(el.dataset.companion as string, el));
    const peakLabels = new Map<string, HTMLElement>();
    root.querySelectorAll<HTMLElement>("[data-peak]").forEach((el) => peakLabels.set(el.dataset.peak as string, el));
    const joined = new Set<string>();
    let travelled = false;
    /** Camps only announce themselves once the visitor has moved the sun. */
    let sunMoved = false;
    root.querySelectorAll<HTMLElement>("[data-marker]").forEach((b) => markerButtons.set(b.dataset.marker as string, b));

    // The served title stays for the opening chapter, so a crawler that runs scripts sees the same title.
    const servedTitle = document.title;
    document.documentElement.classList.add("film-on");
    hud.hidden = false;
    start.hidden = false;
    root.querySelectorAll<HTMLButtonElement>("[data-entry-open]").forEach((b) => (b.disabled = false));
    root.querySelectorAll<HTMLElement>("[data-sun], [data-climb]").forEach((el) => (el.hidden = false));
    markerLayer.hidden = false;

    const controller = createChapterController({
        history: browserHistory(),
        transition: async (change) => {
            // The chapter card waits for the camera to land.
            const opening = change.from === "camp" && change.to === "valley";
            root.classList.add("film--moving");
            root.classList.toggle("film--opening", opening);
            if (skipHint) skipHint.hidden = !opening;
            try {
                await options.transition?.(change);
            } finally {
                root.classList.remove("film--moving", "film--opening");
                if (skipHint) skipHint.hidden = true;
            }
        },
    });

    let altimeterFrame = 0;
    function setAltimeter(toMetres: number, toYear: number) {
        cancelAnimationFrame(altimeterFrame);
        const fromMetres = Number(metres.textContent?.replace(/\D/g, "")) || toMetres;
        const fromYear = Number(year.textContent) || toYear;
        const duration = reducedMotion() ? 0 : 1200;
        const t0 = performance.now();
        const tick = (t: number) => {
            const k = duration === 0 ? 1 : Math.min(1, (t - t0) / duration);
            const e = 1 - Math.pow(1 - k, 3);
            metres.textContent = Math.round(fromMetres + (toMetres - fromMetres) * e).toLocaleString("en-US");
            year.textContent = String(Math.round(fromYear + (toYear - fromYear) * e));
            if (k < 1) altimeterFrame = requestAnimationFrame(tick);
        };
        altimeterFrame = requestAnimationFrame(tick);
    }

    /** Sets the altimeter at once (interactions drive it continuously). */
    function setReading(toMetres: number, toYear: number) {
        cancelAnimationFrame(altimeterFrame);
        metres.textContent = Math.round(toMetres).toLocaleString("en-US");
        year.textContent = String(Math.round(toYear));
    }

    function render(change: ChapterChange) {
        const ids = [...sections.keys()];
        const index = ids.indexOf(change.to);
        sections.forEach((el, id) => {
            const isCurrent = id === change.to;
            el.classList.toggle("is-current", isCurrent);
            el.inert = !isCurrent;
        });
        progress.forEach((a) => {
            if (a.dataset.progress === change.to) a.setAttribute("aria-current", "step");
            else a.removeAttribute("aria-current");
        });
        back.disabled = index === 0;
        next.disabled = index === ids.length - 1;
        const section = sections.get(change.to) as HTMLElement;
        const title = section.dataset.title ?? change.to;
        document.title = index === 0 ? servedTitle : `${title} — ${words.name}`;
        setAltimeter(Number(section.dataset.metres), Number(section.dataset.year));
        if (section.dataset.place) {
            // "El Yelmo, La Pedriza": phones show only the first part.
            const [name, ...region] = section.dataset.place.split(", ");
            placeName.textContent = name;
            placeRegion.textContent = region.length ? `, ${region.join(", ")}` : "";
            placeLink.href = section.dataset.placeUrl ?? placeLink.href;
            placeLink.setAttribute("aria-label", section.dataset.placeAbout ?? "");
            placeLink.title = section.dataset.placeAbout ?? "";
        }
        if (change.from !== null) travelled = true;
        if (change.from !== null) announce.textContent = fill(words.announceChapter, { n: index + 1, total: ids.length, title });
        if (panel.open) panel.close();
        if (change.to === "wall") resetClimb();
        if (sunInput && change.to === "trail") {
            sunMoved = false;
            sunInput.value = "0";
            sunInput.closest(".sun")?.classList.remove("is-touched");
            const yearOut = root.querySelector<HTMLElement>("[data-sun-year]");
            if (yearOut) yearOut.textContent = section.dataset.year ?? "";
            sunInput.setAttribute("aria-valuetext", section.dataset.year ?? "");
        }
    }
    controller.subscribe(render);

    // ── Input ──────────────────────────────────────────────────────────────
    back.addEventListener("click", () => void controller.run({ type: "previous" }));
    next.addEventListener("click", () => void controller.run({ type: "next" }));
    progress.forEach((a) =>
        a.addEventListener("click", (event) => {
            event.preventDefault();
            void controller.goTo(a.dataset.progress as ChapterId);
        }),
    );
    // The headlamp plays the opening, which is simply the first move from camp to the valley.
    start.addEventListener("click", () => void controller.run({ type: "next" }));

    // The Konami code (↑ ↑ ↓ ↓ ← → ← → B A) shares the arrow keys: once ↑ ↑ ↓ ↓ is typed,
    // the next arrows belong to the code, not to chapter navigation.
    let konami = 0;
    let nightMode = false;
    const onKey = (event: KeyboardEvent) => {
        const expected = KONAMI[konami];
        konami = event.code === expected ? konami + 1 : event.code === KONAMI[0] ? 1 : 0;
        if (konami === KONAMI.length) {
            konami = 0;
            nightMode = true;
            options.onNightMode?.(true);
            announce.textContent = words.nightOn;
            return;
        }
        if (event.key === "Escape" && nightMode && !panel.open) {
            nightMode = false;
            options.onNightMode?.(false);
            announce.textContent = words.nightOff;
            return;
        }
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if (panel.open) return; // the dialog handles Escape itself
        // Any key during the opening skips it.
        if (root.classList.contains("film--opening")) {
            event.preventDefault();
            options.onSkip?.();
            return;
        }
        const target = event.target instanceof Element ? event.target : null;
        // Form controls (the sun slider, for example) keep every key.
        if (target?.closest(FORM_CONTROLS)) return;
        // Space and Enter keep their normal meaning on buttons and links.
        if ((event.key === " " || event.key === "Enter") && target?.closest(INTERACTIVE)) return;
        if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && konami >= 5) return;
        const command = keyToCommand(event.key);
        if (!command || command.type === "close") return;
        event.preventDefault();
        void controller.run(command);
    };
    document.addEventListener("keydown", onKey);

    root.addEventListener("pointerdown", (event) => {
        if (root.classList.contains("film--opening") && !(event.target as Element).closest("a, .film__bar")) options.onSkip?.();
    });

    // A manual language choice beats the browser language on later visits.
    root.querySelectorAll<HTMLAnchorElement>("[data-lang-switch]").forEach((a) =>
        a.addEventListener("click", (event) => {
            try {
                localStorage.setItem(LANG_KEY, a.dataset.langSwitch ?? "en");
            } catch {
                // Storage unavailable: the link still works, the choice is just not remembered.
            }
            event.preventDefault();
            location.href = `${a.getAttribute("href")}${location.hash}`;
        }),
    );

    let touchStart: { x: number; y: number; interactive: boolean } | null = null;
    root.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") return;
        touchStart = { x: event.clientX, y: event.clientY, interactive: !!(event.target as Element).closest(INTERACTIVE) };
    });
    root.addEventListener("pointerup", (event) => {
        if (!touchStart || event.pointerType === "mouse") return;
        const onCard = !!(event.target as Element).closest(".chapter__card");
        // Chapters where the scene itself takes drags or holds (sun, climb) keep touch for that.
        const sceneInput = sections.get(controller.current)?.dataset.sceneInput === "true";
        const command = gestureToCommand(event.clientX - touchStart.x, event.clientY - touchStart.y, touchStart.interactive || onCard || sceneInput);
        touchStart = null;
        if (command) void controller.run(command);
    });

    const firstGesture = () => {
        window.removeEventListener("pointerdown", firstGesture, true);
        window.removeEventListener("keydown", firstGesture, true);
        options.onFirstGesture?.();
    };
    window.addEventListener("pointerdown", firstGesture, true);
    window.addEventListener("keydown", firstGesture, true);

    // ── Trail sun ────────────────────────────────────────────────────────────
    function onSunInput() {
        if (!sunInput) return;
        const section = sections.get("trail") as HTMLElement;
        const p = Number(sunInput.value) / 100;
        const from = { metres: Number(section.dataset.metres), year: Number(section.dataset.year) };
        const to = { metres: Number(section.dataset.toMetres), year: Number(section.dataset.toYear) };
        const reading = { metres: from.metres + (to.metres - from.metres) * p, year: from.year + (to.year - from.year) * p };
        setReading(reading.metres, reading.year);
        sunMoved = true;
        travelled = true;
        sunInput.closest(".sun")?.classList.add("is-touched");
        const yearOut = root.querySelector<HTMLElement>("[data-sun-year]");
        if (yearOut) yearOut.textContent = String(Math.round(reading.year));
        root.querySelectorAll<HTMLElement>("[data-tick]").forEach((tick) => tick.classList.toggle("is-lit", Number(tick.textContent) <= reading.year + 0.01));
        sunInput.setAttribute("aria-valuetext", String(Math.round(reading.year)));
        options.onSun?.(p);
    }
    sunInput?.addEventListener("input", onSunInput);

    // Dragging across the scene in the trail moves the sun too.
    let drag: { x: number; value: number } | null = null;
    root.addEventListener("pointerdown", (event) => {
        if (controller.current !== "trail" || !sunInput || (event.target as Element).closest(`${INTERACTIVE}, .chapter__card`)) return;
        drag = { x: event.clientX, value: Number(sunInput.value) };
    });
    window.addEventListener("pointermove", (event) => {
        if (!drag || !sunInput) return;
        sunInput.value = String(Math.round(Math.min(100, Math.max(0, drag.value + ((event.clientX - drag.x) / window.innerWidth) * 160))));
        onSunInput();
    });
    window.addEventListener("pointerup", () => (drag = null));

    // ── Wall climb ──────────────────────────────────────────────────────────
    const CLIMB_SECONDS = 6;
    const climbButton = root.querySelector<HTMLButtonElement>("[data-climb-button]");
    const climbBar = root.querySelector<HTMLProgressElement>("[data-climb-progress]");
    const wallEntries = [...(sections.get("wall")?.querySelectorAll<HTMLElement>("article.entry") ?? [])];
    let climb = 0;
    let holding = false;
    const revealed = new Set<number>();
    let climbFrame = 0;
    let climbLast = 0;

    function showClimb() {
        const section = sections.get("wall") as HTMLElement;
        const from = { metres: Number(section.dataset.metres), year: Number(section.dataset.year) };
        const to = { metres: Number(section.dataset.toMetres), year: Number(section.dataset.toYear) };
        setReading(from.metres + (to.metres - from.metres) * climb, from.year + (to.year - from.year) * climb);
        if (climbBar) climbBar.value = Math.round(climb * 100);
        // Each entry on the wall is "reached" as the climber passes its share of the face.
        wallEntries.forEach((el, i) => {
            const reached = climb >= i / wallEntries.length;
            el.classList.toggle("is-reached", reached);
            // Each pitch reveals its entry's headline once, over the scene.
            if (reached && climb > 0 && !revealed.has(i)) {
                revealed.add(i);
                showToast(el.dataset.headline ?? "");
            }
        });
        options.onClimb?.(climb);
    }
    function resetClimb() {
        holding = false;
        climb = 0;
        if (climbButton) climbButton.textContent = words.holdToClimb;
        revealed.clear();
        climbButton?.classList.remove("is-holding");
        showClimb();
    }
    function climbTick(now: number) {
        if (!holding) return;
        climb = Math.min(1, climb + (now - climbLast) / 1000 / CLIMB_SECONDS);
        climbLast = now;
        showClimb();
        if (climb >= 1) {
            stopClimb();
            if (climbButton) climbButton.textContent = words.onTop;
            setTimeout(() => {
                if (controller.current === "wall") void controller.run({ type: "next" });
            }, 600);
            return;
        }
        climbFrame = requestAnimationFrame(climbTick);
    }
    function startClimb() {
        if (holding || climb >= 1 || controller.current !== "wall") return;
        holding = true;
        travelled = true;
        climbButton?.classList.add("is-holding");
        climbLast = performance.now();
        climbFrame = requestAnimationFrame(climbTick);
    }
    function stopClimb() {
        holding = false;
        cancelAnimationFrame(climbFrame);
        climbButton?.classList.remove("is-holding");
    }
    if (climbButton) {
        climbButton.addEventListener("pointerdown", (event) => {
            startClimb();
            // Keep receiving the release even if the finger slides off the button.
            try {
                climbButton.setPointerCapture(event.pointerId);
            } catch {
                // Not an active pointer (synthetic events); pointerup on the button still stops the climb.
            }
        });
        climbButton.addEventListener("pointerup", stopClimb);
        climbButton.addEventListener("pointercancel", stopClimb);
        climbButton.addEventListener("lostpointercapture", stopClimb);
        climbButton.addEventListener("keydown", (event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            startClimb();
        });
        climbButton.addEventListener("keyup", (event) => {
            if (event.key === " " || event.key === "Enter") stopClimb();
        });
        climbButton.addEventListener("blur", stopClimb);
        // Holding is the interaction; a plain click (or assistive tech "activate") climbs a step.
        climbButton.addEventListener("click", (event) => {
            if (event.detail === 0 && !holding && climb < 1) {
                climb = Math.min(1, climb + 0.2);
                showClimb();
            }
        });
    }

    // ── Milestone panel ─────────────────────────────────────────────────────
    function openEntry(article: HTMLElement) {
        const title = article.querySelector(".entry__open")?.textContent?.trim() ?? "";
        q<HTMLElement>("[data-panel-title]").textContent = title;
        q<HTMLElement>("[data-panel-headline]").textContent = article.dataset.headline ?? "";
        const plate = article.querySelector(".logo-plate");
        q<HTMLElement>("[data-panel-logo]").innerHTML = plate ? plate.innerHTML : "";
        q<HTMLElement>("[data-panel-story]").textContent = article.querySelector(".entry__story")?.textContent ?? "";
        q<HTMLElement>("[data-panel-meta]").innerHTML = (article.querySelector(".entry__meta") as HTMLElement).innerHTML;
        const points = q<HTMLUListElement>("[data-panel-points]");
        points.replaceChildren(...[...article.querySelectorAll(".entry__points li")].map((li) => li.cloneNode(true)));
        points.hidden = points.children.length === 0;
        panel.showModal();
        if (article.dataset.entry) options.onEntry?.(article.dataset.entry);
    }
    root.querySelectorAll<HTMLButtonElement>("[data-entry-open]").forEach((button) =>
        button.addEventListener("click", () => openEntry(button.closest("article") as HTMLElement)),
    );
    markerButtons.forEach((button, id) =>
        button.addEventListener("click", () => {
            const article = root.querySelector<HTMLElement>(`article[data-entry="${id}"]`);
            if (article) openEntry(article);
        }),
    );
    panel.addEventListener("click", (event) => {
        if (event.target === panel) panel.close();
    });

    return {
        controller,
        setMarkers(markers) {
            const shown = new Set<string>();
            // Never draw labels under the top bar or over the chapter card.
            const card = sections.get(controller.current)?.querySelector(".chapter__card")?.getBoundingClientRect();
            const topBar = (root.querySelector(".film__bar--top") as HTMLElement).getBoundingClientRect().bottom;
            const beat = sections.get(controller.current)?.querySelector(".chapter__beat")?.getBoundingClientRect();
            const overText = (x: number, y: number) =>
                (!!beat && beat.width > 0 && x > beat.left - 60 && x < beat.right + 60 && y > beat.top && y < beat.bottom + 30) ||
                (!!card && card.width > 0 && x > card.left - 8 && x < card.right + 8 && y > card.top - 8 && y < card.bottom + 30);
            const blocked = (x: number, y: number) => y - 24 < topBar || overText(x, y);
            // A peak just under the top bar keeps its label, hung below the summit instead.
            const peakBlocked = (x: number, y: number) => y < topBar + 4 || overText(x, y);
            markers = markers.map((m) => (m.visible && (m.peak ? peakBlocked(m.x, m.y) : blocked(m.x, m.y)) ? { ...m, visible: false } : m));
            const companionsShown = new Set<string>();
            const peaksShown = new Set<string>();
            for (const m of markers) {
                if (m.peak) {
                    const label = peakLabels.get(m.id);
                    if (!label || !m.visible) continue;
                    peaksShown.add(m.id);
                    const below = m.y - 32 < topBar;
                    label.classList.toggle("is-below", below);
                    label.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, ${below ? "0" : "-100%"})`;
                    continue;
                }
                if (m.companion) {
                    const label = companionLabels.get(m.id);
                    if (!label || !m.visible) continue;
                    companionsShown.add(m.id);
                    label.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, -170%)`;
                    // Announce a companion the first time it joins in this visit.
                    if (!joined.has(m.id)) {
                        joined.add(m.id);
                        // Only when the climber gets there on its way, not on a deep link straight to the summit.
                        if (travelled) showToast(fill(words.joins, { name: label.textContent?.trim() ?? "" }));
                    }
                    continue;
                }
                const button = markerButtons.get(m.id);
                if (!button || !m.visible) continue;
                shown.add(m.id);
                // A camp that lights up tells its story once, the same way the wall's pitches do.
                if (m.lit && sunMoved && !button.classList.contains("is-lit")) {
                    const headline = root.querySelector<HTMLElement>(`article[data-entry="${m.id}"]`)?.dataset.headline;
                    if (headline) showToast(headline);
                }
                button.classList.toggle("is-lit", !!m.lit);
                button.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, calc(-100% - 0.9rem))`;
            }
            markerButtons.forEach((button, id) => button.classList.toggle("is-shown", shown.has(id)));
            companionLabels.forEach((label, id) => label.classList.toggle("is-shown", companionsShown.has(id)));
            peakLabels.forEach((label, id) => label.classList.toggle("is-shown", peaksShown.has(id)));
        },
        attachAudio(audio) {
            const renderMute = () => {
                const label = audio.muted ? words.soundOff : words.soundOn;
                mute.setAttribute("aria-pressed", String(audio.muted));
                mute.setAttribute("aria-label", label);
                const long = mute.querySelector<HTMLElement>("[data-mute-long]");
                if (long) long.textContent = label;
                mute.classList.toggle("is-muted", audio.muted);
            };
            mute.hidden = false;
            renderMute();
            mute.onclick = () => {
                audio.setMuted(!audio.muted);
                renderMute();
            };
        },
    };
}
