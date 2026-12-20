/*
 * Power BI Visualizations
 * Copyright (c) Microsoft Corporation. All rights reserved. MIT License.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
// Adapted from databrotherscz/text-search-slicer/src/settings.ts (MIT).
// 0.5.4: one card per topic in Power BI's Format pane. Colours the creator has
// not set show (and use) the report theme; "Reset to default" returns to it.
import type powerbi from "powerbi-visuals-api";
import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";
import { COMPACT_DEFAULTS, CompactOptions, compactOptions, ColourKey, normaliseColour } from "./core/compactOptions";
import { Language } from "./core/i18n";
import FormattingSettingsCard = formattingSettings.Card;
import FormattingSettingsSlice = formattingSettings.Slice;

/** Format-pane limits that match compactOptions() clamping. Numeric literals
 * (ValidatorType.Min = 0, Max = 1) keep the offline build free of API values. */
function range(min: number, max: number): powerbi.visuals.NumUpDownFormat {
    return { minValue: { type: 0 as powerbi.visuals.ValidatorType.Min, value: min }, maxValue: { type: 1 as powerbi.visuals.ValidatorType.Max, value: max } };
}
const colour = (value: string) => ({ value });
export const MODE_ITEMS = [{ value: "contains", displayName: "Contains" }, { value: "startsWith", displayName: "Starts with" }, { value: "exact", displayName: "Exact" }];
export const LOGIC_ITEMS = [{ value: "any", displayName: "Any selected field" }, { value: "all", displayName: "Every selected field" }];
export const LAYOUT_ITEMS = [{ value: "auto", displayName: "Second row" }, { value: "oneRow", displayName: "Options button" }, { value: "off", displayName: "Hidden" }, { value: "dropdown", displayName: "Dropdown" }];
export const DATE_FORMAT_ITEMS = [{ value: "dMonY", displayName: "20 Dec 2026" }, { value: "dmy", displayName: "20-12-2026" }, { value: "ymd", displayName: "2026-12-20" }];
export const LANGUAGE_ITEMS = [{ value: "auto", displayName: "Follow Power BI" }, { value: "en", displayName: "English" }, { value: "nl", displayName: "Nederlands" }];
const D = COMPACT_DEFAULTS;

export class SearchCard extends FormattingSettingsCard {
    public mode = new formattingSettings.ItemDropdown({ name: "mode", displayName: "Match type", items: MODE_ITEMS, value: MODE_ITEMS[0] });
    public logic = new formattingSettings.ItemDropdown({ name: "logic", displayName: "Match in", items: LOGIC_ITEMS, value: LOGIC_ITEMS[0] });
    public ignoreAccents = new formattingSettings.ToggleSwitch({ name: "ignoreAccents", displayName: "Ignore accents", value: D.ignoreAccents });
    public autoSearch = new formattingSettings.ToggleSwitch({ name: "autoSearch", displayName: "Search as you type", value: D.autoSearch });
    public placeholder = new formattingSettings.TextInput({ name: "placeholder", displayName: "Placeholder text", value: D.placeholder, placeholder: "Search…" });
    public showFieldNames = new formattingSettings.ToggleSwitch({ name: "showFieldNames", displayName: "Show field names", description: "Put the search field names in the empty search box.", value: D.showFieldNames });
    public minChars = new formattingSettings.NumUpDown({ name: "minChars", displayName: "Start after (characters)", description: "Search as you type starts after this many characters. Enter always searches.", value: D.minChars, options: range(1, 5) });
    public searchDelay = new formattingSettings.NumUpDown({ name: "searchDelay", displayName: "Wait after typing (ms)", description: "Pause after the last key before searching as you type.", value: D.searchDelay, options: range(0, 2000) });
    name = "searchOptions";
    displayName = "Search";
    slices: FormattingSettingsSlice[] = [this.mode, this.logic, this.ignoreAccents, this.autoSearch, this.minChars, this.searchDelay, this.placeholder, this.showFieldNames];
}

