import * as THREE from "three/webgpu";
import type { ChapterId } from "../../data/journey";
import type { ChapterChange } from "./controller";
import { createTerrain, LANDMARKS } from "./terrain";
import { buildBoulders, buildTerrainGeometry } from "./world";
import { createGraniteMaterial, createTerrainMaterial } from "./materials";
import { createAtmosphere, mixLight, type LightState } from "./atmosphere";
import { createCamp } from "./camp";
import { createPost } from "./post";
import { createSoundscape, type Soundscape } from "./audio";
import { createShots, LIGHT, type Shot, type Vec3 } from "./shots";
import { buildAurora, buildCairns, buildClimb, buildCloudSea, buildSummitFlag, buildForest, buildRiver, buildSummitRopes, buildTrailCamps, type Marker } from "./props";
import { journey } from "../../data/journey";

export type Tier = "high" | "medium" | "low";

/** Quality tiers (design.md § 6). */
export const TIERS: Record<Tier, { dpr: number; bloom: boolean; rays: boolean; boulders: number; segments: number; trees: number }> = {
    high: { dpr: 1.5, bloom: true, rays: true, boulders: 260, segments: 256, trees: 900 },
    medium: { dpr: 1.25, bloom: true, rays: false, boulders: 150, segments: 192, trees: 500 },
    low: { dpr: 1, bloom: false, rays: false, boulders: 80, segments: 128, trees: 220 },
};

/** A chapter marker projected to the screen, for the DOM layer to place its buttons. */
export interface ScreenMarker {
    id: string;
    x: number;
    y: number;
    visible: boolean;
    lit?: boolean;
}

/** First year of an entry's date ("2019 — Present" → 2019). */
const startYear = (date: string) => Number(date.match(/\d{4}/)?.[0] ?? 0);

export interface SceneOptions {
    forceWebGL: boolean;
    tier: Tier;
    /** WebGPU adapter preference; "low-power" picks the integrated GPU on hybrid laptops. */
    powerPreference?: "low-power" | "high-performance";
    /** Called once if the GPU device is lost, after rendering stops. */
    onDeviceLost?: (reason: string) => void;
    /** Called every frame with the current chapter's markers in CSS pixels. */
    onMarkers?: (markers: ScreenMarker[]) => void;
}

export interface RouteScene {
    info: { backend: "WebGPU" | "WebGL2"; renderer: string };
    audio: Soundscape;
    /** Starts the soundscape with the current shot's mix. Call only from a visitor gesture. */
    startAudio(): Promise<void>;
    /** Jumps to a chapter's shot with no transition. `overrides` adjust it (for example a dark camp before the headlamp). */
    setShot(id: ChapterId, overrides?: Partial<Shot>): void;
    /** Sways the camera with the pointer or device tilt; x and y in -1..1. */
    setLook(x: number, y: number): void;
    /**
     * Trail interaction: 0 = morning of 2018, 1 = high sun of 2023. Lights the camps whose year
     * has been reached. Returns the year it stands for.
     */
    setTrailProgress(progress: number): number;
    /** Wall interaction: 0 = foot of El Yelmo, 1 = on top. The camera tilts up with the climber. */
    setClimbProgress(progress: number): void;
    /** Konami easter egg: night with an aurora over whatever shot is showing. */
    setNightMode(on: boolean): void;
    readonly nightMode: boolean;
    /** Jumps the playing transition to its end (skipping the opening). */
    skip(): void;
    /** Plays the transition for a chapter change and resolves when it ends. */
    transitionTo(change: ChapterChange): Promise<void>;
    dispose(): void;
    /** Spike-only handles for measurements from the console. */
    debug: object;
}

/** Everything the render loop reads each frame; transitions write it. */
interface ViewState {
    position: THREE.Vector3;
    target: THREE.Vector3;
    light: LightState;
    rise: number;
    contourGlow: number;
    contourInk: number;
    headlamp: number;
    look: number;
    clouds: number;
}

