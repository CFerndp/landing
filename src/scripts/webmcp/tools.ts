/**
 * WebMCP tools (spec `webmcp-tools`): built as plain objects so tests can call `execute`
 * without a browser. `register.ts` hands them to `document.modelContext`.
 */
import { CHAPTER_IDS, type ChapterId } from "../../data/journey";
import { getExperience, getProfile, getSkills, listPosts, type PostSummary } from "../../lib/profileQuery";

export interface Tool {
    name: string;
    title: string;
    description: string;
    inputSchema: object;
    annotations?: { readOnlyHint?: boolean };
    execute: (input: unknown) => Promise<unknown>;
}

export interface ToolContext {
    /** Loads the post list (`/blog/posts.json`). */
    posts: () => Promise<PostSummary[]>;
    navigate: (url: string) => void;
    /** Home page only: moves the film and resolves with the chapter title after the transition. */
    goToChapter?: (id: ChapterId) => Promise<string>;
}

const obj = (properties: Record<string, object> = {}, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const args = (input: unknown) => (input && typeof input === "object" ? (input as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export function buildTools(ctx: ToolContext): Tool[] {
    const tools: Tool[] = [
        {
            name: "get_profile",
            title: "Get profile",
            description: "Cristian Fernandez's summary, current role, location, education, contact links and CV URLs.",
            inputSchema: obj(),
            annotations: { readOnlyHint: true },
            execute: async () => getProfile(),
        },
        {
            name: "get_experience",
            title: "Get work experience",
            description: "Work experience, newest first. Optional filters: company name, a year the job covers, or a technology mentioned in it.",
            inputSchema: obj({
                company: { type: "string", description: "Company name or part of it, e.g. GoodHabitz" },
                year: { type: "integer", description: "A year the job covers, e.g. 2020" },
                technology: { type: "string", description: "A technology or skill, e.g. React" },
            }),
            annotations: { readOnlyHint: true },
            execute: async (input) => {
                const a = args(input);
                const year = typeof a.year === "number" ? a.year : Number(a.year) || undefined;
                return getExperience({ company: str(a.company), technology: str(a.technology), year });
            },
        },
        {
            name: "get_skills",
            title: "Get skills",
            description: "Skills grouped by category. Optional filter: category name, e.g. Frontend.",
            inputSchema: obj({ category: { type: "string", description: "Category name or part of it" } }),
            annotations: { readOnlyHint: true },
            execute: async (input) => getSkills({ category: str(args(input).category) }),
        },
        {
            name: "list_blog_posts",
            title: "List blog posts",
            description: "Published blog posts with title, date, URL and tags, newest first. Optional filters: category (tech, personal, adventures) or tag.",
            inputSchema: obj({
                category: { type: "string", description: "tech, personal or adventures" },
                tag: { type: "string", description: "A tag, e.g. DevOps" },
            }),
            annotations: { readOnlyHint: true },
            execute: async (input) => {
                const a = args(input);
                return listPosts(await ctx.posts(), { category: str(a.category), tag: str(a.tag) });
            },
        },
        {
            name: "open_blog_post",
            title: "Open a blog post",
            description: "Navigates the page to a blog post. Takes the post slug from list_blog_posts.",
            inputSchema: obj({ slug: { type: "string", description: "Post slug, e.g. vps-coolify" } }, ["slug"]),
            execute: async (input) => {
                const slug = str(args(input).slug);
                const post = (await ctx.posts()).find((p) => p.slug === slug);
                if (!post) throw new Error(`Unknown post "${slug ?? ""}". Call list_blog_posts for the slugs.`);
                ctx.navigate(`/blog/${post.slug}`);
                return { opened: post.url, title: post.title };
            },
        },
    ];
    if (ctx.goToChapter) {
        const go = ctx.goToChapter;
        tools.push({
            name: "go_to_chapter",
            title: "Go to a chapter of The Route",
            description: `Moves the film on this page to a chapter and resolves when the transition ends. Chapters: ${CHAPTER_IDS.join(", ")}.`,
            inputSchema: obj({ chapter: { type: "string", enum: [...CHAPTER_IDS], description: "Chapter id" } }, ["chapter"]),
            execute: async (input) => {
                const id = str(args(input).chapter);
                if (!id || !(CHAPTER_IDS as readonly string[]).includes(id)) {
                    throw new Error(`Unknown chapter "${id ?? ""}". Valid chapters: ${CHAPTER_IDS.join(", ")}.`);
                }
                return { chapter: id, title: await go(id as ChapterId) };
            },
        });
    }
    return tools;
}
