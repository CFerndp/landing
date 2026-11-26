import type { ChapterId } from "../../data/journey";
import type { LightState } from "./atmosphere";
import type { Mix } from "./audio";
import type { MusicState } from "./music";
import { LANDMARKS, type Terrain } from "./terrain";

export type Vec3 = [number, number, number];

/** One camera shot per chapter: framing, light, terrain state and sound. */
export interface Shot {
    position: Vec3;
    target: Vec3;
    light: LightState;
    /** Terrain relief: 0 = flat topographic map, 1 = full mountain. */
    rise: number;
    /** Neon contour lines over the whole map (0..1), and printed ink lines (0..1). */
    contourGlow: number;
    contourInk: number;
    /** Headlamp beam strength (0..1). */
    headlamp: number;
    /** How far (world units) the camera sways with the pointer or device tilt. */
    look: number;
    /** Sea of clouds below the summit (0..1). */
    clouds: number;
    /** Key and intensity of the music (design.md § 16). */
    music: MusicState;
    /** Portrait screens only: how far the picture shifts (fractions of the screen) to centre the subject above the card. */
    portrait: [number, number];
    audio: Mix;
}

/** Light states for the two-day ascent (design.md § 11). */
export const LIGHT = {
    night: {
        sunElevation: -14, sunAzimuth: 62, keyFromSun: 0, keyColor: "#7f9cff", keyIntensity: 0.9,
        skyTint: "#1c2a4a", groundTint: "#141a2b", ambient: 0.6, fogColor: "#141a2b", fogDensity: 0.006,
        stars: 1, turbidity: 1, rayleigh: 0.3, mie: 0.002, sunDisc: 0, rays: 0, exposure: 0.9,
    },
    blueHour: {
        sunElevation: -2.5, sunAzimuth: 58, keyFromSun: 0.35, keyColor: "#a7b8f0", keyIntensity: 1.5,
        skyTint: "#6f8fc4", groundTint: "#24343a", ambient: 1.05, fogColor: "#4a6290", fogDensity: 0.005,
        stars: 0.2, turbidity: 2, rayleigh: 1.6, mie: 0.004, sunDisc: 0, rays: 0, exposure: 0.9,
    },
    morning: {
        // Behind the camera's shoulder: it lights the Siete Picos without shining into the frame.
        sunElevation: 9, sunAzimuth: 25, keyFromSun: 1, keyColor: "#ffd49a", keyIntensity: 1.7,
        skyTint: "#8faad0", groundTint: "#2f4a3a", ambient: 0.7, fogColor: "#93a5bd", fogDensity: 0.0036,
        stars: 0, turbidity: 3, rayleigh: 1.5, mie: 0.003, sunDisc: 0, rays: 0, exposure: 0.62,
    },
    /** Where the trail's sun ends when the visitor drags it all the way: high, clear day. */
    noon: {
        sunElevation: 52, sunAzimuth: 15, keyFromSun: 1, keyColor: "#fff1d6", keyIntensity: 1.6,
        skyTint: "#8fb0d8", groundTint: "#3a5a44", ambient: 0.72, fogColor: "#86a0be", fogDensity: 0.0026,
        stars: 0, turbidity: 2.5, rayleigh: 1, mie: 0.002, sunDisc: 0, rays: 0, exposure: 0.5,
    },
    dusk: {
        sunElevation: 4, sunAzimuth: 75, keyFromSun: 1, keyColor: "#ff9a6b", keyIntensity: 2,
        skyTint: "#f2a0a8", groundTint: "#2b2533", ambient: 0.65, fogColor: "#8a6f8f", fogDensity: 0.005,
        stars: 0.15, turbidity: 3.5, rayleigh: 2, mie: 0.002, sunDisc: 0.5, rays: 0.2, exposure: 0.65,
    },
    sunrise: {
        sunElevation: 3, sunAzimuth: 32, keyFromSun: 1, keyColor: "#f6c56b", keyIntensity: 2.6,
        skyTint: "#f2a0a8", groundTint: "#2f4a3a", ambient: 0.9, fogColor: "#d9b8c4", fogDensity: 0.0035,
        stars: 0, turbidity: 3.5, rayleigh: 1.8, mie: 0.002, sunDisc: 0.4, rays: 0.25, exposure: 0.5,
    },
} satisfies Record<string, LightState>;

