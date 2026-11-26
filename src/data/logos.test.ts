import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { logos, monogram } from "./logos";
import { experience } from "./experience";
import { education } from "./education";

describe("logos", () => {
    it("point to files that exist and only to known entries", () => {
        const ids = new Set([...experience.map((e) => e.id), ...education.map((e) => e.id)]);
        for (const [id, logo] of Object.entries(logos)) {
            expect(ids.has(id), id).toBe(true);
            expect(existsSync(`public${logo.src}`), logo.src).toBe(true);
            expect(logo.source && logo.license, id).toBeTruthy();
        }
    });

    it("makes monograms for the rest", () => {
        expect(monogram("Partec Solutions")).toBe("PS");
        expect(monogram("Freelance")).toBe("F");
    });
});
