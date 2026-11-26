import { createMusic, type Music, type MusicState } from "./music";

/**
 * Synthesised soundscape for The Route (Web Audio, no audio files).
 * Layers: fire, insects, wind and birds, mixed per chapter with gain ramps.
 */

export type Layer = "fire" | "insects" | "wind" | "birds";
export type Mix = Record<Layer, number>;

export const LAYERS: readonly Layer[] = ["fire", "insects", "wind", "birds"];
export const SILENT_MIX: Mix = { fire: 0, insects: 0, wind: 0, birds: 0 };

const MUTE_KEY = "route:muted";
const SESSION_KEY = "route:audio";

/** Whether sound was playing earlier in this tab (for example before a language switch). */
export function soundWasOn(): boolean {
    try {
        return sessionStorage.getItem(SESSION_KEY) === "on";
    } catch {
        return false;
    }
}
const MASTER_LEVEL = 0.8;
/** Nature sits under the music so the music carries the film. */
const NATURE_LEVEL = 0.6;

export interface Soundscape {
    /** Creates or resumes the audio graph. Call only from a visitor gesture. */
    start(mix: Mix, music: MusicState): Promise<void>;
    /** Moves the music to a chapter's key and intensity over `seconds`. */
    setMusic(music: MusicState, seconds?: number): void;
    /** Music layer, for verification: RMS and the chord being held. */
    musicRms(): number;
    readonly musicChord: number[];
    /** Cross-fades all layers to a mix over `seconds`. */
    setMix(mix: Mix, seconds?: number): void;
    setMuted(muted: boolean): void;
    readonly muted: boolean;
    /** Context state, or "idle" before the first gesture. */
    readonly state: AudioContextState | "idle";
    /** Current RMS of one layer, for verification. */
    rms(layer: Layer): number;
    /** Current gain of one layer (0 before the first gesture). */
    gain(layer: Layer): number;
    dispose(): void;
}

function storedMute(): boolean {
    try {
        return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
        return false;
    }
}

function noiseBuffer(ctx: AudioContext, seconds: number, brown = false): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        if (brown) {
            last = (last + 0.02 * white) / 1.02;
            data[i] = last * 3.5;
        } else {
            data[i] = white;
        }
    }
    return buffer;
}

function loopNoise(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = Math.random() * buffer.duration * 0.5;
    source.start();
    return source;
}

