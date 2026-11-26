import { describe, expect, it } from "vitest";
import { chordNotes, melodyNote } from "./music";

describe("music theory helpers", () => {
    it("builds a minor tonic chord on the root", () => {
        // A minor: A2 (45) → A1, A2, E3, C4
        expect(chordNotes({ root: 45, mode: "minor" }, 0)).toEqual([33, 45, 52, 60]);
    });

    it("moves through the progression bar by bar and loops", () => {
        const s = { root: 48, mode: "major" as const };
        expect(chordNotes(s, 1)).not.toEqual(chordNotes(s, 0));
        expect(chordNotes(s, 4)).toEqual(chordNotes(s, 0));
    });

    it("keeps melody notes on the pentatonic above the root", () => {
        for (let i = 0; i < 50; i++) {
            const n = melodyNote({ root: 45, mode: "minor" }, i / 50);
            expect(n).toBeGreaterThanOrEqual(45 + 24);
            expect([0, 3, 5, 7, 10]).toContain((n - 45) % 12);
        }
    });
});
