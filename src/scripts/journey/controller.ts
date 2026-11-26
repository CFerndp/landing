import { CHAPTER_IDS, LEGACY_ANCHORS, type ChapterId } from "../../data/journey";

/**
 * Chapter controller for The Route: owns the current chapter, keeps the URL hash in sync
 * and maps visitor input to commands. It knows nothing about the scene or the DOM layer;
 * they subscribe to changes and report when a transition has finished.
 */

export type Command = { type: "next" } | { type: "previous" } | { type: "goto"; chapter: ChapterId } | { type: "close" };

export interface ChapterChange {
    from: ChapterId | null;
    to: ChapterId;
    /** How the change started: visitor input, URL (load, back/forward) or an agent tool. */
    source: "input" | "history" | "initial" | "agent";
}

export interface HistoryPort {
    hash(): string;
    push(hash: string): void;
    replace(hash: string): void;
    /** Leaves the film for another page (legacy anchors). */
    redirect(url: string): void;
    onPop(listener: () => void): () => void;
}

export interface ControllerOptions {
    history: HistoryPort;
    /**
     * Plays the transition into a chapter and resolves when it is done.
     * Without a scene (2D fallback, tests) it may resolve immediately.
     */
    transition?: (change: ChapterChange) => Promise<void>;
}

export interface ChapterController {
    readonly current: ChapterId;
    readonly busy: boolean;
    /** Starts the controller: reads the URL (deep link or legacy anchor) and enters the first chapter. */
    start(): Promise<ChapterId | null>;
    goTo(chapter: ChapterId, source?: ChapterChange["source"]): Promise<ChapterId>;
    run(command: Command): Promise<ChapterId>;
    subscribe(listener: (change: ChapterChange) => void): () => void;
    destroy(): void;
}

export const isChapterId = (value: string): value is ChapterId => (CHAPTER_IDS as readonly string[]).includes(value);

/** Maps a keyboard key to a command. Returns `null` for keys the film does not use. */
export function keyToCommand(key: string): Command | null {
    if (key === "ArrowRight" || key === " " || key === "Spacebar") return { type: "next" };
    if (key === "ArrowLeft") return { type: "previous" };
    if (key === "Escape") return { type: "close" };
    if (/^[1-5]$/.test(key)) return { type: "goto", chapter: CHAPTER_IDS[Number(key) - 1] };
    return null;
}

/** Minimum horizontal travel (px) for a swipe, and how much it must dominate vertical travel. */
const SWIPE_MIN = 50;
const SWIPE_RATIO = 1.5;

/** Maps a finished touch gesture to a command: swipe left = next, swipe right = back, tap = next. */
export function gestureToCommand(dx: number, dy: number, onInteractive: boolean): Command | null {
    if (onInteractive) return null;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) >= Math.abs(dy) * SWIPE_RATIO) return dx < 0 ? { type: "next" } : { type: "previous" };
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return { type: "next" };
    return null;
}

/** The mouse wheel never changes chapter (spec: Advance without scrolling). */
export const wheelToCommand = (): null => null;

export function createChapterController(options: ControllerOptions): ChapterController {
    const { history } = options;
    const transition = options.transition ?? (() => Promise.resolve());
    const listeners = new Set<(change: ChapterChange) => void>();
    let current: ChapterId = CHAPTER_IDS[0];
    let entered = false;
    let queue: Promise<unknown> = Promise.resolve();
    let busy = false;

    const unpop = history.onPop(() => {
        const id = history.hash().replace(/^#/, "");
        if (LEGACY_ANCHORS[id]) history.redirect(LEGACY_ANCHORS[id]);
        else if (isChapterId(id) && id !== current) void enter(id, "history");
    });

    /** `target` is resolved when the change runs, so queued "next" presses each move one chapter. */
    function enter(target: ChapterId | (() => ChapterId), source: ChapterChange["source"]): Promise<ChapterId> {
        // Changes run one after another, so a fast double press plays both transitions in order.
        const run = queue.then(async () => {
            const to = typeof target === "function" ? target() : target;
            if (entered && to === current) return current;
            const change: ChapterChange = { from: entered ? current : null, to, source };
            current = to;
            entered = true;
            if (source === "input" || source === "agent") history.push(`#${to}`);
            else if (source === "initial") history.replace(`#${to}`);
            listeners.forEach((l) => l(change));
            busy = true;
            try {
                await transition(change);
            } finally {
                busy = false;
            }
            return current;
        });
        queue = run.catch(() => undefined);
        return run;
    }

    const step = (delta: number): ChapterId => {
        const i = CHAPTER_IDS.indexOf(current) + delta;
        return CHAPTER_IDS[Math.min(CHAPTER_IDS.length - 1, Math.max(0, i))];
    };

    return {
        get current() {
            return current;
        },
        get busy() {
            return busy;
        },
        async start() {
            const hash = history.hash().replace(/^#/, "");
            const legacy = LEGACY_ANCHORS[hash];
            if (legacy) {
                history.redirect(legacy);
                return null;
            }
            return enter(isChapterId(hash) ? hash : CHAPTER_IDS[0], "initial");
        },
        goTo(chapter, source = "input") {
            if (!isChapterId(chapter)) return Promise.reject(new Error(`Unknown chapter "${chapter}". Valid chapters: ${CHAPTER_IDS.join(", ")}.`));
            return enter(chapter, source);
        },
        run(command) {
            if (command.type === "next") return enter(() => step(1), "input");
            if (command.type === "previous") return enter(() => step(-1), "input");
            if (command.type === "goto") return enter(command.chapter, "input");
            return Promise.resolve(current);
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        destroy() {
            unpop();
            listeners.clear();
        },
    };
}

/** History port over the real browser `location` and `history`. */
export function browserHistory(): HistoryPort {
    return {
        hash: () => location.hash,
        push: (hash) => history.pushState(null, "", hash),
        replace: (hash) => history.replaceState(null, "", hash),
        redirect: (url) => location.replace(url),
        onPop(listener) {
            window.addEventListener("popstate", listener);
            return () => window.removeEventListener("popstate", listener);
        },
    };
}