export function createSoundscape(): Soundscape {
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let muted = storedMute();
    const gains = new Map<Layer, GainNode>();
    const analysers = new Map<Layer, AnalyserNode>();
    const timers: number[] = [];
    let scratch = new Float32Array(1024);
    let music: Music | null = null;

    const onVisibility = () => {
        if (!ctx) return;
        if (document.hidden) void ctx.suspend();
        else void ctx.resume();
    };

    function every(minMs: number, maxMs: number, run: () => void) {
        const tick = () => {
            if (ctx && ctx.state === "running") run();
            timers.push(window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs)));
        };
        timers.push(window.setTimeout(tick, minMs));
    }

    function layerOutput(layer: Layer): GainNode {
        const c = ctx as AudioContext;
        const gain = c.createGain();
        gain.gain.value = 0;
        const analyser = c.createAnalyser();
        analyser.fftSize = 1024;
        gain.connect(analyser);
        gain.connect(master as GainNode);
        gains.set(layer, gain);
        analysers.set(layer, analyser);
        return gain;
    }

    function buildGraph(c: AudioContext) {
        const white = noiseBuffer(c, 3);
        const brown = noiseBuffer(c, 4, true);

        // Fire: a low brown-noise roar plus random crackles.
        const fire = layerOutput("fire");
        const roar = c.createBiquadFilter();
        roar.type = "lowpass";
        roar.frequency.value = 420;
        loopNoise(c, brown).connect(roar).connect(fire);
        const crackleFilter = c.createBiquadFilter();
        crackleFilter.type = "highpass";
        crackleFilter.frequency.value = 1800;
        const crackleGain = c.createGain();
        crackleGain.gain.value = 0;
        loopNoise(c, white).connect(crackleFilter).connect(crackleGain).connect(fire);
        every(40, 260, () => {
            const t = c.currentTime;
            const peak = 0.3 + Math.random() * 0.9;
            crackleGain.gain.cancelScheduledValues(t);
            crackleGain.gain.setValueAtTime(peak, t);
            crackleGain.gain.exponentialRampToValueAtTime(0.001, t + 0.015 + Math.random() * 0.05);
        });

        // Insects: high sine clusters, chirped by a fast and a slow amplitude LFO.
        const insects = layerOutput("insects");
        for (const [freq, rate] of [
            [4300, 28],
            [4720, 31],
            [5150, 26],
        ]) {
            const osc = c.createOscillator();
            osc.frequency.value = freq;
            const amp = c.createGain();
            amp.gain.value = 0.02;
            const fast = c.createOscillator();
            fast.frequency.value = rate;
            const fastDepth = c.createGain();
            fastDepth.gain.value = 0.02;
            fast.connect(fastDepth).connect(amp.gain);
            const slow = c.createOscillator();
            slow.frequency.value = 0.6 + Math.random() * 0.5;
            const slowDepth = c.createGain();
            slowDepth.gain.value = 0.03;
            slow.connect(slowDepth).connect(amp.gain);
            osc.connect(amp).connect(insects);
            osc.start();
            fast.start();
            slow.start();
        }

        // Wind: band-passed noise whose centre and level drift slowly.
        const wind = layerOutput("wind");
        const band = c.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.value = 380;
        band.Q.value = 0.7;
        const gust = c.createGain();
        gust.gain.value = 0.7;
        loopNoise(c, white).connect(band).connect(gust).connect(wind);
        const drift = c.createOscillator();
        drift.frequency.value = 0.07;
        const driftDepth = c.createGain();
        driftDepth.gain.value = 180;
        drift.connect(driftDepth).connect(band.frequency);
        const swell = c.createOscillator();
        swell.frequency.value = 0.11;
        const swellDepth = c.createGain();
        swellDepth.gain.value = 0.3;
        swell.connect(swellDepth).connect(gust.gain);
        drift.start();
        swell.start();

        // Birds: short frequency-modulated phrases on a loose schedule, plus a quiet bed so the layer is never empty.
        const birds = layerOutput("birds");
        const bed = c.createBiquadFilter();
        bed.type = "bandpass";
        bed.frequency.value = 3200;
        bed.Q.value = 4;
        const bedGain = c.createGain();
        bedGain.gain.value = 0.05;
        loopNoise(c, white).connect(bed).connect(bedGain).connect(birds);
        every(900, 3200, () => {
            const t0 = c.currentTime;
            const notes = 2 + Math.floor(Math.random() * 4);
            const base = 2200 + Math.random() * 1800;
            for (let i = 0; i < notes; i++) {
                const t = t0 + i * (0.11 + Math.random() * 0.06);
                const osc = c.createOscillator();
                const env = c.createGain();
                osc.frequency.setValueAtTime(base * (1 + Math.random() * 0.25), t);
                osc.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t + 0.08);
                env.gain.setValueAtTime(0.0001, t);
                env.gain.exponentialRampToValueAtTime(0.25, t + 0.015);
                env.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
                osc.connect(env).connect(birds);
                osc.start(t);
                osc.stop(t + 0.1);
            }
        });
    }

    const soundscape: Soundscape = {
        async start(mix, musicState) {
            if (!ctx) {
                ctx = new AudioContext();
                master = ctx.createGain();
                master.gain.value = muted ? 0 : MASTER_LEVEL;
                // A gentle limiter so pads, bells and wind never clip together.
                const limiter = ctx.createDynamicsCompressor();
                limiter.threshold.value = -12;
                limiter.ratio.value = 4;
                master.connect(limiter).connect(ctx.destination);
                buildGraph(ctx);
                music = createMusic(ctx, musicState);
                music.output.connect(master);
                document.addEventListener("visibilitychange", onVisibility);
            }
            soundscape.setMix(mix, 2);
            const c = ctx;
            // Remembered for this tab, so moving to the other language keeps the sound on.
            c.onstatechange = () => {
                try {
                    if (c.state === "running") sessionStorage.setItem(SESSION_KEY, "on");
                } catch {
                    // Storage unavailable: the next page simply waits for a gesture.
                }
            };
            if (c.state !== "running" && !document.hidden) await c.resume().catch(() => undefined);
            c.onstatechange(new Event("statechange"));
        },
        setMix(mix, seconds = 2) {
            if (!ctx) return;
            const t = ctx.currentTime;
            for (const layer of LAYERS) {
                const gain = gains.get(layer) as GainNode;
                gain.gain.cancelScheduledValues(t);
                gain.gain.setValueAtTime(gain.gain.value, t);
                gain.gain.linearRampToValueAtTime(mix[layer] * NATURE_LEVEL, t + seconds);
            }
        },
        setMuted(next) {
            muted = next;
            try {
                localStorage.setItem(MUTE_KEY, next ? "1" : "0");
            } catch {
                // Storage can be unavailable (private mode); the choice then lasts for this page only.
            }
            if (ctx && master) master.gain.setTargetAtTime(next ? 0 : MASTER_LEVEL, ctx.currentTime, 0.15);
        },
        get muted() {
            return muted;
        },
        get state() {
            return ctx ? ctx.state : "idle";
        },
        setMusic(next, seconds = 2) {
            music?.set(next, seconds);
        },
        musicRms() {
            if (!music) return 0;
            const a = music.analyser;
            if (scratch.length !== a.fftSize) scratch = new Float32Array(a.fftSize);
            a.getFloatTimeDomainData(scratch);
            let sum = 0;
            for (const v of scratch) sum += v * v;
            return Math.sqrt(sum / scratch.length);
        },
        get musicChord() {
            return music?.chord ?? [];
        },
        gain(layer) {
            return gains.get(layer)?.gain.value ?? 0;
        },
        rms(layer) {
            const analyser = analysers.get(layer);
            if (!analyser) return 0;
            if (scratch.length !== analyser.fftSize) scratch = new Float32Array(analyser.fftSize);
            analyser.getFloatTimeDomainData(scratch);
            let sum = 0;
            for (const v of scratch) sum += v * v;
            return Math.sqrt(sum / scratch.length);
        },
        dispose() {
            timers.forEach((id) => clearTimeout(id));
            music?.stop();
            document.removeEventListener("visibilitychange", onVisibility);
            void ctx?.close();
            ctx = null;
        },
    };
    return soundscape;
}
