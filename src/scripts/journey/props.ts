import * as THREE from "three/webgpu";
import { attribute, color, float, mix, mx_fractal_noise_float, mx_noise_float, normalWorld, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec2, vec3 } from "three/tsl";
import { LANDMARKS, rng, smoothstep as smooth, type Terrain } from "./terrain";
import { PALETTE } from "./palette";

/**
 * Chapter props: the valley forest and river, the stone cairns that mark the early entries,
 * and the trail camps that light up by year. Each prop follows the terrain's `rise`.
 */

import type { TerrainUniforms } from "./materials";

type FloatUniform = TerrainUniforms["rise"];

/** Instanced props grow out of the ground as the relief rises, like the boulders. */
function riseMatrices(mesh: THREE.InstancedMesh, items: { x: number; y: number; z: number; s: number; r: number }[]) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let last = -1;
    return (rise: number) => {
        if (rise === last) return;
        last = rise;
        const grow = THREE.MathUtils.smoothstep(rise, 0.6, 1);
        items.forEach((it, i) => {
            q.setFromAxisAngle(up, it.r);
            scale.setScalar(Math.max(1e-4, it.s * grow));
            p.set(it.x, it.y * rise, it.z);
            mesh.setMatrixAt(i, m.compose(p, q, scale));
        });
        mesh.instanceMatrix.needsUpdate = true;
    };
}

// ── Forest ───────────────────────────────────────────────────────────────────

export function buildForest(terrain: Terrain, count: number, keepClear?: (x: number, z: number) => boolean) {
    const random = rng(terrain.seed * 7 + 3);
    const items: { x: number; y: number; z: number; s: number; r: number }[] = [];
    const { camp, yelmo } = LANDMARKS;
    let attempts = 0;
    while (items.length < count && attempts < count * 30) {
        attempts++;
        const x = (random() * 2 - 1) * 110;
        const z = -30 + random() * 140;
        const h = terrain.heightAt(x, z);
        const slope = Math.abs(terrain.heightAt(x + 1, z) - h) + Math.abs(terrain.heightAt(x, z + 1) - h);
        // Pines on the lower slopes, thinning out with height, never on steep rock or in the clearings.
        if (h < 2.2 || h > 22 || slope > 0.9) continue;
        if (random() > smooth(22, 8, h)) continue;
        if (Math.hypot(x - camp.x, z - camp.z) < 12) continue;
        if (Math.hypot(x - yelmo.x, (z - yelmo.z) / 0.8) < yelmo.radius * 1.1) continue;
        if (keepClear?.(x, z)) continue;
        const s = 0.7 + random() * 0.9;
        items.push({ x, y: h + s * 1.3, z, s, r: random() * Math.PI * 2 });
    }
    const geometry = new THREE.ConeGeometry(0.9, 3.2, 6, 1);
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 1, flatShading: true });
    // Darker at the base, lighter tips catching the sky.
    material.colorNode = mix(color(PALETTE.pine).mul(0.55), color(PALETTE.pine).mul(1.15), smoothstep(-1.6, 1.6, positionLocal.y));
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const setRise = riseMatrices(mesh, items);
    setRise(1);
    return { mesh, setRise };
}

// ── River ────────────────────────────────────────────────────────────────────

/** Points along the valley floor, from the east into the west, past the camp. */
export function riverPath(terrain: Terrain): THREE.CatmullRomCurve3 {
    const pts: [number, number][] = [
        [115, 70], [80, 64], [50, 58], [26, 56], [10, 58], [-8, 50], [-30, 44], [-55, 46], [-85, 40], [-115, 36],
    ];
    return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, terrain.heightAt(x, z), z)));
}

