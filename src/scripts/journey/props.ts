import * as THREE from "three/webgpu";
import { attribute, color, float, mix, mx_fractal_noise_float, mx_noise_float, normalWorld, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec2, vec3, fract } from "three/tsl";
import { LANDMARKS, rng, smoothstep as smooth, type Terrain } from "./terrain";
import type { P3 } from "./route";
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
export function buildCairns(terrain: Terrain, ids: string[], spots: [number, number][]) {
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
export function buildTrailCamps(terrain: Terrain, ids: string[], spots: [number, number][]) {
    const markers: Marker[] = [];
    const items: { x: number; y: number; z: number; s: number; r: number }[] = [];
    ids.forEach((id, i) => {
        // The tent stands just beside the route, so the climber passes right by it.
        const [sx, sz] = spots[i % spots.length];
        const x = sx + 1.4;
        const z = sz + 0.8;
        const y = terrain.heightAt(x, z);
        items.push({ x, y: y + 0.45, z, s: 0.9, r: i * 1.3 });
        markers.push({ id, position: new THREE.Vector3(x, y + 2.2, z) });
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

// ── The route and the climber ───────────────────────────────────────────────

/**
 * The whole route as a faint line on the map, plus a bright tube that grows behind the climber.
 * Both follow the terrain's `rise`, so the route lies flat on the map at night.
 */
export function buildRoutePath(polyline: P3[], rise: FloatUniform) {
    const curve = new THREE.CatmullRomCurve3(polyline.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const segments = polyline.length - 1;
    const flatten = (material: THREE.MeshBasicNodeMaterial) => {
        material.positionNode = vec3(positionLocal.x, positionLocal.y.mul(rise), positionLocal.z);
        return material;
    };

    const aheadMaterial = flatten(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }));
    // Dashes moving slowly forward: the way ahead, still to walk.
    const along = uv().x.mul(segments / 3);
    aheadMaterial.colorNode = color(PALETTE.headlampCyan);
    aheadMaterial.opacityNode = smoothstep(0.2, 0.5, fract(along.sub(time.mul(0.4)))).mul(0.75);
    const ahead = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, 0.07, 5, false), aheadMaterial);
    ahead.renderOrder = 2;

    const doneMaterial = flatten(new THREE.MeshBasicNodeMaterial({ fog: false }));
    doneMaterial.colorNode = color(PALETTE.routePink).mul(2);
    const doneGeometry = new THREE.TubeGeometry(curve, segments, 0.1, 6, false);
    const done = new THREE.Mesh(doneGeometry, doneMaterial);
    done.renderOrder = 3;
    const perSegment = 6 * 6; // radial segments × 6 indices
    doneGeometry.setDrawRange(0, 0);

    const group = new THREE.Group();
    group.add(ahead, done);
    return {
        group,
        /** Shows the travelled part up to polyline index `index`. */
        setTravelled(index: number) {
            doneGeometry.setDrawRange(0, Math.max(0, Math.min(segments, index)) * perSegment);
        },
    };
}

/** The climber: a glowing pink light, with small companion lights for the work that travels along. */
export function buildClimber(companionColors: string[]) {
    const glow = uniform(1);
    const material = new THREE.MeshBasicNodeMaterial({ fog: false });
    // Unlit it is a faint ember by the tent, not a dark ball.
    material.colorNode = mix(color(PALETTE.routePink).mul(0.35), color(PALETTE.routePink).mul(3), glow);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 10), material);
    const light = new THREE.PointLight(PALETTE.routePink, 6, 12, 1.4);
    ball.add(light);

    const companions = companionColors.map((tint, i) => {
        const m = new THREE.MeshBasicNodeMaterial({ fog: false });
        m.colorNode = color(tint).mul(2.6);
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), m);
        mesh.scale.setScalar(1e-4);
        mesh.add(new THREE.PointLight(tint, 1.5, 5, 1.6));
        return { mesh, phase: (i / Math.max(1, companionColors.length)) * Math.PI * 2, shown: 0, target: 0 };
    });

    const group = new THREE.Group();
    group.add(ball, ...companions.map((c) => c.mesh));
    return {
        group,
        ball,
        /** 0 = dark (before the headlamp), 1 = glowing. */
        setGlow(v: number) {
            glow.value = v;
            // Unlit, it is a small ember by the tent door.
            ball.scale.setScalar(0.5 + 0.5 * v);
            light.intensity = 6 * v;
        },
        /** Which companions travel along now (they fade in and out). */
        setCompanions(on: boolean[]) {
            on.forEach((v, i) => (companions[i].target = v ? 1 : 0));
        },
        /** Where each companion is and how visible (0..1). */
        companions: () => companions.map((c) => ({ position: c.mesh.position, shown: c.shown })),
        /** Places the climber; companions orbit it. Call every frame. */
        update(x: number, y: number, z: number, time: number) {
            ball.position.set(x, y, z);
            companions.forEach((c) => {
                c.shown += (c.target - c.shown) * 0.08;
                const a = time * 1.3 + c.phase;
                c.mesh.position.set(x + Math.cos(a) * 0.95, y + 0.25 + Math.sin(time * 2 + c.phase) * 0.15, z + Math.sin(a) * 0.95);
                c.mesh.scale.setScalar(Math.max(1e-4, c.shown));
                c.mesh.visible = c.shown > 0.01;
            });
        },
    };
}

