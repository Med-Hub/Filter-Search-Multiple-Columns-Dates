"""1.1.0 packaged-browser suite: welcome screen, plain notes, ? tips, the
dropdown options style, Date Filter Pro quick dates, date formats, the new
Format pane settings and Dutch/English. The exact .pbiviz JS/CSS runs in an
opaque sandbox iframe; only Power BI host services are simulated. Not a Power
BI Desktop or Service test.

Needs two harnesses (licensed, see make-search-date-harness.py):
  FF_HARNESS     English host (default preview/FieldFind_Search_Date_<v>.html)
  FF_HARNESS_NL  host.locale = nl-NL (FF_LICENSE_BOOT="T.locale='nl-NL';")
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, datetime
ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
OUT = ROOT / f'docs/qa/{VERSION}'; OUT.mkdir(parents=True, exist_ok=True)
HTML = Path(os.environ.get('FF_HARNESS') or ROOT / f'preview/FieldFind_Search_Date_{VERSION}.html').read_text()
HTML_NL = Path(os.environ.get('FF_HARNESS_NL') or ROOT / f'preview/FieldFind_Search_Date_{VERSION}_nl.html').read_text()
# Same package, host reports no Date Filter Pro plan (make-search-date-harness.py without FF_LICENSE_HOST_PLAN_ID).
HTML_FREE = Path(os.environ.get('FF_HARNESS_FREE') or ROOT / f'preview/FieldFind_Search_Date_{VERSION}_unlicensed.html').read_text()
checks = []; errors = []; requests = []
def check(name, ok):
    if not ok: raise AssertionError(name)
    checks.append(name); print('PASS', name, flush=True)

COL = "const c=(name,roles,type,t='Deliveries')=>({displayName:name,queryName:t+'.'+name,expr:{source:{entity:t},ref:name},roles,type});"
LEVEL = "const lv=(l)=>({displayName:l,queryName:'Deliveries.Delivery date.Variation.Date Hierarchy.'+l,expr:{level:l,arg:{hierarchy:'Date Hierarchy'}},roles:{dates:true},type:l==='Month'?{text:true}:{numeric:true}});"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = None
    def setup(w=600, h=76, js='', html=None):
        global page
        if page: page.close()
        page = browser.new_page(viewport={'width': 1100, 'height': 700}, timezone_id='Europe/Amsterdam')
        page.set_default_timeout(3500)
        page.clock.set_system_time(datetime.datetime(2026, 10, 7, 12, tzinfo=datetime.timezone.utc))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        page.on('request', lambda r: requests.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
        page.set_content(html or HTML); page.frame_locator('#visualFrame').locator('[data-ff-release]').wait_for()
        size(w, h); run(f"{js};ffTest.send()"); tick(220)
    def size(w, h):
        page.locator('#visualFrame').evaluate('(e,v)=>{e.style.width=v[0]+"px";e.style.height=v[1]+"px"}', [w, h])
        run(f'ffTest.width={w};ffTest.height={h};ffTest.send({{type:4,omitViews:true}})')
    def f(): return page.locator('#visualFrame').element_handle().content_frame()
    def u(s): return f().locator(s)
    def run(js): return f().evaluate(js)
    def tick(ms=80): page.wait_for_timeout(ms)
    def keys(): return run('ffTest.filter?.values||[]')
    def search(text): u('.ff-query').fill(text); u('.ff-query').press('Enter'); tick()
    def chip(name): return u(f'[data-ff-chip="{name}"]')
    def btn(name): return f().get_by_role('button', name=name, exact=True)
    def layout(): return u('[data-ff-layout]').get_attribute('data-ff-layout')
    def mode(sel='.ff-row-options'): return u(sel).first.get_attribute('data-ff-mode')
    def shot(name): page.locator('#visualFrame').screenshot(path=str(OUT / name))
    def meta(obj): run(f"ffTest.metadata={obj};ffTest.send()"); tick(120)
    def cols(js): return f"(()=>{{{COL}{LEVEL}{js}}})()"

    print('START welcome screen', flush=True)
    empty = "ffTest.customColumns=[];ffTest.rawRows=[]"
    setup(600, 260, js=empty)
    check('Nothing added: full welcome card, 0 of 3 steps done', layout() == 'welcome' and u('.ff-guide-full').count() == 1 and '0 of 3 steps done' in u('.ff-guide-full').inner_text())
    check('Three steps with step 1 current and none ticked', u('.ff-guide-step').count() == 3 and u('.ff-guide-done').count() == 0 and 'ff-guide-current' in u('.ff-guide-step').first.get_attribute('class'))
    shot('welcome-0-nothing.png')
    run(cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true})];ffTest.rawRows=[['D-1'],['D-2']];")); run('ffTest.send()'); tick(150)
    check('Key added: step 1 ticked and names the column, step 2 current', u('.ff-guide-done').count() == 1 and 'Record key: Delivery ID' in u('.ff-guide-step').first.inner_text() and '1 of 3 steps done' in u('.ff-guide-full').inner_text())
    check('No filter is sent while setting up', run('ffTest.calls.length') == 0)
    shot('welcome-1-key.png')
    run(cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),lv('Year'),lv('Quarter')];ffTest.rawRows=[['D-1',2026,4],['D-2',2026,4]];")); run('ffTest.send()'); tick(150)
    check('Date hierarchy during set-up: step 3 explains what to click', 'Click the arrow next to it in Date fields and choose Delivery date' in u('.ff-guide-step').nth(2).inner_text())
    run(cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),c('Article name',{fields:true},{text:true})];ffTest.rawRows=[['D-1','Aster lamp'],['D-2','Café chair']];")); run('ffTest.send()'); tick(200)
    check('Key and a search field: the search bar replaces the welcome card', layout() in ('two-rows', 'one-row') and u('.ff-guide').count() == 0 and u('.ff-query').count() == 1)
    search('cafe'); check('Search works straight after set-up', keys() == ['D-2'])
    setup(600, 40, js=empty)
    check('Short visual: one-line welcome with the step number', u('.ff-guide-line').count() == 1 and 'Add a Record key to start' in u('.ff-guide-line').inner_text() and 'Step 1 of 3' in u('.ff-guide-line').inner_text())
    check('Hovering the line shows all three steps', '3. Date fields' in u('.ff-guide-line').get_attribute('title'))
    shot('welcome-line.png')

    print('START plain notes', flush=True)
    setup(600, 76, js=cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),c('Article name',{fields:true},{text:true}),lv('Year'),lv('Quarter'),lv('Month'),lv('Day')];ffTest.rawRows=[['D-1','Aster lamp',2026,4,'October',8]];"))
    check('Hierarchy: one amber note in the row, readable before searching', u('.ff-status-warn').count() == 1 and '“Delivery date” was added as Year, Quarter, Month, Day' in u('.ff-status-warn').inner_text())
    check('The note is not shown as an error', u('.ff-status-error').count() == 0 and run('ffTest.visual.hasError') is False)
    shot('note-hierarchy.png')
    search('aster'); check('After a search the count shows and the note becomes an icon', u('.ff-status').first.inner_text().strip() == '1 match' and u('.ff-warn').count() == 1)
    setup(600, 76, js=cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),c('Article name',{fields:true},{text:true}),c('Supplier',{fields:true},{text:true},'Suppliers')];ffTest.rawRows=[['D-1','Aster lamp','Aster Lighting']];"))
    check('Other table: says which column and what to do', 'comes from another table than the Record key' in u('.ff-status-warn').get_attribute('title') and 'Use columns from one table' in u('.ff-status-warn').get_attribute('title'))

    print('START tips', flush=True)
    setup(600, 76)
    check('A ? button ends the options row', chip('tips').count() == 1)
    chip('tips').click(); tick()
    check('? opens one tip at a time', mode() == 'tips' and 'Results update as you type' in u('.ff-tip').inner_text())
    shot('tips-strip.png')
    btn('Next tip').click(); tick(); check('› shows the next tip: paste a list (1.1.1)', 'Paste a list' in u('.ff-tip').inner_text() and '2 / 4' in u('.ff-tip-count').inner_text())
    btn('Next tip').click(); tick(); check('Third tip is about clearing', '× in the box clears the text' in u('.ff-tip').inner_text())
    btn('Next tip').click(); tick(); check('Fourth tip is about Date Filter Pro', 'Date Filter Pro' in u('.ff-tip').inner_text())
    u('.ff-row-options').press('Escape'); tick(); check('Esc closes the tips', mode() == 'summary')
    setup(600, 190); chip('tips').click(); tick()
    check('Tall visual: all four tips under the bar', u('.ff-tips-panel .ff-tips-col').count() == 4)
    shot('tips-panel.png')
    btn('Close tips').click(); tick(); check('Close tips returns to the options', mode() == 'summary' and u('.ff-tips-panel').count() == 0)
    meta("{optionsRow:{showTips:false}}"); check('Format pane can hide the ?', chip('tips').count() == 0)

    print('START dropdown options style', flush=True)
    setup(600, 260, js="ffTest.metadata={optionsRow:{layout:'dropdown'}}")
    check('Dropdown: one-line bar with an Options button', layout() == 'dropdown' and u('.ff-row-options').count() == 0 and u('.ff-options-text').count() == 1)
    u('.ff-options-text').click(); tick()
    check('Options opens a panel inside the visual with Match, Search in, Match in, Date', u('.ff-menu').count() == 1 and [x.strip() for x in u('.ff-menu-label').all_inner_texts()] == ['Match', 'Search in', 'Match in', 'Date'])
    box = u('.ff-menu').bounding_box(); frame = page.locator('#visualFrame').bounding_box()
    check('The panel stays inside the visual', box['y'] + box['height'] <= frame['y'] + frame['height'] + 1 and box['x'] >= frame['x'] - 1)
    shot('dropdown-open.png')
    chip('match').click(); tick(); check('Match opens its choices in the panel', mode('.ff-menu .ff-row-options') == 'match')
    btn('Exact').click(); tick()
    check('Choosing Exact returns to the list and shows the change', mode('.ff-menu .ff-row-options') == 'summary' and 'Exact' in u('.ff-menu-changed').first.inner_text())
    check('The Options button counts changed options', '·1' in u('.ff-options-text').inner_text())
    u('.ff-menu-btn').first.press('Escape'); tick(); check('Esc closes the panel', u('.ff-menu').count() == 0)
    u('.ff-options-text').click(); tick(); u('.ff-query').click(); tick(); check('A click on the search box closes the panel', u('.ff-menu').count() == 0)
    search('Billy'); check('Search still works with the dropdown style', keys() == [60637334])
    u('.ff-options-text').click(); tick(); chip('date').click(); tick()
    check('Date opens the date editor inside the panel', mode('.ff-menu .ff-row-options') == 'date' and u('.ff-menu .ff-quick').count() == 1)
    shot('dropdown-date.png')
    size(600, 120); tick(150)
    check('Too short for the panel: falls back to the inline second row', layout() == 'two-rows' and u('.ff-menu').count() == 0 and u('.ff-options-text').count() == 0)
    size(600, 40); tick(150); check('Very short: one row with the options button, as before', layout() == 'one-row')

    print('START quick dates', flush=True)
    setup(600, 76); chip('date').click(); tick()
    check('Date editor keeps the date field visible and offers a Quick dates chip', chip('dateQuick').is_visible() and u('.ff-step-input').is_visible())
    shot('quick-dates-chip.png')
    chip('dateQuick').click(); tick()
    check('Quick dates open as five choices', mode() == 'dateQuick' and [x.strip() for x in u('.ff-row-options .ff-choice').all_inner_texts()] == ['Today', 'Last 7 days', 'This month', 'Last month', 'This year'])
    shot('quick-dates.png')
    btn('This month').click(); tick()
    check('This month (7 Oct 2026) filters 1–31 Oct', keys() == [60637328, 60637329, 60637330, 60637332])
    check('The chip says This month', 'This month' in u('.ff-chip-active').inner_text())
    check('Tooltip gives the dates', '1 Oct 2026 – 31 Oct 2026' in u('.ff-chip-active .ff-chip').first.get_attribute('title'))
    shot('quick-this-month.png')
    chip('date').click(); tick(); check('Reopening shows the active quick date on its chip', chip('dateQuick').inner_text().strip() == 'This month')
    chip('dateQuick').click(); tick(); check('…and marks it in the choices', u('.ff-row-options [aria-pressed="true"]').inner_text().strip() == 'This month')
    btn('Last month').click(); tick(); check('Last month filters September', keys() == [60637334])
    chip('date').click(); chip('dateQuick').click(); btn('Last 7 days').click(); tick(); check('Last 7 days (1–7 Oct) has no rows here: No matches', keys() == [] and run('ffTest.filter') is not None and 'No matches' in u('.ff-status').first.inner_text())
    chip('date').click(); chip('dateQuick').click(); btn('This year').click(); tick(); check('This year filters every dated row of 2026', keys() == [60637328, 60637329, 60637330, 60637332, 60637333, 60637334])
    search('BILLY'); check('Quick date AND text together', keys() == [60637329, 60637330, 60637334])
    meta("{dates:{quickToday:false,quickThisYear:false}}"); chip('date').click(); chip('dateQuick').click(); tick()
    check('Format pane can hide single quick dates', [x.strip() for x in u('.ff-row-options .ff-choice').all_inner_texts()] == ['Last 7 days', 'This month', 'Last month'])
    u('.ff-row-options').press('Escape'); tick(); check('Esc goes back from quick dates to the date editor', mode() == 'date')
    u('.ff-row-options').press('Escape'); tick()
    meta("{dates:{quickToday:false,quickLast7:false,quickThisMonth:false,quickLastMonth:false,quickThisYear:false}}"); chip('date').click(); tick()
    check('All quick dates off: no Quick dates chip', chip('dateQuick').count() == 0)

    print('START date format', flush=True)
    setup(600, 76, js="ffTest.metadata={dates:{dateFormat:'dmy'}}"); chip('date').click(); tick()
    check('Date format 20-12-2026: the field shows 08-10-2026', u('.ff-step-input').input_value() == '08-10-2026')
    btn('Apply').click(); tick(); check('…and the chip uses it too', '08-10-2026' in u('.ff-chip-active').inner_text() and keys() == [60637328, 60637329])
    setup(600, 76, js="ffTest.metadata={dates:{dateFormat:'ymd'}}"); chip('date').click(); tick()
    check('Date format 2026-12-20: the field shows 2026-10-08', u('.ff-step-input').input_value() == '2026-10-08')

    print('START search settings', flush=True)
    setup(600, 76, js="ffTest.metadata={searchOptions:{minChars:3}}")
    u('.ff-query').fill('bi'); tick(650); check('Start after 3 characters: 2 letters do not search', run('ffTest.filter') is None)
    u('.ff-query').fill('bil'); tick(650); check('…3 letters do', keys() == [60637329, 60637330, 60637331, 60637334])
    u('.ff-query').fill('ca'); u('.ff-query').press('Enter'); tick(); check('Enter always searches (bookcase, Café)', keys() == [60637329, 60637333])
    setup(600, 76, js="ffTest.metadata={searchOptions:{searchDelay:1500}}")
    u('.ff-query').fill('billy'); tick(700); check('Wait after typing 1500 ms: nothing after 0.7 s', run('ffTest.filter') is None)
    tick(1000); check('…the search runs after the pause', len(keys()) == 4)
    setup(600, 76, js="ffTest.metadata={optionsRow:{showClear:false,countWord:'articles'}}")
    search('billy'); check('Clear button can be hidden', u('.ff-clear-text').count() == 0)
    check('Count word: "4 articles"', u('.ff-status').first.inner_text().strip() == '4 articles')

    print('START Dutch and English', flush=True)
    setup(600, 76, js="ffTest.metadata={help:{language:'nl'}}")
    check('Language Nederlands: chips in Dutch', [x.strip() for x in u('.ff-row-options .ff-chip').all_inner_texts()] == ['Bevat', 'Alle velden', 'Eén veld', 'Datum'])
    search('billy'); check('Count in Dutch', u('.ff-status').first.inner_text().strip() == '4 resultaten')
    check('Format pane in Dutch', [c['displayName'] for c in run('ffTest.visual.getFormattingModel().cards')][:3] == ['Zoeken', 'Opties voor lezers', 'Datums'])
    shot('dutch.png')
    chip('date').click(); tick(); check('Dutch quick dates and month names (600 px: short word Snel)', chip('dateQuick').inner_text().strip() == 'Snel' and chip('dateQuick').get_attribute('aria-label').startswith('Snelle datums') and u('.ff-step-input').input_value() == '8 okt 2026')
    setup(600, 76, html=HTML_NL)
    check('Power BI in Dutch (nl-NL), language "Follow Power BI": Dutch', u('.ff-row-options .ff-chip').first.inner_text().strip() == 'Bevat')
    meta("{help:{language:'en'}}"); check('Author can force English for Dutch readers', u('.ff-row-options .ff-chip').first.inner_text().strip() == 'Contains')
    setup(600, 260, js=empty, html=HTML_NL)
    check('Welcome screen in Dutch', 'Filter & Search instellen' in u('.ff-guide-full').inner_text() and '0 van 3 stappen klaar' in u('.ff-guide-full').inner_text())
    shot('welcome-dutch.png')

    print('START without a Date Filter Pro licence', flush=True)
    setup(600, 76, html=HTML_FREE); tick(150)
    chip('date').click(); tick(150)
    check('No licence: the date editor and quick dates stay closed', mode() == 'summary' and chip('dateQuick').count() == 0)
    check('No licence: Power BI\'s own notice is used, not a paywall in the visual', run('ffTest.licenceNotifications.length') >= 1 and u('.ff-status-error').count() == 0)
    search('billy'); check('No licence: text search still works', len(keys()) == 4)
    setup(600, 260, html=HTML_FREE, js="ffTest.metadata={optionsRow:{layout:'dropdown'}}"); u('.ff-options-text').click(); tick(); chip('date').click(); tick(150)
    check('No licence in the dropdown: Date does not open', mode('.ff-menu .ff-row-options') == 'summary' and run('ffTest.licenceNotifications.length') >= 1)

    print('START Format pane labels fit (owner review: "Field names in placeholder" was cut off)', flush=True)
    LABELS = """(()=>{const out=[];for(const c of ffTest.visual.getFormattingModel().cards){out.push(['card',c.displayName]);
      for(const s of [...(c.topLevelToggle?[c.topLevelToggle]:[]),...c.groups.flatMap(g=>g.slices)]){out.push([/Toggle/i.test(s.control.type)?'toggle':'slice',s.displayName]);
        for(const x of Object.values(s.control.properties||{}))for(const i of (x&&x.items)||[])out.push(['item',i.displayName]);}}return out;})()"""
    for lang in ['en', 'nl']:
        setup(600, 76, js=f"ffTest.metadata={{help:{{language:'{lang}'}}}}")
        limit = {'toggle': 20, 'item': 18, 'slice': 26, 'card': 22}
        long = [(k, n) for k, n in run(LABELS) if n and len(n) > limit[k]]
        check(f'Every Format pane label fits ({lang}): switches ≤ 20, list values ≤ 18, other names ≤ 26 characters', not long or print(long))

    print('START short bar: count and notes (owner review)', flush=True)
    setup(420, 40); search('billy')
    check('Short bar at 420 px: the count is shown (1.0 needed 460 px)', u('.ff-count').count() == 1 and u('.ff-count').inner_text().strip() in ('4 matches', '4'))
    size(320, 40); tick(150); check('Tight short bar: just the number, full text on hover', u('.ff-count').inner_text().strip() == '4' and u('.ff-count').get_attribute('title') == '4 matches')
    size(240, 40); tick(150); check('Very narrow: no count, the text keeps its space', u('.ff-count').count() == 0)
    setup(600, 40, js=cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),c('Article name',{fields:true},{text:true}),lv('Year')];ffTest.rawRows=[['D-1','Aster lamp',2026]];ffTest.customColumns[2].roles={fields:true};"))
    check('Short bar shows an amber ⚠ when a column was added wrongly', u('.ff-row-search .ff-warn').count() == 1 and 'In Search fields, click the arrow' in u('.ff-row-search .ff-warn').get_attribute('title'))
    shot('short-bar-note.png')
    u('.ff-row-search .ff-warn').click(); tick(); check('Clicking ⚠ shows the full note', mode() == 'notice' and 'Delivery date' in u('.ff-notice').inner_text())

    print('START 1.1.1: welcome steps side by side (owner: wide, low visual)', flush=True)
    setup(1150, 145, js=empty)
    check('Wide, low visual (1150 × 145): three steps side by side', u('[data-ff-guide="columns"]').count() == 1 and u('.ff-guide-step').count() == 3 and u('.ff-guide-body').count() >= 3)
    shot('welcome-columns.png')
    size(1150, 115); tick(150); check('Desktop sample (150 px box, about 115 px inside): the step explanations show', u('[data-ff-guide="columns"]').count() == 1 and u('.ff-guide-step .ff-guide-body').count() == 3)
    shot('welcome-columns-115.png')
    clipped = [h for h in range(96, 151, 2) if (size(1150, h), tick(60), u('.ff-guide-cols').evaluate('e => e.scrollHeight > e.clientHeight + 1'))[2]]
    check('From 96 to 150 px the steps are never cut off', not clipped or print(clipped))
    size(1150, 96); tick(150); check('Lowest (96 px): titles only, text on hover', u('[data-ff-guide="columns"]').count() == 1 and u('.ff-guide-step .ff-guide-body').count() == 0 and u('.ff-guide-step').first.get_attribute('title'))
    size(1150, 60); tick(150); check('Under 96 px: one line', u('.ff-guide-line').count() == 1)
    size(600, 220); tick(150); check('Tall enough: the vertical card', u('[data-ff-guide="full"]').count() == 1)

    print('START 1.1.1: narrow two-row (owner: about 470 px)', flush=True)
    setup(470, 76, js="ffTest.metadata={searchOptions:{mode:'startsWith'}}")
    check('Narrow row: short words', [x.strip() for x in u('.ff-row-options .ff-chip').all_inner_texts()][:3] == ['Starts', 'All', 'Any'])
    check('Narrow row: full text on hover', 'Starts with' in chip('match').get_attribute('title'))
    chip('date').click(); tick(); chip('dateQuick').click(); btn('This year').click(); tick()
    def fits(sel):
        return run(f"(()=>{{const e=document.querySelector('{sel}'),r=e.getBoundingClientRect(),row=e.closest('.ff-row').getBoundingClientRect();return r.left>=row.left-1&&r.right<=row.right+1&&e.scrollWidth<=e.clientWidth+1;}})()")
    check('Narrow row: the date chip shows just the date and is fully visible', u('.ff-chip-active').inner_text().strip().startswith('This year') and 'Delivery' not in u('.ff-chip-active').inner_text() and 'Delivery Date' in u('.ff-chip-active .ff-chip').first.get_attribute('title') and fits('.ff-chip-active'))
    check('Narrow row: the count is a whole number, not cut off', u('.ff-row-options .ff-keep').first.inner_text().strip().isdigit() and fits('.ff-row-options .ff-keep'))
    check('Narrow row: the count shows its words on hover', 'matches' in u('.ff-row-options .ff-keep').first.get_attribute('title'))
    shot('narrow-two-row.png')
    chip('date').click(); tick(); chip('dateCondition').click(); btn('Between').click(); tick()
    check('Narrow date editor: icon instead of the column name, one range box, Apply and × visible', u('.ff-range').count() == 1 and fits('.ff-apply') and u('.ff-remove').count() == 1 and fits('.ff-remove'))
    check('The range box shows the whole range: 1 Jan – 31 Dec 2026', u('.ff-range input').input_value() == '1 Jan – 31 Dec 2026' and u('.ff-range input').evaluate('e=>e.scrollWidth<=e.clientWidth+1'))
    shot('narrow-date-editor.png')
    u('.ff-range input').fill('1 Oct – 31 Oct 2026'); u('.ff-range input').press('Enter'); tick()
    check('Typing a range in the one box applies it', keys() == [60637328, 60637329, 60637330, 60637332])

    print('START 1.1.1: clearer one-row options (owner: "where is the menu")', flush=True)
    setup(470, 40)
    check('Short bar: a labelled Options button', 'Options' in u('.ff-row-search .ff-options-text').inner_text())
    u('.ff-row-search .ff-options-text').click(); tick()
    check('Open options: tinted row, "‹ Search" back button', u('.ff-inline-open').count() == 1 and 'Search' in u('.ff-backtext').inner_text())
    shot('one-row-options-open.png')
    chip('match').click(); tick(); check('Inside a choice: back button says Options and the row says Match:', 'Options' in u('.ff-backtext').inner_text() or u('.ff-backtext').get_attribute('aria-label').endswith('Options'))
    btn('Exact').click(); tick(); u('.ff-backtext').click(); tick()
    check('Back to the search shows ·1 changed on the Options button', '·1' in u('.ff-row-search .ff-options-text').inner_text())
    setup(760, 40); u('.ff-row-search .ff-options-text').click(); tick()
    check('Wider short visual: "Options:" title and grey labels on the chips', u('.ff-row-title').count() >= 1 and u('.ff-chip-label').count() >= 2)
    shot('one-row-options-wide.png')

    print('START 1.1.0: narrow rows never hide the date (owner Desktop test)', flush=True)
    VIS = """(sel)=>{const e=document.querySelector(sel); if(!e) return 'missing'; const r=e.getBoundingClientRect(), W=document.documentElement.clientWidth;
      if(r.width<20||r.left<0||r.right>W+0.5) return 'outside '+Math.round(r.left)+'-'+Math.round(r.right)+' of '+W;
      const sc=e.closest('.ff-scroll'); if(sc&&sc.scrollWidth>sc.clientWidth+1){const s=sc.getBoundingClientRect(), fl=sc.scrollLeft>1, fr=sc.scrollLeft+sc.clientWidth<sc.scrollWidth-1; if((fl&&r.left<s.left+28)||(fr&&r.right>s.right-28)||r.left<s.left-0.5||r.right>s.right+0.5) return 'under the fade';}
      return 'ok'}"""
    def visible(sel): return f().evaluate(VIS, sel)
    def open_date(cond):
        (u('.ff-row-search .ff-options-text').click() if u('.ff-row-search .ff-options-text').count() else None); tick()
        chip('date').click(); tick(200); chip('dateCondition').click(); tick(); btn(cond).click(); tick(200)
    bad = []
    for h in (40, 76):
        for w in range(300, 701, 40):
            for cond in ('On or before', 'Between'):
                setup(w, h); open_date(cond)
                inputs = '.ff-row-options .ff-range .ff-step-input' if u('.ff-row-options .ff-range').count() else '.ff-row-options .ff-step-input'
                cond_ok = visible('.ff-row-options [data-ff-chip="dateCondition"]') == 'ok' or (w < 440 and u('.ff-row-options .ff-scroll-more').count() >= 1)
                res = [visible(inputs), visible('.ff-row-options .ff-apply'), 'ok' if cond_ok else 'condition hidden without a scroll button']
                if u(inputs).count() > 1: res.append(f().evaluate(VIS.replace('document.querySelector(sel)', 'document.querySelectorAll(sel)[1]'), inputs))
                if any(r != 'ok' for r in res): bad.append((w, h, cond, res))
    check('From 300 to 700 px, one or two rows: the date box and Apply always visible; the condition too from 440 px, below that behind a ‹ › button', not bad or print(bad))
    setup(560, 40); open_date('On or before'); shot('narrow-date-560.png')
    setup(400, 40); open_date('On or before'); shot('narrow-date-400.png')

    setup(470, 40); u('.ff-row-search .ff-options-text').click(); tick(); chip('date').click(); tick(200); chip('dateQuick').click(); tick(200)
    shot('narrow-quick-470.png')
    check('Owner case (470 px): the title steps aside and all five quick dates fit', u('.ff-row-options .ff-row-title').count() == 0 and visible('.ff-row-options .ff-choice:last-of-type') == 'ok' and u('.ff-scroll-more-r').count() == 0)
    setup(380, 40); u('.ff-row-search .ff-options-text').click(); tick(); chip('date').click(); tick(200); chip('dateQuick').click(); tick(200)
    shot('narrow-quick-380.png')
    check('Quick dates that do not fit: a visible › button to see more', u('.ff-scroll-more-r').count() == 1 and u('.ff-scroll-more-r').is_visible())
    u('.ff-scroll-more-r').click(); tick(400); shot('narrow-quick-380-more.png')
    check('Clicking › brings This year into view', visible('.ff-row-options .ff-choice:last-of-type') == 'ok' and u('.ff-scroll-more-l').count() == 1)
    check('Tight row: the "Quick dates:" title makes room', u('.ff-row-options .ff-row-title').count() == 0)
    setup(900, 40); u('.ff-row-search .ff-options-text').click(); tick(); chip('date').click(); tick(200); chip('dateQuick').click(); tick(200)
    check('Room enough: title shown, no scroll buttons', u('.ff-row-options .ff-row-title').count() == 1 and u('.ff-scroll-more-r').count() == 0 and u('.ff-scroll-more-l').count() == 0)

    print('START 1.1.1: no matches, a hint (owner recommendation 1)', flush=True)
    setup(600, 76, js="ffTest.metadata={searchOptions:{mode:'startsWith'}}")
    search('lamp'); check('Starts with "lamp": no matches and a "Try Contains" hint', keys() == [] and btn('Try Contains').count() == 1)
    btn('Try Contains').click(); tick(); check('One click switches to Contains and finds the lamp', keys() == [60637328])
    setup(600, 76, js="ffTest.metadata={searchOptions:{mode:'startsWith'},optionsRow:{showMatch:false}}")
    search('lamp'); check('No hint for an option the author locked', btn('Try Contains').count() == 0)
    setup(600, 76); chip('match').click(); btn('Exact').click(); tick()
    check('Changed chip explains itself on hover (recommendation 2)', 'Changed from the report default' in chip('match').get_attribute('title'))

    print('START 1.1.1: paste a list', flush=True)
    setup(600, 76, js="ffTest.metadata={searchOptions:{mode:'exact'}}")
    def paste(text):
        u('.ff-query').evaluate('(e,t)=>{e.focus();const d=new DataTransfer();d.setData("text/plain",t);e.dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}));}', text); tick(150)
    paste('BILLY\r\nCafé table\r\nNO SUCH ITEM\r\n')
    check('Pasting three lines makes a ; list in the box', u('.ff-query').input_value() == 'BILLY; Café table; NO SUCH ITEM')
    check('The list is searched at once: two found', sorted(keys()) == [60637333, 60637334])
    check('"1 not found" is shown, and lists the item', '1 not found' in u('.ff-row-options').inner_text() and 'NO SUCH ITEM' in u('.ff-status-warn').get_attribute('title'))
    shot('paste-list.png')
    u('.ff-status-warn').click(); tick(); check('Clicking it shows the items not found', 'Not found: NO SUCH ITEM' in u('.ff-notice').inner_text())
    setup(600, 76, js=cols("ffTest.customColumns=[c('Delivery ID',{recordKey:true},{text:true}),c('Article no',{fields:true},{text:true}),c('Article name',{fields:true},{text:true})];ffTest.rawRows=[['D-1','00498028','Aster lamp'],['D-2','14980555','Café chair'],['D-3','00517060','Size 4980 frame']];ffTest.metadata={searchOptions:{mode:'exact'}};"))
    paste('498028\r\n517060\r\n4980\r\n')
    check('Excel dropped the zeros: 498028 and 517060 still find 00498028 and 00517060 (Exact)', sorted(keys()) == ['D-1', 'D-3'] and '1 not found' in u('.ff-row-options').inner_text())
    check('A short number (4980) is not found inside longer codes or names', '4980' in u('.ff-status-warn').get_attribute('title'))
    long = '\n'.join(str(60000000 + i) for i in range(400))
    setup(600, 76, js="ffTest.metadata={searchOptions:{mode:'exact'}}"); paste(long)
    check('A pasted column of 400 article numbers fits and is searched', u('.ff-query').input_value().count(';') == 399 and run('ffTest.visual.hasError') is False)

    check('No browser errors', not errors)
    check('No network requests from the visual', not requests)
    print(json.dumps({'passed': len(checks), 'errors': errors}))
