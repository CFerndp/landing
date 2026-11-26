import { describe, expect, it } from "vitest";
import { buildJourney, chapterDefinitions, CHAPTER_IDS, journey, validateJourney, type ChapterDefinition } from "./journey";
import { experience } from "./experience";
import { education } from "./education";

const clone = (): ChapterDefinition[] => chapterDefinitions.map((c) => ({ ...c, entries: [...c.entries] }));

describe("journey", () => {
    it("is valid against the site data", () => {
        expect(validateJourney(chapterDefinitions, experience, education)).toEqual([]);
    });

    it("has the five chapters in order", () => {
        expect(journey.chapters.map((c) => c.id)).toEqual([...CHAPTER_IDS]);
    });

    it("places every entry exactly once", () => {
        const placed = journey.chapters.flatMap((c) => c.entries.map((e) => e.item.id)).sort();
        expect(placed).toEqual([...experience.map((e) => e.id), ...education.map((e) => e.id)].sort());
    });

    it("reports an unassigned entry", () => {
        const defs = clone();
        defs[1].entries = defs[1].entries.filter((e) => e.id !== "partec");
        expect(validateJourney(defs, experience, education)).toContain("Entry experience:partec is not assigned to any chapter.");
        expect(() => buildJourney(defs, experience, education)).toThrow(/partec/);
    });

    it("reports a duplicated entry", () => {
        const defs = clone();
        defs[4].entries.push({ kind: "experience", id: "hays" });
        expect(validateJourney(defs, experience, education)).toContain("Entry experience:hays is assigned to 2 chapters.");
    });

    it("reports an unknown reference", () => {
        const defs = clone();
        defs[2].entries.push({ kind: "experience", id: "nowhere" });
        expect(validateJourney(defs, experience, education).join()).toMatch(/unknown experience entry "nowhere"/);
    });

    it("reports an altimeter that does not rise", () => {
        const defs = clone();
        defs[3] = { ...defs[3], altimeter: { metres: 1400, year: 2025 } };
        expect(validateJourney(defs, experience, education).join()).toMatch(/must rise from "trail" to "wall"/);
    });

    it("keeps interactive ranges between arrival readings", () => {
        const defs = clone();
        defs[2] = { ...defs[2], altimeter: { metres: 1450, year: 2018, to: { metres: 1900, year: 2023 } } };
        expect(validateJourney(defs, experience, education).join()).toMatch(/"to" of "trail" passes the arrival reading of "wall"/);
        defs[2] = { ...defs[2], altimeter: { metres: 1450, year: 2018, to: { metres: 1400, year: 2023 } } };
        expect(validateJourney(defs, experience, education).join()).toMatch(/"to" of "trail" is below its arrival reading/);
    });

    it("gives the trail and the wall an interactive range", () => {
        const byId = Object.fromEntries(journey.chapters.map((c) => [c.id, c.altimeter]));
        expect(byId.trail.to).toEqual({ metres: 1750, year: 2023 });
        expect(byId.wall.to).toEqual({ metres: 2050, year: 2026 });
    });

    it("shows freelance and teaching as ongoing, but not the current role", () => {
        expect(journey.ongoing.map((e) => e.item.id).sort()).toEqual(["comillas", "freelance"]);
    });
});
