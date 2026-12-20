import { MatchLogic, MatchMode, Query, QuickDate, SearchField } from "./types";
import { normaliseQuery } from "./query";
import { Language, LanguageSetting, t } from "./i18n";
import { DateFormat, DATE_FORMATS, QUICK_DATES } from "./dates";

/** Where the reader options appear.
 * auto   – a second row under the search bar when the visual is tall enough
 *          (about 70 px), otherwise one row with an options button (0.5.4 default);
 * oneRow – always one row; the options replace the search row on demand;
 * off    – search only, no reader options;
 * dropdown (1.1.0) – one row with an Options button that opens a panel
 *          inside the visual; below DROPDOWN_MIN_HEIGHT it works like auto. */
export type OptionsLayout = "auto" | "oneRow" | "off" | "dropdown";
/** Height (px) the dropdown panel needs; shorter visuals use the inline row. */
export const DROPDOWN_MIN_HEIGHT = 200;

/** Everything the creator sets in the Format pane. Colours are hex strings;
 * the visual fills unset colours from the report theme before calling
 * compactOptions(), so these defaults are only a last-resort fallback
 * (Power BI's default theme). */
export interface CompactOptions {
    // Search (creator defaults; mode/logic/ignoreAccents/autoSearch can be changed by readers for their session)
    mode: MatchMode; logic: MatchLogic; ignoreAccents: boolean; autoSearch: boolean;
    showFieldNames: boolean; placeholder: string;
    // Options row
    layout: OptionsLayout;
    showMatch: boolean; showFields: boolean; showLogic: boolean; showDate: boolean; showMore: boolean; showCount: boolean;
    // Search bar
    barHeight: number; radius: number; background: string; shadow: boolean;
    // Border
    borderShow: boolean; borderColor: string; borderWidth: number; focusColor: string;
    // Text (fontSize in points, like the rest of Power BI's Format pane)
    fontFamily: string; fontSize: number; textColor: string; secondaryColor: string;
    // Accent
    accent: string; iconColor: string;
    // 1.1.0 search timing and display
    /** Characters typed before search-as-you-type starts (Enter always searches). */
    minChars: number;
    /** Milliseconds to wait after the last key before searching as you type. */
    searchDelay: number;
    showClear: boolean;
    /** Word after the match count ("10 deliveries"); "" = matches. */
    countWord: string;
    showTips: boolean;
    // 1.1.0 dates and help
    dateFormat: DateFormat;
    quickDates: QuickDate[];
    showWelcome: boolean;
    language: LanguageSetting;
}

export const DEFAULT_FONT = "Segoe UI, wf_segoe-ui_normal, helvetica, arial, sans-serif";
export const COMPACT_DEFAULTS: Readonly<CompactOptions> = Object.freeze({
    mode: "contains", logic: "any", ignoreAccents: true, autoSearch: true,
    showFieldNames: false, placeholder: "",
    layout: "auto",
    showMatch: true, showFields: true, showLogic: true, showDate: true, showMore: true, showCount: true,
    barHeight: 36, radius: 4, background: "#FFFFFF", shadow: false,
    borderShow: true, borderColor: "#B3B0AD", borderWidth: 1, focusColor: "#118DFF",
    fontFamily: DEFAULT_FONT, fontSize: 10, textColor: "#252423", secondaryColor: "#605E5C",
    accent: "#118DFF", iconColor: "#118DFF",
    minChars: 1, searchDelay: 400, showClear: true, countWord: "", showTips: true,
    dateFormat: "dMonY", quickDates: [...QUICK_DATES], showWelcome: true, language: "auto",
} as CompactOptions);
/** Format-pane switch for each quick date (Dates card). */
export const QUICK_DATE_KEYS: Record<QuickDate, string> = { today: "quickToday", last7: "quickLast7", thisMonth: "quickThisMonth", lastMonth: "quickLastMonth", thisYear: "quickThisYear" };

export const COLOUR_KEYS = ["background", "borderColor", "focusColor", "textColor", "secondaryColor", "accent", "iconColor"] as const;
export type ColourKey = typeof COLOUR_KEYS[number];

/** #rgb / #rrggbb / rgb(r,g,b) → #RRGGBB; anything else → null. Never lets
 * arbitrary text reach a CSS declaration. */
