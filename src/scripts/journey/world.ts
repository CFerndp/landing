import * as THREE from "three/webgpu";
import { scatterBoulders, WORLD_HALF, rng, type Terrain } from "./terrain";

/** Builds the terrain mesh from `heightAt`. Material is set by the caller. */
export function buildTerrainGeometry(terrain: Terrain, segments: number): THREE.BufferGeometry {
    const geometry = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const elevation = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
        elevation[i] = terrain.heightAt(position.getX(i), position.getZ(i));
        position.setY(i, elevation[i]);
    }
    geometry.computeVertexNormals();
    // The true height, kept for the map bands and contours while the relief is flattened.
    geometry.setAttribute("elevation", new THREE.BufferAttribute(elevation, 1));
    return geometry;
}

/** A lumpy granite boulder: an icosphere with seeded, low-frequency displacement. */
function boulderGeometry(seed: number): THREE.BufferGeometry {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const random = rng(seed);
    const bumps = Array.from({ length: 5 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).normalize();
        let r = 1;
        for (const b of bumps) r += 0.18 * Math.max(0, v.dot(b)) ** 3;
        // Flattened base and slightly squashed: weathered granite, not spheres.
        position.setXYZ(i, v.x * r * 1.1, Math.max(v.y * r * 0.75, -0.35), v.z * r);
    }
    geometry.computeVertexNormals();
    return geometry;
}

export interface BoulderField {
    mesh: THREE.InstancedMesh;
    /** Scales the boulders with the relief: 0 = hidden in the flat map, 1 = full size on the terrain. */
    setRise(rise: number): void;
}

export function buildBoulders(terrain: Terrain, count: number, material: THREE.Material, keepClear?: (x: number, z: number) => boolean): BoulderField {
    const boulders = scatterBoulders(terrain, count).filter((b) => !keepClear?.(b.x, b.z));
    const mesh = new THREE.InstancedMesh(boulderGeometry(terrain.seed), material, boulders.length);
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let current = -1;

    function setRise(rise: number) {
        if (rise === current) return;
        current = rise;
        // Boulders grow out of the rock once the relief is mostly up.
        const grow = THREE.MathUtils.smoothstep(rise, 0.55, 1);
        boulders.forEach((b, i) => {
            q.setFromAxisAngle(up, b.rotation);
            s.setScalar(Math.max(1e-4, b.scale * grow));
            p.set(b.x, (b.y - b.scale * 0.35) * rise + b.scale * 0.35 * grow, b.z);
            mesh.setMatrixAt(i, matrix.compose(p, q, s));
        });
        mesh.instanceMatrix.needsUpdate = true;
    }

    setRise(1);
    return { mesh, setRise };
}
