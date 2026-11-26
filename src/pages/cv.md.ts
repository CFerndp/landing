import type { APIRoute } from "astro";
import { cvMarkdown } from "../lib/profileQuery";

/** The full profile in markdown, for agents and readers that prefer plain text. */
export const GET: APIRoute = () => new Response(cvMarkdown(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
