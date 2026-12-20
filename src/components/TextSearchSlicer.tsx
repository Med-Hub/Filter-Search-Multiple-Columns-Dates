/* DataBrothers React/input foundation (MIT). Draft state belongs to the input.
 * Host filter echoes must NEVER overwrite the draft or cancel newer keystrokes.
 * 0.5.4 layout (design C): row 1 = search; row 2 = reader options, shown when
 * the visual is tall enough. In a short visual the options button turns row 1
 * into the options row instead. Everything stays inside the visual's frame.
 * 1.1.0: welcome screen while setting up, ? tips, a dropdown options style
 * (panel inside the visual, falls back to the inline row when too short),
 * Dutch/English text, search timing and display settings. */
import * as React from 'react';
import { CrossIcon, EraserIcon, SearchIcon, SlidersIcon, CalendarIcon, AlertIcon, ResetIcon, ChevronDownIcon } from './InputButtonIcons';
import { Query, SearchField, DateFilter, LIMITS } from '../core/types';
import { CompactOptions, SettingsResult, SearchPreferences, withSearchPreferences, countLabel, DROPDOWN_MIN_HEIGHT } from '../core/compactOptions';
import { DateCatalogue, dateLabel, compactDateLabel, todayDay } from '../core/dates';
import { ThemeColours, lookTokens, twoRowHeight } from '../core/theme';
import { reconcileScope } from '../core/scope';
import { sameQuery, pastedList } from '../core/query';
import { noMatchHint, NoMatchHint } from '../core/hints';
import { Language, t, translateMessage } from '../core/i18n';
import { SetupSteps } from '../core/setup';
import { OptionsRow, RowMode, RowStatus, TIPS } from './OptionsRow';
import { RoleNames, SetupGuide, TipsPanel } from './SetupGuide';
import '../style/TextSearchSlicer.css';

export interface ITextSearchSlicerProps {
    fields: readonly SearchField[]; dateFields: readonly SearchField[]; catalogues: readonly DateCatalogue[];
    options: CompactOptions; defaults: CompactOptions; theme: ThemeColours; width: number; height: number;
    status: RowStatus; notices: readonly string[]; matchCount: number | null;
    canSearch: boolean; applied: Query | null; hasActiveFilter: boolean;
    canRetryLoading: boolean; interactionsAllowed: boolean;
    /** 1.1.0 */
    lang: Language;
    /** 1.1.0: set while the field wells are incomplete and the welcome screen is on. */
    setup: SetupSteps | null;
    roles?: RoleNames;
    /** 1.1.1: a pasted list: items searched and not found. */
    listInfo?: { terms: number; missing: string[] } | null;
    onDateAccess: () => boolean;
    onApply: (query: Query) => boolean; onClear: () => boolean; onSaveSettings: (result: SettingsResult) => boolean; onRetry: (query: Query) => void;
}
interface State { text: string; selectedIds: string[]; date: DateFilter | null; options: CompactOptions; view: 'search' | 'options'; rowMode: RowMode; localError: string; menuOpen: boolean; }
/** Release marker read by the packaged-browser tests. */
export const RELEASE = '1.1.0';
/** Extra height (px) under the two rows that shows all the tips at once. */
const TIPS_PANEL_HEIGHT = 96;
/** 1.1.1: below this width (px) the options use short words and numbers. */
export const COMPACT_WIDTH = 560;
/** 1.1.0: the date editing row uses short words below this width, so the condition never scrolls away. */
export const DATE_COMPACT_WIDTH = 720;

