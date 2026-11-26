import { BOT_UA, decideView, VIEW_CACHE_KEY, VIEW_CHOICE_KEY, type ViewDecision, type ViewSignals } from "./view";

export interface HeadConfig {
    page: "film" | "cv";
    cvPath: string;
    /** Film only: the Spanish film, for the first-visit language redirect. */
    esPath?: string;
    isEnglish?: boolean;
    choiceKey: string;
    cacheKey: string;
    bot: string;
}

/**
 * Runs in the page `<head>` before anything paints, and is inlined with `toString`, so it must
 * stay self-contained and old-browser safe (`var`, no optional chaining at runtime cost).
 * It records the decision on `<html data-view>` and does at most one redirect.
 */
export function runHead(decide: (s: ViewSignals) => ViewDecision, cfg: HeadConfig): void {
    var root = document.documentElement;
    var store: Storage | null = null;
    try {
        store = window.localStorage;
    } catch (e) {
        store = null;
    }
    var get = function (key: string) {
        try {
            return store ? store.getItem(key) : null;
        } catch (e) {
            return null;
        }
    };
    var set = function (key: string, value: string | null) {
        try {
            if (!store) return;
            if (value === null) store.removeItem(key);
            else store.setItem(key, value);
        } catch (e) {
            /* private mode */
        }
    };

    // ?view=film|wall|text is a choice by hand that sticks; ?view=auto forgets it.
    var params = new URLSearchParams(location.search);
    var override = params.get("view");
    if (override === "auto") {
        set(cfg.choiceKey, null);
        set(cfg.cacheKey, null);
        override = null;
    } else if (override === "film" || override === "wall" || override === "text") {
        set(cfg.choiceKey, override);
    }
    if (params.has("view")) {
        params.delete("view");
        var query = params.toString();
        history.replaceState(history.state, "", location.pathname + (query ? "?" + query : "") + location.hash);
    }

    var nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
    var connection = nav.connection || {};
    var decision = decide({
        override: override,
        chosen: get(cfg.choiceKey),
        cached: get(cfg.cacheKey),
        bot: new RegExp(cfg.bot, "i").test(nav.userAgent),
        saveData: connection.saveData,
        reducedMotion: !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
        effectiveType: connection.effectiveType,
        deviceMemory: nav.deviceMemory,
        cores: nav.hardwareConcurrency,
        now: Date.now(),
    });
    root.dataset.view = decision.view;
    root.dataset.viewReason = decision.reason;
    if (decision.final) root.dataset.viewFinal = "";

    if (cfg.page !== "film") return;
    // Links to the old one-page home (/#experience…) now live on /cv.
    if (/^#(about|experience|education|skills|contact)$/.test(location.hash)) {
        location.replace(cfg.cvPath + location.hash);
        return;
    }
    if (decision.view !== "film") {
        location.replace(cfg.cvPath);
        return;
    }
    // First visit with a Spanish browser goes to the Spanish film, unless a language was chosen by hand.
    if (cfg.isEnglish && cfg.esPath && !get("route:lang")) {
        var first = (nav.languages && nav.languages[0]) || nav.language || "";
        if (/^es\b/i.test(first)) location.replace(cfg.esPath + location.hash);
    }
}

/** The inline `<head>` script for a page: `runHead` and `decideView`, serialised from the tested source. */
export function headScript(cfg: Omit<HeadConfig, "choiceKey" | "cacheKey" | "bot">): string {
    const full: HeadConfig = { ...cfg, choiceKey: VIEW_CHOICE_KEY, cacheKey: VIEW_CACHE_KEY, bot: BOT_UA.source };
    return `(${runHead.toString()})(${decideView.toString()}, ${JSON.stringify(full)});`;
}
