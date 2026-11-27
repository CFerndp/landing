/**
 * Which version of the site a visitor gets (design.md § 19):
 * - `film`: The Route, the 3D film on `/`;
 * - `wall`: `/cv` with the climbing-wall backdrop;
 * - `text`: `/cv` with no WebGL at all.
 *
 * The choice is made in three stages, cheapest first, so a weak machine never downloads
 * the film. Everything here is pure (no DOM) so the tests cover exactly what ships:
 * `decideView` is inlined into the page `<head>` with `Function.prototype.toString`,
 * so it MUST stay self-contained (no imports, no helpers outside its body).
 */

export type View = "film" | "wall" | "text";

/** Bump to forget every cached downgrade (e.g. after the film gets lighter). */
export const VIEW_CACHE_VERSION = 1;
/** A cached downgrade is trusted for this long; then the device gets another try. */
export const VIEW_CACHE_DAYS = 14;
export const VIEW_CHOICE_KEY = "route:view";
export const VIEW_CACHE_KEY = "route:auto";

export interface ViewSignals {
    /** `?view=` in the URL. */
    override?: string | null;
    /** A view the visitor picked by hand earlier (localStorage). */
    chosen?: string | null;
    /** A cached automatic downgrade, as written by `encodeVerdict`. */
    cached?: string | null;
    /** Crawlers always get the film page, which already serves every chapter as HTML. */
    bot?: boolean;
    saveData?: boolean;
    /** `prefers-reduced-motion: reduce`: Cristian chose the wall (scroll-driven, no camera flights) for these visitors. */
    reducedMotion?: boolean;
    /** `navigator.connection.effectiveType`: "slow-2g" | "2g" | "3g" | "4g". */
    effectiveType?: string;
    /** `navigator.deviceMemory` in GB (Chromium only, capped at 8). */
    deviceMemory?: number;
    /** `navigator.hardwareConcurrency`. */
    cores?: number;
    now: number;
}

export interface ViewDecision {
    view: View;
    /** Why: shown nowhere, kept for debugging and tests. */
    reason: string;
    /** Manual and bot decisions are final: the later stages must not downgrade them. */
    final: boolean;
}

/** Stage 1, in the page head: free, synchronous signals only. Missing signals mean "unknown", never "low". */
export function decideView(s: ViewSignals): ViewDecision {
    const isView = (v: unknown): v is View => v === "film" || v === "wall" || v === "text";
    if (s.bot) return { view: "film", reason: "crawler", final: true };
    if (isView(s.override)) return { view: s.override, reason: "url", final: true };
    if (isView(s.chosen)) return { view: s.chosen, reason: "chosen", final: true };
    if (s.cached) {
        // "<version>:<view>:<time>", written by encodeVerdict.
        const [version, view, at] = s.cached.split(":");
        const fresh = s.now - Number(at) < 14 * 24 * 3600 * 1000;
        if (version === "1" && isView(view) && fresh) return { view, reason: "cached", final: false };
    }
    if (s.saveData) return { view: "text", reason: "save-data", final: false };
    if (s.effectiveType === "slow-2g" || s.effectiveType === "2g") return { view: "text", reason: "slow network", final: false };
    if (typeof s.deviceMemory === "number" && s.deviceMemory < 2) return { view: "text", reason: "memory", final: false };
    if (s.reducedMotion) return { view: "wall", reason: "reduced motion", final: false };
    if (s.effectiveType === "3g") return { view: "wall", reason: "3g", final: false };
    if (typeof s.deviceMemory === "number" && s.deviceMemory < 4) return { view: "wall", reason: "memory", final: false };
    if (typeof s.cores === "number" && s.cores > 0 && s.cores < 4) return { view: "wall", reason: "cores", final: false };
    return { view: "film", reason: "capable", final: false };
}

/** Cache value for an automatic downgrade. */
export function encodeVerdict(view: View, now: number): string {
    return `${VIEW_CACHE_VERSION}:${view}:${now}`;
}

export interface GpuProbe {
    webgl2: boolean;
    webgpu: boolean;
    /** Unmasked renderer string, or "" when the browser hides it. */
    renderer: string;
}

/** Software rasterisers: WebGL "works" but at a few frames per second. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|software|mesa offscreen/i;

/** Stage 2, after first paint and before any three.js download: what the GPU allows. */
export function gpuVerdict(probe: GpuProbe): View {
    if (!probe.webgl2) return probe.webgpu ? "film" : "text";
    if (SOFTWARE.test(probe.renderer)) return "text";
    return "film";
}

/** Frames to drop while shaders compile and the first textures upload. */
export const WARMUP_FRAMES = 30;
/** Frames measured after the warm-up. */
export const SAMPLE_FRAMES = 90;
/** Fewest frames worth judging (a slow device may only draw this many in a sample window). */
export const MIN_FRAMES = 15;
/** A sample never lasts longer than this, so a hopeless device is not kept waiting. */
export const SAMPLE_MAX_MS = 2500;

/**
 * Stage 3, once the scene runs: the median frame time after the warm-up.
 * Under 20 fps the scene is a slideshow, and the lighter version reads better.
 */
export function frameVerdict(frameMs: number[], limitMs = 50, warmup = WARMUP_FRAMES): "ok" | "slow" | "unknown" {
    const sample = frameMs.slice(warmup).filter((ms) => ms > 0 && ms < 1000);
    if (sample.length < MIN_FRAMES) {
        // The window hit its time cap before enough frames: that itself says the device is slow.
        // Judge on everything but the first two frames (shader compilation), if a few are left.
        const elapsed = frameMs.reduce((sum, ms) => sum + Math.max(0, ms), 0);
        const rest = frameMs.slice(2).filter((ms) => ms > 0).sort((x, y) => x - y);
        if (elapsed < SAMPLE_MAX_MS * 0.9 || rest.length < 3) return "unknown";
        return rest[Math.floor(rest.length / 2)] > limitMs ? "slow" : "ok";
    }
    const sorted = [...sample].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return median > limitMs ? "slow" : "ok";
}

export type Tier = "high" | "medium" | "low";

/**
 * Starting quality of the film. Phones and tablets (coarse pointer, small screen) and machines with few
 * cores start on medium; the running check can still step down from there before handing over.
 */
export function startTier(d: { coarse: boolean; shortSide: number; cores?: number }): Tier {
    if (d.coarse || d.shortSide < 700) return "medium";
    if (typeof d.cores === "number" && d.cores > 0 && d.cores <= 4) return "medium";
    return "high";
}

/**
 * Median frame time above which the film lowers its quality one notch (25 fps). Not 33 ms: a healthy
 * device in a battery-saver mode caps rAF at 30 Hz, and its median sits right at 33.3 ms.
 */
export const STEP_DOWN_MS = 40;
/** Median frame time above which, with nothing left to lower, the film hands over to the wall (20 fps). */
export const HANDOVER_MS = 50;

/** User agents that are never redirected (search engines, link previews, audits). "google" also catches Google-InspectionTool (URL Inspection, Rich Results) and GoogleOther, which carry no "bot". */
export const BOT_UA = /bot|crawl|spider|slurp|google|lighthouse|pagespeed|headlesschrome|facebookexternalhit|embedly|preview|whatsapp|telegram/i;
