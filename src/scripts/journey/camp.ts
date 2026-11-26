import * as THREE from "three/webgpu";
import {
    color,
    float,
    fract,
    hash,
    instanceIndex,
    instancedBufferAttribute,
    mix,
    mx_noise_float,
    positionLocal,
    sin,
    smoothstep,
    time,
    uv,
    vec3,
} from "three/tsl";

export interface Camp {
    group: THREE.Group;
    /** Places the camp on the ground at the given height. */
    setGround(y: number): void;
}

const FLY = "#c9622f";
const FLY_DARK = "#8a3f1f";
const TRIM = "#e8d9c0";

/** A ridge tent: two-pole A-frame fly, a rolled-back door showing the lantern-lit inner, groundsheet, guy lines and stakes. */
function buildTent(): THREE.Group {
    const tent = new THREE.Group();
    const length = 2.6;
    const half = 1.15;
    const height = 1.35;

    // The fly: two sloped panels that sag a little between the poles.
    const panel = (side: 1 | -1) => {
        const geometry = new THREE.PlaneGeometry(Math.hypot(half, height), length, 6, 10);
        const pos = geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
            const along = pos.getY(i) / (length / 2);
            const down = (pos.getX(i) / Math.hypot(half, height) + 0.5) * (1 - along * along);
            pos.setZ(i, -0.06 * down);
        }
        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
        // Seams every so often, and the lantern glowing through the fabric from inside.
        const seams = smoothstep(0.92, 1, fract(uv().y.mul(5)).sub(0.5).abs().mul(2).oneMinus());
        material.colorNode = mix(color(FLY), color(FLY_DARK), seams.mul(0.6));
        const flicker = float(0.85).add(sin(time.mul(7.3)).mul(0.05)).add(sin(time.mul(13.1)).mul(0.04));
        material.emissiveNode = color("#ff8a3d").mul(flicker).mul(uv().x.oneMinus().mul(0.25).add(0.05));
        const mesh = new THREE.Mesh(geometry, material);
        const slope = Math.atan2(height, half);
        mesh.rotation.set(-Math.PI / 2, 0, 0);
        mesh.rotateY(side * (Math.PI / 2 - slope));
        mesh.position.set(side * half * 0.5, height * 0.5, 0);
        return mesh;
    };
    tent.add(panel(1), panel(-1));

    // Back wall: a closed triangle.
    const triangle = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, height)]);
    const back = new THREE.Mesh(new THREE.ShapeGeometry(triangle), new THREE.MeshStandardNodeMaterial({ color: FLY_DARK, side: THREE.DoubleSide, roughness: 0.9 }));
    back.position.z = -length / 2;
    tent.add(back);

    // The inner tent seen through the door: warm light, brighter low down.
    const innerMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    innerMaterial.colorNode = mix(color("#ffd08a"), color("#c96a2a"), uv().y).mul(1.6);
    const inner = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-half * 0.8, 0), new THREE.Vector2(half * 0.8, 0), new THREE.Vector2(0, height * 0.82)])), innerMaterial);
    inner.position.z = length / 2 - 0.25;
    tent.add(inner);

    // The door flaps are rolled up and tied along both door edges.
    const rollMaterial = new THREE.MeshStandardNodeMaterial({ color: FLY_DARK, roughness: 0.9 });
    const edge = Math.hypot(half, height);
    for (const side of [1, -1]) {
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, edge * 0.92, 8), rollMaterial);
        roll.position.set((side * half) / 2, height / 2, length / 2 + 0.04);
        roll.rotation.z = side * Math.atan2(half, height);
        tent.add(roll);
    }

    // Trim along the ridge and the poles at each end.
    const trimMaterial = new THREE.MeshStandardNodeMaterial({ color: TRIM, roughness: 0.6 });
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, length + 0.1, 6), trimMaterial);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = height;
    tent.add(ridge);
    for (const z of [length / 2 + 0.05, -length / 2 - 0.05]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, height + 0.15, 6), new THREE.MeshStandardNodeMaterial({ color: "#9aa3a8", metalness: 0.6, roughness: 0.4 }));
        pole.position.set(0, (height + 0.15) / 2, z);
        tent.add(pole);
    }

    // Groundsheet.
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(half * 2.3, length + 0.5), new THREE.MeshStandardNodeMaterial({ color: "#2b2f33", roughness: 1 }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = 0.01;
    tent.add(sheet);

    // Guy lines from the ridge ends to stakes.
    const linePoints: THREE.Vector3[] = [];
    const stakeMaterial = new THREE.MeshStandardNodeMaterial({ color: "#b8b8b8", metalness: 0.7, roughness: 0.3 });
    for (const z of [1, -1]) {
        for (const x of [1, -1]) {
            const from = new THREE.Vector3(0, height, z * (length / 2 + 0.05));
            const to = new THREE.Vector3(x * 0.9, 0, z * (length / 2 + 0.9));
            linePoints.push(from, to);
            const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 4), stakeMaterial);
            stake.position.copy(to).setY(0.06);
            stake.rotation.z = x * 0.3;
            tent.add(stake);
        }
    }
    tent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePoints), new THREE.LineBasicNodeMaterial({ color: TRIM })));
    return tent;
}

