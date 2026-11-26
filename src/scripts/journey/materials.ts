import * as THREE from "three/webgpu";
import {
    attribute,
    color,
    cos,
    distance,
    dot,
    float,
    fract,
    fwidth,
    max,
    min,
    mix,
    normalize,
    normalWorld,
    positionLocal,
    positionWorld,
    smoothstep,
    uniform,
    vec3,
} from "three/tsl";
import { PALETTE } from "./palette";

const floatUniform = (value: number) => uniform(value);
const vec3Uniform = () => uniform(new THREE.Vector3());
type FloatUniform = ReturnType<typeof floatUniform>;
type Vec3Uniform = ReturnType<typeof vec3Uniform>;

export interface TerrainUniforms {
    /** 0 = no contour glow, 1 = full neon map lines everywhere. */
    contourGlow: FloatUniform;
    /** 0 = no ink lines, 1 = strong printed-map lines. */
    contourInk: FloatUniform;
    /** Relief scale: 0 = flat topographic map, 1 = full mountain. */
    rise: FloatUniform;
    /** Headlamp: world position, unit direction and on/off fade (0..1). */
    headlampPosition: Vec3Uniform;
    headlampDirection: Vec3Uniform;
    headlamp: FloatUniform;
}

/** Contour line mask for a given spacing, anti-aliased with screen-space derivatives. */
function contourLine(height: THREE.Node<"float">, spacing: number, width: number) {
    const s = height.div(spacing);
    const f = fract(s);
    const d = min(f, f.oneMinus());
    const w = fwidth(s).mul(width);
    return float(1).sub(smoothstep(w.mul(0.5), w.mul(1.5), d));
}

/**
 * Painted topographic terrain: height bands, slope rock, snow caps and contour lines.
 * Bands and contours read the original `elevation` attribute, so they stay correct
 * while the relief is flattened into a map (`rise` < 1).
 */
export function createTerrainMaterial(): { material: THREE.MeshStandardNodeMaterial; uniforms: TerrainUniforms } {
    const uniforms: TerrainUniforms = {
        contourGlow: floatUniform(0),
        contourInk: floatUniform(0.3),
        rise: floatUniform(1),
        headlampPosition: vec3Uniform(),
        headlampDirection: vec3Uniform(),
        headlamp: floatUniform(0),
    };

    const h = attribute<"float">("elevation", "float");
    const slope = float(1).sub(normalWorld.y);

    let base = mix(color(PALETTE.meadow), color(PALETTE.pine), smoothstep(3, 8, h));
    // Above the tree line the pines thin into alpine grass.
    base = mix(base, color(PALETTE.meadow).mul(0.85), smoothstep(26, 34, h));
    const rock = max(smoothstep(0.32, 0.55, slope), smoothstep(30, 40, h).mul(smoothstep(0.15, 0.3, slope)));
    base = mix(base, color(PALETTE.granite), rock);
    base = mix(base, color(PALETTE.snow), smoothstep(42, 48, h).mul(smoothstep(0.5, 0.2, slope)));

    const lines = max(contourLine(h, 1, 1).mul(0.45), contourLine(h, 5, 1.6));

    // Headlamp cone: an ~18° beam with a soft edge and distance falloff.
    const toPoint = normalize(positionWorld.sub(uniforms.headlampPosition));
    const cone = smoothstep(cos(float(0.32)), cos(float(0.2)), dot(toPoint, uniforms.headlampDirection));
    const reach = smoothstep(90, 15, distance(positionWorld, uniforms.headlampPosition));
    const beam = cone.mul(reach).mul(uniforms.headlamp);

    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    material.positionNode = vec3(positionLocal.x, positionLocal.y.mul(uniforms.rise), positionLocal.z);
    material.colorNode = mix(base, color(PALETTE.ink), lines.mul(uniforms.contourInk));
    material.emissiveNode = color(PALETTE.headlampCyan)
        .mul(lines)
        .mul(max(beam.mul(1.6), uniforms.contourGlow))
        // The beam also lights the ground a little, so the map is readable inside it.
        .add(color("#cfe9ff").mul(beam).mul(0.08));
    return { material, uniforms };
}

export function createGraniteMaterial(): THREE.MeshStandardNodeMaterial {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, flatShading: true });
    // Lichen-darkened bases, pale weathered tops.
    material.colorNode = mix(color(PALETTE.granite).mul(0.55), color(PALETTE.granite), smoothstep(-0.3, 0.6, normalWorld.y));
    return material;
}
