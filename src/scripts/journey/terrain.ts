/**
 * Procedural massif for The Route: a ridged fBm base shaped by hand-made landmarks
 * inspired by La Pedriza and the Sierra de Guadarrama. Pure functions, no three.js,
 * so the same heights feed the 3D scene, the 2D fallback map and the tests.
 *
 * World units: x to the east, z towards the viewer (the valley), y up.
 */

export interface Point2 {
    x: number;
    z: number;
}

export interface Terrain {
    readonly seed: number;
    heightAt(x: number, z: number): number;
}

/** World half-size: the terrain covers [-WORLD_HALF, WORLD_HALF] on x and z. */
export const WORLD_HALF = 120;

export const LANDMARKS = {
    /** Granite dome of El Yelmo, flat-topped, with its north–south crack. */
    yelmo: { x: -22, z: 4, radius: 13, height: 19 },
    /** Seven teeth along a ridge. */
    sietePicos: { from: { x: 18, z: -40 }, to: { x: 62, z: -30 }, count: 7, base: 19, tooth: 6 },
    /** Rounded high summit at the back of the skyline: the highest point of the world. */
    penalara: { x: -12, z: -88, height: 34, sigma: 18 },
    /** Pyramid-shaped peak in front of the main ridge. */
    maliciosa: { x: 38, z: -66, height: 22, radius: 22 },
    /** Valley floor where the night camp sits. */
    camp: { x: 4, z: 44 },
} as const;

/** Named peaks labelled in the film, with their real elevations; `x`/`z` point at the top of each landmark. */
export const PEAKS = [
    { id: "yelmo", name: "El Yelmo", metres: 1717, x: LANDMARKS.yelmo.x, z: LANDMARKS.yelmo.z },
    {
        id: "siete-picos",
        name: "Siete Picos",
        metres: 2138,
        x: (LANDMARKS.sietePicos.from.x + LANDMARKS.sietePicos.to.x) / 2,
        z: (LANDMARKS.sietePicos.from.z + LANDMARKS.sietePicos.to.z) / 2,
    },
    { id: "maliciosa", name: "La Maliciosa", metres: 2227, x: LANDMARKS.maliciosa.x, z: LANDMARKS.maliciosa.z },
    { id: "penalara", name: "Peñalara", metres: 2428, x: LANDMARKS.penalara.x, z: LANDMARKS.penalara.z },
] as const;

// ── Seeded noise ───────────────────────────────────────────────────────────────

function hash2(ix: number, iz: number, seed: number): number {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

function gradient(ix: number, iz: number, seed: number, dx: number, dz: number): number {
    const angle = hash2(ix, iz, seed) * Math.PI * 2;
    return Math.cos(angle) * dx + Math.sin(angle) * dz;
}

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise in roughly [-0.7, 0.7]. */
export function noise2(x: number, z: number, seed: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const u = fade(fx);
    const v = fade(fz);
    const a = gradient(ix, iz, seed, fx, fz);
    const b = gradient(ix + 1, iz, seed, fx - 1, fz);
    const c = gradient(ix, iz + 1, seed, fx, fz - 1);
    const d = gradient(ix + 1, iz + 1, seed, fx - 1, fz - 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, z: number, seed: number, octaves: number): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise2(x * freq, z * freq, seed + i * 101);
        freq *= 2.03;
        amp *= 0.5;
    }
    return sum;
}

/** Ridged multifractal in [0, ~1]: sharp crests like eroded granite ridges. */
function ridged(x: number, z: number, seed: number, octaves: number): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let weight = 1;
    for (let i = 0; i < octaves; i++) {
        let n = 1 - Math.abs(noise2(x * freq, z * freq, seed + 7 + i * 131) * 1.4);
        n *= n * weight;
        weight = Math.min(1, n * 2);
        sum += n * amp;
        freq *= 2.1;
        amp *= 0.5;
    }
    return sum;
}

// ── Shape helpers ─────────────────────────────────────────────────────────────

export const smoothstep = (e0: number, e1: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
};

function smoothMax(a: number, b: number, k: number): number {
    const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
    return a * (1 - h) + b * h + k * h * (1 - h);
}

function yelmo(x: number, z: number): number {
    const { x: cx, z: cz, radius, height } = LANDMARKS.yelmo;
    const dx = (x - cx) / radius;
    const dz = (z - cz) / (radius * 0.8);
    const t = 1 - (dx * dx + dz * dz);
    if (t <= 0) return 0;
    // Steep flanks, flat crown.
    const dome = height * Math.min(1, Math.pow(t, 0.45) * 1.12);
    // The crack: a narrow groove running north–south through the crown.
    const crack = 1.6 * Math.exp(-((x - cx - 1.5) ** 2) / 0.35) * smoothstep(0, 0.3, t);
    return dome - crack;
}

