import * as THREE from "three/webgpu";
import { SkyMesh } from "three/addons/objects/SkyMesh.js";
import { color, float, hash, instanceIndex, instancedBufferAttribute, sin, time, uniform } from "three/tsl";
import { rng } from "./terrain";

/** Everything the light of one shot needs. Colours are hex strings so shots stay plain data. */
export interface LightState {
    /** Sun (or moon at night) elevation and azimuth in degrees; azimuth 0 = +z (towards the viewer), 90 = +x. */
    sunElevation: number;
    sunAzimuth: number;
    /** Where the key light comes from: the sun direction or a fixed moon position. 0 = moon, 1 = sun. */
    keyFromSun: number;
    keyColor: string;
    keyIntensity: number;
    skyTint: string;
    groundTint: string;
    ambient: number;
    fogColor: string;
    fogDensity: number;
    stars: number;
    turbidity: number;
    rayleigh: number;
    mie: number;
    sunDisc: number;
    /** Strength of the post-processing sun rays (0..1). */
    rays: number;
    /** Tone-mapping exposure: bright midday needs less than night. */
    exposure: number;
}

const NUMBER_KEYS = ["sunElevation", "sunAzimuth", "keyFromSun", "keyIntensity", "ambient", "fogDensity", "stars", "turbidity", "rayleigh", "mie", "sunDisc", "rays", "exposure"] as const;
const COLOR_KEYS = ["keyColor", "skyTint", "groundTint", "fogColor"] as const;

const ca = new THREE.Color();
const cb = new THREE.Color();

/** Interpolates two light states. Colours mix in linear space; angles take the short way round. */
export function mixLight(a: LightState, b: LightState, t: number): LightState {
    const out = { ...a };
    for (const key of NUMBER_KEYS) out[key] = a[key] + (b[key] - a[key]) * t;
    let dAz = ((b.sunAzimuth - a.sunAzimuth + 540) % 360) - 180;
    out.sunAzimuth = a.sunAzimuth + dAz * t;
    for (const key of COLOR_KEYS) out[key] = `#${ca.set(a[key]).lerp(cb.set(b[key]), t).getHexString()}`;
    return out;
}

export interface Atmosphere {
    sky: SkyMesh;
    sun: THREE.DirectionalLight;
    /** Unit vector towards the sun. */
    sunDirection: THREE.Vector3;
    /** Current sun-ray strength for post-processing. */
    rays: number;
    apply(state: LightState): void;
}

const MOON_POSITION = new THREE.Vector3(40, 90, 60);

/** Sky, key light, ambient light, fog and stars, driven by a `LightState`. */
export function createAtmosphere(scene: THREE.Scene, renderer: THREE.WebGPURenderer): Atmosphere {
    const sky = new SkyMesh();
    sky.scale.setScalar(450000);
    sky.cloudCoverage.value = 0;
    // A tight sun halo: the default spreads a glare over half the sky.
    sky.mieDirectionalG.value = 0.95;
    scene.add(sky);

    // Stars on a far dome. Sprites, not point primitives: WebGPU only draws 1 px points.
    const starOpacity = uniform(1);
    const random = rng(99);
    const starPositions: number[] = [];
    for (let i = 0; i < 1400; i++) {
        const theta = random() * Math.PI * 2;
        const y = 0.04 + random() * 0.96;
        const r = Math.sqrt(1 - y * y);
        starPositions.push(Math.cos(theta) * r * 900, y * 900, Math.sin(theta) * r * 900);
    }
    const starMaterial = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
    starMaterial.positionNode = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(starPositions), 3));
    const seed = hash(instanceIndex);
    starMaterial.sizeNode = float(1.2).add(seed.mul(2.2));
    const twinkle = float(0.75).add(sin(time.mul(seed.mul(3).add(1)).add(seed.mul(40))).mul(0.25));
    starMaterial.colorNode = color("#dfe8ff").mul(1.5);
    starMaterial.opacityNode = starOpacity.mul(twinkle).mul(seed.mul(0.6).add(0.4));
    const stars = new THREE.Sprite(starMaterial);
    stars.count = starPositions.length / 3;
    stars.frustumCulled = false;
    scene.add(stars);

    const sun = new THREE.DirectionalLight();
    scene.add(sun, sun.target);
    const hemisphere = new THREE.HemisphereLight();
    scene.add(hemisphere);
    const fog = new THREE.FogExp2("#141a2b", 0.006);
    scene.fog = fog;

    const sunPosition = new THREE.Vector3();

    const atmosphere: Atmosphere = {
        sky,
        sun,
        sunDirection: new THREE.Vector3(),
        rays: 0,
        apply(state) {
            const elevation = THREE.MathUtils.degToRad(state.sunElevation);
            const azimuth = THREE.MathUtils.degToRad(state.sunAzimuth);
            atmosphere.sunDirection.setFromSphericalCoords(1, Math.PI / 2 - elevation, azimuth);
            sky.sunPosition.value.copy(atmosphere.sunDirection);
            sky.showSunDisc.value = state.sunDisc;
            sky.turbidity.value = state.turbidity;
            sky.rayleigh.value = state.rayleigh;
            sky.mieCoefficient.value = state.mie;

            sunPosition.copy(atmosphere.sunDirection).multiplyScalar(150);
            sun.position.copy(MOON_POSITION).lerp(sunPosition, state.keyFromSun);
            sun.color.set(state.keyColor);
            // Dip the key light while it swings from the moon to the sun, so the handover never pops.
            sun.intensity = state.keyIntensity * (1 - 0.55 * (1 - Math.abs(2 * state.keyFromSun - 1)));
            hemisphere.color.set(state.skyTint);
            hemisphere.groundColor.set(state.groundTint);
            hemisphere.intensity = state.ambient;
            fog.color.set(state.fogColor);
            fog.density = state.fogDensity;
            starOpacity.value = state.stars;
            atmosphere.rays = state.rays;
            renderer.toneMappingExposure = state.exposure;
        },
    };
    return atmosphere;
}
