import * as THREE from "three/webgpu";
import { convertToTexture, int, distance, float, pass, screenUV, smoothstep, uniform, vec2, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { film } from "three/addons/tsl/display/FilmNode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { radialBlur } from "three/addons/tsl/display/radialBlur.js";

/** Resolution scale of the sun-ray passes, relative to the drawing buffer. */
const RAYS_SCALE = 0.25;

export interface PostOptions {
    bloom: boolean;
    rays: boolean;
}

export interface Post {
    pipeline: THREE.RenderPipeline;
    /** Call every frame before rendering, with the current sun direction and rays strength (0..1). */
    update(sunDirection: THREE.Vector3, rays: number): void;
}

/**
 * Render pipeline: scene → screen-space sun rays (radial blur of the unoccluded sky around the sun)
 * → bloom (sun and neon accents) → FXAA → light film grain.
 */
export function createPost(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, options: PostOptions): Post {
    const scenePass = pass(scene, camera);
    const colorNode = scenePass.getTextureNode("output");
    const depthNode = scenePass.getTextureNode("depth");

    const sunUV = uniform(new THREE.Vector2(0.5, 0.5));
    const raysStrength = uniform(0);

    type Vec4 = ReturnType<typeof vec4>;
    const finish = (node: Vec4): Vec4 => {
        let out = node;
        if (options.bloom) out = vec4(out.rgb.add(bloom(out, 0.35, 0.2, 2.2).rgb), 1);
        return film(fxaa(out), float(0.12)) as unknown as Vec4;
    };

    const plain = finish(colorNode as unknown as Vec4);
    let withRays: Vec4 | null = null;
    if (options.rays) {
        const isSky = smoothstep(0.9995, 1, depthNode.r);
        const glow = smoothstep(0.22, 0, distance(screenUV, sunUV));
        // Sun rays run at a quarter of the screen resolution: they are soft by nature,
        // and full-resolution rays cost ~50 ms a frame on integrated GPUs at HiDPI.
        const lowRes = { resolutionScale: RAYS_SCALE };
        const occlusion = convertToTexture(vec4(colorNode.rgb.min(1).mul(isSky).mul(glow), 1), null, null, lowRes);
        const rays = convertToTexture(
            radialBlur(occlusion, { center: sunUV, weight: float(0.9), decay: float(0.94), count: int(32), exposure: float(0.12) }),
            null,
            null,
            lowRes,
        );
        withRays = finish(vec4(colorNode.rgb.add((rays as unknown as Vec4).rgb.mul(raysStrength)), 1));
    }

    // The sun-ray graph is costly, so it only runs while the sun is in frame and the rays are on.
    const pipeline = new THREE.RenderPipeline(renderer, plain);
    const projected = new THREE.Vector3();
    let raysActive = false;

    return {
        pipeline,
        update(sunDirection, rays) {
            projected.copy(sunDirection).multiplyScalar(1000).add(camera.position).project(camera);
            const visible = projected.z < 1 && Math.abs(projected.x) < 1.6 && Math.abs(projected.y) < 1.6;
            sunUV.value.set(projected.x * 0.5 + 0.5, 1 - (projected.y * 0.5 + 0.5));
            raysStrength.value = visible ? rays : 0;
            const wantRays = withRays !== null && raysStrength.value > 0.01;
            if (wantRays !== raysActive) {
                raysActive = wantRays;
                pipeline.outputNode = wantRays ? (withRays as Vec4) : plain;
                pipeline.needsUpdate = true;
            }
        },
    };
}
