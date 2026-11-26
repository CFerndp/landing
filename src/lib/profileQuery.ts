/**
 * Pure queries over `src/data`: the single source for the WebMCP tools, `/cv.md`, `llms.txt`
 * and the JSON-LD. No DOM and no Astro APIs, so they run in tests, at build time and in the browser.
 */
import { contact } from "../data/contact";
import { education, type EducationItem } from "../data/education";
import { experience, type ExperienceItem } from "../data/experience";
import { profile } from "../data/profile";
import { skills } from "../data/skills";

export const SITE = "https://cferndp.com";
export const CV_URL = `${SITE}/cv`;
export const CV_PDF_URL = `${SITE}/cv_cristian_fernandez.pdf`;

/** "📍 Madrid, Spain" → "Madrid, Spain". */
export const location = () => profile.location.replace(/^\S*📍\S*\s*/u, "").trim();

/** First and last year an entry covers; "Present" is `now`. */
export function yearsOf(date: string, now = new Date().getFullYear()): [number, number] {
    const years = (date.match(/\d{4}/g) ?? []).map(Number);
    const from = years[0] ?? now;
    const to = /present/i.test(date) ? now : (years[1] ?? from);
    return [from, to];
}

const links = () =>
    contact.map((c) => ({ label: c.label, url: c.value, display: c.displayValue }));

export function getProfile() {
    const current = experience.find((e) => /present/i.test(e.date)) ?? experience[0];
    return {
        name: profile.name,
        headline: profile.subtitle,
        location: location(),
        summary: profile.bio.join("\n\n"),
        currentRole: { role: current.role, company: current.company, since: yearsOf(current.date)[0] },
        education: education.map((e) => ({ degree: e.degree, school: e.school, date: e.date })),
        contact: links(),
        cvUrl: CV_URL,
        cvPdfUrl: CV_PDF_URL,
    };
}

export interface ExperienceFilter {
    company?: string;
    year?: number;
    technology?: string;
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function getExperience(filter: ExperienceFilter = {}) {
    const matches = experience.filter((e: ExperienceItem) => {
        if (filter.company && !norm(e.company).includes(norm(filter.company))) return false;
        if (filter.year) {
            const [from, to] = yearsOf(e.date);
            if (filter.year < from || filter.year > to) return false;
        }
        if (filter.technology && !norm([e.role, ...e.items].join(" ")).includes(norm(filter.technology))) return false;
        return true;
    });
    const entries = matches.map((e) => ({ id: e.id, role: e.role, company: e.company, date: e.date, highlights: e.items }));
    if (entries.length) return { entries };
    const companies = [...new Set(experience.map((e) => e.company))];
    return { entries, message: `No experience matches. Companies: ${companies.join(", ")}.` };
}

export function getEducation(): { degree: string; school: string; date: string; details: string[] }[] {
    return education.map((e: EducationItem) => ({ degree: e.degree, school: e.school, date: e.date, details: e.details }));
}

export function getSkills(filter: { category?: string } = {}) {
    const categories = skills
        .filter((c) => !filter.category || norm(c.title).includes(norm(filter.category)))
        .map((c) => ({ category: c.title, skills: c.tags.map((t) => t.label) }));
    if (categories.length) return { categories };
    return { categories, message: `No category matches. Categories: ${skills.map((c) => c.title).join(", ")}.` };
}

export interface PostSummary {
    slug: string;
    title: string;
    description: string;
    date: string;
    category: string;
    tags: string[];
    url: string;
}

export function listPosts(posts: PostSummary[], filter: { category?: string; tag?: string } = {}) {
    const matches = posts.filter(
        (p) =>
            (!filter.category || norm(p.category) === norm(filter.category)) &&
            (!filter.tag || p.tags.some((t) => norm(t) === norm(filter.tag as string))),
    );
    if (matches.length) return { posts: matches };
    const tags = [...new Set(posts.flatMap((p) => p.tags))];
    return { posts: matches, message: `No post matches. Tags: ${tags.join(", ")}.` };
}

/** The whole profile in markdown, for `/cv.md` (same entries and order as `/cv`). */
export function cvMarkdown(): string {
    const p = getProfile();
    const lines = [
        `# ${p.name}`,
        "",
        `${p.headline} · ${p.location}`,
        "",
        "## About",
        "",
        ...profile.bio.flatMap((b) => [b, ""]),
        "## Experience",
        "",
    ];
    for (const e of experience) {
        lines.push(`### ${e.role} — ${e.company}`, "", `${e.date}`, "");
        for (const item of e.items) lines.push(`- ${item}`);
        if (e.items.length) lines.push("");
    }
    lines.push("## Education", "");
    for (const e of education) {
        lines.push(`### ${e.degree}`, "", `${e.school} · ${e.date}`, "");
        for (const d of e.details) lines.push(`- ${d}`);
        if (e.details.length) lines.push("");
    }
    lines.push("## Skills", "");
    for (const c of skills) lines.push(`- **${c.title}:** ${c.tags.map((t) => t.label).join(", ")}`);
    lines.push("", "## Contact", "");
    for (const c of p.contact) lines.push(`- ${c.label}: ${c.url.replace(/^mailto:/, "")}`);
    lines.push(`- CV (PDF): ${p.cvPdfUrl}`, "");
    return lines.join("\n");
}