export class OptionsRowCard extends FormattingSettingsCard {
    public layout = new formattingSettings.ItemDropdown({ name: "layout", displayName: "Show options", description: "Second row: when the visual is about 70 px tall. Dropdown: about 200 px; shorter visuals use the second row.", items: LAYOUT_ITEMS, value: LAYOUT_ITEMS[0] });
    public showMatch = new formattingSettings.ToggleSwitch({ name: "showMatch", displayName: "Match type", value: D.showMatch });
    public showFields = new formattingSettings.ToggleSwitch({ name: "showFields", displayName: "Search fields", value: D.showFields });
    public showLogic = new formattingSettings.ToggleSwitch({ name: "showLogic", displayName: "Any or every field", value: D.showLogic });
    public showDate = new formattingSettings.ToggleSwitch({ name: "showDate", displayName: "Date filter", value: D.showDate });
    public showMore = new formattingSettings.ToggleSwitch({ name: "showMore", displayName: "More button (···)", description: "Ignore accents, Search as you type, Reset options and Clear all.", value: D.showMore });
    public showCount = new formattingSettings.ToggleSwitch({ name: "showCount", displayName: "Match count", value: D.showCount });
    public countWord = new formattingSettings.TextInput({ name: "countWord", displayName: "Count word", description: "For example deliveries: shows 10 deliveries. Empty shows matches.", value: D.countWord, placeholder: "matches" });
    public showClear = new formattingSettings.ToggleSwitch({ name: "showClear", displayName: "Clear button (×)", value: D.showClear });
    public showTips = new formattingSettings.ToggleSwitch({ name: "showTips", displayName: "Tips (?)", value: D.showTips });
    name = "optionsRow";
    displayName = "Reader options";
    description = "What readers can change. Switched off, the report's setting is used and readers cannot change it. The second row needs a visual about 70 px tall; the dropdown about 200 px.";
    slices: FormattingSettingsSlice[] = [this.layout, this.showMatch, this.showFields, this.showLogic, this.showDate, this.showMore, this.showCount, this.countWord, this.showClear, this.showTips];
}

export class SearchBarCard extends FormattingSettingsCard {
    public barHeight = new formattingSettings.NumUpDown({ name: "barHeight", displayName: "Row height (px)", value: D.barHeight, options: range(28, 52) });
    public radius = new formattingSettings.NumUpDown({ name: "radius", displayName: "Corner radius (px)", value: D.radius, options: range(0, 24) });
    public background = new formattingSettings.ColorPicker({ name: "background", displayName: "Background", value: colour(D.background) });
    public shadow = new formattingSettings.ToggleSwitch({ name: "shadow", displayName: "Shadow", value: D.shadow });
    name = "searchBar";
    displayName = "Search bar";
    slices: FormattingSettingsSlice[] = [this.barHeight, this.radius, this.background, this.shadow];
}

export class BorderCard extends FormattingSettingsCard {
    public show = new formattingSettings.ToggleSwitch({ name: "show", displayName: "Border", value: D.borderShow, topLevelToggle: true });
    public color = new formattingSettings.ColorPicker({ name: "color", displayName: "Colour", value: colour(D.borderColor) });
    public width = new formattingSettings.NumUpDown({ name: "width", displayName: "Width (px)", value: D.borderWidth, options: range(1, 4) });
    public focusColor = new formattingSettings.ColorPicker({ name: "focusColor", displayName: "Colour while typing", value: colour(D.focusColor) });
    name = "barBorder";
    displayName = "Border";
    slices: FormattingSettingsSlice[] = [this.show, this.color, this.width, this.focusColor];
}

export class TextCard extends FormattingSettingsCard {
    public font = new formattingSettings.FontControl({
        name: "font", displayName: "Font",
        fontFamily: new formattingSettings.FontPicker({ name: "fontFamily", displayName: "Font", value: D.fontFamily }),
        fontSize: new formattingSettings.NumUpDown({ name: "fontSize", displayName: "Text size", value: D.fontSize, options: range(8, 18) }),
    });
    public color = new formattingSettings.ColorPicker({ name: "color", displayName: "Text colour", value: colour(D.textColor) });
    public secondaryColor = new formattingSettings.ColorPicker({ name: "secondaryColor", displayName: "Hint colour", description: "Empty search box text and hints.", value: colour(D.secondaryColor) });
    name = "barText";
    displayName = "Text";
    slices: FormattingSettingsSlice[] = [this.font, this.color, this.secondaryColor];
}

