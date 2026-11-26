import { describe, expect, it } from "vitest";
import { journeyCopy, LOCALES, fill } from "./journeyCopy";
import { CHAPTER_IDS } from "./journey";
import { experience } from "./experience";
import { education } from "./education";

const entryIds = [...experience.map((e) => e.id), ...education.map((e) => e.id)].sort();

describe("journey copy", () => {
    it("has the same UI keys in every language, none empty", () => {
        const keys = Object.keys(journeyCopy.en.ui).sort();
        for (const locale of LOCALES) {
            expect(Object.keys(journeyCopy[locale].ui).sort(), locale).toEqual(keys);
            for (const [key, value] of Object.entries(journeyCopy[locale].ui)) expect(value.trim(), `${locale}.ui.${key}`).not.toBe("");
        }
    });

    it("has a title, beat and lede for every chapter in every language", () => {
        for (const locale of LOCALES) {
            expect(Object.keys(journeyCopy[locale].chapters).sort()).toEqual([...CHAPTER_IDS].sort());
            for (const id of CHAPTER_IDS) {
                const c = journeyCopy[locale].chapters[id];
                expect(c.title && c.beat && c.lede, `${locale}.${id}`).toBeTruthy();
            }
        }
    });

    it("has a headline and story for every entry in every language, and no extra ones", () => {
        for (const locale of LOCALES) {
            expect(Object.keys(journeyCopy[locale].entries).sort(), locale).toEqual(entryIds);
            for (const id of entryIds) {
                const e = journeyCopy[locale].entries[id];
                expect(e.headline.trim() && e.story.trim(), `${locale}.${id}`).toBeTruthy();
            }
        }
    });

    it("fills placeholders", () => {
        expect(fill(journeyCopy.es.ui.announceChapter, { n: 3, total: 5, title: "El sendero" })).toBe("Capítulo 3 de 5: El sendero");
    });
});
