import { getCollection } from "astro:content";
import { SITE, type PostSummary } from "./profileQuery";

/** Published posts, newest first, as the summaries the tools, `llms.txt` and `/blog/posts.json` share. */
export async function postSummaries(): Promise<PostSummary[]> {
    const posts = await getCollection("blog", ({ data }) => !data.draft);
    return posts
        .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())
        .map((p) => ({
            slug: p.id,
            title: p.data.title,
            description: p.data.description,
            date: p.data.pubDate.toISOString().slice(0, 10),
            category: p.data.category,
            tags: p.data.tags,
            url: `${SITE}/blog/${p.id}`,
        }));
}