export class AccentCard extends FormattingSettingsCard {
    public accent = new formattingSettings.ColorPicker({ name: "accent", displayName: "Accent colour", description: "Selected options, Apply and switches", value: colour(D.accent) });
    public iconColor = new formattingSettings.ColorPicker({ name: "iconColor", displayName: "Icon colour", value: colour(D.iconColor) });
    name = "barColors";
    displayName = "Colours";
    slices: FormattingSettingsSlice[] = [this.accent, this.iconColor];
}

export class DatesCard extends FormattingSettingsCard {
    public dateFormat = new formattingSettings.ItemDropdown({ name: "dateFormat", displayName: "Date format", items: DATE_FORMAT_ITEMS, value: DATE_FORMAT_ITEMS[0] });
    public quickToday = new formattingSettings.ToggleSwitch({ name: "quickToday", displayName: "Quick: Today", value: true });
    public quickLast7 = new formattingSettings.ToggleSwitch({ name: "quickLast7", displayName: "Quick: Last 7 days", value: true });
    public quickThisMonth = new formattingSettings.ToggleSwitch({ name: "quickThisMonth", displayName: "Quick: This month", value: true });
    public quickLastMonth = new formattingSettings.ToggleSwitch({ name: "quickLastMonth", displayName: "Quick: Last month", value: true });
    public quickThisYear = new formattingSettings.ToggleSwitch({ name: "quickThisYear", displayName: "Quick: This year", value: true });
    name = "dates";
    displayName = "Dates";
    description = "Date Filter Pro. Quick dates are worked out from today's date when a reader picks one.";
    slices: FormattingSettingsSlice[] = [this.dateFormat, this.quickToday, this.quickLast7, this.quickThisMonth, this.quickLastMonth, this.quickThisYear];
}

export class HelpCard extends FormattingSettingsCard {
    public showWelcome = new formattingSettings.ToggleSwitch({ name: "showWelcome", displayName: "Welcome screen", description: "Shows the set-up steps until the Record key and a search or date field are added.", value: D.showWelcome });
    public language = new formattingSettings.ItemDropdown({ name: "language", displayName: "Language", items: LANGUAGE_ITEMS, value: LANGUAGE_ITEMS[0] });
    name = "help";
    displayName = "Help";
    slices: FormattingSettingsSlice[] = [this.showWelcome, this.language];
}

export class VisualFormattingSettingsModel extends formattingSettings.Model {
    public searchCard = new SearchCard();
    public optionsCard = new OptionsRowCard();
    public barCard = new SearchBarCard();
    public borderCard = new BorderCard();
    public textCard = new TextCard();
    public accentCard = new AccentCard();
    public datesCard = new DatesCard();
    public helpCard = new HelpCard();
    cards: FormattingSettingsCard[] = [this.searchCard, this.optionsCard, this.datesCard, this.barCard, this.borderCard, this.textCard, this.accentCard, this.helpCard];
}

type ColourSlice = InstanceType<typeof formattingSettings.ColorPicker>;
/** Where each colour lives: [object (card) name, property name, slice]. */
export function colourSlices(model: VisualFormattingSettingsModel): Record<ColourKey, [string, string, ColourSlice]> {
    return {
        background: ["searchBar", "background", model.barCard.background],
        borderColor: ["barBorder", "color", model.borderCard.color],
        focusColor: ["barBorder", "focusColor", model.borderCard.focusColor],
        textColor: ["barText", "color", model.textCard.color],
        secondaryColor: ["barText", "secondaryColor", model.textCard.secondaryColor],
        accent: ["barColors", "accent", model.accentCard.accent],
        iconColor: ["barColors", "iconColor", model.accentCard.iconColor],
    };
}

/** Colours the creator has not set take the report theme, both in the visual
 * and in the Format pane. A colour set by the creator is kept as is. */
