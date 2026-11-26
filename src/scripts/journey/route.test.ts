import { describe, expect, it } from "vitest";
import { buildRoute, CAIRN_SPOTS, REST_S, STRETCHES, TRAIL_SPOTS, trailSunToS } from "./route";
import { createTerrain, LANDMARKS } from "./terrain";

const terrain = createTerrain();
const route = buildRoute(terrain, CAIRN_SPOTS.slice(0, 4), TRAIL_SPOTS);
const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("route", () => {
    it("has five continuous stretches", () => {
        expect(route.stretches.map((s) => s.name)).toEqual([...STRETCHES]);
        for (let k = 1; k < STRETCHES.length; k++) {
            const end = route.stretches[k - 1].points.at(-1) as number[];
            expect(d(end, route.stretches[k].points[0]), STRETCHES[k]).toBeLessThan(0.01);
        }
    });

    it("starts at the tent and ends on Peñalara", () => {
        const start = route.pointAt(REST_S.camp);
        expect(Math.hypot(start[0] - LANDMARKS.camp.x, start[2] - LANDMARKS.camp.z)).toBeLessThan(3);
        const end = route.pointAt(REST_S.summit);
        expect(Math.hypot(end[0] - LANDMARKS.penalara.x, end[2] - LANDMARKS.penalara.z)).toBeLessThan(3);
    });

    it("has no jumps between neighbouring samples", () => {
        for (let i = 1; i < route.polyline.length; i++) expect(d(route.polyline[i - 1], route.polyline[i])).toBeLessThan(3);
    });

    it("keeps ground stretches above the terrain", () => {
        for (const k of [0, 1, 2, 4]) {
            for (const [x, y, z] of route.stretches[k].points) expect(y).toBeGreaterThanOrEqual(terrain.heightAt(x, z));
        }
    });

    it("climbs on the wall", () => {
        const wall = route.stretches[3].points;
        expect((wall.at(-1) as number[])[1] - wall[0][1]).toBeGreaterThan(10);
    });

    it("passes the trail camps in order", () => {
        const stops = route.stretches[1].stops;
        expect(stops).toHaveLength(TRAIL_SPOTS.length + 1);
        for (let i = 1; i < stops.length; i++) expect(stops[i]).toBeGreaterThan(stops[i - 1]);
    });

    it("maps the trail sun so a camp is reached in its year", () => {
        const years = [2018, 2019, 2019, 2022, 2022, 2023];
        const sun = trailSunToS(route, years, 2018, 2023);
        expect(sun(0)).toBe(1);
        expect(sun(1)).toBe(2);
        const camp3 = 1 + route.stretches[1].stops[4];
        const at2022 = sun((2022 - 2018) / 5);
        expect(at2022).toBeCloseTo(camp3, 2);
        let prev = 0;
        for (let p = 0; p <= 1; p += 0.05) {
            expect(sun(p)).toBeGreaterThanOrEqual(prev);
            prev = sun(p);
        }
    });
});
