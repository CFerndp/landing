import type { APIRoute } from "astro";
import { postSummaries } from "../../lib/posts";

/** Post list for the WebMCP blog tools (built statically). */
export const GET: APIRoute = async () => Response.json(await postSummaries());
