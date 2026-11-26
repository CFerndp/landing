import type { ChapterId } from "../../data/journey";
import { LANDMARKS, type Terrain } from "./terrain";

/**
 * The climber's route (design.md § 18): one continuous line from the tent to the summit,
 * in five stretches. Position along it is `s` in 0..5: stretch k runs from s = k to s = k + 1.
 * Pure math (no three.js), so it is shared by the scene and the tests.
 */

export type P3 = [number, number, number];

export const STRETCHES = ["valley", "trail", "approach", "wall", "ridge"] as const;

/** Where the climber rests in each chapter. Interactive chapters rest at the start of their stretch. */
export const REST_S: Record<ChapterId, number> = { camp: 0, valley: 1, trail: 1, wall: 3, summit: 5 };

/** Cairn positions in the valley, assigned in the valley chapter's entry order. */
export const CAIRN_SPOTS: [number, number][] = [
    [-3, 30],
    [-11, 36],
    [9, 30],
    [-17, 26],
    [3, 38],
    [-6, 24],
];

/** Trail camps, in the trail chapter's entry order: up the slope north-east of El Yelmo. */
export const TRAIL_SPOTS: [number, number][] = [
    [14, 18],
    [16, 10],
    [12, 4],
    [6, 0],
    [0, -4],
    [-7, -5],
];

/** How high the climber floats above the ground. */
const LIFT = 0.55;
const SAMPLES = 120;

export interface Stretch {
    name: (typeof STRETCHES)[number];
    /** Evenly spaced points along the stretch (SAMPLES + 1). */
    points: P3[];
    /** Arc-length fraction (0..1) of each waypoint the stretch was built through. */
    stops: number[];
}

export interface Route {
    stretches: Stretch[];
    /** Point at route position `s` (0..5). */
    pointAt(s: number): P3;
    /** The whole route as one polyline, and the polyline index for a position `s`. */
    polyline: P3[];
    indexAt(s: number): number;
    /** Direction (x, z) the climbing face looks out to. */
    faceDir: [number, number];
}

const dist = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Catmull-Rom through the waypoints, `per` samples per segment. Returns the curve and waypoint sample indices. */
function catmull(points: P3[], per: number): { curve: P3[]; at: number[] } {
    const curve: P3[] = [];
    const at: number[] = [];
    const p = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
    for (let i = 0; i < points.length - 1; i++) {
        at.push(curve.length);
        const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
        for (let k = 0; k < per; k++) {
            const t = k / per;
            const t2 = t * t;
            const t3 = t2 * t;
            curve.push([0, 1, 2].map(
                (c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3),
            ) as P3);
        }
    }
    at.push(curve.length);
    curve.push(points[points.length - 1]);
    return { curve, at };
}

/** Resamples a polyline to `n + 1` points evenly spaced by arc length; also maps given indices to fractions. */
function resample(poly: P3[], n: number, marks: number[]): { points: P3[]; fractions: number[] } {
    const cum = [0];
    for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + dist(poly[i - 1], poly[i]));
    const total = cum[cum.length - 1] || 1;
    const points: P3[] = [];
    let j = 0;
    for (let k = 0; k <= n; k++) {
        const d = (k / n) * total;
        while (j < poly.length - 2 && cum[j + 1] < d) j++;
        const seg = cum[j + 1] - cum[j] || 1;
        const t = Math.min(1, Math.max(0, (d - cum[j]) / seg));
        points.push([0, 1, 2].map((c) => poly[j][c] + (poly[j + 1][c] - poly[j][c]) * t) as P3);
    }
    return { points, fractions: marks.map((i) => cum[i] / total) };
}

/** The line up El Yelmo's face, from above the boulders at its foot to just below the crown. */
export function climbPoints(terrain: Terrain, faceDir: [number, number]): P3[] {
    const { x: cx, z: cz, radius } = LANDMARKS.yelmo;
    const [dx, dz] = faceDir;
    const top = terrain.heightAt(cx, cz) - 0.5;
    const points: P3[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
        const target = 3.5 + (top - 3.5) * (i / steps);
        // Walk in from outside the dome until the ground reaches the wanted height.
        let r = radius * 1.4;
        while (r > 0 && terrain.heightAt(cx + dx * r, cz + dz * r) < target) r -= 0.05;
        const wobble = Math.sin(i * 0.7) * 0.6;
        // Stand a little off the rock: on a near-vertical face the ground just outside is much lower.
        const x = cx + dx * (r + 0.9) - dz * wobble;
        const z = cz + dz * (r + 0.9) + dx * wobble;
        points.push([x, Math.max(target + 0.3, terrain.heightAt(x, z) + LIFT), z]);
    }
    return points;
}

