import type { ChapterId } from "../../data/journey";
import { browserHistory, createChapterController, gestureToCommand, keyToCommand, type ChapterChange, type ChapterController } from "./controller";

export interface FilmAudio {
    readonly muted: boolean;
    setMuted(muted: boolean): void;
}

export interface FilmOptions {
    /** Plays the scene transition for a chapter change; resolves when it ends. */
    transition?: (change: ChapterChange) => Promise<void>;
    /** Called when the visitor turns on the headlamp; resolves when the opening shot ends. */
    onStart?: () => Promise<void> | void;
}

export interface Film {
    controller: ChapterController;
    /** Shows the mute control once audio exists. */
    attachAudio(audio: FilmAudio): void;
}

const NAME = "Cristian Fernandez";
const INTERACTIVE = "a, button, input, select, textarea, dialog, [data-interactive]";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Turns the stacked chapter sections into the film. Without this, the page stays a readable document. */
export function mountFilm(root: HTMLElement, options: FilmOptions = {}): Film {
    const sections = new Map<ChapterId, HTMLElement>();
    root.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el) => sections.set(el.dataset.chapter as ChapterId, el));
    const q = <T extends Element>(selector: string) => root.querySelector<T>(selector) as T;

    const hud = q<HTMLElement>("[data-film-hud]");
    const back = q<HTMLButtonElement>("[data-film-back]");
    const next = q<HTMLButtonElement>("[data-film-next]");
    const metres = q<HTMLElement>("[data-altimeter-metres]");
    const year = q<HTMLElement>("[data-altimeter-year]");
    const announce = q<HTMLElement>("[data-film-announce]");
    const panel = q<HTMLDialogElement>("[data-film-panel]");
    const mute = q<HTMLButtonElement>("[data-film-mute]");
    const start = q<HTMLButtonElement>("[data-film-start]");
    const progress = [...root.querySelectorAll<HTMLAnchorElement>("[data-progress]")];

    document.documentElement.classList.add("film-on");
    hud.hidden = false;
    start.hidden = false;
    root.querySelectorAll<HTMLButtonElement>("[data-entry-open]").forEach((b) => (b.disabled = false));

    const controller = createChapterController({
        history: browserHistory(),
        transition: async (change) => {
            await options.transition?.(change);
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
        document.title = `${title} — ${NAME}`;
        setAltimeter(Number(section.dataset.metres), Number(section.dataset.year));
        if (change.from !== null) announce.textContent = `Chapter ${index + 1} of ${ids.length}: ${title}`;
        if (panel.open) panel.close();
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
    start.addEventListener("click", () => {
        start.disabled = true;
        // The camp card steps aside while the opening shot plays, then the button is gone for good.
        root.classList.add("film--opening");
        void Promise.resolve(options.onStart?.()).finally(() => {
            root.classList.remove("film--opening");
            start.hidden = true;
        });
    });

    const onKey = (event: KeyboardEvent) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if (panel.open) return; // the dialog handles Escape itself
        const target = event.target as Element | null;
        // Space and Enter keep their normal meaning on controls and links.
        if ((event.key === " " || event.key === "Enter") && target?.closest(INTERACTIVE)) return;
        const command = keyToCommand(event.key);
        if (!command || command.type === "close") return;
        event.preventDefault();
        void controller.run(command);
    };
    document.addEventListener("keydown", onKey);

    let touchStart: { x: number; y: number; interactive: boolean } | null = null;
    root.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") return;
        touchStart = { x: event.clientX, y: event.clientY, interactive: !!(event.target as Element).closest(INTERACTIVE) };
    });
    root.addEventListener("pointerup", (event) => {
        if (!touchStart || event.pointerType === "mouse") return;
        const onCard = !!(event.target as Element).closest(".chapter__card");
        const command = gestureToCommand(event.clientX - touchStart.x, event.clientY - touchStart.y, touchStart.interactive || onCard);
        touchStart = null;
        if (command) void controller.run(command);
    });

    // ── Milestone panel ─────────────────────────────────────────────────────
    root.querySelectorAll<HTMLButtonElement>("[data-entry-open]").forEach((button) =>
        button.addEventListener("click", () => {
            const article = button.closest("article") as HTMLElement;
            q<HTMLElement>("[data-panel-title]").textContent = button.textContent?.trim() ?? "";
            q<HTMLElement>("[data-panel-meta]").innerHTML = (article.querySelector(".entry__meta") as HTMLElement).innerHTML;
            const points = q<HTMLUListElement>("[data-panel-points]");
            points.replaceChildren(...[...article.querySelectorAll(".entry__points li")].map((li) => li.cloneNode(true)));
            points.hidden = points.children.length === 0;
            panel.showModal();
        }),
    );
    panel.addEventListener("click", (event) => {
        if (event.target === panel) panel.close();
    });

    return {
        controller,
        attachAudio(audio) {
            const renderMute = () => {
                mute.setAttribute("aria-pressed", String(audio.muted));
                mute.textContent = audio.muted ? "Sound off" : "Sound on";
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
