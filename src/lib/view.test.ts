import { describe, expect, it } from "vitest";
import { BOT_UA, decideView, startTier, STEP_DOWN_MS, encodeVerdict, frameVerdict, gpuVerdict, SAMPLE_FRAMES, VIEW_CACHE_DAYS, WARMUP_FRAMES } from "./view";
import { headScript } from "./viewHead";

const now = Date.UTC(2026, 10, 27);
const day = 24 * 3600 * 1000;

describe("decideView (stage 1, head)", () => {
    it("gives a capable or unknown device the film", () => {
        expect(decideView({ now }).view).toBe("film");
        expect(decideView({ now, deviceMemory: 8, cores: 8, effectiveType: "4g" }).view).toBe("film");
    });

    it("never treats a missing signal as low (Safari and Firefox expose no deviceMemory)", () => {
        expect(decideView({ now, deviceMemory: undefined, cores: undefined }).view).toBe("film");
        expect(decideView({ now, cores: 0 }).view).toBe("film");
    });

    it("sends save-data and 2g to plain text", () => {
        expect(decideView({ now, saveData: true }).view).toBe("text");
        expect(decideView({ now, effectiveType: "2g" }).view).toBe("text");
        expect(decideView({ now, effectiveType: "slow-2g" }).view).toBe("text");
        expect(decideView({ now, deviceMemory: 1 }).view).toBe("text");
    });

    it("sends modest devices to the wall", () => {
        expect(decideView({ now, effectiveType: "3g" }).view).toBe("wall");
        expect(decideView({ now, deviceMemory: 2 }).view).toBe("wall");
        expect(decideView({ now, cores: 2 }).view).toBe("wall");
    });

    it("sends reduced-motion visitors to the wall, unless they pick the film", () => {
        expect(decideView({ now, reducedMotion: true })).toMatchObject({ view: "wall", reason: "reduced motion" });
        expect(decideView({ now, reducedMotion: true, saveData: true }).view).toBe("text");
        expect(decideView({ now, reducedMotion: true, override: "film" }).view).toBe("film");
    });

    it("lets the URL and a choice by hand win over everything, and marks them final", () => {
        expect(decideView({ now, override: "film", saveData: true })).toMatchObject({ view: "film", final: true });
        expect(decideView({ now, chosen: "text" })).toMatchObject({ view: "text", final: true });
        expect(decideView({ now, override: "nonsense", chosen: "wall" }).view).toBe("wall");
    });

    it("never redirects crawlers: the film page already serves every chapter as HTML", () => {
        expect(decideView({ now, bot: true, saveData: true, cached: encodeVerdict("text", now) })).toMatchObject({ view: "film", final: true });
        expect(BOT_UA.test("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
        expect(BOT_UA.test("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142.0 Safari/537.36")).toBe(false);
        expect(BOT_UA.test("Mozilla/5.0 (Linux; Android 6.0.1) Chrome/142.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0;)")).toBe(true);
        expect(BOT_UA.test("Mozilla/5.0 (compatible; GoogleOther)")).toBe(true);
        expect(BOT_UA.test("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 GSA/350.0 Mobile/15E148 Safari/604.1")).toBe(false);
    });

    it("reads its own cached downgrade until it expires", () => {
        const cached = encodeVerdict("wall", now);
        expect(decideView({ now: now + day, cached })).toMatchObject({ view: "wall", reason: "cached", final: false });
        expect(decideView({ now: now + (VIEW_CACHE_DAYS + 1) * day, cached }).view).toBe("film");
        expect(decideView({ now, cached: "0:wall:" + now }).view).toBe("film");
        expect(decideView({ now, cached: "garbage" }).view).toBe("film");
    });
});

describe("gpuVerdict (stage 2, before three.js)", () => {
    it("keeps the film on a real GPU, and on WebGPU-only browsers", () => {
        expect(gpuVerdict({ webgl2: true, webgpu: false, renderer: "ANGLE (NVIDIA GeForce RTX 3060)" })).toBe("film");
        expect(gpuVerdict({ webgl2: true, webgpu: true, renderer: "Apple M2" })).toBe("film");
        expect(gpuVerdict({ webgl2: false, webgpu: true, renderer: "" })).toBe("film");
    });

    it("sends software rendering and no WebGL to plain text", () => {
        expect(gpuVerdict({ webgl2: false, webgpu: false, renderer: "" })).toBe("text");
        expect(gpuVerdict({ webgl2: true, webgpu: false, renderer: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))" })).toBe("text");
        expect(gpuVerdict({ webgl2: true, webgpu: false, renderer: "llvmpipe (LLVM 17.0.6, 256 bits)" })).toBe("text");
        expect(gpuVerdict({ webgl2: true, webgpu: false, renderer: "software (performance caveat)" })).toBe("text");
    });
});

describe("frameVerdict (stage 3, while running)", () => {
    const frames = (ms: number, n = WARMUP_FRAMES + SAMPLE_FRAMES) => Array.from({ length: n }, () => ms);

    it("uses the median after the warm-up", () => {
        expect(frameVerdict(frames(16.7))).toBe("ok");
        expect(frameVerdict(frames(70))).toBe("slow");
        // Slow shader compilation in the warm-up does not count.
        expect(frameVerdict([...frames(400, WARMUP_FRAMES), ...frames(16.7, SAMPLE_FRAMES)])).toBe("ok");
        // A few hitches do not move the median.
        expect(frameVerdict([...frames(16.7), 300, 300, 300])).toBe("ok");
    });

    it("calls a device slow when the time cap ends the sample first", () => {
        // 250 ms frames: about 10 in a 2.5 s window, all inside the warm-up.
        expect(frameVerdict(Array.from({ length: 10 }, () => 250))).toBe("slow");
        expect(frameVerdict(Array.from({ length: 5 }, () => 520), 50, 0)).toBe("slow");
        // Two long compile frames and nothing else is not a verdict.
        expect(frameVerdict([1300, 1300])).toBe("unknown");
    });

    it("does not judge on too few frames", () => {
        // A short window that ended early (tab hidden, page left) is not a verdict.
        expect(frameVerdict(frames(16.7, WARMUP_FRAMES + 10))).toBe("unknown");
    });
});

describe("startTier and step-down", () => {
    it("starts phones, tablets and small machines on medium", () => {
        expect(startTier({ coarse: true, shortSide: 390 })).toBe("medium");
        expect(startTier({ coarse: false, shortSide: 600 })).toBe("medium");
        expect(startTier({ coarse: false, shortSide: 900, cores: 4 })).toBe("medium");
        expect(startTier({ coarse: false, shortSide: 900, cores: 8 })).toBe("high");
        expect(startTier({ coarse: false, shortSide: 900 })).toBe("high");
    });

    it("steps down under 25 fps, well before the 20 fps handover", () => {
        const frames = (ms: number) => Array.from({ length: WARMUP_FRAMES + SAMPLE_FRAMES }, () => ms);
        expect(frameVerdict(frames(45), STEP_DOWN_MS)).toBe("slow");
        expect(frameVerdict(frames(45))).toBe("ok");
    });

    it("leaves a healthy device capped at 30 Hz alone", () => {
        const frames = Array.from({ length: WARMUP_FRAMES + SAMPLE_FRAMES }, () => 33.4);
        expect(frameVerdict(frames, STEP_DOWN_MS)).toBe("ok");
    });

    it("judges a short, warm-up-free sample from a slow device", () => {
        expect(frameVerdict(Array.from({ length: 20 }, () => 100), 50, 0)).toBe("slow");
    });
});

describe("headScript (the inline copy that ships)", () => {
    /** Runs the serialised script against a fake browser and returns what it did. */
    function run(opts: { search?: string; hash?: string; ua?: string; memory?: number; lang?: string; reduced?: boolean; store?: Record<string, string> }, page: "film" | "cv" = "film") {
        const store = new Map(Object.entries(opts.store ?? {}));
        const dataset: Record<string, string> = {};
        const calls: string[] = [];
        const location = { search: opts.search ?? "", hash: opts.hash ?? "", pathname: "/", replace: (url: string) => calls.push(url) };
        const fake = {
            document: { documentElement: { dataset } },
            window: { matchMedia: (q: string) => ({ matches: !!opts.reduced && q.includes("reduce") }), localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } },
            location,
            history: { state: null, replaceState: () => {} },
            navigator: { userAgent: opts.ua ?? "Mozilla/5.0 Chrome/142", deviceMemory: opts.memory, hardwareConcurrency: 8, languages: [opts.lang ?? "en-GB"], language: opts.lang ?? "en-GB" },
        };
        const source = headScript(page === "film" ? { page, cvPath: "/cv", esPath: "/es", isEnglish: true } : { page, cvPath: "/cv" });
        new Function(...Object.keys(fake), source)(...Object.values(fake));
        return { dataset, calls, store };
    }

    it("is self-contained JavaScript", () => {
        expect(() => run({})).not.toThrow();
    });

    it("keeps a capable visitor on the film, with no redirect", () => {
        const { dataset, calls } = run({ memory: 8 });
        expect(dataset.view).toBe("film");
        expect(calls).toEqual([]);
    });

    it("does one hop only: a weak Spanish device goes straight to /cv, not through /es/", () => {
        expect(run({ memory: 2, lang: "es-ES" }).calls).toEqual(["/cv"]);
        expect(run({ memory: 8, lang: "es-ES" }).calls).toEqual(["/es"]);
    });

    it("reads the reduced-motion preference", () => {
        expect(run({ reduced: true }).calls).toEqual(["/cv"]);
    });

    it("sends old one-page links to /cv", () => {
        expect(run({ hash: "#experience" }).calls).toEqual(["/cv#experience"]);
    });

    it("lets ?view=film beat a cached downgrade, and remembers it", () => {
        const { dataset, calls, store } = run({ search: "?view=film", store: { "route:auto": encodeVerdict("wall", Date.now()) } });
        expect(dataset.view).toBe("film");
        expect(calls).toEqual([]);
        expect(store.get("route:view")).toBe("film");
        expect(run({ search: "?view=auto", store: { "route:view": "text" } }).store.has("route:view")).toBe(false);
    });

    it("never redirects a crawler", () => {
        expect(run({ ua: "Googlebot/2.1", memory: 1 }).calls).toEqual([]);
    });

    it("only records the decision on /cv", () => {
        const { dataset, calls } = run({ memory: 1 }, "cv");
        expect(dataset.view).toBe("text");
        expect(calls).toEqual([]);
    });
});
