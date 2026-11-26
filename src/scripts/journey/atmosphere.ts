import * as THREE from "three/webgpu";
import { SkyMesh } from "three/addons/objects/SkyMesh.js";
import { abs, atan, color, dot, exp, float, hash, instanceIndex, instancedBufferAttribute, length, mix, mx_fractal_noise_float, normalize, positionLocal, sin, smoothstep, time, uniform, uv, vec3 } from "three/tsl";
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
    // Real stars have colour: blue-white, white, yellow and a few red giants.
    const tint = hash(instanceIndex.add(7));
    starMaterial.colorNode = mix(mix(color("#a9c4ff"), color("#ffffff"), smoothstep(0, 0.45, tint)), mix(color("#ffe6a8"), color("#ff9b7a"), smoothstep(0.85, 1, tint)), smoothstep(0.55, 0.8, tint)).mul(1.6);
    starMaterial.opacityNode = starOpacity.mul(twinkle).mul(seed.mul(0.6).add(0.4));
    const stars = new THREE.Sprite(starMaterial);
    stars.count = starPositions.length / 3;
    stars.frustumCulled = false;
    scene.add(stars);

    // The Milky Way: a band of dust and glow across the sky, with pink and violet nebulae.
    const skyMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const dir = normalize(positionLocal);
    // The band rises from the horizon in front of the night camp, so it is in the opening shot.
    const bandNormal = vec3(0.707, -0.179, -0.684).normalize();
    const across = dot(dir, bandNormal);
    const band = exp(across.mul(across).mul(-28));
    const clouds = mx_fractal_noise_float(dir.mul(6), 5, 2, 0.55).mul(0.5).add(0.5);
    const dust = smoothstep(0.45, 0.75, mx_fractal_noise_float(dir.mul(11).add(3), 4, 2, 0.5).mul(0.5).add(0.5));
    const nebula = smoothstep(0.55, 0.85, mx_fractal_noise_float(dir.mul(3).add(9), 3, 2, 0.5).mul(0.5).add(0.5));
    const glow = band.mul(clouds).mul(dust.mul(0.7).oneMinus());
    const bandColor = mix(color("#3c4f9a"), color("#d9c7ff"), smoothstep(0.3, 0.9, clouds.mul(band)));
    const nebulaColor = mix(color("#ff4fa3"), color("#7a4dff"), clouds);
    // Fade towards the horizon, where the haze hides the faint sky.
    const aboveHorizon = smoothstep(0.0, 0.12, dir.y);
    skyMaterial.colorNode = bandColor.mul(glow.mul(0.55)).add(nebulaColor.mul(nebula.mul(band.mul(0.6).add(0.15)).mul(0.35)));
    skyMaterial.opacityNode = starOpacity.mul(aboveHorizon);
    const milkyWay = new THREE.Mesh(new THREE.SphereGeometry(860, 48, 24), skyMaterial);
    milkyWay.frustumCulled = false;
    milkyWay.renderOrder = -1;
    scene.add(milkyWay);

    // A few distant galaxies: tilted spirals glowing in their own colours.
    const galaxyOpacity = starOpacity;
    [
        { at: [-420, 520, -480], size: 90, tilt: 0.6, core: "#fff0d0", arms: "#8fb4ff" },
        { at: [520, 380, -360], size: 60, tilt: -0.9, core: "#ffe0f0", arms: "#ff7ac0" },
        { at: [-358, 281, -638], size: 70, tilt: 1.4, core: "#fffbe8", arms: "#b89bff" },
    ].forEach(({ at, size, tilt, core, arms }) => {
        const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
        const p = uv().sub(0.5).mul(2);
        // Squash into an ellipse, as a disc seen at an angle.
        const c = Math.cos(tilt);
        const sn = Math.sin(tilt);
        const x = p.x.mul(c).sub(p.y.mul(sn));
        const y = p.x.mul(sn).add(p.y.mul(c)).mul(2.6);
        const r = length(vec3(x, y, 0));
        const angle = atan(y, x);
        const spiral = sin(angle.mul(2).sub(r.mul(9))).mul(0.5).add(0.5);
        const disc = exp(r.mul(r).mul(-5));
        const nucleus = exp(r.mul(r).mul(-60));
        m.colorNode = color(arms).mul(disc.mul(spiral.mul(0.8).add(0.2))).add(color(core).mul(nucleus.mul(1.6)));
        m.opacityNode = galaxyOpacity.mul(abs(disc.add(nucleus)).min(1));
        const sprite = new THREE.Sprite(m);
        sprite.position.set(at[0], at[1], at[2]);
        sprite.scale.setScalar(size);
        scene.add(sprite);
    });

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
