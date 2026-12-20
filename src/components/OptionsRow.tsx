/* 0.5.4 options row (design C, chosen by Mohamed): reader options live in a
 * second row under the search bar, or replace the search row in a short visual.
 * Every choice opens as a strip in the same row, never as a pop-up, because a
 * custom visual cannot draw outside its own frame and Power BI's dialog was
 * refused in his Desktop. No native select menus, no focus mode, no dialog.
 * 1.1.0: Dutch/English text, ? tips, Date Filter Pro quick dates, a chosen
 * date format, and a "menu" variant used inside the dropdown panel. */
import * as React from 'react';
import { CompactOptions, SearchPreferences, countText } from '../core/compactOptions';
import { DateCatalogue, compactDateLabel, dateLabel, parseDayText, stepDay, nearestDay, todayDay, normaliseDateFilter, formatDay, formatExample, quickRange, QUICK_KEYS, rangeText, parseRangeText } from '../core/dates';
import { DateCondition, DateFilter, MatchLogic, MatchMode, QuickDate, SearchField } from '../core/types';
import { Language, TextKey, t, translateMessage } from '../core/i18n';
import { AlertIcon, BackIcon, BoxIcon, CalendarIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, CrossIcon, EraserIcon, HelpIcon, InfoIcon, MoreIcon, NextIcon, PrevIcon, ResetIcon } from './InputButtonIcons';

export type RowMode = 'summary' | 'match' | 'logic' | 'fields' | 'more' | 'date' | 'dateColumn' | 'dateCondition' | 'dateQuick' | 'notice' | 'tips';
/** 'refresh': the data or filter changed outside FieldFind; `action` is what the button does. */
export interface RowStatus { kind: 'ok' | 'setup' | 'loading' | 'refresh' | 'error'; message: string; label?: string; action?: string; }
export interface OptionsRowProps {
    options: CompactOptions; defaults: CompactOptions;
    fields: readonly SearchField[]; selectedIds: readonly string[];
    dateFields: readonly SearchField[]; catalogues: readonly DateCatalogue[]; date: DateFilter | null;
    matchCount: number | null; status: RowStatus; notices: readonly string[];
    canRetry: boolean; disabled: boolean; hasFilters: boolean;
    /** One-row layout: the row replaces the search row and offers a way back. */
    inline: boolean;
    /** 1.1.0: 'menu' = the vertical list inside the dropdown panel. */
    variant?: 'row' | 'menu';
    lang: Language;
    /** 1.1.0: the visual is tall enough to show all the tips under the bar. */
    tipsPanel?: boolean;
    /** 1.1.1: a narrow visual: short words, the date chip shows only the date,
     * the count only the number (full text on hover). */
    compact?: boolean;
    /** 1.1.0: short words in the date editing row (rows only, not the dropdown panel). */
    dateCompact?: boolean;
    /** 1.1.1: one suggested next step when nothing matches. */
    hint?: { label: string; run: () => void } | null;
    /** 1.1.1: a pasted list: items searched and not found. */
    listInfo?: { terms: number; missing: string[] } | null;
    mode: RowMode; onMode: (mode: RowMode) => void; onBackToSearch?: () => void;
    onPrefs: (prefs: SearchPreferences) => void; onFields: (ids: string[]) => void;
    onDate: (filter: DateFilter | null) => boolean;
    onClearAll: () => void; onReset: () => void; onRetry: () => void;
}
/** `rangeText`: the one-box range a narrow row shows for Between, as typed. */
interface Draft { fieldId: string; condition: DateCondition; fromText: string; toText: string; rangeText?: string; }
interface State { draft: Draft | null; touched: boolean; lastMode: RowMode; lastDateField: string; tip: number; }

const MODE_KEYS: Record<MatchMode, TextKey> = { contains: 'options.contains', startsWith: 'options.startsWith', exact: 'options.exact' };
const LOGIC_KEYS: Record<MatchLogic, TextKey> = { any: 'options.anyField', all: 'options.everyField' };
const CONDITION_KEYS: Record<DateCondition, TextKey> = { on: 'date.on', between: 'date.between', onOrBefore: 'date.onOrBefore', onOrAfter: 'date.onOrAfter', blank: 'date.blank' };
const SHORT_MODE: Record<MatchMode, TextKey> = { contains: 'short.contains', startsWith: 'short.startsWith', exact: 'short.exact' };
const SHORT_LOGIC: Record<MatchLogic, TextKey> = { any: 'short.any', all: 'short.every' };
const SHORT_CONDITION: Record<DateCondition, TextKey> = { on: 'short.on', between: 'short.between', onOrBefore: 'short.onOrBefore', onOrAfter: 'short.onOrAfter', blank: 'short.blank' };
/** Splits a typed range ("1 Jan 2026 – 31 Dec 2026", "1-1-2026 - 31-12-2026", "… tot …"). */
function splitRange(text: string): [string, string] {
    const parts = text.split(/\s*[–—]\s*|\s+-\s+|\s+(?:to|tot|t\/m)\s+/i);
    return [parts[0]?.trim() || '', parts.slice(1).join(' ').trim()];
}
/** English labels, kept for tests and the Format pane. */
export const MODE_LABELS: Record<MatchMode, string> = { contains: 'Contains', startsWith: 'Starts with', exact: 'Exact' };
export const LOGIC_LABELS: Record<MatchLogic, string> = { any: 'Any field', all: 'Every field' };
export const CONDITION_LABELS: Record<DateCondition, string> = { on: 'On a date', between: 'Between', onOrBefore: 'On or before', onOrAfter: 'On or after', blank: 'No date' };
export const TIPS: readonly [TextKey, TextKey][] = [['tips.searchTitle', 'tips.search'], ['tips.listTitle', 'tips.list'], ['tips.clearTitle', 'tips.clear'], ['tips.datesTitle', 'tips.dates']];
const DATE_MODES: RowMode[] = ['date', 'dateColumn', 'dateCondition', 'dateQuick'];