export function applyThemeDefaults(model: VisualFormattingSettingsModel, objects: unknown, themeDefaults: Record<ColourKey, string>): void {
    const o = (objects && typeof objects === "object" ? objects : {}) as Record<string, Record<string, unknown> | undefined>;
    // Icons and the focus border follow the accent the creator chose, unless
    // they set those colours separately; otherwise everything follows the theme.
    const chosenAccent = o.barColors?.accent !== undefined ? normaliseColour(model.accentCard.accent.value?.value) : null;
    const defaults = chosenAccent ? { ...themeDefaults, iconColor: chosenAccent, focusColor: chosenAccent } : themeDefaults;
    for (const [key, [objectName, property, slice]] of Object.entries(colourSlices(model)) as [ColourKey, [string, string, ColourSlice]][]) {
        slice.defaultColor = { value: defaults[key] };
        if (o[objectName]?.[property] === undefined) slice.value = { value: defaults[key] };
    }
}

export function readCompactOptions(model: VisualFormattingSettingsModel): CompactOptions {
    const s = model.searchCard, r = model.optionsCard, b = model.barCard, br = model.borderCard, t = model.textCard, a = model.accentCard;
    const item = (slice: { value: unknown }) => (slice.value as { value?: unknown } | undefined)?.value;
    return compactOptions({
        mode: item(s.mode), logic: item(s.logic), ignoreAccents: s.ignoreAccents.value, autoSearch: s.autoSearch.value,
        placeholder: s.placeholder.value, showFieldNames: s.showFieldNames.value,
        layout: item(r.layout), showMatch: r.showMatch.value, showFields: r.showFields.value, showLogic: r.showLogic.value,
        showDate: r.showDate.value, showMore: r.showMore.value, showCount: r.showCount.value,
        barHeight: b.barHeight.value, radius: b.radius.value, background: b.background.value?.value, shadow: b.shadow.value,
        borderShow: br.show.value, borderColor: br.color.value?.value, borderWidth: br.width.value, focusColor: br.focusColor.value?.value,
        fontFamily: t.font.fontFamily.value, fontSize: t.font.fontSize.value, textColor: t.color.value?.value, secondaryColor: t.secondaryColor.value?.value,
        accent: a.accent.value?.value, iconColor: a.iconColor.value?.value,
        minChars: s.minChars.value, searchDelay: s.searchDelay.value,
        showClear: r.showClear.value, countWord: r.countWord.value, showTips: r.showTips.value,
        dateFormat: item(model.datesCard.dateFormat), quickToday: model.datesCard.quickToday.value, quickLast7: model.datesCard.quickLast7.value,
        quickThisMonth: model.datesCard.quickThisMonth.value, quickLastMonth: model.datesCard.quickLastMonth.value, quickThisYear: model.datesCard.quickThisYear.value,
        showWelcome: model.helpCard.showWelcome.value, language: item(model.helpCard.language),
    });
}

/** 1.1.0: Dutch names for the Format pane. English is written in the classes
 * above; keys are "card", "card.slice" and "card.slice=value" (list items). */