export function buildRiver(terrain: Terrain, rise: FloatUniform) {
    const curve = riverPath(terrain);
    const segments = 240;
    const width = 3.2;
    const positions: number[] = [];
    const elevations: number[] = [];
    const across: number[] = [];
    const indices: number[] = [];
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = curve.getPointAt(t);
        curve.getTangentAt(t, tangent);
        side.crossVectors(tangent, up).normalize();
        for (const k of [-1, 1]) {
            const x = p.x + side.x * width * k;
            const z = p.z + side.z * width * k;
            // Sit above the highest nearby ground: the render mesh is coarser than `heightAt`,
            // so a little clearance keeps the water from sinking under it.
            const y = Math.max(terrain.heightAt(x, z), p.y) + 0.45;
            positions.push(x, y, z);
            elevations.push(y);
            across.push(k);
        }
        if (i < segments) {
            const a = i * 2;
            indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("across", new THREE.Float32BufferAttribute(across, 1));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.3, transparent: true });
    material.positionNode = vec3(positionLocal.x, positionLocal.y.mul(rise), positionLocal.z);
    const edge = attribute<"float">("across", "float").abs();
    const ripples = sin(positionLocal.x.mul(0.9).add(positionLocal.z.mul(0.6)).add(time.mul(1.6))).mul(0.5).add(0.5);
    material.colorNode = mix(color("#1f3b57"), color("#6f9bc4"), ripples.mul(0.35));
    material.emissiveNode = color(PALETTE.headlampCyan).mul(ripples.mul(0.04));
    material.opacityNode = float(0.92).sub(smoothstep(0.7, 1, edge).mul(0.6));
    const mesh = new THREE.Mesh(geometry, material);
    return { mesh, curve };
}

// ── Cairns and trail camps ───────────────────────────────────────────────────

export interface Marker {
    id: string;
    position: THREE.Vector3;
}

/** Cairns for the valley entries: a short stack of stones, each beside the river or the meadow. */
export function buildCairns(terrain: Terrain, ids: string[]) {
    const spots: [number, number][] = [[-3, 30], [-11, 36], [9, 30], [-17, 26], [3, 38], [-6, 24]];
    const random = rng(terrain.seed + 77);
    const stones: { x: number; y: number; z: number; s: number; r: number }[] = [];
    const markers: Marker[] = [];
    ids.forEach((id, i) => {
        const [x, z] = spots[i % spots.length];
        const ground = terrain.heightAt(x, z);
        let y = ground;
        for (let k = 0; k < 4; k++) {
            const s = 0.55 - k * 0.1;
            y += s * 0.8;
            stones.push({ x: x + (random() - 0.5) * 0.15, y, z: z + (random() - 0.5) * 0.15, s, r: random() * 6 });
            y += s * 0.55;
        }
        markers.push({ id, position: new THREE.Vector3(x, y + 0.6, z) });
    });
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    geometry.scale(1.15, 0.6, 1);
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, flatShading: true });
    material.colorNode = color(PALETTE.granite).mul(0.9);
    // A faint neon rim so the cairns read as markers at blue hour.
    material.emissiveNode = color(PALETTE.headlampCyan).mul(smoothstep(0.2, -0.6, normalWorld.y).mul(0.12));
    const mesh = new THREE.InstancedMesh(geometry, material, stones.length);
    const setRise = riseMatrices(mesh, stones);
    setRise(1);
    return { mesh, markers, setRise };
}

/** Trail camps: one small tent per entry along the way up, lit when the sun reaches its year. */
export function buildTrailCamps(terrain: Terrain, ids: string[]) {
    const route = new THREE.CatmullRomCurve3(
        [[20, -5], [15, -10], [17, -15], [24, -18], [32, -22], [42, -24]].map(([x, z]) => new THREE.Vector3(x, terrain.heightAt(x, z), z)),
    );
    const markers: Marker[] = [];
    const items: { x: number; y: number; z: number; s: number; r: number }[] = [];
    ids.forEach((id, i) => {
        const p = route.getPointAt((i + 0.5) / ids.length);
        const y = terrain.heightAt(p.x, p.z);
        items.push({ x: p.x, y: y + 0.45, z: p.z, s: 0.9, r: i * 1.3 });
        markers.push({ id, position: new THREE.Vector3(p.x, y + 2.2, p.z) });
    });
    const geometry = new THREE.ConeGeometry(0.8, 1, 3, 1);
    const lit = new THREE.InstancedBufferAttribute(new Float32Array(ids.length), 1);
    geometry.setAttribute("lit", lit);
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, flatShading: true });
    const glow = attribute<"float">("lit", "float");
    material.colorNode = mix(color("#5a4a3c"), color("#c96f3b"), glow);
    material.emissiveNode = color("#ff9a4d").mul(glow.mul(float(1.1).add(sin(time.mul(6)).mul(0.08))));
    const mesh = new THREE.InstancedMesh(geometry, material, ids.length);
    const setRise = riseMatrices(mesh, items);
    setRise(1);
    return {
        mesh,
        markers,
        setRise,
        /** Lights camps by index: `on[i]` from 0 (dark) to 1 (lit). */
        setLit(on: number[]) {
            on.forEach((v, i) => (lit.array[i] = v));
            lit.needsUpdate = true;
        },
    };
}

