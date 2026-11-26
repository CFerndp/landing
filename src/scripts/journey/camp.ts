import * as THREE from "three/webgpu";
import { color, float, positionLocal, sin, time, uniform } from "three/tsl";
import { PALETTE } from "./palette";

export interface Camp {
    group: THREE.Group;
    /** Places the camp on the ground at the given height. */
    setGround(y: number): void;
}

/** Night camp: a tent glowing from inside and a pink glowstick, each with a small light. */
export function createCamp(position: { x: number; z: number }): Camp {
    const group = new THREE.Group();
    group.position.set(position.x, 0, position.z);

    // Ridge tent: a triangular cross-section extruded along its length.
    const profile = new THREE.Shape([new THREE.Vector2(-1.1, 0), new THREE.Vector2(1.1, 0), new THREE.Vector2(0, 1.35)]);
    const tentGeometry = new THREE.ExtrudeGeometry(profile, { depth: 2.4, bevelEnabled: false });
    tentGeometry.translate(0, 0, -1.2);
    const tentMaterial = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide, flatShading: true });
    tentMaterial.colorNode = color("#b5552a");
    // Warm lantern light through the fabric, brighter low down, with a slow flicker.
    const flicker = float(0.85).add(sin(time.mul(7.3)).mul(0.05)).add(sin(time.mul(13.1)).mul(0.04));
    const lowGlow = float(1).sub(positionLocal.y.div(1.35)).mul(0.7).add(0.15);
    tentMaterial.emissiveNode = color("#ff9a4d").mul(flicker).mul(lowGlow).mul(0.6);
    const tent = new THREE.Mesh(tentGeometry, tentMaterial);
    tent.position.set(-1.6, 0, -1.2);
    tent.rotation.y = 0.9;
    group.add(tent);

    const tentLight = new THREE.PointLight("#ffb36b", 6, 14, 1.6);
    tentLight.position.set(-1.5, 1.2, 0.2);
    group.add(tentLight);

    // Glowstick stuck in the ground in front of the tent.
    const glowMaterial = new THREE.MeshBasicNodeMaterial();
    glowMaterial.colorNode = color(PALETTE.routePink).mul(uniform(3));
    const glowstick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), glowMaterial);
    glowstick.position.set(1.2, 0.3, 0.6);
    glowstick.rotation.z = 0.25;
    group.add(glowstick);

    const glowLight = new THREE.PointLight(PALETTE.routePink, 2.5, 6, 1.8);
    glowLight.position.set(1.2, 0.6, 0.6);
    group.add(glowLight);

    return {
        group,
        setGround(y: number) {
            group.position.y = y;
        },
    };
}
