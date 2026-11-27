/**
 * Browser side of the view choice (src/lib/view.ts): the GPU probe, the frame sampler
 * and the downgrade. No three.js here, so it costs a few hundred bytes.
 */
import { encodeVerdict, SAMPLE_FRAMES, SAMPLE_MAX_MS, VIEW_CACHE_KEY, WARMUP_FRAMES, type GpuProbe, type View } from "../lib/view";

/** True when the head script's decision is final (crawler, URL or a choice by hand). */
export const viewIsFinal = () => "viewFinal" in document.documentElement.dataset;
export const currentView = () => (document.documentElement.dataset.view ?? "film") as View;

/**
 * One throwaway WebGL2 context. `failIfMajorPerformanceCaveat` makes the browser refuse it when it
 * would rasterise in software, which is the cheapest reliable sign of a machine without a usable GPU.
 */
export function probeGPU(): GpuProbe {
    const webgpu = "gpu" in navigator;
    const canvas = document.createElement("canvas");
    let gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) as WebGL2RenderingContext | null;
    let renderer = "";
    if (!gl) {
        // Either no WebGL2 at all, or only a software one.
        gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
        if (gl) renderer = "software (performance caveat)";
    } else {
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    }
    const webgl2 = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return { webgl2, webgpu, renderer };
}

/**
 * Frame times (ms) from requestAnimationFrame, warm-up included. Only frames drawn while the page
 * is visible and focused count: a background or occluded window gets throttled rAF (often without
 * `document.hidden`), which says nothing about the device. Losing either starts the sample again.
 */
export function sampleFrames(total = WARMUP_FRAMES + SAMPLE_FRAMES, maxMs = SAMPLE_MAX_MS): Promise<number[]> {
    return new Promise((resolve) => {
        let times: number[] = [];
        let last = 0;
        let started = performance.now();
        const reset = () => {
            times = [];
            last = 0;
            started = performance.now();
        };
        document.addEventListener("visibilitychange", reset);
        window.addEventListener("blur", reset);
        const tick = (now: number) => {
            const active = !document.hidden && document.hasFocus();
            if (!active) started = now;
            if (active && last) times.push(now - last);
            last = active ? now : 0;
            if (times.length >= total || (active && now - started > maxMs)) {
                document.removeEventListener("visibilitychange", reset);
                window.removeEventListener("blur", reset);
                resolve(times);
            } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });
}

/** Remembers an automatic downgrade for the next visits (see VIEW_CACHE_DAYS). */
export function rememberDowngrade(view: View): void {
    try {
        localStorage.setItem(VIEW_CACHE_KEY, encodeVerdict(view, Date.now()));
    } catch {
        /* private mode: decide again next time */
    }
}
