import type { APIRoute } from "astro";
import { getProfile, SITE } from "../lib/profileQuery";
import { postSummaries } from "../lib/posts";

/** llms.txt (https://llmstxt.org): what the site is and where the plain-text versions live. */
export const GET: APIRoute = async () => {
    const p = getProfile();
    const posts = await postSummaries();
    const text = [
        `# ${p.name}`,
        "",
        `> ${p.headline} at ${p.currentRole.company}, based in ${p.location}. This site tells his career as a climb through La Pedriza (a 3D film on the home page), with the full CV as text and a blog.`,
        "",
        "## Profile",
        "",
        `- [CV in markdown](${SITE}/cv.md): experience, education, skills and contact, as plain text`,
        `- [CV page](${SITE}/cv): the same content as HTML`,
        `- [CV (PDF)](${p.cvPdfUrl})`,
        `- [The Route](${SITE}/): the film; every chapter is also in the served HTML ([Spanish](${SITE}/es))`,
        "",
        "## Blog",
        "",
        ...posts.map((post) => `- [${post.title}](${post.url}): ${post.description}`),
        "",
        "## Optional",
        "",
        ...p.contact.map((c) => `- [${c.label}](${c.url})`),
        "",
    ].join("\n");
    return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
