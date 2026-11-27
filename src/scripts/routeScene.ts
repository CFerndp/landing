/**
 * Blacklight Route — a UV-lit bouldering wall rendered behind the home page.
 *
 * The page scroll lowers the camera down the wall. Each work-experience card
 * in the DOM (`[data-route-hold]`) owns one fluorescent "career hold"; the
 * hold sits at the wall height the camera reaches when that card is centred
 * in the viewport, so the 3D route and the DOM timeline stay in sync.
 * Top of the wall = today, the floor = where it all started.
 */
import {
    AdditiveBlending,
    AmbientLight,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    CatmullRomCurve3,
    Color,
    DirectionalLight,
    DynamicDrawUsage,
    Group,
    IcosahedronGeometry,
    InstancedMesh,
    Mesh,
    MeshStandardMaterial,
    Object3D,
    PerspectiveCamera,
    PlaneGeometry,
    PointLight,
    Points,
    PointsMaterial,
    Raycaster,
    RepeatWrapping,
    Scene,
    SRGBColorSpace,
    Sprite,
    SpriteMaterial,
    TorusGeometry,
    TubeGeometry,
    Vector2,
    Vector3,
    WebGLRenderer,
    type Material,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";

// ── Palette (mirrors the @theme neon tokens in global.css) ──────────────────
const NEON = ["#00e5ff", "#ff2d95", "#39ff14", "#bf5fff"].map((c) => new Color(c));
const ROPE_COLOR = new Color("#ff2d95");
const WALL_TINT = new Color("#1b1030");

// ── Layout constants (world units) ──────────────────────────────────────────
const FOV = 40;
const CAM_DIST = 10;
const WALL_WIDTH = 16;
const PARALLAX = 0.6; // wall moves at 60% of the DOM speed → depth
const PANEL = 4; // plywood panel size
const FILLER_PER_PANEL = 6;
const HOLD_SCALE = 0.32; // career holds
const MIN_FREE_PX = 380; // free width right of the content needed for the interactive wall

interface RouteHold {
    el: HTMLElement;
    mesh: Mesh;
    material: MeshStandardMaterial;
    label: Sprite;
    base: Vector3;
    glow: number;
}

interface Options {
    canvas: HTMLCanvasElement;
    reducedMotion: boolean;
}

/** Seeded PRNG so the wall looks the same on every visit. */
function mulberry32(seed: number) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A lumpy resin climbing hold: a noise-displaced icosphere, flattened onto the wall. */
function makeHoldGeometry(seed: number, detail: number): IcosahedronGeometry {
    const geo = new IcosahedronGeometry(1, detail);
    const noise = new ImprovedNoise();
    const pos = geo.attributes.position as BufferAttribute;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const n = noise.noise(v.x * 1.3 + seed, v.y * 1.3 + seed * 2, v.z * 1.3);
        v.multiplyScalar(1 + n * 0.55);
        v.z = Math.max(v.z, -0.15) * 0.5; // flat back, shallow front
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Plywood panel texture: grain, edge seams and the T-nut bolt grid. */
function makeWallTexture(): CanvasTexture {
    const size = 512;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d") as CanvasRenderingContext2D;
    ctx.fillStyle = "#" + WALL_TINT.getHexString();
    ctx.fillRect(0, 0, size, size);

    const rand = mulberry32(7);
    for (let i = 0; i < 2600; i++) {
        const a = rand() * 0.05;
        ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 2})`;
        ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 30, 1);
    }

    // T-nut grid (bolt holes every 1/8 of a panel)
    const step = size / 8;
    for (let y = step / 2; y < size; y += step) {
        for (let x = step / 2; x < size; x += step) {
            ctx.fillStyle = "rgba(0,0,0,0.55)";
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(191,95,255,0.18)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    ctx.strokeStyle = "rgba(0,0,0,0.8)";
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, size, size);

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
}

/** Year tag written on climbing tape, as a sprite next to a career hold. */
function makeLabel(text: string, color: Color): Sprite {
    const font = '600 52px "JetBrains Mono", monospace';
    const measure = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    measure.font = font;
    const c = document.createElement("canvas");
    c.width = Math.ceil(measure.measureText(text).width + 48);
    c.height = 96;
    const ctx = c.getContext("2d") as CanvasRenderingContext2D;
    ctx.font = font;
    ctx.fillStyle = `rgba(${(color.r * 255) | 0},${(color.g * 255) | 0},${(color.b * 255) | 0},0.16)`;
    ctx.fillRect(0, 14, c.width, 68);
    ctx.fillStyle = "#" + color.getHexString();
    ctx.fillRect(0, 14, 6, 68);
    ctx.fillText(text, 24, 66);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    const sprite = new Sprite(mat);
    const height = 0.375; // world units
    sprite.scale.set((height * c.width) / c.height, height, 1);
    return sprite;
}

export function startRouteScene({ canvas, reducedMotion }: Options): () => void {
    const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    const scene = new Scene();
    scene.background = new Color("#0d1220"); // --color-slate-deep
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);

    // UV-lamp lighting: low violet fill + a "blacklight" following the camera.
    scene.add(new AmbientLight("#4a2a8a", 0.9));
    const key = new DirectionalLight("#8f6bff", 1.1);
    key.position.set(-6, 8, 10);
    scene.add(key);
    const lamp = new PointLight("#7a4dff", 22, 18, 1.6);
    scene.add(lamp);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.6, 0.45, 0.3);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const wallTexture = makeWallTexture();
    const holdGeos = [0, 1, 2, 3].map((s) => makeHoldGeometry(s * 3.7, 3));
    const fillerGeos = [0, 1, 2, 3].map((s) => makeHoldGeometry(s * 5.1, 1));
    const sharedGeos: BufferGeometry[] = [...holdGeos, ...fillerGeos];
    const disposables: Array<BufferGeometry | Material | CanvasTexture> = [wallTexture, ...sharedGeos];

    let world = new Group();
    scene.add(world);
    let holds: RouteHold[] = [];
    let wallX = 0; // wall centre relative to the camera's x
    let wide = false; // free space beside the content → holds are clickable
    let spread = 1.2; // horizontal swing of the career holds
    let wallHeight = 40;
    let viewH = 1; // visible world height at the wall plane
    let scrollMax = 1;

    // ── Chalk dust drifting in the UV light ────────────────────────────────
    const DUST = reducedMotion ? 0 : 700;
    const dustGeo = new BufferGeometry();
    const dustPos = new Float32Array(DUST * 3);
    const rand0 = mulberry32(11);
    for (let i = 0; i < DUST; i++) {
        dustPos[i * 3] = (rand0() - 0.5) * 24;
        dustPos[i * 3 + 1] = (rand0() - 0.5) * 14;
        dustPos[i * 3 + 2] = rand0() * 7;
    }
    dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3).setUsage(DynamicDrawUsage));
    const dustMat = new PointsMaterial({
        color: "#d9c8ff",
        size: 0.035,
        transparent: true,
        opacity: 0.55,
        blending: AdditiveBlending,
        depthWrite: false,
    });
    const dust = new Points(dustGeo, dustMat);
    scene.add(dust);
    disposables.push(dustGeo, dustMat);

    /** Map a scroll position (px) to the camera's y on the wall. */
    const yForScroll = (s: number) => -(s / scrollMax) * wallHeight;

    function disposeWorld() {
        world.traverse((o) => {
            const m = o as Mesh;
            if (m.geometry && !sharedGeos.includes(m.geometry)) m.geometry.dispose();
            const mat = m.material as Material | Material[] | undefined;
            if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
                (x as SpriteMaterial).map?.dispose();
                x.dispose();
            });
        });
        scene.remove(world);
    }

    /** (Re)build everything whose layout depends on the page size. */
    function build() {
        disposeWorld();
        world = new Group();
        scene.add(world);

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        scrollMax = Math.max(1, document.documentElement.scrollHeight - vh);
        viewH = 2 * CAM_DIST * Math.tan((FOV * Math.PI) / 360);
        wallHeight = (scrollMax / vh) * viewH * PARALLAX;
        // The wall is interactive only when there is real free space to the right of
        // the content column; otherwise it is an ambient backdrop behind the text.
        const viewW = viewH * (vw / vh);
        const column = document.querySelector("main section");
        const columnRight = column ? column.getBoundingClientRect().right : vw;
        const freePx = vw - columnRight;
        wide = vw >= 1240 && freePx >= MIN_FREE_PX;
        const pxToWorld = viewW / vw;
        wallX = wide ? ((columnRight + vw) / 2 - vw / 2) * pxToWorld : 0;
        // Holds swing left/right of the wall centre; their tags point inwards.
        spread = wide ? Math.min(2.2, Math.max(0.6, (freePx * pxToWorld) / 2 - 0.9)) : 1.2;
        document.documentElement.dataset.route = wide ? "interactive" : "ambient";

        // Panels: a slightly faceted wall, each panel tilted a touch.
        const rand = mulberry32(42);
        const top = viewH * 0.75;
        const bottom = -wallHeight - viewH * 0.6;
        const cols = Math.ceil(WALL_WIDTH / PANEL);
        const rows = Math.ceil((top - bottom) / PANEL);
        const panelGeo = new BoxGeometry(PANEL, PANEL, 0.2);
        const panelMat = new MeshStandardMaterial({ map: wallTexture, roughness: 0.92, metalness: 0 });
        const panels = new InstancedMesh(panelGeo, panelMat, cols * rows);
        const dummy = new Object3D();
        let n = 0;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                dummy.position.set(wallX - WALL_WIDTH / 2 + PANEL / 2 + c * PANEL, top - PANEL / 2 - r * PANEL, -0.1);
                dummy.rotation.set((rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08, 0);
                dummy.updateMatrix();
                panels.setMatrixAt(n++, dummy.matrix);
            }
        }
        world.add(panels);

        // Floor with a crash pad: the start of the route.
        const floorY = -wallHeight - viewH * 0.45;
        const floor = new Mesh(
            new PlaneGeometry(WALL_WIDTH + 8, 10),
            new MeshStandardMaterial({ color: "#0d0818", roughness: 1 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(wallX, floorY, 5);
        world.add(floor);
        const pad = new Mesh(
            new BoxGeometry(WALL_WIDTH * 0.8, 0.6, 3),
            new MeshStandardMaterial({ color: "#1d1233", roughness: 0.8, emissive: "#bf5fff", emissiveIntensity: 0.05 }),
        );
        pad.position.set(wallX, floorY + 0.3, 1.6);
        world.add(pad);

        // Filler holds: one instanced mesh per fluorescent colour.
        const fillerCount = Math.round((cols * rows * FILLER_PER_PANEL) / 6);
        // Most holds are dull under the UV lamp; only a few fluoresce.
        const fillerColors = [...NEON, new Color("#2b2142"), new Color("#3a2d55")];
        fillerColors.forEach((color, ci) => {
            const fluorescent = ci < NEON.length;
            const mat = new MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: fluorescent ? 0.14 : 0,
                roughness: 0.6,
            });
            const mesh = new InstancedMesh(fillerGeos[ci % fillerGeos.length], mat, fillerCount);
            for (let i = 0; i < fillerCount; i++) {
                const s = 0.07 + rand() * 0.13;
                dummy.position.set(wallX + (rand() - 0.5) * (WALL_WIDTH - 0.6), bottom + rand() * (top - bottom), 0.05);
                dummy.rotation.set(0, 0, rand() * Math.PI * 2);
                dummy.scale.set(s * (0.8 + rand() * 0.6), s, s);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
            }
            world.add(mesh);
        });

        // Top anchor: two bolts and a chain where the route finishes (today).
        const anchorMat = new MeshStandardMaterial({ color: "#cfd3ff", metalness: 0.9, roughness: 0.3 });
        const ring = new TorusGeometry(0.12, 0.03, 8, 20);
        const anchorY = top - viewH * 0.35;
        for (const dx of [-0.35, 0.35]) {
            const r = new Mesh(ring, anchorMat);
            r.position.set(wallX + 1.2 + dx, anchorY, 0.15);
            world.add(r);
        }

        // Career holds, synced to the DOM cards.
        holds = [];
        const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-route-hold]"));
        const ropePoints: Vector3[] = [new Vector3(wallX + 1.2, anchorY, 0.35)];
        cards.forEach((el, i) => {
            // offsetTop ignores the .reveal translate, so holds don't drift by 40px.
            let top = 0;
            for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) top += e.offsetTop;
            const centre = top + el.offsetHeight / 2 - vh / 2;
            const y = yForScroll(Math.min(Math.max(centre, 0), scrollMax));
            const side = Math.sin(i * 1.9 + 0.6);
            const x = wallX + side * spread;
            const color = NEON[i % NEON.length];
            const material = new MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.6,
                roughness: 0.4,
            });
            const mesh = new Mesh(holdGeos[(i + 1) % holdGeos.length], material);
            mesh.position.set(x, y, 0.1);
            mesh.scale.setScalar(HOLD_SCALE);
            mesh.rotation.z = i * 1.3;
            mesh.userData.index = i;
            world.add(mesh);

            const label = makeLabel(el.dataset.routeHold ?? "", color);
            // Tag on the side facing the centre of the wall, so it never leaves the view.
            const toLeft = side > 0;
            label.center.set(toLeft ? 1 : 0, 0.5);
            label.position.set(x + (toLeft ? -0.95 : 0.95), y + 0.05, 0.6);
            label.renderOrder = 10;
            // Behind the text column (phones, tablets) the tags would sit under the cards, half cut off.
            label.visible = wide;
            world.add(label);

            // Quickdraw clipped just above the hold.
            const draw = new Mesh(new BoxGeometry(0.05, 0.4, 0.05), anchorMat);
            draw.position.set(x + 0.15, y + 0.42, 0.3);
            world.add(draw);

            ropePoints.push(new Vector3(x + 0.15, y + 0.25, 0.35));
            holds.push({ el, mesh, material, label, base: mesh.position.clone(), glow: 0 });
        });
        ropePoints.push(new Vector3(wallX - 1, floorY + 0.7, 1.2));

        if (ropePoints.length > 2) {
            const curve = new CatmullRomCurve3(ropePoints, false, "catmullrom", 0.3);
            const rope = new Mesh(
                new TubeGeometry(curve, ropePoints.length * 24, 0.026, 6, false),
                // Behind the text the rope crosses paragraphs: keep it faint there.
                new MeshStandardMaterial({
                    color: ROPE_COLOR,
                    emissive: ROPE_COLOR,
                    emissiveIntensity: wide ? 0.45 : 0.2,
                    transparent: !wide,
                    opacity: wide ? 1 : 0.35,
                }),
            );
            world.add(rope);
        }
    }

    // ── Sizing ──────────────────────────────────────────────────────────────
    function resize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio, w < 768 ? 1 : 1.25);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
        bloom.resolution.set(w / 2, h / 2);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        // On touch devices the URL bar showing/hiding changes only the height;
        // rebuilding then would make the holds jump mid-scroll, so skip it.
        const touch = window.matchMedia("(pointer: coarse)").matches;
        const key = `${w}x${document.documentElement.scrollHeight}${touch ? "" : `x${h}`}`;
        if (key !== layoutKey) {
            layoutKey = key;
            build();
        }
    }
    let layoutKey = "";

    // ── Input ───────────────────────────────────────────────────────────────
    const pointer = new Vector2(0, 0);
    const pointerTarget = new Vector2(0, 0);
    const raycaster = new Raycaster();
    let hovered: RouteHold | null = null;

    function pick(clientX: number, clientY: number): RouteHold | null {
        const ndc = new Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObjects(holds.map((h) => h.mesh), false)[0];
        return hit ? holds[hit.object.userData.index as number] : null;
    }

    /** Only react where the pointer is over empty page, not over text or controls. */
    const overContent = (t: EventTarget | null) =>
        t instanceof Element && !!t.closest("a, button, input, textarea, nav, .timeline-item, .card, [role='dialog'], p, h1, h2, h3, li");

    function onPointerMove(e: PointerEvent) {
        pointerTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        hovered = !wide || overContent(e.target) ? null : pick(e.clientX, e.clientY);
        document.body.style.cursor = hovered ? "pointer" : "";
    }

    function onClick(e: MouseEvent) {
        if (!wide || overContent(e.target) || window.getSelection()?.toString()) return;
        const hold = pick(e.clientX, e.clientY);
        if (!hold) return;
        hold.el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
        hold.el.focus({ preventScroll: true });
    }

    // ── Loop ────────────────────────────────────────────────────────────────
    let camY = yForScroll(window.scrollY);
    let raf = 0;
    let running = true;
    let last = performance.now();

    function frame(now: number) {
        if (!running) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const t = now / 1000;

        const targetY = yForScroll(window.scrollY);
        camY = reducedMotion ? targetY : camY + (targetY - camY) * Math.min(1, dt * 6);
        if (!reducedMotion) pointer.lerp(pointerTarget, Math.min(1, dt * 3));

        camera.position.set(pointer.x * 0.6, camY - pointer.y * 0.35, CAM_DIST);
        camera.lookAt(pointer.x * 0.15, camY, 0);
        lamp.position.set(wallX + pointer.x * 4, camY - pointer.y * 2 + 1, 4);

        // Career hold nearest to the viewport centre glows the brightest.
        let active = -1;
        let best = Infinity;
        holds.forEach((h, i) => {
            const d = Math.abs(h.base.y - camY);
            if (d < best) {
                best = d;
                active = i;
            }
        });
        holds.forEach((h, i) => {
            const target = i === active && best < viewH * 0.4 ? 1 : h === hovered ? 0.7 : 0;
            h.glow += (target - h.glow) * Math.min(1, dt * (reducedMotion ? 60 : 5));
            const pulse = reducedMotion ? 0 : Math.sin(t * 3 + i) * 0.15 * h.glow;
            h.material.emissiveIntensity = 0.55 + h.glow * 1.8 + pulse;
            h.mesh.scale.setScalar(HOLD_SCALE * (1 + h.glow * 0.2));
            (h.label.material as SpriteMaterial).opacity = 0.45 + h.glow * 0.55;
        });

        // Chalk dust follows the camera and drifts.
        if (DUST) {
            dust.position.y = camY;
            for (let i = 0; i < DUST; i++) {
                const k = i * 3;
                dustPos[k] += Math.sin(t * 0.3 + i) * 0.002;
                dustPos[k + 1] += 0.004 + (i % 7) * 0.0006;
                if (dustPos[k + 1] > 7) dustPos[k + 1] = -7;
            }
            (dustGeo.attributes.position as BufferAttribute).needsUpdate = true;
        }

        composer.render(dt);
    }

    function onVisibility() {
        if (document.hidden) {
            running = false;
            cancelAnimationFrame(raf);
        } else if (!running) {
            running = true;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }
    }

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 150);
    };
    // Fonts and late images change the page height → re-sync the holds.
    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    camY = yForScroll(window.scrollY);
    raf = requestAnimationFrame(frame);

    return () => {
        running = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("click", onClick);
        document.removeEventListener("visibilitychange", onVisibility);
        disposeWorld();
        delete document.documentElement.dataset.route;
        disposables.forEach((d) => d.dispose());
        composer.dispose();
        renderer.dispose();
    };
}