export function normaliseColour(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const v = value.trim();
    let m = /^#([\da-f])([\da-f])([\da-f])$/i.exec(v);
    if (m) return ("#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    m = /^#([\da-f]{6})$/i.exec(v);
    if (m) return "#" + m[1].toUpperCase();
    m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/i.exec(v);
    if (m && [m[1], m[2], m[3]].every(x => Number(x) <= 255)) return "#" + [m[1], m[2], m[3]].map(x => Number(x).toString(16).padStart(2, "0")).join("").toUpperCase();
    return null;
}

/** Font stacks from Power BI's font picker: names, quotes, commas, spaces,
 * hyphens and underscores only. */
export function safeFont(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const v = value.trim();
    return v.length > 0 && v.length <= 200 && /^[\w\s,'"\-]+$/.test(v) ? v : null;
}

export function compactOptions(input: unknown): CompactOptions {
    const v = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
    const d = COMPACT_DEFAULTS;
    const number = (key: keyof CompactOptions, lo: number, hi: number) =>
        typeof v[key] === "number" && Number.isFinite(v[key]) ? Math.round(Math.min(hi, Math.max(lo, v[key] as number))) : d[key] as number;
    const boolean = (key: keyof CompactOptions) => typeof v[key] === "boolean" ? v[key] as boolean : d[key] as boolean;
    const colour = (key: ColourKey) => normaliseColour(v[key]) || d[key];
    const text = (key: keyof CompactOptions, max: number) => typeof v[key] === "string" ? (v[key] as string).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : d[key] as string;
    const placeholder = text("placeholder", 80);
    const quick = new Set<QuickDate>(Array.isArray(v.quickDates) ? (v.quickDates as unknown[]).filter((q): q is QuickDate => QUICK_DATES.includes(q as QuickDate)) : QUICK_DATES);
    for (const q of QUICK_DATES) { const flag = v[QUICK_DATE_KEYS[q]]; if (typeof flag === "boolean") { if (flag) quick.add(q); else quick.delete(q); } }
    return {
        mode: ["contains", "startsWith", "exact"].includes(v.mode as string) ? v.mode as MatchMode : d.mode,
        logic: v.logic === "all" ? "all" : "any",
        ignoreAccents: boolean("ignoreAccents"), autoSearch: boolean("autoSearch"),
        showFieldNames: boolean("showFieldNames"), placeholder,
        layout: ["auto", "oneRow", "off", "dropdown"].includes(v.layout as string) ? v.layout as OptionsLayout : d.layout,
        showMatch: boolean("showMatch"), showFields: boolean("showFields"), showLogic: boolean("showLogic"),
        showDate: boolean("showDate"), showMore: boolean("showMore"), showCount: boolean("showCount"),
        barHeight: number("barHeight", 28, 52), radius: number("radius", 0, 24), background: colour("background"), shadow: boolean("shadow"),
        borderShow: boolean("borderShow"), borderColor: colour("borderColor"), borderWidth: number("borderWidth", 1, 4), focusColor: colour("focusColor"),
        fontFamily: safeFont(v.fontFamily) || d.fontFamily, fontSize: number("fontSize", 8, 18),
        textColor: colour("textColor"), secondaryColor: colour("secondaryColor"),
        accent: colour("accent"), iconColor: colour("iconColor"),
        minChars: number("minChars", 1, 5), searchDelay: number("searchDelay", 0, 2000), showClear: boolean("showClear"),
        countWord: text("countWord", 30), showTips: boolean("showTips"),
        dateFormat: DATE_FORMATS.includes(v.dateFormat as DateFormat) ? v.dateFormat as DateFormat : d.dateFormat,
        quickDates: QUICK_DATES.filter(q => quick.has(q)),
        showWelcome: boolean("showWelcome"),
        language: v.language === "en" || v.language === "nl" ? v.language : "auto",
    };
}

/** One-row bar (and dropdown bar): the full count when there is room, the
 * bare number when the visual is tight (full text on hover), nothing when it
 * is very narrow so the search text keeps its space. 1.0 hid it below 460 px. */
export function countLabel(count: number, word: string, lang: Language, width: number): { text: string; full: string } | null {
    const full = countText(count, word, lang);
    if (width >= 300 + 8 * full.length) return { text: full, full };
    if (width >= 260) return { text: count.toLocaleString(lang === "nl" ? "nl-NL" : "en-US"), full };
    return null;
}
/** "10 matches", "1 match", "No matches"; with a word: "10 deliveries", "0 deliveries". */
export function countText(count: number, word: string, lang: Language): string {
    const n = count.toLocaleString(lang === "nl" ? "nl-NL" : "en-US");
    if (word) return `${n} ${word}`;
    return count === 0 ? t(lang, "count.none") : t(lang, count === 1 ? "count.one" : "count.many", { n });
}

/** A reader change made in the options row, validated before it is applied. */
export interface SettingsResult { query: Query; options: CompactOptions; retryLoading?: boolean; action?: "apply"|"clearSearch"|"clearDate"|"resetAll"|"restoreDefaults"; valid?: boolean; error?: string; }
export function settingsResult(input: unknown, fields: readonly SearchField[], dates: readonly SearchField[] = []): SettingsResult {
    if (!input || typeof input !== "object") throw new Error("The settings response is not valid.");
    const value = input as SettingsResult;
    const opts = compactOptions(value.options);
    const query = normaliseQuery({ ...value.query, mode: opts.mode, logic: opts.logic, ignoreAccents: opts.ignoreAccents });
    const available = new Set(fields.map(f => f.id));
    if ((fields.length && !query.fieldIds.length) || query.fieldIds.some(id => !available.has(id))) {
        throw new Error("Search fields changed. Choose the fields again.");
    }
    if (query.date && !dates.some(f => f.id === query.date!.fieldId)) throw new Error("Date fields changed. Choose the date column again.");
    const action = ["apply", "clearSearch", "clearDate", "resetAll", "restoreDefaults"].includes(value.action || "") ? value.action : "apply";
    if (value.valid === false) throw new Error(value.error || "Check the search/date options.");
    return { query, options: opts, retryLoading: value.retryLoading === true, action };
}

/** Only these reader preferences may change through the options row. */
export const SEARCH_OPTION_KEYS = ["mode", "logic", "ignoreAccents", "autoSearch"] as const;
export type SearchPreferences = Partial<Pick<CompactOptions, typeof SEARCH_OPTION_KEYS[number]>>;
export function withSearchPreferences(base: CompactOptions, input: unknown): CompactOptions {
    const raw = input && typeof input === "object" ? input as Record<string, unknown> : {};
    const filtered: Record<string, unknown> = {};
    for (const key of SEARCH_OPTION_KEYS) if (Object.prototype.hasOwnProperty.call(raw, key)) filtered[key] = raw[key];
    return compactOptions({ ...base, ...filtered });
}
