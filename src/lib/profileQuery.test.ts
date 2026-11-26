import { describe, expect, it } from "vitest";
import { education } from "../data/education";
import { experience } from "../data/experience";
import { skills } from "../data/skills";
import { CHAPTER_IDS } from "../data/journey";
import { cvMarkdown, getExperience, getProfile, getSkills, listPosts, yearsOf, type PostSummary } from "./profileQuery";
import { blogPosting, jsonLd, profilePage } from "./structuredData";
import { buildTools } from "../scripts/webmcp/tools";

const posts: PostSummary[] = [
    { slug: "vps-coolify", title: "VPS", description: "d", date: "2026-04-30", category: "tech", tags: ["DevOps", "VPS"], url: "https://cferndp.com/blog/vps-coolify" },
    { slug: "trip", title: "Trip", description: "d", date: "2026-01-01", category: "adventures", tags: ["Mountains"], url: "https://cferndp.com/blog/trip" },
];

describe("profileQuery", () => {
    it("reads years, with Present as the current year", () => {
        expect(yearsOf("2018 — 2019")).toEqual([2018, 2019]);
        expect(yearsOf("2026", 2030)).toEqual([2026, 2026]);
        expect(yearsOf("2019 — Present", 2030)).toEqual([2019, 2030]);
    });

    it("gives the profile with the current role and CV links", () => {
        const p = getProfile();
        expect(p.currentRole).toMatchObject({ role: experience[0].role, company: experience[0].company });
        expect(p.location).not.toContain("📍");
        expect(p.cvUrl).toBe("https://cferndp.com/cv");
        expect(p.education).toHaveLength(education.length);
    });

    it("filters experience by company, year and technology", () => {
        expect(getExperience({ company: "goodhabitz" }).entries.map((e) => e.id)).toEqual(["goodhabitz"]);
        expect(getExperience({ year: 2016 }).entries.length).toBeGreaterThan(0);
        expect(getExperience({ year: 2016 }).entries.every((e) => yearsOf(e.date)[0] <= 2016)).toBe(true);
        expect(getExperience({ technology: "react" }).entries.length).toBeGreaterThan(0);
    });

    it("names the companies when nothing matches", () => {
        const none = getExperience({ company: "Nowhere Inc" });
        expect(none.entries).toEqual([]);
        expect(none.message).toContain("GoodHabitz");
    });

    it("filters skills and posts", () => {
        expect(getSkills({ category: "front" }).categories.map((c) => c.category)).toEqual(["Frontend"]);
        expect(getSkills({ category: "cooking" }).message).toContain("Frontend");
        expect(listPosts(posts, { tag: "devops" }).posts.map((p) => p.slug)).toEqual(["vps-coolify"]);
        expect(listPosts(posts, { category: "adventures" }).posts.map((p) => p.slug)).toEqual(["trip"]);
        expect(listPosts(posts, { tag: "nope" }).message).toContain("DevOps");
    });

    it("puts every /cv entry in the markdown CV, in order", () => {
        const md = cvMarkdown();
        let last = -1;
        for (const e of experience) {
            const at = md.indexOf(`### ${e.role} — ${e.company}`);
            expect(at, e.id).toBeGreaterThan(last);
            last = at;
        }
        for (const e of education) expect(md).toContain(e.degree);
        for (const c of skills) for (const t of c.tags) expect(md).toContain(t.label);
    });
});

describe("structured data", () => {
    it("describes a ProfilePage about a Person, from the data", () => {
        const page = profilePage("https://cferndp.com/", "The Route");
        expect(page["@type"]).toBe("ProfilePage");
        expect(page.mainEntity).toMatchObject({ "@type": "Person", name: "Cristian Fernandez", jobTitle: experience[0].role, worksFor: { name: experience[0].company } });
        expect(page.mainEntity.sameAs).toContain("https://github.com/CFerndp");
        expect(page.mainEntity.alumniOf.length).toBeGreaterThan(0);
    });

    it("describes a BlogPosting with its author", () => {
        const post = blogPosting({ url: "https://cferndp.com/blog/x", title: "T", description: "D", published: new Date("2026-04-30"), image: "https://cferndp.com/og/route.jpg", tags: ["a"] });
        expect(post).toMatchObject({ "@type": "BlogPosting", headline: "T", datePublished: "2026-04-30T00:00:00.000Z" });
        expect(post.author.name).toBe("Cristian Fernandez");
    });

    it("cannot break out of its script tag", () => {
        expect(jsonLd({ a: "</script><script>alert(1)</script>" })).not.toContain("</script>");
    });
});

describe("WebMCP tools", () => {
    const navigated: string[] = [];
    const moved: string[] = [];
    const ctx = { posts: async () => posts, navigate: (u: string) => navigated.push(u) };
    const byName = (tools: ReturnType<typeof buildTools>) => Object.fromEntries(tools.map((t) => [t.name, t]));

    it("registers the read-only tools everywhere, and go_to_chapter only with a film", () => {
        const plain = byName(buildTools(ctx));
        expect(Object.keys(plain).sort()).toEqual(["get_experience", "get_profile", "get_skills", "list_blog_posts", "open_blog_post"]);
        for (const name of ["get_profile", "get_experience", "get_skills", "list_blog_posts"]) expect(plain[name].annotations?.readOnlyHint, name).toBe(true);
        expect(plain.open_blog_post.annotations?.readOnlyHint).toBeUndefined();
        const film = byName(buildTools({ ...ctx, goToChapter: async (id) => (moved.push(id), id) }));
        expect(film.go_to_chapter.annotations?.readOnlyHint).toBeUndefined();
    });

    it("returns every /cv entry and nothing else (parity)", async () => {
        const t = byName(buildTools(ctx));
        const exp = (await t.get_experience.execute({})) as ReturnType<typeof getExperience>;
        expect(exp.entries.map((e) => e.id)).toEqual(experience.map((e) => e.id));
        const sk = (await t.get_skills.execute({})) as ReturnType<typeof getSkills>;
        expect(sk.categories.flatMap((c) => c.skills)).toEqual(skills.flatMap((c) => c.tags.map((x) => x.label)));
        const prof = (await t.get_profile.execute({})) as ReturnType<typeof getProfile>;
        expect(prof.education.map((e) => e.degree)).toEqual(education.map((e) => e.degree));
    });

    it("opens a known post and rejects an unknown slug", async () => {
        const t = byName(buildTools(ctx));
        await expect(t.open_blog_post.execute({ slug: "vps-coolify" })).resolves.toMatchObject({ title: "VPS" });
        expect(navigated).toContain("/blog/vps-coolify");
        await expect(t.open_blog_post.execute({ slug: "nope" })).rejects.toThrow(/list_blog_posts/);
    });

    it("moves the film, and refuses an unknown chapter without moving", async () => {
        const t = byName(buildTools({ ...ctx, goToChapter: async (id) => (moved.push(id), `Title of ${id}`) }));
        moved.length = 0;
        await expect(t.go_to_chapter.execute({ chapter: "wall" })).resolves.toEqual({ chapter: "wall", title: "Title of wall" });
        await expect(t.go_to_chapter.execute({ chapter: "moon" })).rejects.toThrow(CHAPTER_IDS.join(", "));
        expect(moved).toEqual(["wall"]);
    });
});