// ── Wall climber ─────────────────────────────────────────────────────────────

/** A climbing line up the face of El Yelmo that looks at `from`, with a glowing climber and its rope. */
export function buildClimb(terrain: Terrain, from: THREE.Vector3) {
    const { x: cx, z: cz, radius } = LANDMARKS.yelmo;
    const dir = new THREE.Vector2(from.x - cx, from.z - cz).normalize();
    const top = terrain.heightAt(cx, cz) - 0.5;
    const points: THREE.Vector3[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
        // Start above the boulders at the foot, so the climber is never hidden among them.
        const target = 3.5 + (top - 3.5) * (i / steps);
        // Walk in from outside the dome until the ground reaches the wanted height, then sit just off the rock.
        let r = radius * 1.4;
        while (r > 0 && terrain.heightAt(cx + dir.x * r, cz + dir.y * r) < target) r -= 0.05;
        const wobble = Math.sin(i * 0.7) * 0.6;
        // Stand a little off the rock at the height found: on a near-vertical face the ground
        // just outside is much lower, so it must not set the climber's height.
        const px = cx + dir.x * (r + 0.9) - dir.y * wobble;
        const pz = cz + dir.y * (r + 0.9) + dir.x * wobble;
        points.push(new THREE.Vector3(px, target + 0.3, pz));
    }
    const path = new THREE.CatmullRomCurve3(points);

    const climberMaterial = new THREE.MeshBasicNodeMaterial();
    climberMaterial.colorNode = color(PALETTE.routePink).mul(3);
    const climber = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), climberMaterial);
    const light = new THREE.PointLight(PALETTE.routePink, 6, 12, 1.4);
    climber.add(light);

    const ropePoints = path.getSpacedPoints(160);
    const rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ropePoints), new THREE.LineBasicNodeMaterial({ color: PALETTE.routePink }));
    rope.geometry.setDrawRange(0, 0);
    const group = new THREE.Group();
    group.add(climber, rope);

    return {
        group,
        /** 0 = at the foot of the wall, 1 = on top. Returns the climber's position. */
        setProgress(p: number) {
            const t = THREE.MathUtils.clamp(p, 0, 1);
            path.getPointAt(t, climber.position);
            rope.geometry.setDrawRange(0, Math.max(2, Math.round(t * ropePoints.length)));
            return climber.position;
        },
    };
}

// ── Summit: sea of clouds and the two ropes ─────────────────────────────────

/** A sea of clouds below the summit, lit pink and gold by the sunrise. `amount` fades it in. */
export function buildCloudSea(height: number) {
    const amount = uniform(0);
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const p = positionWorld.xz.mul(0.018).add(vec2(time.mul(0.004), time.mul(0.002)));
    const n = mx_fractal_noise_float(vec3(p.x, p.y, time.mul(0.01)), 4, 2, 0.5).mul(0.5).add(0.5);
    const tops = smoothstep(0.35, 0.75, n);
    material.colorNode = mix(color("#7d6f93"), mix(color(PALETTE.alpenglow), color(PALETTE.dawnGold), tops.mul(0.6)), tops);
    // Thin out towards the far edge so the sea meets the sky softly.
    const fade = smoothstep(560, 260, positionWorld.xz.length());
    material.opacityNode = smoothstep(0.25, 0.55, n).mul(0.95).mul(fade).mul(amount);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = height;
    mesh.renderOrder = 1;
    return { mesh, amount };
}

