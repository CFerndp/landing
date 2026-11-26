import { describe, expect, it, vi } from "vitest";
import { createChapterController, gestureToCommand, keyToCommand, wheelToCommand, type ChapterChange, type HistoryPort } from "./controller";

function fakeHistory(initial = "") {
    const entries = [initial];
    let index = 0;
    const pop = new Set<() => void>();
    const port: HistoryPort & { entries: string[]; back(): void; jump(hash: string): void; redirected: string | null } = {
        entries,
        redirected: null,
        hash: () => entries[index],
        push(hash) {
            entries.splice(index + 1);
            entries.push(hash);
            index++;
        },
        replace(hash) {
            entries[index] = hash;
        },
        redirect(url) {
            port.redirected = url;
        },
        onPop(listener) {
            pop.add(listener);
            return () => pop.delete(listener);
        },
        back() {
            index--;
            pop.forEach((l) => l());
        },
        /** A same-page link to a hash: the browser pushes an entry and fires popstate. */
        jump(hash) {
            entries.splice(index + 1);
            entries.push(hash);
            index++;
            pop.forEach((l) => l());
        },
    };
    return port;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("input mapping", () => {
    it("maps keys", () => {
        expect(keyToCommand("ArrowRight")).toEqual({ type: "next" });
        expect(keyToCommand(" ")).toEqual({ type: "next" });
        expect(keyToCommand("ArrowLeft")).toEqual({ type: "previous" });
        expect(keyToCommand("4")).toEqual({ type: "goto", chapter: "wall" });
        expect(keyToCommand("Escape")).toEqual({ type: "close" });
        expect(keyToCommand("6")).toBeNull();
        expect(keyToCommand("a")).toBeNull();
    });

    it("maps swipes and taps, and ignores interactive targets", () => {
        expect(gestureToCommand(-120, 10, false)).toEqual({ type: "next" });
        expect(gestureToCommand(120, -5, false)).toEqual({ type: "previous" });
        expect(gestureToCommand(3, 2, false)).toEqual({ type: "next" });
        expect(gestureToCommand(-120, 10, true)).toBeNull();
        expect(gestureToCommand(60, 200, false)).toBeNull();
    });

    it("ignores the wheel", () => {
        expect(wheelToCommand()).toBeNull();
    });
});

describe("chapter controller", () => {
    it("starts at camp and replaces the hash", async () => {
        const history = fakeHistory("");
        const c = createChapterController({ history });
        await c.start();
        expect(c.current).toBe("camp");
        expect(history.entries).toEqual(["#camp"]);
    });

    it("deep links to a chapter", async () => {
        const c = createChapterController({ history: fakeHistory("#wall") });
        await c.start();
        expect(c.current).toBe("wall");
    });

    it("redirects legacy anchors to /cv", async () => {
        const history = fakeHistory("#experience");
        const c = createChapterController({ history });
        expect(await c.start()).toBeNull();
        expect(history.redirected).toBe("/cv#experience");
        const hero = fakeHistory("#hero");
        await createChapterController({ history: hero }).start();
        expect(hero.redirected).toBe("/cv");
    });

    it("redirects a legacy anchor reached in the page", async () => {
        const history = fakeHistory("");
        const c = createChapterController({ history });
        await c.start();
        history.jump("#skills");
        expect(history.redirected).toBe("/cv#skills");
        expect(c.current).toBe("camp");
    });

    it("moves forward, back and jumps, pushing history", async () => {
        const history = fakeHistory("");
        const c = createChapterController({ history });
        await c.start();
        await c.run({ type: "next" });
        await c.run({ type: "previous" });
        await c.run({ type: "goto", chapter: "wall" });
        expect(c.current).toBe("wall");
        expect(history.entries).toEqual(["#camp", "#valley", "#camp", "#wall"]);
    });

    it("stops at both ends", async () => {
        const c = createChapterController({ history: fakeHistory("#summit") });
        await c.start();
        await c.run({ type: "next" });
        expect(c.current).toBe("summit");
        await c.goTo("camp");
        await c.run({ type: "previous" });
        expect(c.current).toBe("camp");
    });

    it("follows the back button without pushing", async () => {
        const history = fakeHistory("#valley");
        const c = createChapterController({ history });
        await c.start();
        await c.run({ type: "next" });
        history.back();
        await flush();
        expect(c.current).toBe("valley");
        expect(history.entries).toEqual(["#valley", "#trail"]);
    });

    it("resolves goTo after the transition and reports the source", async () => {
        let finish: () => void = () => undefined;
        const changes: ChapterChange[] = [];
        const c = createChapterController({
            history: fakeHistory(""),
            transition: () => new Promise<void>((r) => (finish = r)),
        });
        c.subscribe((change) => changes.push(change));
        const started = c.start();
        await flush();
        finish();
        await started;
        const done = vi.fn();
        const pending = c.goTo("wall", "agent").then(done);
        await flush();
        expect(c.busy).toBe(true);
        expect(done).not.toHaveBeenCalled();
        finish();
        await pending;
        expect(done).toHaveBeenCalledWith("wall");
        expect(changes.map((ch) => [ch.from, ch.to, ch.source])).toEqual([
            [null, "camp", "initial"],
            ["camp", "wall", "agent"],
        ]);
    });

    it("rejects an unknown chapter with the valid ids and does not move", async () => {
        const c = createChapterController({ history: fakeHistory("") });
        await c.start();
        await expect(c.goTo("everest" as never)).rejects.toThrow(/camp, valley, trail, wall, summit/);
        expect(c.current).toBe("camp");
    });

    it("runs fast repeated commands in order", async () => {
        const c = createChapterController({ history: fakeHistory(""), transition: () => new Promise((r) => setTimeout(r, 5)) });
        await c.start();
        const a = c.run({ type: "next" });
        const b = c.run({ type: "next" });
        await Promise.all([a, b]);
        expect(c.current).toBe("trail");
    });
});