/** Builds the five shots on a given terrain (camera heights follow the ground). */
export function createShots(terrain: Terrain): Record<ChapterId, Shot> {
    const ground = (x: number, z: number) => terrain.heightAt(x, z);
    const { camp, yelmo, penalara } = LANDMARKS;
    const summitTop = ground(penalara.x, penalara.z);

    return {
        camp: {
            // The flat map at night: the camp sits on it, the massif is still lines on paper.
            // The tent sits right of centre, clear of the name on the left.
            position: [camp.x + 3.5, 2.4, camp.z + 7],
            target: [camp.x - 5.5, 0.9, camp.z - 3.5],
            light: LIGHT.night,
            rise: 0.001,
            // Faint lines on the dark map hint at what the headlamp will reveal.
            contourGlow: 0.12,
            contourInk: 0.15,
            headlamp: 1,
            look: 0.8,
            clouds: 0,
            music: { root: 45, mode: "minor", intensity: 0.3, density: 0.25 },
            portrait: [0.28, 0.2],
            audio: { fire: 0.55, insects: 0.45, wind: 0.08, birds: 0 },
        },
        valley: {
            position: [camp.x - 4, ground(camp.x - 4, camp.z + 22) + 15, camp.z + 22],
            target: [yelmo.x, 11, yelmo.z],
            light: LIGHT.blueHour,
            rise: 1,
            contourGlow: 0.18,
            contourInk: 0.2,
            headlamp: 0,
            look: 3,
            clouds: 0,
            music: { root: 50, mode: "minor", intensity: 0.45, density: 0.45 },
            portrait: [0.18, 0.34],
            audio: { fire: 0.12, insects: 0.2, wind: 0.2, birds: 0.25 },
        },
        trail: {
            // From the south-east over the trail camps, El Yelmo on the left and the high sierra behind.
            position: [30, 34, 58],
            target: [-8, 3, 14],
            light: LIGHT.morning,
            rise: 1,
            contourGlow: 0,
            contourInk: 0.3,
            headlamp: 0,
            look: 1.5,
            clouds: 0,
            music: { root: 48, mode: "major", intensity: 0.6, density: 0.7 },
            portrait: [0.3, 0.18],
            audio: { fire: 0, insects: 0.05, wind: 0.3, birds: 0.55 },
        },
        wall: {
            position: [yelmo.x + 15, ground(yelmo.x + 15, yelmo.z + 15) + 10, yelmo.z + 15],
            target: [yelmo.x, ground(yelmo.x, yelmo.z) * 0.75, yelmo.z],
            light: LIGHT.dusk,
            rise: 1,
            contourGlow: 0,
            contourInk: 0.25,
            headlamp: 0,
            look: 0.8,
            clouds: 0,
            music: { root: 52, mode: "sus", intensity: 0.65, density: 0.4 },
            portrait: [0, 0.2],
            audio: { fire: 0, insects: 0.1, wind: 0.5, birds: 0.1 },
        },
        summit: {
            // Just behind the top, looking over it: the summit and the two ropes in front, clouds, then the sun.
            position: [penalara.x - 4, summitTop + 5, penalara.z - 12],
            target: [40, summitTop * 0.75, 60],
            light: LIGHT.sunrise,
            rise: 1,
            contourGlow: 0,
            contourInk: 0.2,
            headlamp: 0,
            look: 2,
            clouds: 1,
            music: { root: 50, mode: "major", intensity: 0.9, density: 0.8 },
            portrait: [-0.05, 0.4],
            audio: { fire: 0, insects: 0, wind: 0.65, birds: 0.15 },
        },
    };
}
