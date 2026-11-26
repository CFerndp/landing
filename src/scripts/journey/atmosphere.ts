import * as THREE from "three/webgpu";
import { SkyMesh } from "three/addons/objects/SkyMesh.js";
import { color, float, hash, instanceIndex, instancedBufferAttribute, sin, time, uniform } from "three/tsl";
import { PALETTE } from "./palette";
import { rng } from "./terrain";
import type { TerrainUniforms } from "./materials";

const lerp = THREE.MathUtils.lerp;

export interface Atmosphere {
    sky: SkyMesh;
    sun: THREE.DirectionalLight;
    hemisphere: THREE.HemisphereLight;
    /** Unit vector towards the sun (or moon at night). */
    sunDirection: THREE.Vector3;
    /** 0..1 strength of the dawn sun rays in post-processing. */
    rays: number;
    /** Applies a time of day: 0 = deep night, 1 = first light. */
    setTimeOfDay(t: number): void;
}

/** Sky, sun or moon light, ambient light and fog, all driven by one time-of-day value. */
export function createAtmosphere(scene: THREE.Scene, terrain: TerrainUniforms): Atmosphere {
    const sky = new SkyMesh();
    sky.scale.setScalar(450000);
    sky.cloudCoverage.value = 0;
    scene.add(sky);

    // Stars on a far dome, fading out at dawn.
    const starOpacity = uniform(1);
    const random = rng(99);
    const starPositions: number[] = [];
    for (let i = 0; i < 1400; i++) {
        const theta = random() * Math.PI * 2;
        const y = 0.04 + random() * 0.96;
        const r = Math.sqrt(1 - y * y);
        starPositions.push(Math.cos(theta) * r * 900, y * 900, Math.sin(theta) * r * 900);
    }
    // Sprites, not point primitives: WebGPU only draws 1 px points.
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
    scene.add(sun);
    scene.add(sun.target);
    const hemisphere = new THREE.HemisphereLight();
    scene.add(hemisphere);

    const fog = new THREE.FogExp2(PALETTE.nightSlate, 0.006);
    scene.fog = fog;

    const nightFog = new THREE.Color(PALETTE.nightSlate);
    const dawnFog = new THREE.Color("#c9a8b8");
    const moonColor = new THREE.Color("#7f9cff");
    const dawnColor = new THREE.Color(PALETTE.dawnGold);
    const nightSkyTint = new THREE.Color("#1c2a4a");
    const dawnSkyTint = new THREE.Color(PALETTE.alpenglow);
    const nightGround = new THREE.Color(PALETTE.nightSlate);
    const dawnGround = new THREE.Color(PALETTE.pine);

    const moonPosition = new THREE.Vector3(40, 90, 60);
    const sunPosition = new THREE.Vector3();

    const atmosphere: Atmosphere = {
        sky,
        sun,
        hemisphere,
        sunDirection: new THREE.Vector3(),
        rays: 0,
        setTimeOfDay(t: number) {
            const k = THREE.MathUtils.clamp(t, 0, 1);
            // Sun from well below the horizon to just above it, rising to the right of the viewer so first light rakes across the face of El Yelmo.
            const elevation = THREE.MathUtils.degToRad(lerp(-14, 4, k));
            const azimuth = THREE.MathUtils.degToRad(lerp(62, 50, k));
            atmosphere.sunDirection.setFromSphericalCoords(1, Math.PI / 2 - elevation, azimuth);
            sky.sunPosition.value.copy(atmosphere.sunDirection);
            sky.showSunDisc.value = k > 0.6 ? 1 : 0;
            sky.turbidity.value = lerp(1, 6, k);
            sky.rayleigh.value = lerp(0.3, 2.2, k);
            sky.mieCoefficient.value = lerp(0.002, 0.008, k);

            // At night the key light is a cold moon high in the south; at dawn, the low golden sun.
            // Hand the key light over from the moon to the sun without a jump: blend positions
            // and dip the intensity while the light swings across.
            const handover = smooth(0.25, 0.75, k);
            sun.position.copy(moonPosition).lerp(sunPosition.copy(atmosphere.sunDirection).multiplyScalar(150), handover);
            sun.color.copy(moonColor).lerp(dawnColor, smooth(0.35, 0.8, k));
            sun.intensity = lerp(0.9, 2.6, smooth(0.3, 1, k)) * (1 - 0.55 * (1 - Math.abs(2 * handover - 1)));
            hemisphere.color.copy(nightSkyTint).lerp(dawnSkyTint, k);
            hemisphere.groundColor.copy(nightGround).lerp(dawnGround, k);
            hemisphere.intensity = lerp(0.6, 0.9, k);

            fog.color.copy(nightFog).lerp(dawnFog, smooth(0.4, 1, k));
            fog.density = lerp(0.006, 0.0045, k);
            terrain.contourInk.value = lerp(0.15, 0.3, k);
            atmosphere.rays = smooth(0.6, 1, k);
            starOpacity.value = 1 - smooth(0.2, 0.6, k);
        },
    };
    return atmosphere;
}

function smooth(e0: number, e1: number, x: number): number {
    const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}
