import { experience, type ExperienceItem } from "./experience";
import { education, type EducationItem } from "./education";

/**
 * The Route: the home-page film tells the career as an ascent in five chapters.
 * Every experience and education entry is assigned to exactly one chapter
 * (checked when this module loads, so a missing or duplicated entry fails the build).
 */

export const CHAPTER_IDS = ["camp", "valley", "trail", "wall", "summit"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export type EntryRef = { kind: "experience"; id: string } | { kind: "education"; id: string };

export interface AltimeterReading {
    metres: number;
    year: number;
}

export interface ChapterDefinition {
    id: ChapterId;
    /** Short title shown on screen and in the document title. */
    title: string;
    /** One sentence that frames the chapter; entry details come from the data files. */
    lede: string;
    /**
     * Altimeter reading on arrival; both values rise strictly from chapter to chapter.
     * Interactive chapters also have a `to` reading that the interaction drives toward
     * (never past the next chapter's arrival reading).
     */
    altimeter: AltimeterReading & { to?: AltimeterReading };
    /** Years covered, for the caption (`null` for the opening). */
    years: { from: number; to: number } | null;
    entries: EntryRef[];
}

const exp = (id: string): EntryRef => ({ kind: "experience", id });
const edu = (id: string): EntryRef => ({ kind: "education", id });

export const chapterDefinitions: ChapterDefinition[] = [
    {
        id: "camp",
        title: "Night camp",
        lede: "The route starts in the dark. Turn on the headlamp to read the map.",
        altimeter: { metres: 1050, year: 2011 },
        years: null,
        entries: [],
    },
    {
        id: "valley",
        title: "The valley",
        lede: "Computer Science at UAM and the first teams, where the craft was learned.",
        altimeter: { metres: 1200, year: 2015 },
        years: { from: 2011, to: 2018 },
        entries: [edu("uam-bachelor"), edu("uam-master"), exp("partec"), exp("delonia")],
    },
    {
        id: "trail",
        title: "The trail",
        lede: "Mobile, frontend and a CTO role, one camp after another.",
        altimeter: { metres: 1450, year: 2018, to: { metres: 1750, year: 2023 } },
        years: { from: 2018, to: 2023 },
        entries: [exp("verisure"), exp("axel-springer"), exp("freelance"), exp("taxdown"), exp("ekonoke"), exp("altovita")],
    },
    {
        id: "wall",
        title: "The wall",
        lede: "Leading frontend, building with AI and belaying the next climbers as a teacher.",
        altimeter: { metres: 1750, year: 2024, to: { metres: 2050, year: 2026 } },
        years: { from: 2024, to: 2026 },
        entries: [exp("alira-health"), exp("hays"), exp("comillas")],
    },
    {
        id: "summit",
        title: "The summit",
        lede: "Staff Engineer at GoodHabitz, with freelance work and teaching still on the rope.",
        altimeter: { metres: 2428, year: 2026 },
        years: { from: 2026, to: 2026 },
        entries: [exp("goodhabitz")],
    },
];

/** Old home-page anchors and the `/cv` section they now live in. */
export const LEGACY_ANCHORS: Record<string, string> = {
    hero: "/cv",
    about: "/cv#about",
    experience: "/cv#experience",
    education: "/cv#education",
    skills: "/cv#skills",
    contact: "/cv#contact",
};

export type ResolvedEntry =
    | { kind: "experience"; item: ExperienceItem; ongoing: boolean }
    | { kind: "education"; item: EducationItem; ongoing: boolean };

export interface Chapter extends Omit<ChapterDefinition, "entries"> {
    index: number;
    entries: ResolvedEntry[];
}

export interface Journey {
    chapters: Chapter[];
    /** Entries still running alongside the current role (shown as a parallel path to the summit). */
    ongoing: ResolvedEntry[];
}

const isOngoing = (date: string): boolean => /present$/i.test(date.trim());

/** Resolves the chapter map against the data and returns every problem found (empty when valid). */
export function validateJourney(definitions: ChapterDefinition[], experienceItems: ExperienceItem[], educationItems: EducationItem[]): string[] {
    const errors: string[] = [];
    const ids = definitions.map((c) => c.id);
    if (ids.join() !== CHAPTER_IDS.join()) errors.push(`Chapters must be ${CHAPTER_IDS.join(", ")} in that order, got ${ids.join(", ")}.`);

    const counts = new Map<string, number>();
    for (const chapter of definitions) {
        for (const ref of chapter.entries) {
            const key = `${ref.kind}:${ref.id}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
            const known = ref.kind === "experience" ? experienceItems.some((e) => e.id === ref.id) : educationItems.some((e) => e.id === ref.id);
            if (!known) errors.push(`Chapter "${chapter.id}" references unknown ${ref.kind} entry "${ref.id}".`);
        }
    }
    const all = [
        ...experienceItems.map((e) => `experience:${e.id}`),
        ...educationItems.map((e) => `education:${e.id}`),
    ];
    for (const key of all) {
        const n = counts.get(key) ?? 0;
        if (n === 0) errors.push(`Entry ${key} is not assigned to any chapter.`);
        if (n > 1) errors.push(`Entry ${key} is assigned to ${n} chapters.`);
    }
    for (let i = 0; i < definitions.length; i++) {
        const cur = definitions[i].altimeter;
        const next = definitions[i + 1]?.altimeter;
        if (next && (next.metres <= cur.metres || next.year <= cur.year)) {
            errors.push(`Altimeter must rise from "${definitions[i].id}" to "${definitions[i + 1].id}".`);
        }
        if (cur.to) {
            const { to } = cur;
            if (to.metres < cur.metres || to.year < cur.year) errors.push(`Altimeter "to" of "${definitions[i].id}" is below its arrival reading.`);
            if (next && (to.metres > next.metres || to.year > next.year)) errors.push(`Altimeter "to" of "${definitions[i].id}" passes the arrival reading of "${definitions[i + 1].id}".`);
        }
    }
    return errors;
}

export function buildJourney(definitions: ChapterDefinition[], experienceItems: ExperienceItem[], educationItems: EducationItem[]): Journey {
    const errors = validateJourney(definitions, experienceItems, educationItems);
    if (errors.length > 0) throw new Error(`Invalid journey in src/data/journey.ts:\n- ${errors.join("\n- ")}`);

    const current = experienceItems[0];
    const resolve = (ref: EntryRef): ResolvedEntry => {
        if (ref.kind === "experience") {
            const item = experienceItems.find((e) => e.id === ref.id) as ExperienceItem;
            return { kind: "experience", item, ongoing: item !== current && isOngoing(item.date) };
        }
        const item = educationItems.find((e) => e.id === ref.id) as EducationItem;
        return { kind: "education", item, ongoing: isOngoing(item.date) };
    };
    const chapters = definitions.map((c, index) => ({ ...c, index, entries: c.entries.map(resolve) }));
    return { chapters, ongoing: chapters.flatMap((c) => c.entries).filter((e) => e.ongoing) };
}

export const journey: Journey = buildJourney(chapterDefinitions, experience, education);