/** Horizontal row that scrolls (wheel or touch) with soft edges when content is wider than the visual.
 * 1.1.0 (owner Desktop test): when the content does not fit, small ‹ › buttons show that there is
 * more, and the row title (lead) steps aside first; it comes back once everything fits with it. */
function Scroller(p: { children: React.ReactNode; className?: string; label?: string; role?: string; lead?: React.ReactNode; moreLabel?: string; lessLabel?: string }) {
    const ref = React.useRef<HTMLDivElement>(null), leadRef = React.useRef<HTMLSpanElement>(null), leadW = React.useRef(0);
    const [edges, setEdges] = React.useState({ l: false, r: false });
    const [hideLead, setHideLead] = React.useState(false);
    const hasLead = !!p.lead;
    const measure = React.useCallback(() => {
        const e = ref.current; if (!e) return;
        if (leadRef.current) leadW.current = leadRef.current.getBoundingClientRect().width;
        const over = e.scrollWidth > e.clientWidth + 1;
        setHideLead(h => !hasLead ? false : h ? e.scrollWidth + leadW.current > e.clientWidth : over);
        const l = e.scrollLeft > 1, r = e.scrollLeft + e.clientWidth < e.scrollWidth - 1;
        setEdges(s => s.l === l && s.r === r ? s : { l, r });
    }, [hasLead]);
    React.useLayoutEffect(measure);
    React.useEffect(() => {
        const e = ref.current; if (!e || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure); observer.observe(e); return () => observer.disconnect();
    }, [measure]);
    const page = (dir: number) => { const e = ref.current; if (e) { e.scrollLeft += dir * Math.max(60, e.clientWidth * 0.8); measure(); } };
    return <>
        {hasLead && !hideLead && <span ref={leadRef} className="ff-scroll-lead">{p.lead}</span>}
        <div className="ff-scroll-wrap">
            {edges.l && <button type="button" className="ff-scroll-more ff-scroll-more-l" tabIndex={-1} aria-label={p.lessLabel} title={p.lessLabel} onClick={() => page(-1)}><BackIcon /></button>}
            <div ref={ref} className={`ff-scroll ${edges.l ? 'ff-fade-l' : ''} ${edges.r ? 'ff-fade-r' : ''} ${p.className || ''}`} role={p.role} aria-label={p.label}
                onScroll={measure} onWheel={e => { const el = ref.current; if (el && el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY; }}>{p.children}</div>
            {edges.r && <button type="button" className="ff-scroll-more ff-scroll-more-r" tabIndex={-1} aria-label={p.moreLabel} title={p.moreLabel} onClick={() => page(1)}><ChevronRightIcon /></button>}
        </div>
    </>;
}
function interleave(items: React.ReactNode[]): React.ReactNode[] {
    const out: React.ReactNode[] = [];
    items.filter(Boolean).forEach((item, i) => { if (i) out.push(<span key={'sep' + i} className="ff-sep" aria-hidden="true" />); out.push(item); });
    return out;
}

export class OptionsRow extends React.Component<OptionsRowProps, State> {
    private root = React.createRef<HTMLDivElement>();
    private returnTo = '';
    constructor(p: OptionsRowProps) { super(p); this.state = { draft: DATE_MODES.includes(p.mode) ? OptionsRow.initDraft(p, '') : null, touched: false, lastMode: p.mode, lastDateField: '', tip: 0 }; }
    /** The draft must exist in the same render that shows the date editor, so
     * the editor (not the summary) is what receives focus. */
    static getDerivedStateFromProps(p: OptionsRowProps, s: State): Partial<State> | null {
        if (p.mode === s.lastMode) return null;
        const entering = p.mode === 'date' && !DATE_MODES.includes(s.lastMode);
        return { lastMode: p.mode, ...(entering || (DATE_MODES.includes(p.mode) && !s.draft) ? { draft: OptionsRow.initDraft(p, s.lastDateField), touched: false } : {}) };
    }
    componentDidMount() {
        // One-row layout: the row has just replaced the search row (options or date button).
        if (this.props.inline || this.props.mode !== 'summary' || this.props.variant === 'menu') this.focusAfterModeChange('summary');
    }
    componentDidUpdate(previous: OptionsRowProps) {
        if (previous.mode !== this.props.mode) this.focusAfterModeChange(previous.mode);
        // A date column removed from the visual while editing.
        const d = this.state.draft;
        if (d && DATE_MODES.includes(this.props.mode) && !this.props.dateFields.some(f => f.id === d.fieldId)) {
            if (this.props.dateFields.length) this.setState({ draft: { ...d, fieldId: this.props.dateFields[0].id } }); else this.props.onMode('summary');
        }
    }
    private tx(key: TextKey, vars?: Record<string, string | number>) { return t(this.props.lang, key, vars); }
    private day(day: string) { return formatDay(day, this.props.options.dateFormat, this.props.lang); }
    private focusAfterModeChange(previous: RowMode) {
        const root = this.root.current; if (!root) return;
        let target: HTMLElement | null = null;
        if (this.props.mode === 'summary' && this.returnTo) target = root.querySelector<HTMLElement>(`[data-ff-chip="${this.returnTo}"]`);
        if (this.props.mode === 'date' && (previous === 'dateColumn' || previous === 'dateCondition' || previous === 'dateQuick')) target = root.querySelector<HTMLElement>(`[data-ff-chip="${previous}"]`);
        if (!target) target = root.querySelector<HTMLElement>('[data-ff-autofocus]:not(:disabled)') || root.querySelector<HTMLElement>('button:not(:disabled),input:not(:disabled)');
        if (root.contains(document.activeElement) || document.activeElement === document.body || !document.activeElement || this.props.variant === 'menu') target?.focus({ preventScroll: true } as FocusOptions);
    }
    private open(mode: RowMode, from: string) { this.returnTo = from; this.props.onMode(mode); }
    private back = () => {
        const m = this.props.mode;
        if (m === 'dateColumn' || m === 'dateCondition' || m === 'dateQuick') this.props.onMode('date');
        else if (m === 'summary') this.props.onBackToSearch?.();
        else this.props.onMode('summary');
    };
    private catalogue(fieldId: string) { return this.props.catalogues.find(c => c.fieldId === fieldId); }
    private static initDraft(p: OptionsRowProps, lastDateField: string): Draft {
        const active = p.date, show = (day: string) => formatDay(day, p.options.dateFormat, p.lang);
        if (active && p.dateFields.some(f => f.id === active.fieldId)) {
            const from = active.from ? show(active.from) : '';
            return { fieldId: active.fieldId, condition: active.condition, fromText: from, toText: active.to ? show(active.to) : from };
        }
        const fieldId = p.dateFields.some(f => f.id === lastDateField) ? lastDateField : p.dateFields[0]?.id || '';
        const days = p.catalogues.find(c => c.fieldId === fieldId)?.days || [];
        const near = nearestDay(days, todayDay());
        const text = near ? show(near) : '';
        return { fieldId, condition: 'on', fromText: text, toText: text };
    }
    /** The filter the draft describes, or the reason it cannot be applied. */
    private evaluate(d: Draft): { filter?: DateFilter; error?: string } {
        if (!d.fieldId) return { error: this.tx('date.errAddColumn') };
        if (d.condition === 'blank') return { filter: { fieldId: d.fieldId, condition: 'blank' } };
        const from = parseDayText(d.fromText);
        if (!from) return { error: d.fromText.trim() ? this.tx('date.errNotDateHint', { text: d.fromText.trim(), example: formatExample(this.props.options.dateFormat, this.props.lang) }) : this.tx('date.errChoose') };
        if (d.condition === 'on') {
            const c = this.catalogue(d.fieldId);
            if (!c?.complete) return { error: this.props.status.kind === 'refresh' ? this.tx('date.errRefreshFirst') : this.tx('date.errLoading') };
            if (!c.days.includes(from)) return { error: this.tx('date.errNoRows', { date: this.day(from) }) };
        }
        let to: string | undefined;
        if (d.condition === 'between') {
            to = parseDayText(d.toText) || undefined;
            if (!to) return { error: d.toText.trim() ? this.tx('date.errNotDate', { text: d.toText.trim() }) : this.tx('date.errChooseEnd') };
            if (from > to) return { error: this.tx('date.errOrder') };
        }
        try { return { filter: normaliseDateFilter({ fieldId: d.fieldId, condition: d.condition, from, ...(to ? { to } : {}) })! }; }
        catch { return { error: this.tx('date.errCheck') }; }
    }
    private setDraft(update: Partial<Draft>, touched = false) { this.setState(s => ({ draft: s.draft ? { ...s.draft, ...update } : s.draft, touched })); }
    private step(which: 'fromText' | 'toText', direction: 1 | -1) {
        const d = this.state.draft; if (!d) return;
        const days = this.catalogue(d.fieldId)?.days || [];
        const current = parseDayText(d[which]) || nearestDay(days, todayDay()) || todayDay();
        const next = parseDayText(d[which]) ? stepDay(days, current, direction) : current;
        this.setDraft({ [which]: this.day(next) } as Partial<Draft>, true);
    }
    private apply = () => {
        const d = this.state.draft; if (!d) return;
        const { filter } = this.evaluate(d);
        this.setState({ touched: true });
        if (!filter) return;
        this.returnTo = 'date';
        if (this.props.onDate(filter)) this.setState({ lastDateField: d.fieldId }, () => this.props.onMode('summary'));
    };
    /** 1.1.0: a quick date applies at once, as a range worked out from today. */
    private applyQuick(preset: QuickDate) {
        const d = this.state.draft; if (!d?.fieldId) return;
        const range = quickRange(preset, todayDay());
        const filter = normaliseDateFilter({ fieldId: d.fieldId, condition: 'between', from: range.from, to: range.to, preset })!;
        this.returnTo = 'date';
        if (this.props.onDate(filter)) this.setState({ lastDateField: d.fieldId }, () => this.props.onMode('summary'));
    }
    private onKeyDown = (e: React.KeyboardEvent) => {
        // In the two-row summary Esc has nothing to close: leave it to Power BI
        // (keyboard users leave the visual with Esc).
        if (e.key !== 'Escape' || (this.props.mode === 'summary' && !this.props.onBackToSearch)) return;
        e.preventDefault(); e.stopPropagation(); this.back();
    };

    // ---------- summary ----------
    private fieldsLabel(): string {
        const { fields, selectedIds } = this.props, n = fields.filter(f => selectedIds.includes(f.id)).length;
        if (n === fields.length) return this.tx('fields.all');
        if (n === 1) return fields.find(f => selectedIds.includes(f.id))?.displayName || this.tx('fields.one');
        return this.tx('fields.someOf', { n, total: fields.length });
    }
    private dateValue(date: DateFilter): string { return compactDateLabel(date, todayDay(), this.props.options.dateFormat, this.props.lang); }
    private dateFull(date: DateFilter): string { return dateLabel(date, this.props.options.dateFormat, this.props.lang); }
    private dateChip(): React.ReactNode {
        const { date, dateFields, disabled } = this.props;
        const field = date ? dateFields.find(f => f.id === date.fieldId) : undefined;
        if (!date || !field) return <button key="date" type="button" className="ff-chip" data-ff-chip="date" disabled={disabled} aria-label={this.tx('search.filterByDate')} onClick={() => this.open('date', 'date')}><CalendarIcon /><span>{this.tx('date.date')}</span><ChevronDownIcon /></button>;
        return <span key="date" className="ff-chip-pair ff-chip-active">
            <button type="button" className="ff-chip" data-ff-chip="date" disabled={disabled} title={`${field.displayName}: ${this.dateFull(date)}`} aria-label={this.tx('date.edit', { field: field.displayName, value: this.dateFull(date) })} onClick={() => this.open('date', 'date')}>
                <CalendarIcon />{!this.props.compact && <><span className="ff-chip-strong">{field.displayName}</span><span className="ff-dot" aria-hidden="true">·</span></>}<span>{this.dateValue(date)}</span></button>
            <button type="button" className="ff-chip-x" disabled={disabled} aria-label={this.tx('date.clear')} title={this.tx('date.clearTitle')} onClick={() => { this.returnTo = 'date'; this.props.onDate(null); }}><CrossIcon /></button>
        </span>;
    }
    private message(text: string) { return translateMessage(text, this.props.lang); }
    private status(): React.ReactNode {
        const { status, matchCount, notices, options } = this.props, out: React.ReactNode[] = [];
        const msg = this.message(status.message);
        if (status.kind === 'error') out.push(<button key="err" type="button" className="ff-status ff-status-error" title={msg} aria-label={this.tx('search.problem', { message: msg })} onClick={() => this.open('notice', 'notice')}><AlertIcon /><span>{msg.split('\n')[0]}</span></button>);
        else if (status.kind === 'refresh') out.push(<button key="refresh" type="button" className="ff-status ff-status-action" title={msg} aria-label={`${status.action}: ${msg}`} disabled={this.props.disabled} onClick={this.props.onRetry}><ResetIcon /><span>{status.label} · <b>{status.action}</b></span></button>);
        else if (status.kind === 'setup' || status.kind === 'loading') out.push(<span key="st" className="ff-status" role="status" title={msg}>{status.kind === 'loading' ? this.tx('status.loading') : msg}</span>);
        else if (options.showCount && matchCount !== null) {
            // 1.1.1: never cut off: the full count, or just the number in a narrow row.
            const full = countText(matchCount, options.countWord, this.props.lang), list = this.props.listInfo;
            const title = list ? `${full}\n${this.tx('list.found', { found: list.terms - list.missing.length, total: list.terms })}` : full;
            out.push(<span key="count" className={`ff-status ff-keep ${matchCount === 0 ? 'ff-status-error' : ''}`} role="status" title={title} aria-label={title}>{this.props.compact ? matchCount.toLocaleString(this.props.lang === 'nl' ? 'nl-NL' : 'en-US') : full}</span>);
        }
        if (status.kind === 'ok' && matchCount !== null && this.props.listInfo?.missing.length) {
            const m = this.props.listInfo.missing;
            out.push(<button key="missing" type="button" className="ff-status ff-status-warn ff-keep" title={this.tx('list.notFoundLine', { items: m.join('; ') })} onClick={() => this.open('notice', 'notice')}><span>{this.tx('list.notFound', { n: m.length })}</span></button>);
        }
        if (status.kind === 'ok' && this.props.hint) {
            const h = this.props.hint;
            out.push(<button key="hint" type="button" className="ff-link ff-hint ff-keep" disabled={this.props.disabled} onClick={h.run}>{h.label}</button>);
        }
        if (notices.length) {
            const lines = notices.map(n => this.message(n));
            // 1.1.0: a set-up note is readable in the row (amber) until a search shows a count.
            const wide = status.kind === 'ok' && matchCount === null;
            out.push(wide
                ? <button key="info" type="button" className="ff-status ff-status-warn" title={lines.join('\n')} aria-label={this.tx('options.notes', { n: lines.length })} onClick={() => this.open('notice', 'notice')}><AlertIcon /><span>{lines[0]}</span></button>
                : <button key="info" type="button" className="ff-iconbtn ff-info ff-warn" title={lines.join('\n')} aria-label={this.tx('options.notes', { n: lines.length })} onClick={() => this.open('notice', 'notice')}><AlertIcon /></button>);
        }
        return out.length ? <div className="ff-status-area">{out}</div> : null;
    }
    private tipsButton(): React.ReactNode {
        if (!this.props.options.showTips) return null;
        return <button key="tips" type="button" className="ff-iconbtn ff-help" data-ff-chip="tips" aria-label={this.tx('tips.button')} title={this.tx('tips.button')} onClick={() => this.open('tips', 'tips')}><HelpIcon /></button>;
    }
    /** Hover text for a chip that differs from the report default (1.1.1). */
    private changedTitle(full: string, changed: boolean): string {
        if (!changed) return full;
        return `${full}\n${this.tx(this.props.options.showMore ? 'options.changedHint' : 'options.changedHintNoReset')}`;
    }
    private shortFields(): string {
        const { fields, selectedIds } = this.props, n = fields.filter(f => selectedIds.includes(f.id)).length;
        if (n === fields.length) return this.tx('short.all');
        if (n === 1) return fields.find(f => selectedIds.includes(f.id))?.displayName || this.tx('fields.one');
        return this.tx('short.someOf', { n, total: fields.length });
    }
    /** One-row options (1.1.1): a small grey label before the value, when there is room. */
    private chipLabel(key: TextKey): React.ReactNode {
        return this.props.inline && !this.props.compact ? <span className="ff-chip-label">{this.tx(key)}</span> : null;
    }
    private summary(): React.ReactNode {
        const p = this.props, o = p.options, d = p.defaults, selected = p.fields.filter(f => p.selectedIds.includes(f.id)).length, c = !!p.compact;
        if (p.variant === 'menu') return this.menu();
        const matchFull = this.tx('options.matchType', { value: this.tx(MODE_KEYS[o.mode]) }), fieldsFull = this.tx('options.searchFields', { value: this.fieldsLabel() }), logicFull = this.tx('options.matchInValue', { value: this.tx(LOGIC_KEYS[o.logic]) });
        const items = interleave([
            o.showMatch && <button key="match" type="button" className={`ff-chip ${o.mode !== d.mode ? 'ff-changed' : ''}`} data-ff-chip="match" disabled={p.disabled} aria-label={matchFull} title={this.changedTitle(matchFull, o.mode !== d.mode)} onClick={() => this.open('match', 'match')}>{this.chipLabel('options.labelMatch')}<span>{this.tx(c ? SHORT_MODE[o.mode] : MODE_KEYS[o.mode])}</span><ChevronDownIcon /></button>,
            o.showFields && p.fields.length > 1 && <button key="fields" type="button" className={`ff-chip ${selected !== p.fields.length ? 'ff-changed' : ''}`} data-ff-chip="fields" disabled={p.disabled} aria-label={fieldsFull} title={this.changedTitle(fieldsFull, selected !== p.fields.length)} onClick={() => this.open('fields', 'fields')}>{this.chipLabel('options.labelIn')}<span>{c ? this.shortFields() : this.fieldsLabel()}</span><ChevronDownIcon /></button>,
            o.showLogic && selected > 1 && <button key="logic" type="button" className={`ff-chip ${o.logic !== d.logic ? 'ff-changed' : ''}`} data-ff-chip="logic" disabled={p.disabled} aria-label={logicFull} title={this.changedTitle(logicFull, o.logic !== d.logic)} onClick={() => this.open('logic', 'logic')}><span>{this.tx(c ? SHORT_LOGIC[o.logic] : LOGIC_KEYS[o.logic])}</span><ChevronDownIcon /></button>,
            o.showDate && p.dateFields.length > 0 && this.dateChip(),
        ]);
        return <>
            {p.inline && <button type="button" className="ff-backtext" aria-label={this.tx('options.backToSearch')} title={this.tx('options.backToSearch')} onClick={this.back}><BackIcon /><span>{this.tx('options.backSearch')}</span></button>}
            {p.inline && !c && <span className="ff-row-title">{this.tx('options.title')}</span>}
            <Scroller label={this.tx('search.options')} role="toolbar" moreLabel={this.tx('scroll.more')} lessLabel={this.tx('scroll.less')}>{items}{o.showMore && <button type="button" className="ff-iconbtn ff-more" data-ff-chip="more" disabled={p.disabled} aria-label={this.tx('options.more')} title={this.tx('options.more')} onClick={() => this.open('more', 'more')}><MoreIcon /></button>}</Scroller>
            {this.status()}
            {this.tipsButton()}
        </>;
    }
    /** 1.1.0 dropdown panel: one line per option, value on the right. */
    private menu(): React.ReactNode {
        const p = this.props, o = p.options, d = p.defaults, selected = p.fields.filter(f => p.selectedIds.includes(f.id)).length;
        const item = (key: string, label: string, value: React.ReactNode, mode: RowMode, changed: boolean, extra?: React.ReactNode) =>
            <div key={key} className={`ff-menu-item ${changed ? 'ff-menu-changed' : ''}`}>
                <button type="button" className="ff-menu-btn" data-ff-chip={key} disabled={p.disabled} onClick={() => this.open(mode, key)}>
                    <span className="ff-menu-label">{label}</span><span className="ff-menu-value">{value}</span><ChevronRightIcon /></button>{extra}</div>;
        const date = p.date, dateField = date ? p.dateFields.find(f => f.id === date.fieldId) : undefined;
        const msg = this.message(p.status.message);
        return <div className="ff-menu-list">
            {o.showMatch && item('match', this.tx('options.match'), this.tx(MODE_KEYS[o.mode]), 'match', o.mode !== d.mode)}
            {o.showFields && p.fields.length > 1 && item('fields', this.tx('options.searchIn'), this.fieldsLabel(), 'fields', selected !== p.fields.length)}
            {o.showLogic && selected > 1 && item('logic', this.tx('options.matchIn'), this.tx(LOGIC_KEYS[o.logic]), 'logic', o.logic !== d.logic)}
            {o.showDate && p.dateFields.length > 0 && item('date', this.tx('date.date'), date && dateField ? `${dateField.displayName} · ${this.dateValue(date)}` : '—', 'date', !!date,
                date ? <button type="button" className="ff-chip-x" disabled={p.disabled} aria-label={this.tx('date.clear')} title={this.tx('date.clearTitle')} onClick={() => { this.returnTo = 'date'; p.onDate(null); }}><CrossIcon /></button> : undefined)}
            {o.showMore && <div className="ff-menu-switches">
                {this.switchButton(this.tx('options.ignoreAccents'), o.ignoreAccents, v => p.onPrefs({ ignoreAccents: v }))}
                {this.switchButton(this.tx('options.searchAsYouType'), o.autoSearch, v => p.onPrefs({ autoSearch: v }))}
            </div>}
            {(p.status.kind === 'error' || p.status.kind === 'refresh' || p.notices.length > 0) && <button type="button" className={`ff-menu-note ${p.status.kind === 'error' ? 'ff-status-error' : 'ff-status-warn'}`} onClick={() => this.open('notice', 'notice')}><AlertIcon /><span>{p.status.kind === 'error' || p.status.kind === 'refresh' ? msg : this.message(p.notices[0])}</span></button>}
            <div className="ff-menu-foot">
                {this.changed() && <button type="button" className="ff-link" disabled={p.disabled} onClick={() => p.onReset()}><ResetIcon /><span>{this.tx('options.reset')}</span></button>}
                {p.hasFilters && <button type="button" className="ff-link" disabled={p.disabled} onClick={() => p.onClearAll()}><EraserIcon /><span>{this.tx('options.clearAll')}</span></button>}
                <span className="ff-grow" />
                {p.hint && <button type="button" className="ff-link ff-hint" disabled={p.disabled} onClick={p.hint.run}>{p.hint.label}</button>}
                {p.listInfo?.missing.length ? <button type="button" className="ff-status ff-status-warn" title={this.tx('list.notFoundLine', { items: p.listInfo.missing.join('; ') })} onClick={() => this.open('notice', 'notice')}>{this.tx('list.notFound', { n: p.listInfo.missing.length })}</button> : null}
                {o.showCount && p.matchCount !== null && <span className="ff-status" role="status">{countText(p.matchCount, o.countWord, p.lang)}</span>}
                {this.tipsButton()}
            </div>
        </div>;
    }
    private changed(): boolean {
        const p = this.props, o = p.options, d = p.defaults;
        return o.mode !== d.mode || o.logic !== d.logic || o.ignoreAccents !== d.ignoreAccents || o.autoSearch !== d.autoSearch || p.fields.some(f => !p.selectedIds.includes(f.id));
    }

    // ---------- strips ----------
    /** pinned: always visible next to the row (the date box), never under the scroll fade. */
    private strip(label: string, body: React.ReactNode, trailing?: React.ReactNode, pinned?: React.ReactNode): React.ReactNode {
        const msg = this.message(this.props.status.message), p = this.props;
        // 1.1.1 one-row options: the back button says where it goes, the label where you are.
        const backText = p.mode === 'dateColumn' || p.mode === 'dateCondition' || p.mode === 'dateQuick' ? this.tx('date.date') : this.tx('options.backToOptions');
        return <>
            {p.inline
                ? <button type="button" className="ff-backtext" aria-label={`${this.tx('options.back')}: ${backText}`} title={this.tx('options.backEsc')} onClick={this.back}><BackIcon />{!p.compact && <span>{backText}</span>}</button>
                : <button type="button" className="ff-iconbtn ff-back" aria-label={this.tx('options.back')} title={this.tx('options.backEsc')} onClick={this.back}><BackIcon /></button>}
            <Scroller label={label || this.tx('search.options')} role="group" moreLabel={this.tx('scroll.more')} lessLabel={this.tx('scroll.less')}
                lead={label ? <span className={`ff-strip-label ${p.inline ? 'ff-row-title' : ''}`}>{p.inline ? label + ':' : label}</span> : undefined}>{body}</Scroller>
            {pinned}
            {this.props.status.kind === 'error' && this.props.mode !== 'notice' && <button type="button" className="ff-status ff-status-error ff-strip-error" title={msg} aria-label={this.tx('search.problem', { message: msg })} onClick={() => this.open('notice', 'notice')}><AlertIcon /><span>{msg.split('\n')[0]}</span></button>}
            {trailing}
        </>;
    }
    private choice<T extends string>(value: T, current: T, label: string, onPick: (v: T) => void, autofocus: boolean): React.ReactNode {
        const on = value === current;
        return <button key={value} type="button" className="ff-choice" aria-pressed={on} disabled={this.props.disabled} data-ff-autofocus={autofocus || undefined} onClick={() => onPick(value)}>{on && <CheckIcon />}<span>{label}</span></button>;
    }
    private matchStrip() {
        const o = this.props.options;
        return this.strip(this.tx('options.match'), (Object.keys(MODE_KEYS) as MatchMode[]).map(m => this.choice(m, o.mode, this.tx(MODE_KEYS[m]), v => { this.props.onPrefs({ mode: v }); this.props.onMode('summary'); }, m === o.mode)));
    }
    private logicStrip() {
        const o = this.props.options;
        return this.strip(this.tx('options.matchIn'), (Object.keys(LOGIC_KEYS) as MatchLogic[]).map(m => this.choice(m, o.logic, m === 'any' ? this.tx('options.anySelected') : this.tx('options.everySelected'), v => { this.props.onPrefs({ logic: v }); this.props.onMode('summary'); }, m === o.logic)));
    }
    private fieldsStrip() {
        const p = this.props, selected = new Set(p.selectedIds), all = p.fields.every(f => selected.has(f.id));
        const lone = p.fields.filter(x => selected.has(x.id)).length === 1, first = p.fields.findIndex(f => !(lone && selected.has(f.id)));
        return this.strip(this.tx('options.searchIn'), <>
            {p.fields.map((f, i) => {
                const on = selected.has(f.id), last = on && p.fields.filter(x => selected.has(x.id)).length === 1;
                return <button key={f.id} type="button" className="ff-toggle" aria-pressed={on} disabled={p.disabled || last} title={last ? this.tx('options.keepOne') : f.displayName} data-ff-autofocus={i === first || undefined}
                    onClick={() => p.onFields(on ? p.selectedIds.filter(id => id !== f.id) : p.fields.filter(x => selected.has(x.id) || x.id === f.id).map(x => x.id))}><BoxIcon checked={on} /><span>{f.displayName}</span></button>;
            })}
            {!all && <button type="button" className="ff-link" disabled={p.disabled} onClick={() => p.onFields(p.fields.map(f => f.id))}>{this.tx('options.selectAll')}</button>}
        </>);
    }
    private switchButton(label: string, on: boolean, onChange: (v: boolean) => void, autofocus = false) {
        return <button type="button" role="switch" aria-checked={on} className="ff-switch" disabled={this.props.disabled} data-ff-autofocus={autofocus || undefined} onClick={() => onChange(!on)}><span className="ff-track" aria-hidden="true"><span className="ff-knob" /></span><span>{label}</span></button>;
    }
    private moreStrip() {
        const p = this.props, o = p.options;
        return this.strip('', <>
            {this.switchButton(this.tx('options.ignoreAccents'), o.ignoreAccents, v => p.onPrefs({ ignoreAccents: v }), true)}
            {this.switchButton(this.tx('options.searchAsYouType'), o.autoSearch, v => p.onPrefs({ autoSearch: v }))}
            {this.changed() && <button type="button" className="ff-link" disabled={p.disabled} onClick={() => { p.onReset(); p.onMode('summary'); }}><ResetIcon /><span>{this.tx('options.reset')}</span></button>}
            {p.hasFilters && <button type="button" className="ff-link" disabled={p.disabled} onClick={() => { p.onClearAll(); p.onMode('summary'); }}><EraserIcon /><span>{this.tx('options.clearAll')}</span></button>}
        </>);
    }
    private noticeStrip() {
        const p = this.props, error = p.status.kind === 'error' || p.status.kind === 'refresh' ? this.message(p.status.message) : '';
        const missing = p.listInfo?.missing.length ? [this.tx('list.notFoundLine', { items: p.listInfo.missing.join('; ') })] : [];
        const lines = [...(error ? [error] : []), ...missing, ...p.notices.map(n => this.message(n))];
        return this.strip('', <span className={`ff-notice ${p.status.kind === 'error' ? 'ff-notice-error' : ''}`} role="status">{p.status.kind === 'error' ? <AlertIcon /> : <InfoIcon />}<span>{lines.join('  ·  ') || this.tx('options.noNotes')}</span></span>,
            p.canRetry ? <button type="button" className="ff-apply" disabled={p.disabled} onClick={p.onRetry}>{this.tx('options.retry')}</button> : undefined);
    }
    /** 1.1.0: one tip at a time with ‹ ›; in a tall visual all three show under the bar. */
    private tipsStrip() {
        const i = this.state.tip % TIPS.length, [title, body] = TIPS[i];
        const pager = <>
            <button type="button" className="ff-iconbtn ff-step-btn" aria-label={this.tx('tips.previous')} onClick={() => this.setState({ tip: (i + TIPS.length - 1) % TIPS.length })}><PrevIcon /></button>
            <span className="ff-tip-count" aria-hidden="true">{i + 1} / {TIPS.length}</span>
            <button type="button" className="ff-iconbtn ff-step-btn" aria-label={this.tx('tips.next')} data-ff-autofocus={true} onClick={() => this.setState({ tip: (i + 1) % TIPS.length })}><NextIcon /></button>
        </>;
        return <>
            <HelpIcon />
            <Scroller label={this.tx('tips.button')} role="group" moreLabel={this.tx('scroll.more')} lessLabel={this.tx('scroll.less')}>
                {this.props.tipsPanel
                    ? <span className="ff-tip"><b>{this.tx('tips.button')}</b></span>
                    : <span className="ff-tip" role="status" title={this.tx(body)}><b>{this.tx(title)}.</b> {this.tx(body)}</span>}
            </Scroller>
            {!this.props.tipsPanel && pager}
            <button type="button" className="ff-iconbtn ff-back" aria-label={this.tx('tips.close')} title={this.tx('tips.close')} data-ff-autofocus={this.props.tipsPanel || undefined} onClick={() => this.props.onMode('summary')}><CrossIcon /></button>
        </>;
    }
    private dateEditor() {
        const p = this.props, d = this.state.draft; if (!d) return null;
        const field = p.dateFields.find(f => f.id === d.fieldId), result = this.evaluate(d), showError = this.state.touched && !!result.error;
        const placeholder = formatExample(p.options.dateFormat, p.lang);
        // 1.1.0 narrow row: no ‹ › day buttons (↑ ↓ still change the day); they crowded out the chips.
        const tight = !!p.compact && p.variant !== 'menu';
        const stepper = (which: 'fromText' | 'toText', label: string, autofocus: boolean) => <span className={`ff-step ${showError && which === 'fromText' && !parseDayText(d.fromText) || showError && which === 'toText' && !parseDayText(d.toText) ? 'ff-invalid' : ''}`}>
            {!tight && <button type="button" className="ff-step-btn" tabIndex={-1} aria-label={this.tx('date.previous', { label: label.toLowerCase() })} disabled={p.disabled} onClick={() => this.step(which, -1)}><PrevIcon /></button>}
            <input type="text" className="ff-step-input" aria-label={label} value={d[which]} size={11} spellCheck={false} autoComplete="off" disabled={p.disabled} data-ff-autofocus={autofocus || undefined} placeholder={placeholder}
                aria-invalid={showError || undefined}
                onChange={e => this.setDraft({ [which]: e.target.value } as Partial<Draft>)} onBlur={() => this.setState({ touched: true })}
                onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); this.step(which, e.key === 'ArrowDown' ? 1 : -1); } if (e.key === 'Enter') { e.preventDefault(); this.apply(); } }} />
            {!tight && <button type="button" className="ff-step-btn" tabIndex={-1} aria-label={this.tx('date.next', { label: label.toLowerCase() })} disabled={p.disabled} onClick={() => this.step(which, 1)}><NextIcon /></button>}
        </span>;
        // 1.1.0 quick dates: inline in the roomy dropdown panel; behind a chip in the
        // one-line row so the date field stays visible.
        const active = p.date?.preset && p.date.fieldId === d.fieldId ? p.date.preset : undefined, c = !!p.compact || (!!p.dateCompact && p.variant !== 'menu');
        const quick = p.options.quickDates.length > 0 && (p.variant === 'menu'
            ? <span className="ff-quick" role="group" aria-label={this.tx('quick.label')}>{this.quickChoices(d)}</span>
            : <button type="button" className={`ff-chip ${active ? 'ff-changed' : ''}`} data-ff-chip="dateQuick" disabled={p.disabled || !d.fieldId} aria-label={this.tx('quick.chipValue', { value: active ? this.tx(QUICK_KEYS[active]) : '—' })} onClick={() => this.props.onMode('dateQuick')}><span>{active ? this.tx(QUICK_KEYS[active]) : this.tx(c ? 'quick.short' : 'quick.label')}</span><ChevronDownIcon /></button>);
        // 1.1.1 narrow row: Between is one box ("1 Jan 2026 – 31 Dec 2026") so the dates, Apply and × fit.
        const rangeBox = c && d.condition === 'between' && p.variant !== 'menu';
        const fromDay = parseDayText(d.fromText), toDay = parseDayText(d.toText);
        const rangeValue = d.rangeText ?? (fromDay && toDay ? rangeText(fromDay, toDay, p.options.dateFormat, p.lang) : d.fromText || d.toText ? `${d.fromText} – ${d.toText}` : '');
        const range = <span className={`ff-step ff-range ${showError ? 'ff-invalid' : ''}`}>
            <input type="text" className="ff-step-input" aria-label={this.tx('date.range')} title={this.tx('date.rangeHint', { example: placeholder })} value={rangeValue} spellCheck={false} autoComplete="off" disabled={p.disabled} data-ff-autofocus={true}
                placeholder={`${placeholder} – ${placeholder}`} aria-invalid={showError || undefined}
                onChange={e => { const r = parseRangeText(e.target.value), [from, to] = splitRange(e.target.value); this.setDraft({ rangeText: e.target.value, fromText: r ? this.day(r.from) : from, toText: r ? this.day(r.to) : to }); }} onBlur={() => this.setState({ touched: true })}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); this.apply(); } }} />
        </span>;
        const field1 = field?.displayName || '';
        const body = <>
            {p.dateFields.length > 1
                ? <button type="button" className="ff-chip ff-chip-strong" data-ff-chip="dateColumn" disabled={p.disabled} aria-label={this.tx('date.columnValue', { value: field1 })} title={field1} onClick={() => this.props.onMode('dateColumn')}><CalendarIcon />{!c && <span>{field1}</span>}<ChevronDownIcon /></button>
                : <span className="ff-strip-label ff-chip-strong" title={field1} aria-label={field1}><CalendarIcon />{!c && field1}</span>}
            {quick}
            <button type="button" className="ff-chip" data-ff-chip="dateCondition" disabled={p.disabled} aria-label={this.tx('date.conditionValue', { value: this.tx(CONDITION_KEYS[d.condition]) })} onClick={() => this.props.onMode('dateCondition')}><span>{this.tx(c ? SHORT_CONDITION[d.condition] : CONDITION_KEYS[d.condition])}</span><ChevronDownIcon /></button>
        </>;
        // 1.1.0: the date box stays visible next to Apply; the chips before it scroll when space runs out.
        const dateBox = <>
            {rangeBox ? range : <>
                {d.condition !== 'blank' && stepper('fromText', d.condition === 'between' ? this.tx('date.from') : this.tx('date.date'), true)}
                {d.condition === 'between' && <span className="ff-dash" aria-hidden="true">–</span>}
                {d.condition === 'between' && stepper('toText', this.tx('date.to'), false)}
            </>}
            {showError && !p.compact && <span className="ff-field-error" role="status">{result.error}</span>}
        </>;
        const inMenu = p.variant === 'menu';
        return this.strip(p.inline ? this.tx('date.date') : '', inMenu ? <>{body}{dateBox}</> : body, <>
            <button type="button" className="ff-apply" disabled={p.disabled || !!result.error} title={result.error || this.tx('date.applyTitle')} onClick={this.apply}>{this.tx('date.apply')}</button>
            {p.date && (c
                ? <button type="button" className="ff-iconbtn ff-remove" aria-label={this.tx('date.remove')} title={this.tx('date.remove')} disabled={p.disabled} onClick={() => { if (p.onDate(null)) p.onMode('summary'); }}><CrossIcon /></button>
                : <button type="button" className="ff-link ff-remove" disabled={p.disabled} onClick={() => { if (p.onDate(null)) p.onMode('summary'); }}>{this.tx('date.remove')}</button>)}
        </>, inMenu ? undefined : dateBox);
    }
    private quickChoices(d: Draft): React.ReactNode[] {
        const p = this.props, active = p.date?.preset && p.date.fieldId === d.fieldId ? p.date.preset : undefined;
        return p.options.quickDates.map((q, i) => <button key={q} type="button" className="ff-choice" aria-pressed={active === q} disabled={p.disabled || !d.fieldId}
            data-ff-autofocus={(active ? active === q : i === 0) || undefined} onClick={() => this.applyQuick(q)}>{active === q && <CheckIcon />}<span>{this.tx(QUICK_KEYS[q])}</span></button>);
    }
    private dateQuickStrip() { return this.strip(this.tx('quick.label'), this.quickChoices(this.state.draft!)); }
    private dateColumnStrip() {
        const d = this.state.draft!; const p = this.props;
        return this.strip(this.tx('date.column'), p.dateFields.map(f => this.choice(f.id, d.fieldId, f.displayName, id => {
            const days = this.catalogue(id)?.days || [], from = parseDayText(d.fromText), to = parseDayText(d.toText);
            const near = (x: string | null) => { const n = nearestDay(days, x || todayDay()); return n ? this.day(n) : ''; };
            this.setState({ draft: { ...d, fieldId: id, fromText: d.condition === 'on' && from && !days.includes(from) ? near(from) : d.fromText || near(null), toText: d.toText || (to ? d.toText : near(null)) }, touched: false });
            p.onMode('date');
        }, f.id === d.fieldId)));
    }
    private dateConditionStrip() {
        const d = this.state.draft!; const p = this.props;
        return this.strip(this.tx('date.condition'), (Object.keys(CONDITION_KEYS) as DateCondition[]).map(c => this.choice(c, d.condition, this.tx(CONDITION_KEYS[c]), v => {
            const days = this.catalogue(d.fieldId)?.days || [], from = parseDayText(d.fromText);
            const fromText = v === 'on' && from && days.length && !days.includes(from) ? this.day(nearestDay(days, from)!) : d.fromText;
            this.setState({ draft: { ...d, condition: v, fromText, toText: v === 'between' && !parseDayText(d.toText) ? fromText : d.toText, rangeText: undefined }, touched: false });
            p.onMode('date');
        }, c === d.condition)));
    }
    render() {
        const m = this.props.mode;
        const content = m === 'match' ? this.matchStrip() : m === 'logic' ? this.logicStrip() : m === 'fields' ? this.fieldsStrip() : m === 'more' ? this.moreStrip()
            : m === 'notice' ? this.noticeStrip() : m === 'tips' ? this.tipsStrip() : m === 'date' && this.state.draft ? this.dateEditor() : m === 'dateColumn' && this.state.draft ? this.dateColumnStrip()
            : m === 'dateCondition' && this.state.draft ? this.dateConditionStrip() : m === 'dateQuick' && this.state.draft ? this.dateQuickStrip() : this.summary();
        const menu = this.props.variant === 'menu';
        return <div ref={this.root} className={`ff-row ff-row-options ff-mode-${m} ${menu ? 'ff-row-menu' : ''} ${menu && m !== 'summary' ? 'ff-menu-strip' : ''}`} data-ff-mode={m} onKeyDown={this.onKeyDown}>{content}</div>;
    }
}
