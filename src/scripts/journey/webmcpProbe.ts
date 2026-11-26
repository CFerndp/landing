import { profile } from "../../data/profile";

interface ModelContext {
    registerTool(
        tool: {
            name: string;
            title?: string;
            description: string;
            inputSchema: object;
            annotations?: { readOnlyHint?: boolean };
            execute: (input: unknown) => Promise<unknown>;
        },
        options?: { signal?: AbortSignal },
    ): void | Promise<void>;
}

/** Spike probe for task 1.8: registers one throwaway read-only tool when WebMCP is available. */
export async function probeWebMCP(): Promise<"registered" | "unsupported"> {
    const modelContext = (document as Document & { modelContext?: ModelContext }).modelContext;
    if (!modelContext) return "unsupported";

    const controller = new AbortController();
    window.addEventListener("pagehide", () => controller.abort(), { once: true });

    await modelContext.registerTool(
        {
            name: "get_profile",
            title: "Get profile",
            description: "Returns Cristian Fernandez's name, current role and location.",
            inputSchema: { type: "object", properties: {} },
            annotations: { readOnlyHint: true },
            execute: async () => ({ name: profile.name, role: profile.subtitle, location: profile.location.replace("📍 ", "") }),
        },
        { signal: controller.signal },
    );
    console.info("[route-lab] WebMCP tool registered: get_profile");
    return "registered";
}