/**
 * Builds the route through the valley cairns (in visiting order), the trail camps (in order),
 * up the face of El Yelmo that looks towards the last camp, and along the ridge to Peñalara.
 */
export function buildRoute(terrain: Terrain, valleyStops: [number, number][], trailStops: [number, number][]): Route {
    const ground = (x: number, z: number): P3 => [x, terrain.heightAt(x, z) + LIFT, z];
    const { camp, yelmo, penalara } = LANDMARKS;
    const last = trailStops[trailStops.length - 1];
    const fx = last[0] - yelmo.x;
    const fz = last[1] - yelmo.z;
    const fl = Math.hypot(fx, fz) || 1;
    const faceDir: [number, number] = [fx / fl, fz / fl];
    const climb = climbPoints(terrain, faceDir);
    const climbTop = climb[climb.length - 1];

    // The climber waits at the tent door.
    const tent = ground(camp.x - 0.2, camp.z - 0.6);
    const valleyEnd = ground(...valleyStops[valleyStops.length - 1]);
    const lastCamp = ground(...last);
    // The ridge runs north from the crown of El Yelmo to the top of Peñalara.
    const ridge: P3[] = [climbTop];
    for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        ridge.push(ground(yelmo.x + (penalara.x + 1.2 - yelmo.x) * t, climbTop[2] + (penalara.z - climbTop[2]) * t));
    }

    const waypointSets: { name: Stretch["name"]; points: P3[]; onGround: boolean }[] = [
        { name: "valley", points: [tent, ...valleyStops.map((p) => ground(...p))], onGround: true },
        { name: "trail", points: [valleyEnd, ...trailStops.map((p) => ground(...p))], onGround: true },
        { name: "approach", points: [lastCamp, ground((lastCamp[0] + climb[0][0]) / 2, (lastCamp[2] + climb[0][2]) / 2), climb[0]], onGround: true },
        { name: "wall", points: climb, onGround: false },
        { name: "ridge", points: ridge, onGround: true },
    ];

    const stretches: Stretch[] = waypointSets.map(({ name, points, onGround }) => {
        const { curve, at } = catmull(points, 16);
        // Interpolation can cut through a hump: keep ground stretches above the terrain.
        const kept = onGround ? curve.map(([x, y, z]) => [x, Math.max(y, terrain.heightAt(x, z) + LIFT), z] as P3) : curve;
        const { points: even, fractions } = resample(kept, SAMPLES, at);
        return { name, points: even, stops: fractions };
    });

    const polyline: P3[] = stretches.flatMap((s, k) => (k === 0 ? s.points : s.points.slice(1)));
    const clampS = (s: number) => Math.min(STRETCHES.length, Math.max(0, s));

    return {
        stretches,
        polyline,
        faceDir,
        indexAt(s) {
            return Math.round(clampS(s) * SAMPLES);
        },
        pointAt(s) {
            const c = clampS(s);
            const k = Math.min(STRETCHES.length - 1, Math.floor(c));
            const pts = stretches[k].points;
            const f = (c - k) * SAMPLES;
            const i = Math.min(SAMPLES - 1, Math.floor(f));
            const t = f - i;
            return [0, 1, 2].map((ax) => pts[i][ax] + (pts[i + 1][ax] - pts[i][ax]) * t) as P3;
        },
    };
}

/**
 * Maps the trail's sun (0..1, linear in years) to a route position, so each camp lights up
 * exactly when the sun reaches its year. `years` are the camps' start years, in route order.
 */
export function trailSunToS(route: Route, years: number[], fromYear: number, toYear: number): (p: number) => number {
    const stops = route.stretches[1].stops.slice(1); // stop 0 is the valley end
    const span = toYear - fromYear || 1;
    const seen = new Map<number, number>();
    const knots: [number, number][] = [[0, 0]];
    years.forEach((year, i) => {
        // Camps of the same year sit a few months apart on the timeline.
        const dup = seen.get(year) ?? 0;
        seen.set(year, dup + 1);
        const x = Math.min(0.98, Math.max(0.04, (year - fromYear + dup * 0.4) / span));
        knots.push([Math.max(x, knots[knots.length - 1][0] + 0.01), stops[i]]);
    });
    knots.push([1, 1]);
    return (p) => {
        const x = Math.min(1, Math.max(0, p));
        for (let i = 1; i < knots.length; i++) {
            const [x0, y0] = knots[i - 1];
            const [x1, y1] = knots[i];
            if (x <= x1) return 1 + y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
        }
        return 2;
    };
}
