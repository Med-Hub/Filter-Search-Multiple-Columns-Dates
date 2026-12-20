/** 1.1.1: when nothing matches, one suggested next step the reader can click.
 * Fixed order, and only for options the report author lets readers change. */
export type NoMatchHint = "clearDate" | "tryContains" | "allFields" | "anyField" | "ignoreAccents";
export interface HintState {
    matchCount: number | null; hasDate: boolean; mode: string; allFields: boolean; logic: string; multipleFields: boolean; ignoreAccents: boolean;
    canDate: boolean; canMatch: boolean; canFields: boolean; canLogic: boolean; canMore: boolean;
}
export function noMatchHint(s: HintState): NoMatchHint | null {
    if (s.matchCount !== 0) return null;
    if (s.hasDate && s.canDate) return "clearDate";
    if (s.mode !== "contains" && s.canMatch) return "tryContains";
    if (!s.allFields && s.canFields) return "allFields";
    if (s.logic === "all" && s.multipleFields && s.canLogic) return "anyField";
    if (!s.ignoreAccents && s.canMore) return "ignoreAccents";
    return null;
}
