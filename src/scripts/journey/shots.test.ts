import { describe, expect, it } from "vitest";
import { CHAPTER_IDS } from "../../data/journey";
import { LIGHT, createShots } from "./shots";
import { mixLight } from "./atmosphere";
import { createTerrain } from "./terrain";

const terrain = createTerrain();
const shots = createShots(terrain);

describe("shots", () => {
    it("define one shot per chapter", () => {
        expect(Object.keys(shots).sort()).toEqual([...CHAPTER_IDS].sort());
    });

    it("keep every camera above the risen terrain", () => {
        for (const id of CHAPTER_IDS) {
            if (id === "camp") continue; // the camp shot looks at the flat map
            const [x, y, z] = shots[id].position;
            expect(y, id).toBeGreaterThan(terrain.heightAt(x, z) + 1.5);
        }
    });

    it("follow the two-day light arc", () => {
        expect(shots.camp.light.sunElevation).toBeLessThan(shots.valley.light.sunElevation);
        expect(shots.camp.light.stars).toBe(1);
        expect(shots.trail.light.sunElevation).toBeGreaterThan(0);
        expect(shots.summit.light.sunDisc).toBeGreaterThan(0);
    });
});

describe("mixLight", () => {
    it("returns the end states at 0 and 1", () => {
        expect(mixLight(LIGHT.night, LIGHT.morning, 0).keyIntensity).toBeCloseTo(LIGHT.night.keyIntensity);
        expect(mixLight(LIGHT.night, LIGHT.morning, 1).fogColor).toBe(LIGHT.morning.fogColor);
    });

    it("turns the sun the short way round", () => {
        const a = { ...LIGHT.dusk, sunAzimuth: 350 };
        const b = { ...LIGHT.dusk, sunAzimuth: 10 };
        expect(mixLight(a, b, 0.5).sunAzimuth % 360).toBeCloseTo(0);
    });
});
