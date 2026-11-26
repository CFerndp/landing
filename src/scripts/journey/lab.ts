import * as THREE from "three/webgpu";
import { createTerrain, LANDMARKS } from "./terrain";
import { buildBoulders, buildTerrainGeometry } from "./world";
import { createGraniteMaterial, createTerrainMaterial } from "./materials";
import { createAtmosphere } from "./atmosphere";
import { createCamp } from "./camp";
import { createPost } from "./post";
import { createSoundscape, MIXES, type Soundscape } from "./audio";

export type Tier = "high" | "medium" | "low";

/** Quality tiers (design.md § 6). */
export const TIERS: Record<Tier, { dpr: number; bloom: boolean; rays: boolean; boulders: number; segments: number }> = {
    high: { dpr: 1.5, bloom: true, rays: true, boulders: 260, segments: 256 },
    medium: { dpr: 1.25, bloom: true, rays: false, boulders: 150, segments: 192 },
    low: { dpr: 1, bloom: false, rays: false, boulders: 80, segments: 128 },
};

export interface LabOptions {
    forceWebGL: boolean;
    tier: Tier;
    /** Called once if the GPU device is lost (for example a WebGPU driver failure), after rendering stops. */
    onDeviceLost?: (reason: string) => void;
}

export interface LabInfo {
    backend: "WebGPU" | "WebGL2";
    renderer: string;
}

export interface Lab {
    info: LabInfo;
    /** Spike-only handles for measurements from the console. */
    debug?: object;
    /** Stops rendering and audio and frees GPU resources. */
    dispose(): void;
    audio: Soundscape;
    /** Turns on the headlamp and plays the gate sequence once. Resolves when it ends. */
    play(): Promise<void>;
}

// Gate sequence timing (seconds after the headlamp turns on).
const T_HEADLAMP = 2.5;
const T_RISE = 7.5;
const T_DAWN = 14;