const ease = (x: number) => {
    const t = THREE.MathUtils.clamp(x, 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
};
const phase = (t: number, start: number, end: number) => ease((t - start) / (end - start));
const v3 = (p: Vec3) => new THREE.Vector3(...p);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TRANSITION_SECONDS = 2.4;
const OPENING_SECONDS = 6;
const FADE_MS = 220;

export async function createScene(canvas: HTMLCanvasElement, options: SceneOptions): Promise<RouteScene> {
    const tier = TIERS[options.tier];
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: options.forceWebGL, powerPreference: options.powerPreference });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier.dpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;

    let lost = false;
    const pending = new Set<() => void>();
    renderer.onDeviceLost = (info: { message?: string }) => {
        if (lost) return;
        lost = true;
        renderer.setAnimationLoop(null);
        // Let pending transitions finish, so the film never waits on a dead renderer.
        pending.forEach((resolve) => resolve());
        pending.clear();
        queueMicrotask(() => renderer.dispose());
        options.onDeviceLost?.(info?.message ?? "unknown");
    };
    await renderer.init();

    const scene = new THREE.Scene();
    const terrain = createTerrain();
    const shots = createShots(terrain);
    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.3, 2000);

    // A clear corridor in front of El Yelmo's climbing face, so nothing hides the climber.
    const wallDir = new THREE.Vector2(shots.wall.position[0] - LANDMARKS.yelmo.x, shots.wall.position[2] - LANDMARKS.yelmo.z).normalize();
    const keepClear = (x: number, z: number) => {
        const dx = x - LANDMARKS.yelmo.x;
        const dz = z - LANDMARKS.yelmo.z;
        const along = dx * wallDir.x + dz * wallDir.y;
        const across = Math.abs(dx * -wallDir.y + dz * wallDir.x);
        return along > 0 && along < LANDMARKS.yelmo.radius * 2.8 && across < 9;
    };

    const { material: terrainMaterial, uniforms } = createTerrainMaterial();
    scene.add(new THREE.Mesh(buildTerrainGeometry(terrain, tier.segments), terrainMaterial));
    const boulders = buildBoulders(terrain, tier.boulders, createGraniteMaterial(), keepClear);
    scene.add(boulders.mesh);
    const camp = createCamp(LANDMARKS.camp);
    scene.add(camp.group);
    const forest = buildForest(terrain, tier.trees, keepClear);
    scene.add(forest.mesh);
    const river = buildRiver(terrain, uniforms.rise);
    scene.add(river.mesh);
    const entriesOf = (id: ChapterId) => (journey.chapters.find((c) => c.id === id)?.entries ?? []).map((e) => e.item);
    const cairns = buildCairns(terrain, entriesOf("valley").map((e) => e.id));
    scene.add(cairns.mesh);
    const trailEntries = entriesOf("trail");
    const trailCamps = buildTrailCamps(terrain, trailEntries.map((e) => e.id));
    scene.add(trailCamps.mesh);
    const trailYears = trailEntries.map((e) => startYear(e.date));
    const climb = buildClimb(terrain, v3(shots.wall.position));
    climb.group.visible = false;
    scene.add(climb.group);
    // The wall camera rides with the climber: always framed, a little below centre.
    const wallOut = new THREE.Vector3(shots.wall.position[0] - LANDMARKS.yelmo.x, 0, shots.wall.position[2] - LANDMARKS.yelmo.z).normalize();
    const climbCamera = (at: THREE.Vector3, position: THREE.Vector3, target: THREE.Vector3) => {
        // Out from the face and a little above, looking down onto the climber: nothing in between.
        position.copy(at).addScaledVector(wallOut, 10).add(new THREE.Vector3(0, 6, 0));
        target.copy(at).add(new THREE.Vector3(0, 1.2, 0));
    };
    {
        const start = climb.setProgress(0).clone();
        const p = new THREE.Vector3();
        const t = new THREE.Vector3();
        climbCamera(start, p, t);
        shots.wall.position = [p.x, p.y, p.z];
        shots.wall.target = [t.x, t.y, t.z];
    }
    let climbProgress = 0;
    const summitTop = terrain.heightAt(LANDMARKS.penalara.x, LANDMARKS.penalara.z);
    const cloudSea = buildCloudSea(summitTop * 0.55);
    scene.add(cloudSea.mesh);
    const summitTarget = v3(shots.summit.target);
    const ropes = buildSummitRopes(terrain, new THREE.Vector2(summitTarget.x, summitTarget.z));
    ropes.visible = false;
    scene.add(ropes);
    const aurora = buildAurora();
    scene.add(aurora.group);
    let auroraTarget = 0;
    let auroraNow = 0;
    const flag = buildSummitFlag(terrain);
    scene.add(flag.group);
    // The summit marker names the current role (the summit chapter's only entry).
    const summitEntry = entriesOf("summit")[0];
    const markersByChapter: Partial<Record<ChapterId, Marker[]>> = {
        valley: cairns.markers,
        trail: trailCamps.markers,
        summit: summitEntry ? [{ ...flag.marker, id: summitEntry.id }] : [],
    };
    const campGround = terrain.heightAt(LANDMARKS.camp.x, LANDMARKS.camp.z);
    const atmosphere = createAtmosphere(scene, renderer);
    const headlampLight = new THREE.SpotLight("#d8f4ff", 0, 60, 0.3, 0.6, 1.4);
    scene.add(headlampLight, headlampLight.target);
    const post = tier.bloom || tier.rays ? createPost(renderer, scene, camera, { bloom: tier.bloom, rays: tier.rays }) : null;
    const audio = createSoundscape();

    const view: ViewState = {
        position: new THREE.Vector3(),
        target: new THREE.Vector3(),
        light: shots.camp.light,
        rise: 0.001,
        contourGlow: 0,
        contourInk: 0.15,
        headlamp: 0,
        look: 0,
        clouds: 0,
    };
    let current: ChapterId = "camp";
    let trailProgress = 0;
    let campLit: number[] = [];
    const firstTrailYear = journey.chapters.find((c) => c.id === "trail")?.altimeter.year ?? 2018;
    const lastTrailYear = journey.chapters.find((c) => c.id === "trail")?.altimeter.to?.year ?? 2023;
    const trailYear = (p: number) => firstTrailYear + (lastTrailYear - firstTrailYear) * p;
    function lightCamps(p: number) {
        const year = trailYear(p);
        // A camp fades in over the half year before its start, so dragging reads as dawn at each stop.
        campLit = trailYears.map((y) => THREE.MathUtils.clamp((year - y + 0.5) / 0.5, 0, 1));
        trailCamps.setLit(campLit);
    }
    lightCamps(0);
    // Pointer or device tilt, eased towards the latest input so the sway stays smooth.
    const lookInput = new THREE.Vector2();
    const lookNow = new THREE.Vector2();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();

    const forward = new THREE.Vector3();
    function applyView() {
        camera.position.copy(view.position);
        camera.lookAt(view.target);
        lookNow.lerp(lookInput, 0.06);
        // The camp breathes before any click: a slow drift, so the first seconds are never a still frame.
        if (current === "camp" && !step) {
            const t = performance.now() / 1000;
            camera.position.x += Math.sin(t * 0.35) * 0.35;
            camera.position.y += Math.sin(t * 0.5) * 0.12;
            camera.lookAt(view.target);
        }
        if (view.look > 0) {
            right.setFromMatrixColumn(camera.matrixWorld, 0);
            up.setFromMatrixColumn(camera.matrixWorld, 1);
            camera.position.addScaledVector(right, lookNow.x * view.look).addScaledVector(up, -lookNow.y * view.look * 0.5);
            camera.lookAt(view.target);
        }
        uniforms.rise.value = view.rise;
        cloudSea.amount.value = view.clouds;
        cloudSea.mesh.visible = view.clouds > 0.001;
        uniforms.contourGlow.value = view.contourGlow;
        uniforms.contourInk.value = view.contourInk;
        boulders.setRise(view.rise);
        forest.setRise(view.rise);
        cairns.setRise(view.rise);
        trailCamps.setRise(view.rise);
        camp.setGround(campGround * view.rise);
        // Konami night mode: blend whatever the shot's light is towards night, with the aurora on top.
        auroraNow += (auroraTarget - auroraNow) * 0.04;
        if (Math.abs(auroraTarget - auroraNow) < 0.002) auroraNow = auroraTarget;
        aurora.amount.value = auroraNow;
        aurora.group.visible = auroraNow > 0.001;
        atmosphere.apply(auroraNow > 0 ? mixLight(view.light, LIGHT.night, auroraNow) : view.light);

        camera.getWorldDirection(forward);
        // The headlamp points a little below the view direction, like a real one.
        forward.y -= 0.12;
        forward.normalize();
        uniforms.headlampPosition.value.copy(camera.position);
        uniforms.headlampDirection.value.copy(forward);
        uniforms.headlamp.value = view.headlamp;
        headlampLight.intensity = 14 * view.headlamp;
        headlampLight.position.copy(camera.position);
        headlampLight.target.position.copy(camera.position).add(forward);
    }

    function writeShot(shot: Shot) {
        view.position.copy(v3(shot.position));
        view.target.copy(v3(shot.target));
        view.light = shot.light;
        view.rise = shot.rise;
        view.contourGlow = shot.contourGlow;
        view.contourInk = shot.contourInk;
        view.headlamp = shot.headlamp;
        view.look = shot.look;
        view.clouds = shot.clouds;
    }

    // ── Transitions ──────────────────────────────────────────────────────────
    type Step = (t: number) => void;
    let step: Step | null = null;
    let stepStart = 0;
    let stepSeconds = 0;
    let stepEnd: (() => void) | null = null;

    function run(seconds: number, update: Step): Promise<void> {
        return new Promise((resolve) => {
            if (lost) return resolve();
            const done = () => {
                pending.delete(done);
                resolve();
            };
            pending.add(done);
            stepEnd?.(); // a newer transition replaces an unfinished one
            step = update;
            stepStart = performance.now();
            stepSeconds = seconds;
            stepEnd = () => {
                update(seconds);
                step = null;
                stepEnd = null;
                done();
            };
        });
    }

    /** Camera moves on a crane arc: a quadratic curve lifted above the straight line. */
    function cranePath(from: THREE.Vector3, to: THREE.Vector3) {
        const mid = from.clone().add(to).multiplyScalar(0.5);
        mid.y += from.distanceTo(to) * 0.25;
        return new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
    }

    function genericTransition(to: Shot): Promise<void> {
        const start: ViewState = { ...view, position: view.position.clone(), target: view.target.clone() };
        const path = cranePath(start.position, v3(to.position));
        const targetFrom = start.target.clone();
        const targetTo = v3(to.target);
        return run(TRANSITION_SECONDS, (t) => {
            const k = ease(t / TRANSITION_SECONDS);
            path.getPoint(k, view.position);
            view.target.lerpVectors(targetFrom, targetTo, k);
            view.light = mixLight(start.light, to.light, k);
            view.rise = start.rise + (to.rise - start.rise) * k;
            view.contourGlow = start.contourGlow + (to.contourGlow - start.contourGlow) * k;
            view.contourInk = start.contourInk + (to.contourInk - start.contourInk) * k;
            view.headlamp = start.headlamp + (to.headlamp - start.headlamp) * k;
            view.look = start.look + (to.look - start.look) * k;
            view.clouds = start.clouds + (to.clouds - start.clouds) * k;
        });
    }

    /** The opening: the headlamp sweeps the map, the map rises into the massif, then the crane lands on the valley shot. */
    function openingTransition(): Promise<void> {
        const { camp: campShot, valley } = shots;
        const { x: cx, z: cz } = LANDMARKS.camp;
        const positions = new THREE.CatmullRomCurve3([
            v3(campShot.position),
            new THREE.Vector3(cx + 2.5, 3.4, cz + 6),
            new THREE.Vector3(cx + 10, 26, cz + 48),
            v3(valley.position),
        ]);
        const targets = new THREE.CatmullRomCurve3([
            v3(campShot.target),
            new THREE.Vector3(cx - 5, 0, cz - 20),
            new THREE.Vector3(-8, 12, -30),
            v3(valley.target),
        ]);
        const startHeadlamp = view.headlamp;
        const T_SWEEP = 1.4;
        const T_RISE = 4;
        return run(OPENING_SECONDS, (t) => {
            const lamp = phase(t, 0, 0.8);
            const rise = phase(t, T_SWEEP, T_RISE) * 0.999 + 0.001;
            const land = phase(t, T_RISE, OPENING_SECONDS);
            const u = t < T_SWEEP ? phase(t, 0, T_SWEEP) / 3 : t < T_RISE ? 1 / 3 + phase(t, T_SWEEP, T_RISE) / 3 : 2 / 3 + land / 3;
            positions.getPoint(u, view.position);
            targets.getPoint(u, view.target);
            // Early keys sit on the flat map: lift them with the ground as it rises.
            view.position.y += campGround * rise * (1 - u);
            view.rise = rise;
            view.headlamp = Math.max(startHeadlamp, lamp) * (1 - land);
            view.contourGlow = phase(t, T_SWEEP, T_RISE) * 0.9 * (1 - land) + valley.contourGlow * land;
            view.contourInk = campShot.contourInk + (valley.contourInk - campShot.contourInk) * land;
            view.light = mixLight(campShot.light, valley.light, land);
            view.look = campShot.look + (valley.look - campShot.look) * land;
        });
    }

    async function fadeCut(to: Shot): Promise<void> {
        canvas.style.transition = `opacity ${FADE_MS}ms ease`;
        canvas.style.opacity = "0";
        await new Promise((r) => setTimeout(r, FADE_MS));
        writeShot(to);
        canvas.style.opacity = "1";
        await new Promise((r) => setTimeout(r, FADE_MS));
    }

    // ── Loop ────────────────────────────────────────────────────────────────
    window.addEventListener("resize", onResize);
    function onResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
    }

    const onVisibility = () => {
        // Rendering pauses while the page is hidden (spec: Pause when hidden).
        renderer.setAnimationLoop(document.hidden || lost ? null : frame);
    };
    document.addEventListener("visibilitychange", onVisibility);

    const projected = new THREE.Vector3();
    function emitMarkers() {
        if (!options.onMarkers) return;
        const list = step ? undefined : markersByChapter[current];
        if (!list) return options.onMarkers([]);
        options.onMarkers(
            list.map((m, i) => {
                projected.copy(m.position).project(camera);
                return {
                    id: m.id,
                    lit: current === "trail" ? (campLit[i] ?? 0) > 0.5 : undefined,
                    x: (projected.x * 0.5 + 0.5) * window.innerWidth,
                    y: (1 - (projected.y * 0.5 + 0.5)) * window.innerHeight,
                    visible: projected.z < 1 && Math.abs(projected.x) < 0.95 && Math.abs(projected.y) < 0.9,
                };
            }),
        );
    }

    function frame(time: number) {
        if (step) {
            const t = (time - stepStart) / 1000;
            if (t >= stepSeconds) stepEnd?.();
            else step(t);
        }
        applyView();
        emitMarkers();
        if (post) {
            post.update(atmosphere.sunDirection, atmosphere.rays);
            post.pipeline.render();
        } else {
            renderer.render(scene, camera);
        }
    }

    writeShot({ ...shots.camp, headlamp: 0 });
    renderer.setAnimationLoop(frame);

    const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL2";
    const routeScene: RouteScene = {
        info: { backend, renderer: describeAdapter(canvas, backend) },
        audio,
        startAudio() {
            return audio.start(shots[current].audio, shots[current].music);
        },
        setLook(x, y) {
            if (reducedMotion()) {
                lookInput.set(0, 0);
                return;
            }
            lookInput.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1));
        },
        skip() {
            stepEnd?.();
        },
        setNightMode(on) {
            auroraTarget = on ? 1 : 0;
        },
        get nightMode() {
            return auroraTarget === 1;
        },
        setClimbProgress(progress) {
            climbProgress = THREE.MathUtils.clamp(progress, 0, 1);
            const at = climb.setProgress(climbProgress);
            if (current === "wall" && !step) climbCamera(at, view.position, view.target);
        },
        setTrailProgress(progress) {
            trailProgress = THREE.MathUtils.clamp(progress, 0, 1);
            lightCamps(trailProgress);
            if (current === "trail" && !step) view.light = mixLight(shots.trail.light, LIGHT.noon, trailProgress);
            return trailYear(trailProgress);
        },
        setShot(id, overrides = {}) {
            stepEnd?.();
            current = id;
            climb.group.visible = id === "wall";
            ropes.visible = id === "summit";
            climb.setProgress(0);
            writeShot({ ...shots[id], ...overrides });
        },
        transitionTo(change) {
            const to = shots[change.to];
            const from = current;
            current = change.to;
            if (audio.state !== "idle") {
                audio.setMix(to.audio, 2);
                audio.setMusic(to.music, change.from === "camp" && change.to === "valley" ? OPENING_SECONDS : 2);
            }
            climb.group.visible = change.to === "wall";
            ropes.visible = change.to === "summit";
            if (change.to === "wall") {
                climbProgress = 0;
                climb.setProgress(0);
            }
            if (change.to === "trail") {
                trailProgress = 0;
                lightCamps(0);
            }
            if (reducedMotion()) return fadeCut(to);
            if (from === "camp" && change.to === "valley") return openingTransition();
            return genericTransition(to);
        },
        dispose() {
            renderer.setAnimationLoop(null);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("visibilitychange", onVisibility);
            audio.dispose();
            renderer.dispose();
        },
        debug: {},
    };
    routeScene.debug = { scene: routeScene, river, forest, view, shots, atmosphere, camera, renderer, uniforms, writeShot, applyView };
    return routeScene;
}

function describeAdapter(canvas: HTMLCanvasElement, backend: "WebGPU" | "WebGL2"): string {
    if (backend === "WebGPU") return "native adapter";
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "unknown";
}
