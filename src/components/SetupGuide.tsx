/* 1.1.0 welcome screen, shown while the field wells are not yet complete.
 * Replaces 1.0's cut-off red "Add one unique Text or Number column…" error.
 * Each step gets a tick as its well is filled. A short visual shows the same
 * steps in one line; hovering shows the full step text. */
import * as React from 'react';
import { SetupSteps } from '../core/setup';
import { Language, t } from '../core/i18n';
import { CheckIcon, SearchIcon } from './InputButtonIcons';

/** Field-well names as Power BI shows them (from the visual's string resources). */
export interface RoleNames { key: string; search: string; }
export interface SetupGuideProps { steps: SetupSteps; lang: Language; width: number; height: number; roles?: RoleNames; }
/** 1.1.1 layouts: the vertical card from about 190 px high; three steps side
 * by side in a wide, low visual (from 480 px wide and 96 px high); one line
 * otherwise, at the top. 1.1.0 switched at 150 px only. Side by side, the step
 * explanations show whenever they fit: measured after drawing, not a fixed
 * height (a 150 px box in Desktop leaves about 115 px and has room for them). */
export const GUIDE_FULL_HEIGHT = 190;
export const GUIDE_COLUMNS = { width: 480, height: 96 };
export function guideLayout(width: number, height: number): 'full' | 'columns' | 'line' {
    if (height >= GUIDE_FULL_HEIGHT && width >= 260) return 'full';
    if (width >= GUIDE_COLUMNS.width && height >= GUIDE_COLUMNS.height) return 'columns';
    return 'line';
}

function Step(p: { n: number; done: boolean; current: boolean; title: React.ReactNode; body: string; hideBody?: boolean }) {
    return <li className={`ff-guide-step ${p.done ? 'ff-guide-done' : ''} ${p.current ? 'ff-guide-current' : ''}`} title={p.hideBody ? p.body : undefined}>
        <span className="ff-guide-mark" aria-hidden="true">{p.done ? <CheckIcon /> : p.n}</span>
        <span className="ff-guide-text"><span className="ff-guide-title">{p.title}</span>{!p.hideBody && <span className="ff-guide-body">{p.body}</span>}</span>
    </li>;
}

export function SetupGuide(p: SetupGuideProps) {
    const s = p.steps, tx = (k: Parameters<typeof t>[1], v?: Record<string, string | number>) => t(p.lang, k, v);
    const keyRole = p.roles?.key || tx('welcome.keyTitle'), searchRole = p.roles?.search || tx('welcome.searchTitle');
    const keyTitle = s.key.done ? `${keyRole}: ${s.key.name}` : keyRole;
    const searchTitle = s.search.done ? `${searchRole}: ${s.search.names.join(', ')}` : searchRole;
    const datesBody = s.dates.hierarchy ? tx('welcome.datesHierarchy', { name: s.dates.hierarchy, well: tx(s.dates.hierarchyWell === 'search' ? 'welcome.wellSearch' : 'welcome.wellDates') }) : tx('welcome.datesBody');
    const stepText = [`1. ${keyTitle}: ${tx('welcome.keyBody')}`, `2. ${searchTitle}: ${tx('welcome.searchBody')}`, `3. ${tx('welcome.datesTitle')} ${tx('welcome.datesOptional')}: ${datesBody}`].join('\n');
    const layout = guideLayout(p.width, p.height);
    const box = React.useRef<HTMLDivElement>(null);
    const [bodiesFit, setBodiesFit] = React.useState(true);
    const fitKey = [layout, p.width, p.height, p.lang, keyTitle, searchTitle, datesBody].join('|');
    // Each new size or text: draw with the explanations, then drop them if the steps overflow.
    React.useLayoutEffect(() => { setBodiesFit(true); }, [fitKey]);
    React.useLayoutEffect(() => {
        const el = box.current;
        if (layout === 'columns' && bodiesFit && el && el.scrollHeight > el.clientHeight + 1) setBodiesFit(false);
    });
    if (layout === 'line') {
        const label = s.current === 1 ? tx('welcome.stepKey') : tx('welcome.stepSearch');
        return <div className="ff-guide ff-guide-line" role="status" title={stepText}>
            <span className="ff-guide-mark ff-guide-current" aria-hidden="true">{s.current}</span>
            <span className="ff-guide-line-text">{label}</span>
            {p.width >= 300 && <span className="ff-guide-of">{tx('welcome.stepOf', { n: s.current })}</span>}
        </div>;
    }
    const hideBody = layout === 'columns' && !bodiesFit;
    return <div ref={box} className={`ff-guide ${layout === 'full' ? 'ff-guide-full' : 'ff-guide-cols'}`} role="region" aria-label={tx('welcome.title')} data-ff-guide={layout}>
        <div className="ff-guide-head">
            <span className="ff-guide-logo" aria-hidden="true"><SearchIcon /></span>
            <span className="ff-guide-heading"><span className="ff-guide-name">{tx('welcome.title')}</span><span className="ff-guide-body">{tx('welcome.progress', { n: s.doneCount })}</span></span>
        </div>
        <ol className="ff-guide-steps">
            <Step n={1} done={s.key.done} current={s.current === 1} title={keyTitle} body={tx('welcome.keyBody')} hideBody={hideBody} />
            <Step n={2} done={s.search.done} current={s.current === 2} title={searchTitle} body={tx('welcome.searchBody')} hideBody={hideBody} />
            <Step n={3} done={s.dates.done} current={false} title={<>{tx('welcome.datesTitle')} <span className="ff-guide-optional">{tx('welcome.datesOptional')}</span></>} body={datesBody} hideBody={hideBody} />
        </ol>
        {layout === 'full' && p.height >= 300 && <span className="ff-guide-tip">{tx('welcome.tip')}</span>}
    </div>;
}

/** 1.1.0: all three tips under the bar when the visual is tall enough. */
export function TipsPanel(p: { lang: Language; tips: readonly [Parameters<typeof t>[1], Parameters<typeof t>[1]][] }) {
    return <div className="ff-tips-panel" role="region" aria-label={t(p.lang, 'tips.button')}>
        {p.tips.map(([title, body]) => <div key={title} className="ff-tips-col"><span className="ff-guide-title">{t(p.lang, title)}</span><span className="ff-guide-body">{t(p.lang, body)}</span></div>)}
    </div>;
}