const smoother = (x: number) => {
    const t = THREE.MathUtils.clamp(x, 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
};
const phase = (t: number, start: number, end: number) => smoother((t - start) / (end - start));

/** Boots the spike scene: night camp → headlamp reveals the map → the map rises → first light. */
export async function startLab(canvas: HTMLCanvasElement, options: LabOptions): Promise<Lab> {
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: options.forceWebGL });
    const tier = TIERS[options.tier];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier.dpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    let lost = false;
    renderer.onDeviceLost = (info: { message?: string }) => {
        if (lost) return;
        lost = true;
        renderer.setAnimationLoop(null);
        // Free what we can of the dead device before the fallback starts its own.
        queueMicrotask(() => renderer.dispose());
        options.onDeviceLost?.(info?.message ?? "unknown");
    };
    await renderer.init();

    const scene = new THREE.Scene();
    const terrain = createTerrain();
    const { x: cx, z: cz } = LANDMARKS.camp;
    const campGround = terrain.heightAt(cx, cz);
    const yelmo = LANDMARKS.yelmo;

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.3, 2000);

    const { material: terrainMaterial, uniforms } = createTerrainMaterial();
    scene.add(new THREE.Mesh(buildTerrainGeometry(terrain, tier.segments), terrainMaterial));
    const boulders = buildBoulders(terrain, tier.boulders, createGraniteMaterial());
    scene.add(boulders.mesh);
    const camp = createCamp(LANDMARKS.camp);
    scene.add(camp.group);
    const atmosphere = createAtmosphere(scene, uniforms);

    const headlampLight = new THREE.SpotLight("#d8f4ff", 0, 60, 0.3, 0.6, 1.4);
    scene.add(headlampLight, headlampLight.target);

    // One continuous take: camera positions and look targets along smooth curves.
    // Heights are relative to the risen terrain; the first two keys sit on the flat map.
    const positions = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx + 5, 2, cz + 8),
        new THREE.Vector3(cx + 2.5, 3.4, cz + 6),
        new THREE.Vector3(cx + 10, 26, cz + 48),
        new THREE.Vector3(cx - 4, 15, cz + 22),
    ]);
    const targets = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx - 2, 0.8, cz - 2),
        new THREE.Vector3(cx - 5, 0, cz - 20),
        new THREE.Vector3(-8, 12, -30),
        new THREE.Vector3(yelmo.x, 11, yelmo.z),
    ]);

    const target = new THREE.Vector3();
    const forward = new THREE.Vector3();
    let startedAt: number | null = null;
    const audio = createSoundscape();
    let dawnMixApplied = false;
    let finish: (() => void) | null = null;

    function applyState(t: number) {
        const headlampOn = phase(t, 0, 0.8);
        const rise = phase(t, T_HEADLAMP, T_RISE) * 0.999 + 0.001;
        const dawn = phase(t, T_RISE + 0.5, T_DAWN);

        // Camera progress: 0→1/3 while the headlamp sweeps, →2/3 while rising, →1 at dawn.
        const u = t < T_HEADLAMP ? phase(t, 0, T_HEADLAMP) / 3 : t < T_RISE ? 1 / 3 + phase(t, T_HEADLAMP, T_RISE) / 3 : 2 / 3 + phase(t, T_RISE, T_DAWN) / 3;
        positions.getPoint(u, camera.position);
        targets.getPoint(u, target);
        camera.position.y += campGround * rise * (1 - u);
        camera.lookAt(target);

        uniforms.rise.value = rise;
        boulders.setRise(rise);
        camp.setGround(campGround * rise);

        camera.getWorldDirection(forward);
        // The headlamp points a little below the view direction, like a real one.
        forward.y -= 0.12;
        forward.normalize();
        uniforms.headlampPosition.value.copy(camera.position);
        uniforms.headlampDirection.value.copy(forward);
        const lamp = headlampOn * (1 - dawn);
        uniforms.headlamp.value = lamp;
        headlampLight.intensity = 14 * lamp;
        headlampLight.position.copy(camera.position);
        headlampLight.target.position.copy(camera.position).add(forward);

        // The map glow spreads with the rise, then fades as the day comes.
        uniforms.contourGlow.value = phase(t, T_HEADLAMP, T_RISE) * 0.9 * (1 - dawn);
        atmosphere.setTimeOfDay(dawn);
    }

    applyState(0);
    // Before the headlamp: the flat map lies in the dark with the camp on it.
    uniforms.rise.value = 0.001;
    boulders.setRise(0.001);
    camp.setGround(0);

    const post = tier.bloom || tier.rays ? createPost(renderer, scene, camera, { bloom: tier.bloom, rays: tier.rays }) : null;

    window.addEventListener("resize", () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
    });

    renderer.setAnimationLoop((time: number) => {
        if (startedAt !== null) {
            const t = (time - startedAt) / 1000;
            applyState(t);
            if (!dawnMixApplied && t > T_RISE + 0.5) {
                dawnMixApplied = true;
                audio.setMix(MIXES.dawn, 2);
            }
            if (t > T_DAWN && finish) {
                finish();
                finish = null;
            }
        }
        if (post) {
            post.update(atmosphere.sunDirection, atmosphere.rays);
            post.pipeline.render();
        } else {
            renderer.render(scene, camera);
        }
    });

    const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
    const lab: Lab = {
        info: { backend, renderer: describeAdapter(canvas, backend) },
        audio,
        dispose() {
            renderer.setAnimationLoop(null);
            audio.dispose();
            renderer.dispose();
        },
        play() {
            // Called from the headlamp click, so the AudioContext may start here.
            void audio.start(MIXES.camp);
            return new Promise((resolve) => {
                startedAt = performance.now();
                finish = resolve;
            });
        },
    };
    lab.debug = { lab, audio, applyState, atmosphere, camera, renderer, uniforms };
    return lab;
}

function describeAdapter(canvas: HTMLCanvasElement, backend: LabInfo["backend"]): string {
    if (backend === "WebGPU") return "native adapter";
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "unknown";
}