/** The main route (cyan) and the parallel path of ongoing work (pink) climbing the last ridge side by side. */
export function buildSummitRopes(terrain: Terrain, toward: THREE.Vector2) {
    const { x: sx, z: sz } = LANDMARKS.penalara;
    const dir = toward.clone().sub(new THREE.Vector2(sx, sz)).normalize();
    const side = new THREE.Vector2(-dir.y, dir.x);
    const make = (offset: number, tint: string) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 30; i++) {
            const d = 40 * (1 - i / 30);
            const wobble = Math.sin(i * 0.5 + offset) * 1.2;
            const x = sx + dir.x * d + side.x * (offset + wobble * (d / 40));
            const z = sz + dir.y * d + side.y * (offset + wobble * (d / 40));
            pts.push(new THREE.Vector3(x, terrain.heightAt(x, z) + 0.35, z));
        }
        const material = new THREE.MeshBasicNodeMaterial({ fog: false });
        material.colorNode = color(tint).mul(2.2);
        return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.16, 6, false), material);
    };
    const group = new THREE.Group();
    group.add(make(-1.4, PALETTE.headlampCyan), make(1.4, PALETTE.routePink));
    return group;
}

// ── Konami night: aurora ─────────────────────────────────────────────────────

/** Aurora curtains high over the massif; `amount` fades them in. */
export function buildAurora() {
    const amount = uniform(0);
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const u = uv();
    const bands = mx_noise_float(vec3(u.x.mul(7), time.mul(0.08), 0)).mul(0.5).add(0.5);
    const rays = mx_noise_float(vec3(u.x.mul(60), time.mul(0.3), 3)).mul(0.5).add(0.5);
    const curtain = smoothstep(0.45, 0.8, bands).mul(rays.mul(0.6).add(0.4));
    // Bright green at the lower hem, fading through pink into the sky.
    const hem = smoothstep(0, 0.15, u.y).mul(smoothstep(1, 0.35, u.y)).mul(smoothstep(0, 0.2, u.x)).mul(smoothstep(1, 0.8, u.x));
    material.colorNode = mix(color("#46ffb0"), color(PALETTE.routePink), smoothstep(0.3, 0.9, u.y)).mul(1.4);
    material.opacityNode = curtain.mul(hem).mul(amount).mul(0.85);
    const group = new THREE.Group();
    // Curtains on a ring around the massif, so every shot has some aurora in view.
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const geometry = new THREE.PlaneGeometry(300, 80, 48, 1);
        // Bend the curtain into a gentle arc.
        const pos = geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin((pos.getX(k) / 300) * Math.PI) * 35);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(Math.sin(angle) * 280, 95, Math.cos(angle) * 280);
        mesh.lookAt(0, 95, 0);
        group.add(mesh);
    }
    group.visible = false;
    return { group, amount };
}

// ── Summit flag ──────────────────────────────────────────────────────────────

/** A flag on the top of the massif, and the marker spot for the current role. */
export function buildSummitFlag(terrain: Terrain) {
    const { x, z } = LANDMARKS.penalara;
    const ground = terrain.heightAt(x, z);
    const group = new THREE.Group();
    group.position.set(x, ground, z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), new THREE.MeshStandardNodeMaterial({ color: "#d9d4cc", roughness: 0.6 }));
    pole.position.y = 2.1;
    group.add(pole);

    const cloth = new THREE.PlaneGeometry(1.7, 1, 12, 4);
    cloth.translate(0.85, 0, 0);
    // No fog: the sunrise haze would wash the colour out.
    const clothMaterial = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8, fog: false });
    // The cloth ripples in the summit wind.
    clothMaterial.positionNode = positionLocal.add(vec3(0, 0, sin(positionLocal.x.mul(2.4).sub(time.mul(3))).mul(positionLocal.x.mul(0.12))));
    clothMaterial.colorNode = color(PALETTE.routePink);
    clothMaterial.emissiveNode = color(PALETTE.routePink).mul(0.9);
    const flag = new THREE.Mesh(cloth, clothMaterial);
    flag.position.y = 3.6;
    group.add(flag);

    return { group, marker: { id: "", position: new THREE.Vector3(x, ground + 5.2, z) } };
}