function sietePicos(x: number, z: number): number {
    const { from, to, count, base, tooth } = LANDMARKS.sietePicos;
    const sx = to.x - from.x;
    const sz = to.z - from.z;
    const len2 = sx * sx + sz * sz;
    const t = ((x - from.x) * sx + (z - from.z) * sz) / len2;
    const tc = Math.min(1, Math.max(0, t));
    const px = from.x + sx * tc;
    const pz = from.z + sz * tc;
    const across = Math.hypot(x - px, z - pz);
    const ridge = base * Math.exp(-(across * across) / 60) * smoothstep(-0.25, 0.05, t) * smoothstep(1.25, 0.95, t);
    let teeth = 0;
    for (let i = 0; i < count; i++) {
        // Irregular spacing and size: rounded granite knobs, not cones.
        const k = (i + 0.5 + 0.1 * Math.sin(i * 4.1)) / count;
        const kx = from.x + sx * k;
        const kz = from.z + sz * k;
        const angle = Math.atan2(z - kz, x - kx);
        const radius = 2.6 + 0.5 * Math.sin(angle * 3 + i) + 0.3 * Math.sin(angle * 5 + i * 2);
        const d = Math.hypot(x - kx, z - kz) / radius;
        const h = tooth * (0.85 + 0.3 * Math.sin(i * 2.3));
        teeth = Math.max(teeth, h * Math.sqrt(Math.max(0, 1 - d * d)));
    }
    return ridge + teeth * Math.exp(-(across * across) / 40);
}

function penalara(x: number, z: number): number {
    const { x: cx, z: cz, height, sigma } = LANDMARKS.penalara;
    const d2 = (x - cx) ** 2 + ((z - cz) * 1.4) ** 2;
    return height * Math.exp(-d2 / (2 * sigma * sigma));
}

function maliciosa(x: number, z: number): number {
    const { x: cx, z: cz, height, radius } = LANDMARKS.maliciosa;
    const d = Math.hypot(x - cx, z - cz);
    return height * Math.max(0, 1 - d / radius) ** 1.3;
}

/** Long main ridge closing the horizon. */
function skyline(x: number, z: number): number {
    const centre = -84 + 7 * Math.sin(x * 0.03) + 4 * Math.sin(x * 0.071 + 1.3);
    const across = (z - centre) / 16;
    return 18 * Math.exp(-across * across);
}

// ── Terrain ──────────────────────────────────────────────────────────────────

export function createTerrain(seed = 1847): Terrain {
    return {
        seed,
        heightAt(x: number, z: number): number {
            // 0 in the valley (front), 1 in the high sierra (back).
            const mountains = smoothstep(30, -55, z);
            const floor = 1.5 + 1.2 * fbm(x * 0.03, z * 0.03, seed, 4);
            const rough = ridged(x * 0.018, z * 0.018, seed, 5) * (3 + 13 * mountains);
            let h = floor + rough + skyline(x, z) * mountains + penalara(x, z) + maliciosa(x, z);
            h = smoothMax(h, floor + sietePicos(x, z), 1.5);
            h = smoothMax(h, floor + yelmo(x, z), 0.8);
            // Fine granite grain on every surface.
            return h + 0.35 * fbm(x * 0.4, z * 0.4, seed + 999, 3);
        },
    };
}

// ── Boulders (La Pedriza) ─────────────────────────────────────────────────────

export interface Boulder {
    x: number;
    y: number;
    z: number;
    scale: number;
    rotation: number;
}

/** Small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Scatters granite boulders around La Pedriza (El Yelmo) and the valley, seated on the terrain. */
export function scatterBoulders(terrain: Terrain, count: number, seed = terrain.seed): Boulder[] {
    const random = rng(seed * 31 + 7);
    const { x: yx, z: yz, radius } = LANDMARKS.yelmo;
    const boulders: Boulder[] = [];
    let attempts = 0;
    while (boulders.length < count && attempts < count * 20) {
        attempts++;
        // Clustered around the dome, thinning out with distance.
        const angle = random() * Math.PI * 2;
        const dist = radius * 1.05 + Math.pow(random(), 1.6) * 40;
        const x = yx + Math.cos(angle) * dist;
        const z = yz + Math.sin(angle) * dist * 0.8;
        if (Math.abs(x) > WORLD_HALF - 2 || Math.abs(z) > WORLD_HALF - 2) continue;
        // Keep the camp clearing free.
        if (Math.hypot(x - LANDMARKS.camp.x, z - LANDMARKS.camp.z) < 10) continue;
        const scale = 0.4 + Math.pow(random(), 3) * 2.6;
        boulders.push({ x, y: terrain.heightAt(x, z) + scale * 0.35, z, scale, rotation: random() * Math.PI * 2 });
    }
    return boulders;
}