/** A campfire: a ring of stones, crossed logs, living flames, rising embers and a flickering light. */
function buildFire(): { group: THREE.Group; light: THREE.PointLight } {
    const fire = new THREE.Group();

    const stoneMaterial = new THREE.MeshStandardNodeMaterial({ color: "#6f6a63", roughness: 0.95, flatShading: true });
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.025, 0), stoneMaterial);
        stone.position.set(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5);
        stone.rotation.set(i, i * 2, 0);
        fire.add(stone);
    }

    const logMaterial = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
    // Charred at the centre, bark at the ends, with embers glowing in the char.
    const toCentre = uv().y.sub(0.5).abs().mul(2).oneMinus();
    logMaterial.colorNode = mix(color("#5a3b24"), color("#1a1210"), toCentre);
    logMaterial.emissiveNode = color("#ff5a1f").mul(smoothstep(0.55, 1, toCentre)).mul(sin(time.mul(3)).mul(0.25).add(0.6));
    for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 7), logMaterial);
        const a = (i / 4) * Math.PI * 2 + 0.4;
        log.position.set(Math.cos(a) * 0.18, 0.22, Math.sin(a) * 0.18);
        log.lookAt(0, 0.5, 0);
        log.rotateX(Math.PI / 2);
        fire.add(log);
    }

    // Flames: soft cones whose surface is pushed by moving noise; hot at the base, fading at the tip.
    const flameMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const h = positionLocal.y.add(0.5); // 0 at the base, 1 at the tip of a unit cone
    const n = mx_noise_float(vec3(positionLocal.x.mul(4), positionLocal.y.mul(3).sub(time.mul(3.5)), positionLocal.z.mul(4)));
    flameMaterial.positionNode = positionLocal.add(vec3(n.mul(0.18).mul(h), n.abs().mul(0.12), n.mul(0.12).mul(h)));
    flameMaterial.colorNode = mix(color("#fff1b0"), mix(color("#ff8a1f"), color("#c2261a"), h), smoothstep(0, 0.5, h)).mul(2.2);
    flameMaterial.opacityNode = smoothstep(1, 0.4, h).mul(smoothstep(0, 0.08, h)).mul(0.9);
    [
        [0, 0, 0.22, 0.75],
        [0.08, 0.05, 0.16, 0.55],
        [-0.07, -0.04, 0.15, 0.5],
    ].forEach(([x, z, r, height], i) => {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 12, 8, true), flameMaterial);
        flame.scale.set(r, height, r);
        flame.position.set(x, 0.25 + height / 2, z);
        flame.rotation.y = i * 1.7;
        fire.add(flame);
    });

    // Embers drifting up and fading out.
    const count = 40;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) seeds.set([Math.random(), Math.random(), Math.random()], i * 3);
    const seed = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 3)) as unknown as ReturnType<typeof vec3>;
    const emberMaterial = new THREE.PointsNodeMaterial({ sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const life = fract(time.mul(seed.x.mul(0.3).add(0.25)).add(seed.y));
    emberMaterial.positionNode = vec3(
        seed.x.sub(0.5).mul(0.4).add(sin(life.mul(6).add(seed.z.mul(10))).mul(0.15)),
        life.mul(2.2).add(0.3),
        seed.z.sub(0.5).mul(0.4),
    );
    emberMaterial.sizeNode = float(0.05).mul(life.oneMinus());
    emberMaterial.colorNode = color("#ffb347").mul(2.5);
    emberMaterial.opacityNode = life.oneMinus().mul(hash(instanceIndex).mul(0.5).add(0.5));
    const embers = new THREE.Sprite(emberMaterial);
    embers.count = count;
    embers.frustumCulled = false;
    fire.add(embers);

    const light = new THREE.PointLight("#ff8a3d", 7, 14, 1.6);
    light.position.y = 0.8;
    fire.add(light);
    return { group: fire, light };
}

/** Night camp: a detailed ridge tent and a campfire beside it. */
export function createCamp(position: { x: number; z: number }): Camp {
    const group = new THREE.Group();
    group.position.set(position.x, 0, position.z);

    const tent = buildTent();
    tent.position.set(-1.6, 0, -1.2);
    tent.rotation.y = 0.9;
    group.add(tent);

    const lantern = new THREE.PointLight("#ffb36b", 3, 6, 1.6);
    lantern.position.set(-1.6, 0.8, -1.2);
    group.add(lantern);

    const { group: fire, light } = buildFire();
    fire.position.set(1.3, 0, 0.7);
    group.add(fire);

    // The firelight breathes.
    const flicker = () => {
        const t = performance.now() / 1000;
        light.intensity = 6 + Math.sin(t * 9.1) * 0.8 + Math.sin(t * 23.7) * 0.5 + Math.sin(t * 3.3) * 0.6;
    };
    group.onBeforeRender = flicker;
    fire.children.forEach((c) => (c.onBeforeRender = flicker));

    return {
        group,
        setGround(y: number) {
            group.position.y = y;
        },
    };
}
