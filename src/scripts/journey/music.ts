/**
 * Generative ambient music for The Route: a slow pad of chords and a sparse melody of
 * soft FM bells, both through a generated reverb. Each chapter sets the key, the mode,
 * the intensity and how often the bells sing. Everything is synthesised; no files.
 */

export type Mode = "minor" | "major" | "sus";

export interface MusicState {
    /** MIDI note of the key's root (45 = A2). */
    root: number;
    mode: Mode;
    /** 0..1: loudness and brightness of the whole layer. */
    intensity: number;
    /** 0..1: how often the melody plays. */
    density: number;
}

/** Chord progressions as scale degrees (0-based) for each mode, one chord every bar. */
const PROGRESSIONS: Record<Mode, number[]> = {
    minor: [0, 5, 2, 6],
    major: [0, 4, 5, 3],
    sus: [0, 3, 0, 4],
};
const SCALES: Record<Mode, number[]> = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    // Mixolydian; the voicing below swaps the third for the second to keep chords suspended.
    sus: [0, 2, 4, 5, 7, 9, 10],
};
/** Pentatonic subsets for the melody, so any note sits well over any chord. */
const PENTATONIC: Record<Mode, number[]> = {
    minor: [0, 3, 5, 7, 10],
    major: [0, 2, 4, 7, 9],
    sus: [0, 2, 5, 7, 10],
};
const BAR_SECONDS = 10;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Pure helper (tested): the chord tones, as MIDI notes, for a bar of a progression. */
export function chordNotes(state: Pick<MusicState, "root" | "mode">, bar: number): number[] {
    const scale = SCALES[state.mode];
    const degree = PROGRESSIONS[state.mode][bar % PROGRESSIONS[state.mode].length];
    const tone = (step: number) => {
        const i = degree + step;
        return state.root + scale[i % scale.length] + 12 * Math.floor(i / scale.length);
    };
    // Root, fifth-ish and tenth: an open, soft voicing; sus replaces the third with the second.
    return state.mode === "sus" ? [tone(0) - 12, tone(0), tone(1), tone(4)] : [tone(0) - 12, tone(0), tone(4), tone(2) + 12];
}

/** Pure helper (tested): a melody note from the pentatonic two octaves above the root. */
export function melodyNote(state: Pick<MusicState, "root" | "mode">, pick: number): number {
    const notes = PENTATONIC[state.mode];
    const i = Math.floor(pick * notes.length * 2) % (notes.length * 2);
    return state.root + 24 + notes[i % notes.length] + 12 * Math.floor(i / notes.length);
}

function impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return buffer;
}

export interface Music {
    /** Output to connect to the master. */
    output: GainNode;
    analyser: AnalyserNode;
    set(state: MusicState, seconds?: number): void;
    readonly state: MusicState;
    /** MIDI notes currently held by the pad (for verification). */
    readonly chord: number[];
    stop(): void;
}

export function createMusic(ctx: AudioContext, initial: MusicState): Music {
    let state = initial;
    const output = ctx.createGain();
    output.gain.value = 0;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    output.connect(analyser);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, 4.5, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(output);

    // ── Pad ─────────────────────────────────────────────────────────────────
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.Q.value = 0.4;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.16;
    padFilter.connect(padGain);
    padGain.connect(output);
    padGain.connect(reverb);
    // A slow breath on the filter keeps the pad from sounding static.
    const breath = ctx.createOscillator();
    breath.frequency.value = 0.05;
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 180;
    breath.connect(breathDepth).connect(padFilter.frequency);
    breath.start();

    const voices = [0, 1, 2, 3].map(() => {
        const a = ctx.createOscillator();
        a.type = "sawtooth";
        a.detune.value = -7;
        const b = ctx.createOscillator();
        b.type = "triangle";
        b.detune.value = 6;
        const g = ctx.createGain();
        g.gain.value = 0.25;
        a.connect(g);
        b.connect(g);
        g.connect(padFilter);
        a.start();
        b.start();
        return { a, b };
    });

    let bar = 0;
    let chord: number[] = [];
    function playChord(glide: number) {
        chord = chordNotes(state, bar);
        const t = ctx.currentTime;
        chord.forEach((note, i) => {
            voices[i].a.frequency.setTargetAtTime(hz(note), t, glide);
            voices[i].b.frequency.setTargetAtTime(hz(note), t, glide);
        });
    }

    // ── Melody: soft FM bells ───────────────────────────────────────────────
    const bells = ctx.createGain();
    bells.gain.value = 0.12;
    bells.connect(output);
    const bellSend = ctx.createGain();
    bellSend.gain.value = 0.9;
    bells.connect(bellSend).connect(reverb);

    function bell(note: number, when: number) {
        const carrier = ctx.createOscillator();
        const modulator = ctx.createOscillator();
        const modGain = ctx.createGain();
        const amp = ctx.createGain();
        const f = hz(note);
        carrier.frequency.value = f;
        modulator.frequency.value = f * 3.5;
        modGain.gain.setValueAtTime(f * 2.2, when);
        modGain.gain.exponentialRampToValueAtTime(f * 0.1, when + 1.2);
        amp.gain.setValueAtTime(0.0001, when);
        amp.gain.exponentialRampToValueAtTime(0.6, when + 0.01);
        amp.gain.exponentialRampToValueAtTime(0.0001, when + 3);
        modulator.connect(modGain).connect(carrier.frequency);
        carrier.connect(amp).connect(bells);
        carrier.start(when);
        modulator.start(when);
        carrier.stop(when + 3.1);
        modulator.stop(when + 3.1);
    }

    const timers: number[] = [];
    function scheduleBar() {
        bar += 1;
        playChord(1.2);
        timers.push(window.setTimeout(scheduleBar, BAR_SECONDS * 1000));
    }
    function scheduleBell() {
        if (ctx.state === "running" && Math.random() < 0.35 + state.density * 0.6) {
            const t = ctx.currentTime + 0.05;
            bell(melodyNote(state, Math.random()), t);
            // Now and then a second note answers the first.
            if (Math.random() < state.density * 0.5) bell(melodyNote(state, Math.random()), t + 0.35 + Math.random() * 0.4);
        }
        const gap = 3.2 - state.density * 2;
        timers.push(window.setTimeout(scheduleBell, (gap + Math.random() * gap) * 1000));
    }

    function apply(seconds: number) {
        const t = ctx.currentTime;
        output.gain.cancelScheduledValues(t);
        output.gain.setValueAtTime(output.gain.value, t);
        output.gain.linearRampToValueAtTime(0.25 + state.intensity * 0.55, t + seconds);
        padFilter.frequency.cancelScheduledValues(t);
        padFilter.frequency.setValueAtTime(padFilter.frequency.value, t);
        padFilter.frequency.linearRampToValueAtTime(450 + state.intensity * 1500, t + seconds);
    }

    padFilter.frequency.value = 450 + state.intensity * 1500;
    playChord(0.01);
    apply(3);
    timers.push(window.setTimeout(scheduleBar, BAR_SECONDS * 1000));
    timers.push(window.setTimeout(scheduleBell, 1500));

    return {
        output,
        analyser,
        set(next, seconds = 2) {
            const changedKey = next.root !== state.root || next.mode !== state.mode;
            state = next;
            if (changedKey) {
                bar = 0;
                playChord(seconds / 3);
            }
            apply(seconds);
        },
        get state() {
            return state;
        },
        get chord() {
            return chord;
        },
        stop() {
            timers.forEach((id) => clearTimeout(id));
        },
    };
}