const FORMAT_NL: Record<string, string> = {
    "searchOptions": "Zoeken", "searchOptions.mode": "Zoektype", "searchOptions.logic": "Treffer in", "searchOptions.ignoreAccents": "Accenten negeren",
    "searchOptions.autoSearch": "Zoeken tijdens typen", "searchOptions.minChars": "Starten na (tekens)", "searchOptions.minChars#": "Zoeken tijdens typen begint na dit aantal tekens. Enter zoekt altijd.",
    "searchOptions.searchDelay": "Wachttijd (ms)", "searchOptions.searchDelay#": "Pauze na de laatste toets voordat er tijdens typen wordt gezocht.",
    "searchOptions.placeholder": "Tekst in leeg vak", "searchOptions.showFieldNames": "Veldnamen tonen", "searchOptions.showFieldNames#": "Zet de namen van de zoekvelden in het lege zoekvak.",
    "searchOptions.mode=contains": "Bevat", "searchOptions.mode=startsWith": "Begint met", "searchOptions.mode=exact": "Exact",
    "searchOptions.logic=any": "Eén gekozen veld", "searchOptions.logic=all": "Elk gekozen veld",
    "optionsRow": "Opties voor lezers", "optionsRow#": "Wat lezers kunnen wijzigen. Uitgeschakeld geldt de instelling van het rapport en kunnen lezers die niet wijzigen. De tweede rij vraagt een visual van ongeveer 70 px hoog; de keuzelijst ongeveer 200 px.",
    "optionsRow.layout": "Opties tonen", "optionsRow.layout#": "Tweede rij: als het visual ongeveer 70 px hoog is. Keuzelijst: ongeveer 200 px; lagere visuals gebruiken de tweede rij.", "optionsRow.layout=auto": "Tweede rij", "optionsRow.layout=oneRow": "Optieknop", "optionsRow.layout=off": "Verborgen", "optionsRow.layout=dropdown": "Keuzelijst",
    "optionsRow.showMatch": "Zoektype", "optionsRow.showFields": "Zoekvelden", "optionsRow.showLogic": "Eén of elk veld", "optionsRow.showDate": "Datumfilter",
    "optionsRow.showMore": "Meer-knop (···)", "optionsRow.showMore#": "Accenten negeren, Zoeken tijdens typen, Opties herstellen en Alles wissen.", "optionsRow.showCount": "Aantal resultaten", "optionsRow.countWord": "Woord bij aantal",
    "optionsRow.countWord#": "Bijvoorbeeld leveringen: toont 10 leveringen. Leeg toont resultaten.", "optionsRow.showClear": "Wisknop (×)", "optionsRow.showTips": "Tips (?)",
    "dates": "Datums", "dates#": "Date Filter Pro. Snelle datums worden berekend vanaf de datum van vandaag als een lezer er een kiest.", "dates.dateFormat": "Datumnotatie",
    "dates.quickToday": "Snel: Vandaag", "dates.quickLast7": "Snel: 7 dagen", "dates.quickThisMonth": "Snel: Deze maand",
    "dates.quickLastMonth": "Snel: Vorige maand", "dates.quickThisYear": "Snel: Dit jaar", "dates.dateFormat=dMonY": "20 dec 2026",
    "searchBar": "Zoekbalk", "searchBar.barHeight": "Rijhoogte (px)", "searchBar.radius": "Hoekradius (px)", "searchBar.background": "Achtergrond", "searchBar.shadow": "Schaduw",
    "barBorder": "Rand", "barBorder.show": "Rand", "barBorder.color": "Kleur", "barBorder.width": "Breedte (px)", "barBorder.focusColor": "Kleur tijdens typen",
    "barText": "Tekst", "barText.font": "Lettertype", "barText.color": "Tekstkleur", "barText.secondaryColor": "Hintkleur", "barText.secondaryColor#": "Tekst in het lege zoekvak en hints.",
    "barColors": "Kleuren", "barColors.accent": "Accentkleur", "barColors.accent#": "Gekozen opties, Toepassen en schakelaars", "barColors.iconColor": "Pictogramkleur",
    "help": "Help", "help.showWelcome": "Welkomstscherm", "help.showWelcome#": "Toont de stappen tot de Record key en een zoek- of datumveld zijn toegevoegd.", "help.language": "Taal", "help.language=auto": "Volg Power BI",
};
type Named = { name?: string; displayName?: string; description?: string; items?: { value: unknown; displayName: string }[]; value?: unknown };
export function localiseFormatting(model: VisualFormattingSettingsModel, lang: Language): void {
    if (lang !== "nl") return;
    for (const card of model.cards as unknown as (Named & { slices?: Named[] })[]) {
        const c = card.name || "";
        if (FORMAT_NL[c]) card.displayName = FORMAT_NL[c];
        if (FORMAT_NL[c + "#"]) card.description = FORMAT_NL[c + "#"];
        for (const slice of card.slices || []) {
            const k = c + "." + (slice.name || "");
            if (FORMAT_NL[k]) slice.displayName = FORMAT_NL[k];
            if (FORMAT_NL[k + "#"]) slice.description = FORMAT_NL[k + "#"];
            if (Array.isArray(slice.items)) {
                const current = (slice.value as { value?: unknown } | undefined)?.value;
                slice.items = slice.items.map(i => ({ ...i, displayName: FORMAT_NL[k + "=" + String(i.value)] || i.displayName }));
                const chosen = slice.items.find(i => i.value === current);
                if (chosen) slice.value = chosen;
            }
        }
    }
}