export default class TextSearchSlicer extends React.Component<ITextSearchSlicerProps, State> {
    private input = React.createRef<HTMLInputElement>();
    private optionsButton = React.createRef<HTMLButtonElement>();
    private menu = React.createRef<HTMLDivElement>();
    private timer?: ReturnType<typeof setTimeout>; private composing = false; private mounted = false;
    constructor(props: ITextSearchSlicerProps) {
        super(props);
        this.state = { text: props.applied?.text || '', selectedIds: props.applied ? [...props.applied.fieldIds] : props.fields.map(f => f.id), date: props.applied?.date || null,
            options: props.options, view: 'search', rowMode: 'summary', localError: '', menuOpen: false };
    }
    componentDidMount() { this.mounted = true; }
    componentWillUnmount() { this.mounted = false; this.cancelTimer(); }
    componentDidUpdate(previous: ITextSearchSlicerProps) {
        const before = previous.fields.map(f => f.id), after = this.props.fields.map(f => f.id);
        if (JSON.stringify(before) !== JSON.stringify(after)) this.setState(s => ({ selectedIds: reconcileScope(s.selectedIds, before, after) }), () => { if (this.state.text) this.schedule(); });
        // Re-run a live search only when the new options change what would be searched.
        if (JSON.stringify(previous.options) !== JSON.stringify(this.props.options)) this.setState({ options: this.props.options }, () => { if (this.state.text && !sameQuery(this.props.applied, this.draft())) this.schedule(); });
        if (previous.interactionsAllowed && !this.props.interactionsAllowed) this.cancelTimer();
        if (this.state.date && !this.props.dateFields.some(f => f.id === this.state.date!.fieldId)) this.setState({ date: null });
        if (this.state.menuOpen && !this.dropdownActive()) this.setState({ menuOpen: false, rowMode: 'summary' });
        // Deliberately do not synchronise text/selection/date with every host
        // update: delayed, array-valued and empty echoes cannot erase a draft.
    }
    private tx(key: Parameters<typeof t>[1], vars?: Record<string, string | number>) { return t(this.props.lang, key, vars); }
    private cancelTimer() { if (this.timer !== undefined) clearTimeout(this.timer); this.timer = undefined; }
    private draft(): Query { const o = this.state.options; return { text: this.state.text, fieldIds: this.state.selectedIds, mode: o.mode, logic: o.logic, ignoreAccents: o.ignoreAccents, date: this.state.date }; }
    private submit = () => {
        this.cancelTimer(); if (!this.mounted || this.composing || !this.props.interactionsAllowed) return;
        this.setState({ localError: '' }); this.props.onApply(this.draft());
    };
    /** Search as you type, after `searchDelay` ms, once `minChars` characters are typed
     * (an emptied box still clears at once after the delay). Enter always searches. */
    private schedule = () => {
        this.cancelTimer();
        const o = this.state.options, length = this.state.text.trim().length;
        if (!o.autoSearch || this.composing || !this.props.interactionsAllowed) return;
        if (length > 0 && length < o.minChars) return;
        this.timer = setTimeout(this.submit, o.searchDelay);
    };
    private onChange = (e: React.ChangeEvent<HTMLInputElement>) => { const text = e.target.value; this.cancelTimer(); this.setState({ text, localError: '' }, this.schedule); };
    /** 1.1.1 paste a list: lines or cells from Excel become "a; b; c" and are searched at once. */
    private onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const list = pastedList(e.clipboardData?.getData('text/plain') || '');
        if (!list || !this.props.interactionsAllowed) return;
        e.preventDefault();
        const input = e.currentTarget, current = this.state.text, all = input.selectionStart === 0 && input.selectionEnd === current.length;
        const text = (!current.trim() || all ? list : `${current.trim().replace(/;\s*$/, '')}; ${list}`).slice(0, LIMITS.queryCharacters);
        this.cancelTimer();
        this.setState({ text, localError: '' }, this.submit);
    };
    private clearSearch = () => {
        this.cancelTimer(); if (!this.props.interactionsAllowed) return;
        if (this.props.onApply({ ...this.draft(), text: '' })) this.setState({ text: '', localError: '' }, () => this.input.current?.focus());
    };
    private keyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (this.composing || e.keyCode === 229) return;
        if (e.key === 'Enter') { e.preventDefault(); this.submit(); }
        if (e.key === 'Escape') { e.preventDefault(); this.cancelTimer(); this.setState({ text: this.props.applied?.text || '', localError: '' }); }
    };
    // ---------- reader options ----------
    private setPrefs = (prefs: SearchPreferences) => {
        if (!this.props.interactionsAllowed) return;
        this.cancelTimer();
        const before = this.state.options, options = withSearchPreferences(before, prefs);
        const query: Query = { ...this.draft(), mode: options.mode, logic: options.logic, ignoreAccents: options.ignoreAccents };
        if (!this.props.onSaveSettings({ options, query })) return;
        const changesResults = options.mode !== before.mode || options.logic !== before.logic || options.ignoreAccents !== before.ignoreAccents;
        this.setState({ options }, () => { if (changesResults && (query.text.trim() || query.date)) this.props.onApply(query); });
    };
    private setFields = (ids: string[]) => {
        if (!this.props.interactionsAllowed || !ids.length) return;
        this.cancelTimer();
        const query: Query = { ...this.draft(), fieldIds: ids };
        if (!this.props.onSaveSettings({ options: this.state.options, query })) return;
        // Apply first: a refused search leaves the ticks as they were (like the date editor).
        if (query.text.trim() && !this.props.onApply(query)) return;
        this.setState({ selectedIds: ids });
    };
    private setDate = (date: DateFilter | null): boolean => {
        if (!this.props.interactionsAllowed) return false;
        if (date && !this.props.onDateAccess()) return false;
        this.cancelTimer();
        if (!this.props.onApply({ ...this.draft(), date })) return false;
        this.setState({ date });
        return true;
    };
    private clearAll = () => {
        this.cancelTimer();
        if (this.props.interactionsAllowed && this.props.onClear()) this.setState({ text: '', date: null, localError: '', view: 'search', rowMode: 'summary', menuOpen: false }, () => this.input.current?.focus());
    };
    private resetOptions = () => {
        if (!this.props.interactionsAllowed) return;
        const options = withSearchPreferences(this.state.options, this.props.defaults), ids = this.props.fields.map(f => f.id);
        const query: Query = { ...this.draft(), fieldIds: ids, mode: options.mode, logic: options.logic, ignoreAccents: options.ignoreAccents };
        if (!this.props.onSaveSettings({ options, query })) return;
        this.setState({ options, selectedIds: ids }, () => { if (query.text.trim() || query.date) this.props.onApply(query); });
    };
    private openOptions = (mode: RowMode = 'summary') => {
        this.cancelTimer();
        if (['date', 'dateColumn', 'dateCondition', 'dateQuick'].includes(mode) && !this.props.onDateAccess()) return;
        if (this.dropdownActive()) { this.setState({ menuOpen: true, rowMode: mode }); return; }
        this.setState({ view: 'options', rowMode: mode });
    };
    private backToSearch = () => { this.setState({ view: 'search', rowMode: 'summary', menuOpen: false }, () => this.input.current?.focus()); };
    private closeMenu = () => { this.setState({ menuOpen: false, rowMode: 'summary' }, () => this.optionsButton.current?.focus()); };
    private setRowMode = (rowMode: RowMode) => {
        if (['date', 'dateColumn', 'dateCondition', 'dateQuick'].includes(rowMode) && !this.props.onDateAccess()) return;
        this.setState({ rowMode });
    };
    /** A click elsewhere in the visual closes the dropdown panel. */
    private onRootMouseDown = (e: React.MouseEvent) => {
        if (!this.state.menuOpen) return;
        const target = e.target as Node;
        if (this.menu.current?.contains(target) || this.optionsButton.current?.contains(target)) return;
        this.setState({ menuOpen: false, rowMode: 'summary' });
    };

    private hasControls(): boolean {
        const o = this.state.options;
        return o.layout !== 'off' && (o.showMatch || (o.showFields && this.props.fields.length > 1) || (o.showLogic && this.props.fields.length > 1) || (o.showDate && this.props.dateFields.length > 0) || o.showMore || o.showTips);
    }
    /** 1.1.0: the dropdown style is used only when the panel fits inside the visual. */
    private dropdownActive(): boolean {
        return this.state.options.layout === 'dropdown' && this.hasControls() && this.props.height >= DROPDOWN_MIN_HEIGHT;
    }
    /** 1.1.1: one clickable next step when nothing matches. */
    private hint(): { label: string; run: () => void } | null {
        const p = this.props, o = this.state.options, selected = p.fields.filter(f => this.state.selectedIds.includes(f.id)).length;
        if (p.matchCount !== 0 || p.status.kind !== 'ok' || !p.interactionsAllowed) return null;
        const key: NoMatchHint | null = noMatchHint({ matchCount: p.matchCount, hasDate: !!this.state.date, mode: o.mode, allFields: selected === p.fields.length, logic: o.logic, multipleFields: selected > 1, ignoreAccents: o.ignoreAccents,
            canDate: o.showDate, canMatch: o.showMatch, canFields: o.showFields && p.fields.length > 1, canLogic: o.showLogic, canMore: o.showMore });
        if (!key) return null;
        const run: Record<NoMatchHint, () => void> = {
            clearDate: () => { this.setDate(null); }, tryContains: () => this.setPrefs({ mode: 'contains' }), allFields: () => this.setFields(p.fields.map(f => f.id)),
            anyField: () => this.setPrefs({ logic: 'any' }), ignoreAccents: () => this.setPrefs({ ignoreAccents: true }),
        };
        const label = { clearDate: 'hint.clearDate', tryContains: 'hint.tryContains', allFields: 'hint.allFields', anyField: 'hint.anyField', ignoreAccents: 'hint.ignoreAccents' } as const;
        return { label: this.tx(label[key]), run: run[key] };
    }
    private changedCount(): number {
        const o = this.state.options, d = this.props.defaults;
        return [o.mode !== d.mode, o.logic !== d.logic, o.ignoreAccents !== d.ignoreAccents, o.autoSearch !== d.autoSearch,
            this.props.fields.some(f => !this.state.selectedIds.includes(f.id)), !!this.state.date].filter(Boolean).length;
    }
    render() {
        const p = this.props, o = this.state.options, disabled = !p.interactionsAllowed;
        const fitted = { ...o, barHeight: Math.max(22, Math.min(o.barHeight, Math.floor(p.height) - 4)) };
        const style = { width: Math.max(0, p.width), height: Math.max(0, p.height), ...lookTokens(fitted, p.theme) } as React.CSSProperties;
        if (p.setup) return <div className="ff-root ff-root-guide" data-ff-release={RELEASE} data-ff-layout="welcome" lang={p.lang} style={style}>
            <div className={`ff-card ff-guide-card ${o.borderShow ? '' : 'ff-noborder'} ${p.theme.highContrast ? 'ff-hc' : ''}`}><SetupGuide steps={p.setup} lang={p.lang} width={p.width} height={p.height} roles={p.roles} /></div>
        </div>;
        const names = p.fields.filter(f => this.state.selectedIds.includes(f.id)).map(f => f.displayName);
        const controls = this.hasControls();
        const dropdown = this.dropdownActive();
        // A dropdown that does not fit falls back to the inline row (auto).
        const layout = o.layout === 'dropdown' && !dropdown ? 'auto' : o.layout;
        const twoRows = controls && layout === 'auto' && p.height >= twoRowHeight(o);
        const status: RowStatus = this.state.localError ? { kind: 'error', message: this.state.localError } : p.status;
        const message = translateMessage(status.message, p.lang);
        // The search row never grows taller than the visual (a 28 px visual gets a 24 px row).
        const placeholder = status.kind === 'setup' && !this.state.text ? message : o.placeholder || (o.showFieldNames && names.length ? this.tx('search.placeholderFields', { names: names.join(', ') }) : this.tx('search.placeholder'));
        const field = this.state.date ? p.dateFields.find(f => f.id === this.state.date!.fieldId) : undefined;
        const tipsPanel = twoRows && this.state.rowMode === 'tips' && p.height >= twoRowHeight(o) + TIPS_PANEL_HEIGHT;
        const compact = p.width < COMPACT_WIDTH;
        const hint = this.hint();
        const rowProps = {
            options: o, defaults: p.defaults, fields: p.fields, selectedIds: this.state.selectedIds, dateFields: p.dateFields, catalogues: p.catalogues,
            date: this.state.date, matchCount: p.matchCount, status, notices: p.notices, canRetry: p.canRetryLoading, disabled, lang: p.lang,
            hasFilters: !!(this.state.text.trim() || this.state.date || p.hasActiveFilter),
            mode: this.state.rowMode, onMode: this.setRowMode, onPrefs: this.setPrefs, onFields: this.setFields, onDate: this.setDate,
            onClearAll: this.clearAll, onReset: this.resetOptions, onRetry: () => p.onRetry(this.draft()),
            compact, dateCompact: p.width < DATE_COMPACT_WIDTH, hint, listInfo: p.listInfo || null,
        };
        const inlineOptions = !twoRows && !dropdown && this.state.view === 'options' && controls;
        const narrow = p.width < 340;
        const searchRow = <div className="ff-row ff-row-search">
            <button type="button" className="ff-iconbtn ff-search-btn" aria-label={this.tx('search.button')} title={this.tx('search.buttonTitle')} onClick={this.submit} disabled={disabled}><SearchIcon /></button>
            <input ref={this.input} className="ff-query" type="search" autoComplete="off" spellCheck={false} maxLength={LIMITS.queryCharacters} onPaste={this.onPaste}
                aria-label={names.length ? this.tx('search.ariaFields', { names: names.join(', ') }) : this.tx('search.button')} aria-invalid={status.kind === 'error' || undefined}
                placeholder={placeholder} value={this.state.text} onChange={this.onChange} onKeyDown={this.keyDown} disabled={disabled}
                onCompositionStart={() => { this.composing = true; this.cancelTimer(); }} onCompositionEnd={() => { this.composing = false; this.schedule(); }} />
            {!!this.state.text && o.showClear && <button type="button" className="ff-iconbtn ff-clear-text" aria-label={this.tx('search.clearText')} title={this.tx('search.clearTextTitle')} onClick={this.clearSearch} disabled={disabled}><CrossIcon /></button>}
            {twoRows && !this.state.text && !this.state.date && p.hasActiveFilter && <button type="button" className="ff-iconbtn ff-eraser" aria-label={this.tx('search.clearAll')} title={this.tx('search.clearThis')} onClick={this.clearAll} disabled={disabled}><EraserIcon /></button>}
            {!twoRows && this.oneRowExtras(controls, narrow, status, message, dropdown, field?.displayName, hint)}
        </div>;
        return <div className={`ff-root ${compact ? 'ff-compact' : ''}`} data-ff-release={RELEASE} data-ff-layout={dropdown ? 'dropdown' : twoRows ? 'two-rows' : 'one-row'} lang={p.lang} style={style} onMouseDown={this.onRootMouseDown}>
            <div className={`ff-card ${twoRows ? 'ff-two' : 'ff-one'} ${inlineOptions ? 'ff-inline-open' : ''} ${o.borderShow ? '' : 'ff-noborder'} ${p.theme.highContrast ? 'ff-hc' : ''}`}>
                {inlineOptions ? <OptionsRow key="inline" {...rowProps} inline={true} onBackToSearch={this.backToSearch} /> : searchRow}
                {twoRows && <OptionsRow key="row2" {...rowProps} inline={false} tipsPanel={tipsPanel} />}
            </div>
            {tipsPanel && <TipsPanel lang={p.lang} tips={TIPS} />}
            {dropdown && this.state.menuOpen && <div ref={this.menu} className="ff-menu" role="dialog" aria-label={this.tx('search.options')} style={{ maxHeight: Math.max(80, p.height - o.barHeight - 12) }}>
                <OptionsRow key="menu" {...rowProps} inline={false} variant="menu" onBackToSearch={this.closeMenu} />
            </div>}
            <span className="ff-sr-only" role="status" aria-live="polite">{status.kind === 'error' || status.kind === 'refresh' ? message : ''}{o.autoSearch || !this.state.text.trim() || sameQuery(p.applied, this.draft()) ? '' : ' ' + this.tx('search.pressEnter')}</span>
        </div>;
    }
    /** One-row layout (and the dropdown bar): compact date chip / date button, problem marker, count and the options button. */
    private oneRowExtras(controls: boolean, narrow: boolean, status: RowStatus, message: string, dropdown: boolean, dateName?: string, hint?: { label: string; run: () => void } | null): React.ReactNode {
        const p = this.props, o = this.state.options, disabled = !p.interactionsAllowed, date = this.state.date;
        const out: React.ReactNode[] = [];
        const dateText = date ? dateLabel(date, o.dateFormat, p.lang) : '';
        if (date && o.showDate && o.layout !== 'off') {
            out.push(<span key="chip" className="ff-chip-pair ff-chip-active ff-chip-compact">
                <button type="button" className="ff-chip" disabled={disabled} title={`${dateName || this.tx('date.date')}: ${dateText}`} aria-label={this.tx('date.edit', { field: dateName || this.tx('date.date'), value: dateText })} onClick={() => this.openOptions('date')}><CalendarIcon />{!narrow && <span>{compactDateLabel(date, todayDay(), o.dateFormat, p.lang)}</span>}</button>
                <button type="button" className="ff-chip-x" disabled={disabled} aria-label={this.tx('date.clear')} title={this.tx('date.clearTitle')} onClick={() => this.setDate(null)}><CrossIcon /></button>
            </span>);
            if (this.state.text && !narrow) out.push(<button key="eraser" type="button" className="ff-iconbtn ff-eraser" aria-label={this.tx('search.clearAll')} title={this.tx('search.clearTextAndDate')} onClick={this.clearAll} disabled={disabled}><EraserIcon /></button>);
        } else {
            // A filter can be active with nothing typed (e.g. restored with the report): always offer to clear it.
            if (!this.state.text && p.hasActiveFilter) out.push(<button key="eraser" type="button" className="ff-iconbtn ff-eraser" aria-label={this.tx('search.clearAll')} title={status.kind === 'refresh' ? message : this.tx('search.clearThis')} onClick={this.clearAll} disabled={disabled}><EraserIcon /></button>);
            if (!dropdown && o.showDate && o.layout !== 'off' && p.dateFields.length && !narrow) out.push(<button key="cal" type="button" className="ff-iconbtn ff-date-btn" aria-label={this.tx('search.filterByDate')} title={this.tx('search.filterByDate')} onClick={() => this.openOptions('date')} disabled={disabled}><CalendarIcon /></button>);
        }
        if (status.kind === 'refresh' && status.action === t(p.lang, 'status.refresh')) out.push(<button key="refresh" type="button" className="ff-iconbtn ff-refresh" aria-label={this.tx('search.refresh', { message })} title={message} onClick={() => p.onRetry(this.draft())} disabled={disabled}><ResetIcon /></button>);
        else if (status.kind === 'error') out.push(controls
            ? <button key="err" type="button" className="ff-iconbtn ff-problem" aria-label={this.tx('search.problem', { message })} title={message} onClick={() => this.openOptions('notice')}><AlertIcon /></button>
            : <span key="err" className="ff-iconbtn ff-problem" role="img" aria-label={this.tx('search.problem', { message })} title={message}><AlertIcon /></span>);
        else {
            // 1.1.0: set-up notes are visible in the short bar too (amber ⚠), not only behind the options button.
            if (p.notices.length) {
                const lines = p.notices.map(n => translateMessage(n, p.lang)), label = this.tx('options.notes', { n: lines.length });
                out.push(controls
                    ? <button key="note" type="button" className="ff-iconbtn ff-warn" aria-label={label} title={lines.join('\n')} onClick={() => this.openOptions('notice')} disabled={disabled}><AlertIcon /></button>
                    : <span key="note" className="ff-iconbtn ff-warn" role="img" aria-label={label} title={lines.join('\n')}><AlertIcon /></span>);
            }
            // 1.1.0: the full count when there is room, the bare number when tight.
            const count = o.showCount && p.matchCount !== null ? countLabel(p.matchCount, o.countWord, p.lang, p.width) : null;
            const list = p.listInfo, listLine = list ? `\n${this.tx('list.found', { found: list.terms - list.missing.length, total: list.terms })}${list.missing.length ? '\n' + this.tx('list.notFoundLine', { items: list.missing.join('; ') }) : ''}` : '';
            if (count) out.push(<span key="count" className={`ff-count ${p.matchCount === 0 ? 'ff-status-error' : ''} ${list?.missing.length ? 'ff-count-warn' : ''}`} role="status" title={count.full + listLine} aria-label={count.full + listLine}>{count.text}{list?.missing.length ? ' ⚠' : ''}</span>);
            if (hint && p.width >= 420) out.push(<button key="hint" type="button" className="ff-link ff-hint" disabled={disabled} onClick={hint.run}>{hint.label}</button>);
        }
        if (controls) {
            out.push(<span key="sep" className="ff-sep" aria-hidden="true" />);
            if (dropdown) {
                const changed = this.changedCount();
                out.push(<button key="opt" ref={this.optionsButton} type="button" className={`ff-options-text ${this.state.menuOpen ? 'ff-open' : ''}`} aria-label={this.tx('search.options') + (changed ? ', ' + this.tx('search.optionsChanged', { n: changed }) : '')} aria-haspopup="dialog" aria-expanded={this.state.menuOpen} disabled={disabled}
                    onClick={() => this.state.menuOpen ? this.closeMenu() : this.openOptions('summary')}><SlidersIcon />{!narrow && <span>{this.tx('search.optionsButton')}</span>}{changed > 0 && <span className="ff-badge">·{changed}</span>}<ChevronDownIcon /></button>);
            } else {
                // 1.1.1: a labelled Options button (icon only when very narrow) with the number of changed options.
                const changed = this.changedCount(), wide = p.width >= 300;
                out.push(<button key="opt" ref={this.optionsButton} type="button" className={wide ? 'ff-options-text' : 'ff-iconbtn ff-options-btn'} aria-label={this.tx('search.options') + (changed ? ', ' + this.tx('search.optionsChanged', { n: changed }) : '')} title={this.tx('search.options')} aria-expanded={false} onClick={() => this.openOptions('summary')} disabled={disabled}>
                    <SlidersIcon />{wide && <span>{this.tx('search.optionsButton')}</span>}{changed > 0 && <span className="ff-badge">·{changed}</span>}</button>);
            }
        }
        return out;
    }
}
