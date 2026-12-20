/** 1.1.0 welcome screen: which of the three field wells are filled.
 * Pure: reads the result of readBindings(), no Power BI or DOM objects. */

export interface SetupInput {
    keyTarget?: unknown; keyError?: unknown; keyName?: string;
    search: readonly { field: { displayName: string } }[];
    dates: readonly { field: { displayName: string } }[];
    issues: readonly { code: string; source?: string; role?: string }[];
}
export interface SetupSteps {
    key: { done: boolean; name: string };
    search: { done: boolean; count: number; names: string[] };
    /** Optional. `hierarchy` names a date column added as Year/Quarter/…, and
     * `hierarchyWell` the well it was dropped in. */
    dates: { done: boolean; count: number; hierarchy: string; hierarchyWell: "dates" | "search" };
    /** Searching can start: a key plus at least one search or date column. */
    complete: boolean;
    doneCount: number;
    /** The first step still open (1–3), or 3 when only the optional one is left. */
    current: 1 | 2 | 3;
}

export function setupSteps(b: SetupInput): SetupSteps {
    const keyDone = !!b.keyTarget && !b.keyError;
    const names = b.search.map(s => s.field.displayName);
    const level = b.issues.find(i => i.code === "date-hierarchy"), hierarchy = level?.source || "";
    const steps: SetupSteps = {
        key: { done: keyDone, name: keyDone ? b.keyName || "" : "" },
        search: { done: names.length > 0, count: names.length, names },
        dates: { done: b.dates.length > 0, count: b.dates.length, hierarchy, hierarchyWell: level?.role === "Search fields" ? "search" : "dates" },
        complete: keyDone && (names.length > 0 || b.dates.length > 0),
        doneCount: 0, current: 1,
    };
    steps.doneCount = [steps.key.done, steps.search.done, steps.dates.done].filter(Boolean).length;
    steps.current = !steps.key.done ? 1 : !steps.search.done && !steps.dates.done ? 2 : 3;
    return steps;
}
