import { describe, expect, it } from "vitest";
import { createTerrain, LANDMARKS, scatterBoulders, WORLD_HALF } from "./terrain";

const terrain = createTerrain();

function gridMax(step = 2) {
    let best = { x: 0, z: 0, h: -Infinity };
    for (let x = -WORLD_HALF; x <= WORLD_HALF; x += step) {
        for (let z = -WORLD_HALF; z <= WORLD_HALF; z += step) {
            const h = terrain.heightAt(x, z);
            if (h > best.h) best = { x, z, h };
        }
    }
    return best;
}

describe("terrain determinism", () => {
    it("returns the same heights for the same seed", () => {
        const other = createTerrain(terrain.seed);
        for (const [x, z] of [[0, 0], [-37.5, 12.25], [80, -90], [-110, 110]]) {
            expect(other.heightAt(x, z)).toBe(terrain.heightAt(x, z));
        }
    });

    it("changes the base with another seed", () => {
        const other = createTerrain(42);
        expect(other.heightAt(70, 20)).not.toBeCloseTo(terrain.heightAt(70, 20), 3);
    });

    it("scatters the same boulders for the same seed", () => {
        expect(scatterBoulders(terrain, 50)).toEqual(scatterBoulders(createTerrain(terrain.seed), 50));
    });
});

describe("landmarks", () => {
    it("Peñalara is the highest point of the world", () => {
        const top = gridMax();
        const { x, z } = LANDMARKS.penalara;
        expect(Math.hypot(top.x - x, top.z - z)).toBeLessThan(14);
    });

    it("El Yelmo rises as a flat-topped dome above its surroundings", () => {
        const { x, z, radius } = LANDMARKS.yelmo;
        const crown = terrain.heightAt(x - 3, z);
        const ring = [0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return terrain.heightAt(x + Math.cos(a) * radius * 1.6, z + Math.sin(a) * radius * 1.6);
        });
        expect(crown - Math.max(...ring)).toBeGreaterThan(7);
        // Flat crown: points around the top stay within 2.5 units of each other (crack excluded).
        const crownSamples = [[-4, 0], [-3, 2], [-3, -2], [4, 1], [4, -1]].map(([dx, dz]) => terrain.heightAt(x + dx, z + dz));
        expect(Math.max(...crownSamples) - Math.min(...crownSamples)).toBeLessThan(2.5);
    });

    it("El Yelmo has a crack across its crown", () => {
        const { x, z } = LANDMARKS.yelmo;
        expect(terrain.heightAt(x - 3, z) - terrain.heightAt(x + 1.5, z)).toBeGreaterThan(0.8);
    });

    it("Siete Picos shows seven teeth along its ridge", () => {
        const { from, to } = LANDMARKS.sietePicos;
        const samples: number[] = [];
        for (let i = 0; i <= 400; i++) {
            const t = i / 400;
            samples.push(terrain.heightAt(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t));
        }
        let peaks = 0;
        // Window of ±24 samples ≈ ±2.7 units, under half the spacing between knobs.
        for (let i = 24; i < samples.length - 24; i++) {
            const window = samples.slice(i - 24, i + 25);
            if (samples[i] === Math.max(...window) && samples[i] - Math.min(...window) > 1.5) peaks++;
        }
        expect(peaks).toBe(7);
    });

    it("La Maliciosa stands above the ridge in front of it", () => {
        const { x, z } = LANDMARKS.maliciosa;
        expect(terrain.heightAt(x, z) - terrain.heightAt(x, z + 25)).toBeGreaterThan(12);
    });

    it("the camp sits low on the valley floor", () => {
        const { x, z } = LANDMARKS.camp;
        expect(terrain.heightAt(x, z)).toBeLessThan(8);
        expect(terrain.heightAt(x, z)).toBeLessThan(gridMax().h / 4);
    });
});

describe("boulders", () => {
    it("leave the El Yelmo dome bare", () => {
        const { x, z, radius } = LANDMARKS.yelmo;
        for (const b of scatterBoulders(terrain, 300)) {
            expect(Math.hypot(b.x - x, (b.z - z) / 0.8)).toBeGreaterThanOrEqual(radius);
        }
    });

    it("sit on the terrain and keep the camp clear", () => {
        const boulders = scatterBoulders(terrain, 300);
        expect(boulders).toHaveLength(300);
        for (const b of boulders) {
            expect(b.y).toBeGreaterThanOrEqual(terrain.heightAt(b.x, b.z));
            expect(Math.hypot(b.x - LANDMARKS.camp.x, b.z - LANDMARKS.camp.z)).toBeGreaterThanOrEqual(10);
        }
    });
});