// ── Summit: sea of clouds ─────────────────────────────────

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

// ── Beyond the summit ────────────────────────────────────────────────────────

/**
 * Higher peaks rising out of the cloud sea beyond Peñalara, and the route going on towards
 * the tallest: the summit is a viewpoint, not the end. `amount` fades it all in (summit only).
 */
export function buildFuture(from: THREE.Vector3, toward: THREE.Vector2) {
    const amount = uniform(0);
    const dir = new THREE.Vector2(toward.x - from.x, toward.y - from.z).normalize();
    const side = new THREE.Vector2(-dir.y, dir.x);
    const at = (along: number, across: number) => new THREE.Vector2(from.x + dir.x * along + side.x * across, from.z + dir.y * along + side.y * across);
    const random = rng(2042);

    const material = new THREE.MeshStandardNodeMaterial({ transparent: true, fog: false, flatShading: true, roughness: 1 });
    const h = positionLocal.y.add(0.5);
    // Hazy violet at the base, lit pink higher up, snow on the tops.
    material.colorNode = mix(mix(color("#5f5577"), color(PALETTE.alpenglow), smoothstep(0.35, 0.8, h)), color("#fff4ef"), smoothstep(0.82, 0.9, h));
    material.emissiveNode = color("#3a2f4f").mul(0.5);
    material.opacityNode = amount;

    const group = new THREE.Group();
    const peaks = [
        { along: 330, across: 10, height: 120, radius: 70 },
        { along: 380, across: -110, height: 96, radius: 60 },
        { along: 300, across: 120, height: 88, radius: 55 },
        { along: 420, across: 60, height: 104, radius: 65 },
    ];
    for (const p of peaks) {
        const geometry = new THREE.ConeGeometry(1, 1, 9, 4);
        const pos = geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i);
            if (y > 0.49) continue;
            const k = 1 + (random() - 0.5) * 0.35;
            pos.setXYZ(i, pos.getX(i) * k, y + (random() - 0.5) * 0.06, pos.getZ(i) * k);
        }
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, material);
        const c = at(p.along, p.across);
        mesh.scale.set(p.radius, p.height, p.radius);
        mesh.position.set(c.x, p.height / 2, c.y);
        mesh.rotation.y = random() * 6;
        group.add(mesh);
    }

    // The route goes on: a dashed arc from the flag over the clouds to the highest peak.
    const main = peaks[0];
    const top = at(main.along, main.across);
    const end = new THREE.Vector3(top.x, main.height + 3, top.y);
    // It leaves the summit a little ahead of the flag and skims low over the clouds.
    const start = from.clone().add(new THREE.Vector3(dir.x * 8, -1, dir.y * 8));
    const mid = start.clone().lerp(end, 0.45).setY(Math.max(start.y, end.y) * 0.75);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const pathMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const along = uv().x.mul(60);
    pathMaterial.colorNode = color(PALETTE.headlampCyan);
    pathMaterial.opacityNode = smoothstep(0.25, 0.55, fract(along.sub(time.mul(0.5)))).mul(amount).mul(uv().x.mul(0.6).oneMinus());
    const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.22, 5, false), pathMaterial);
    group.add(path);

    return {
        group,
        amount,
        /** Where the "next summit" marker floats. */
        marker: end.clone().add(new THREE.Vector3(0, 2, 0)),
    };
}
