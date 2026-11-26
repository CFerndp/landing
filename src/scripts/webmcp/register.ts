/**
 * Registers the WebMCP tools. Loaded only after `"modelContext" in document` is true, so browsers
 * without WebMCP never download it.
 */
import type { PostSummary } from "../../lib/profileQuery";
import { buildTools, type ToolContext } from "./tools";

interface ModelContext {
    registerTool(tool: object, options?: { signal?: AbortSignal }): void | Promise<void>;
}

let cached: Promise<PostSummary[]> | null = null;
const posts = () =>
    (cached ??= fetch("/blog/posts.json").then((r) => {
        if (!r.ok) throw new Error(`Could not load the post list (${r.status}).`);
        return r.json() as Promise<PostSummary[]>;
    }));

export async function registerTools(extra: Pick<ToolContext, "goToChapter"> = {}): Promise<void> {
    const modelContext = (document as Document & { modelContext?: ModelContext }).modelContext;
    if (!modelContext) return;
    const controller = new AbortController();
    window.addEventListener("pagehide", () => controller.abort(), { once: true });
    const tools = buildTools({ posts, navigate: (url) => location.assign(url), ...extra });
    await Promise.all(tools.map((tool) => modelContext.registerTool(tool, { signal: controller.signal })));
}
