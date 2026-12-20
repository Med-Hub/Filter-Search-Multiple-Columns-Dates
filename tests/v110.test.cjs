// 1.1.0: welcome screen steps, plain set-up messages, quick dates, date
// formats, new Format pane options and Dutch/English text.
const test=require('node:test'),assert=require('node:assert/strict');
const {readBindings,bindingNotices}=require('../.core-build/powerbi/bindings.js');
const {setupSteps}=require('../.core-build/core/setup.js');
const {quickRange,QUICK_DATES,formatDay,compactDateLabel,dateLabel,normaliseDateFilter,parseDayText}=require('../.core-build/core/dates.js');
const {compactOptions,COMPACT_DEFAULTS,countText}=require('../.core-build/core/compactOptions.js');
const {resolveLanguage,t,translateMessage}=require('../.core-build/core/i18n.js');
const {search}=require('../.core-build/core/matcher.js');

const col=(name,roles,type={text:true},table='Deliveries')=>({displayName:name,queryName:table+'.'+name,expr:{ref:name,source:{entity:table}},roles,type});
const key=()=>col('Delivery ID',{recordKey:true},{text:true});
const level=(lv,src='Delivery date',role={dates:true})=>({displayName:lv,queryName:`Deliveries.${src}.Variation.Date Hierarchy.${lv}`,expr:{level:lv,arg:{hierarchy:'Date Hierarchy'}},roles:role,type:lv==='Month'?{text:true}:{numeric:true}});

// ---------- welcome screen ----------
test('Setup: nothing added shows three open steps',()=>{
 const s=setupSteps(readBindings([]));
 assert.equal(s.complete,false);assert.equal(s.key.done,false);assert.equal(s.search.done,false);assert.equal(s.dates.done,false);assert.equal(s.doneCount,0);assert.equal(s.current,1);
});
test('Setup: key only ticks step 1 and names the column',()=>{
 const s=setupSteps(readBindings([key()]));
 assert.equal(s.key.done,true);assert.equal(s.key.name,'Delivery ID');assert.equal(s.complete,false);assert.equal(s.current,2);assert.equal(s.doneCount,1);
});
test('Setup: key and one search field is complete; dates stay optional',()=>{
 const s=setupSteps(readBindings([key(),col('Article name',{fields:true})]));
 assert.equal(s.complete,true);assert.equal(s.search.count,1);assert.equal(s.dates.done,false);
});
test('Setup: key and only a date column is complete',()=>{
 const s=setupSteps(readBindings([key(),col('Delivery date',{dates:true},{dateTime:true})]));
 assert.equal(s.complete,true);assert.equal(s.dates.done,true);
});
test('Setup: search fields without a key leave step 1 open',()=>{
 const s=setupSteps(readBindings([col('Article name',{fields:true})]));
 assert.equal(s.key.done,false);assert.equal(s.search.done,true);assert.equal(s.complete,false);assert.equal(s.current,1);
});
test('Setup: a date hierarchy does not count as a date step and is named',()=>{
 const s=setupSteps(readBindings([key(),col('Article name',{fields:true}),level('Year'),level('Quarter')]));
 assert.equal(s.dates.done,false);assert.equal(s.dates.hierarchy,'Delivery date');
});

// ---------- plain set-up messages ----------
test('Hierarchy levels give ONE notice that names the date column and says what to click',()=>{
 const b=readBindings([key(),col('Article name',{fields:true}),level('Year'),level('Quarter'),level('Month'),level('Day')]);
 assert.equal(b.issues.length,4);
 const n=bindingNotices(b);
 assert.equal(n.length,1);
 assert.match(n[0],/“Delivery date” was added as Year, Quarter, Month, Day/);
 assert.match(n[0],/click the arrow next to it and choose Delivery date/);
});
test('A column from another table says which table and what to do',()=>{
 const b=readBindings([key(),col('Supplier',{fields:true},{text:true},'Suppliers')]);
 assert.match(bindingNotices(b)[0],/“Supplier” comes from another table than the Record key/);
 assert.match(bindingNotices(b)[0],/Use columns from one table/);
});
test('No user-facing message still calls the visual a prototype',()=>{
 const snap={fields:[{table:'T',column:'A',id:'a',displayName:'A'}],keyTarget:{table:'T',column:'K'},rows:Array.from({length:5002},(_,i)=>({key:i,values:['x'+i]})),complete:true};
 assert.throws(()=>search(snap,{text:'x',fieldIds:['a'],mode:'contains',logic:'any'}),e=>/More than 5,000 records match/.test(e.message)&&/Type a few more letters/.test(e.message)&&!/prototype/i.test(e.message));
});

// ---------- quick dates ----------
test('Quick dates: five presets in the approved order',()=>{assert.deepEqual([...QUICK_DATES],['today','last7','thisMonth','lastMonth','thisYear']);});
test('Quick dates: ranges for 20 Dec 2026',()=>{
 const d='2026-12-20';
 assert.deepEqual(quickRange('today',d),{from:'2026-12-20',to:'2026-12-20'});
 assert.deepEqual(quickRange('last7',d),{from:'2026-12-14',to:'2026-12-20'});
 assert.deepEqual(quickRange('thisMonth',d),{from:'2026-12-01',to:'2026-12-31'});
 assert.deepEqual(quickRange('lastMonth',d),{from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual(quickRange('thisYear',d),{from:'2026-01-01',to:'2026-12-31'});
});
test('Quick dates: last month across a year boundary and leap February',()=>{
 assert.deepEqual(quickRange('lastMonth','2027-01-05'),{from:'2026-12-01',to:'2026-12-31'});
 assert.deepEqual(quickRange('thisMonth','2028-02-10'),{from:'2028-02-01',to:'2028-02-29'});
});
test('Quick dates: the preset survives normalisation and labels the chip',()=>{
 const f=normaliseDateFilter({fieldId:'d',condition:'between',from:'2026-12-01',to:'2026-12-31',preset:'thisMonth'});
 assert.equal(f.preset,'thisMonth');
 assert.equal(compactDateLabel(f,'2026-12-20'),'This month');
 assert.equal(compactDateLabel(f,'2026-12-20','dMonY','nl'),'Deze maand');
 assert.match(dateLabel(f),/This month \(1 Dec 2026 – 31 Dec 2026\)/);
});
test('Quick dates: an unknown preset is dropped, the range stays',()=>{
 const f=normaliseDateFilter({fieldId:'d',condition:'between',from:'2026-12-01',to:'2026-12-31',preset:'nextWeek'});
 assert.equal(f.preset,undefined);assert.equal(f.from,'2026-12-01');
});

// ---------- date formats ----------
test('Date formats: 20 Dec 2026 (default), 20-12-2026, 2026-12-20, Dutch month names',()=>{
 assert.equal(formatDay('2026-12-20'),'20 Dec 2026');
 assert.equal(formatDay('2026-12-20','dmy'),'20-12-2026');
 assert.equal(formatDay('2026-12-20','ymd'),'2026-12-20');
 assert.equal(formatDay('2026-10-08','dMonY','nl'),'8 okt 2026');
});
test('Date formats: every format reads back to the same day',()=>{
 for(const f of ['dMonY','dmy','ymd'])for(const lang of ['en','nl'])for(const day of ['2026-01-05','2026-03-31','2026-10-08','2026-12-20'])assert.equal(parseDayText(formatDay(day,f,lang)),day,f+' '+lang+' '+day);
});
test('Date formats: a range chip in the dmy format',()=>{
 assert.equal(compactDateLabel({fieldId:'d',condition:'between',from:'2026-10-01',to:'2026-10-31'},'2026-12-20','dmy'),'01-10-2026 – 31-10-2026');
 assert.equal(compactDateLabel({fieldId:'d',condition:'between',from:'2026-10-01',to:'2026-10-31'},'2026-12-20'),'1–31 Oct');
 assert.equal(compactDateLabel({fieldId:'d',condition:'between',from:'2026-10-01',to:'2026-10-31'},'2026-12-20','dMonY','nl'),'1–31 okt');
});

// ---------- Format pane options ----------
test('New options keep today\'s behaviour by default',()=>{
 const o=compactOptions({});
 assert.equal(o.minChars,1);assert.equal(o.searchDelay,400);assert.equal(o.showClear,true);assert.equal(o.countWord,'');
 assert.equal(o.showTips,true);assert.equal(o.showWelcome,true);assert.equal(o.language,'auto');assert.equal(o.dateFormat,'dMonY');
 assert.deepEqual(o.quickDates,['today','last7','thisMonth','lastMonth','thisYear']);
 assert.equal(COMPACT_DEFAULTS.layout,'auto');
});
test('New options are clamped and validated',()=>{
 const o=compactOptions({minChars:9,searchDelay:-5,countWord:'  deliveries\u0007 ',language:'fr',dateFormat:'mdy',layout:'dropdown',quickToday:false,quickThisYear:false});
 assert.equal(o.minChars,5);assert.equal(o.searchDelay,0);assert.equal(o.countWord,'deliveries');assert.equal(o.language,'auto');assert.equal(o.dateFormat,'dMonY');assert.equal(o.layout,'dropdown');
 assert.deepEqual(o.quickDates,['last7','thisMonth','lastMonth']);
 assert.equal(compactOptions({searchDelay:99999}).searchDelay,2000);
});
test('Count text: default words, a custom word, and Dutch',()=>{
 assert.equal(countText(10,'','en'),'10 matches');assert.equal(countText(1,'','en'),'1 match');assert.equal(countText(0,'','en'),'No matches');
 assert.equal(countText(10,'deliveries','en'),'10 deliveries');assert.equal(countText(0,'deliveries','en'),'0 deliveries');
 assert.equal(countText(1234,'','nl'),'1.234 resultaten');assert.equal(countText(1,'','nl'),'1 resultaat');assert.equal(countText(0,'','nl'),'Geen resultaten');
});

// ---------- language ----------
test('Language follows Power BI unless the author chooses one',()=>{
 assert.equal(resolveLanguage('auto','nl-NL'),'nl');assert.equal(resolveLanguage('auto','nl-BE'),'nl');
 assert.equal(resolveLanguage('auto','en-US'),'en');assert.equal(resolveLanguage('auto','de-DE'),'en');assert.equal(resolveLanguage('auto',''),'en');
 assert.equal(resolveLanguage('en','nl-NL'),'en');assert.equal(resolveLanguage('nl','en-US'),'nl');
});
test('UI text in both languages, with values filled in',()=>{
 assert.equal(t('en','options.contains'),'Contains');assert.equal(t('nl','options.contains'),'Bevat');
 assert.equal(t('nl','fields.someOf',{n:2,total:3}),'2 van 3 velden');
 assert.equal(t('en','quick.thisMonth'),'This month');assert.equal(t('nl','quick.lastMonth'),'Vorige maand');
});
test('Every English text has a Dutch text and the same placeholders',()=>{
 const {EN,NL}=require('../.core-build/core/i18n.js');
 for(const k of Object.keys(EN)){assert.ok(typeof NL[k]==='string'&&NL[k].length,'missing nl '+k);
  const ph=s=>(s.match(/\{\w+\}/g)||[]).sort().join(',');assert.equal(ph(NL[k]),ph(EN[k]),'placeholders '+k);}
 for(const k of Object.keys(NL))assert.ok(k in EN,'extra nl '+k);
});
test('Messages from the search core are translated, names kept',()=>{
 const b=readBindings([key(),col('Article name',{fields:true}),level('Year')]);
 const nl=translateMessage(bindingNotices(b)[0],'nl');
 assert.match(nl,/“Delivery date” is toegevoegd als Year/);assert.match(nl,/kies Delivery date/);
 assert.equal(translateMessage('Something unknown','nl'),'Something unknown');
 assert.equal(translateMessage(bindingNotices(b)[0],'en'),bindingNotices(b)[0]);
 assert.match(translateMessage('More than 5,000 records match. Type a few more letters or add a date. The previous filter was kept.','nl'),/Meer dan 5,000 records/);
});

// ---------- 1.1.0 review fixes (owner's Desktop test, 20 Dec 2026) ----------
const {countLabel}=require('../.core-build/core/compactOptions.js');
test('Short bar count: full text with room, the number when tight, nothing when very narrow',()=>{
 assert.deepEqual(countLabel(32,'','en',480),{text:'32 matches',full:'32 matches'});
 assert.deepEqual(countLabel(32,'','en',320),{text:'32',full:'32 matches'});
 assert.equal(countLabel(32,'','en',240),null);
 assert.deepEqual(countLabel(0,'','en',320),{text:'0',full:'No matches'});
 assert.deepEqual(countLabel(1234,'articles','en',300),{text:'1,234',full:'1,234 articles'});
 assert.deepEqual(countLabel(5,'','nl',480),{text:'5 resultaten',full:'5 resultaten'});
});
test('A hierarchy in Search fields says Search fields, not Date fields',()=>{
 const b=readBindings([key(),col('Article name',{fields:true}),level('Year','ENDDATESALE',{fields:true}),level('Month','ENDDATESALE',{fields:true})]);
 const n=bindingNotices(b);assert.equal(n.length,1);
 assert.match(n[0],/In Search fields, click the arrow next to it and choose ENDDATESALE/);
 assert.match(translateMessage(n[0],'nl'),/Klik in Zoekvelden op het pijltje ernaast en kies ENDDATESALE/);
 assert.match(translateMessage(bindingNotices(readBindings([key(),level('Year')]))[0],'nl'),/Klik in Datumvelden/);
});
test('Welcome screen names the well the hierarchy is in',()=>{
 assert.equal(setupSteps(readBindings([key(),level('Year','ENDDATESALE',{fields:true})])).dates.hierarchyWell,'search');
 assert.equal(setupSteps(readBindings([key(),level('Year')])).dates.hierarchyWell,'dates');
 assert.match(t('nl','welcome.datesHierarchy',{name:'X',well:t('nl','welcome.wellSearch')}),/in Zoekvelden/);
});

// ---------- 1.1.1: paste a list, no-match hints, narrow labels ----------
const {listTerms,pastedList}=require('../.core-build/core/query.js');
const {noMatchHint}=require('../.core-build/core/hints.js');
const {LIMITS}=require('../.core-build/core/types.js');
const snapList={fields:[{table:'T',column:'No',id:'no',displayName:'No'},{table:'T',column:'Name',id:'nm',displayName:'Name'}],keyTarget:{table:'T',column:'K'},complete:true,
 rows:[{key:1,values:['00412533','Aster pendant lamp']},{key:2,values:['10230132','Aster cushion']},{key:3,values:['20871004','Café chair black']},{key:4,values:['30045516','Crème candle']}]};
const q=(text,mode='exact',logic='any')=>({text,fieldIds:['no','nm'],mode,logic,ignoreAccents:true});
test('A list is items separated by ; (commas stay part of the text)',()=>{
 assert.deepEqual(listTerms('00412533; 20871004 ;;30045516'),['00412533','20871004','30045516']);
 assert.equal(listTerms('Sofa, 3-seat'),null);assert.equal(listTerms('aster'),null);assert.equal(listTerms('aster;'),null);
 assert.deepEqual(listTerms('A;a;B'),['A','a','B']);
});
test('Pasting lines or cells from Excel becomes a ; list; one line is left alone',()=>{
 assert.equal(pastedList('00412533\r\n20871004\r\n30045516\r\n'),'00412533; 20871004; 30045516');
 assert.equal(pastedList('00412533\t20871004'),'00412533; 20871004');
 assert.equal(pastedList('just one line'),null);assert.equal(pastedList('\n  \n'),null);
});
test('Searching a list finds every item and reports the ones not found',()=>{
 const r=search(snapList,q('00412533; 20871004; 99999999'));
 assert.deepEqual(r.keys,[1,3]);assert.equal(r.terms,3);assert.deepEqual(r.missing,['99999999']);
});
test('Lists work with Contains and Starts with too, and with accents',()=>{
 assert.deepEqual(search(snapList,q('cafe;creme','contains')).keys,[3,4]);
 assert.deepEqual(search(snapList,q('aster p; aster c','startsWith')).keys,[1,2]); // number items: whole codes only (owner decision)
});
test('A plain search is unchanged and reports no list',()=>{
 const r=search(snapList,q('aster','contains'));assert.deepEqual(r.keys,[1,2]);assert.equal(r.terms,undefined);assert.equal(r.missing,undefined);
});
test('Long pasted lists fit: 10,000 characters and up to 500 items',()=>{
 assert.equal(LIMITS.queryCharacters,10000);assert.equal(LIMITS.listItems,500);
 const many=Array.from({length:501},(_,i)=>'A'+i).join('; ');
 assert.throws(()=>search(snapList,q(many)),e=>/at most 500 items/.test(e.message));
});
test('No-match hint: one helpful step, in a fixed order, only for options readers may change',()=>{
 const base={matchCount:0,hasDate:false,mode:'contains',allFields:true,logic:'any',multipleFields:true,ignoreAccents:true,canDate:true,canMatch:true,canFields:true,canLogic:true,canMore:true};
 assert.equal(noMatchHint({...base,hasDate:true,mode:'exact'}),'clearDate');
 assert.equal(noMatchHint({...base,mode:'startsWith'}),'tryContains');
 assert.equal(noMatchHint({...base,mode:'startsWith',canMatch:false}),null);
 assert.equal(noMatchHint({...base,allFields:false}),'allFields');
 assert.equal(noMatchHint({...base,logic:'all'}),'anyField');
 assert.equal(noMatchHint({...base,ignoreAccents:false}),'ignoreAccents');
 assert.equal(noMatchHint({...base}),null);
 assert.equal(noMatchHint({...base,matchCount:3,mode:'exact'}),null);
});
test('Narrow-row words and list texts exist in both languages',()=>{
 for(const k of ['short.startsWith','short.all','short.any','short.every','short.between','quick.short','list.notFound','list.notFoundLine','hint.tryContains','hint.clearDate','options.changedHint','tips.listTitle','tips.list','options.backToOptions'])assert.ok(t('en',k)!==k&&t('nl',k)!==k,k);
 assert.equal(t('en','short.startsWith'),'Starts');assert.equal(t('nl','short.startsWith'),'Begint');
});

test('Narrow range box: short when in one year, and it reads back',()=>{
 const {rangeText,parseRangeText}=require('../.core-build/core/dates.js');
 assert.equal(rangeText('2026-01-01','2026-12-31'),'1 Jan – 31 Dec 2026');
 assert.equal(rangeText('2026-10-01','2026-10-31','dMonY','nl'),'1 okt – 31 okt 2026');
 assert.equal(rangeText('2025-12-01','2026-01-31'),'1 Dec 2025 – 31 Jan 2026');
 assert.equal(rangeText('2026-01-01','2026-12-31','dmy'),'01-01-2026 – 31-12-2026');
 assert.deepEqual(parseRangeText('1 Jan – 31 Dec 2026'),{from:'2026-01-01',to:'2026-12-31'});
 assert.deepEqual(parseRangeText('01-10-2026 – 31-10-2026'),{from:'2026-10-01',to:'2026-10-31'});
 assert.deepEqual(parseRangeText('1 okt tot 31 okt 2026'),{from:'2026-10-01',to:'2026-10-31'});
 assert.equal(parseRangeText('1 Jan'),null);
});

// ---------- owner decision 20 Dec: digits-only list items ignore leading zeros, whole codes only ----------
const snapZeros={fields:[{table:'T',column:'No',id:'no',displayName:'No'},{table:'T',column:'Name',id:'nm',displayName:'Name'}],keyTarget:{table:'T',column:'K'},complete:true,
 rows:[{key:1,values:['00498028','LANDSKRONA back cushion']},{key:2,values:['14980555','EKTORP cover']},{key:3,values:['00517060','Size 4980 frame']},{key:4,values:['498028','KIVIK cover']}]};
const z=(text,mode)=>({text,fieldIds:['no','nm'],mode,logic:'any',ignoreAccents:true});
for(const mode of ['exact','startsWith','contains'])test(`List of numbers (${mode}): 498028 finds 00498028 and 498028, never 14980555`,()=>{
 const r=search(snapZeros,z('498028; 517060',mode));assert.deepEqual(r.keys,[1,3,4]);assert.deepEqual(r.missing,[]);
});
test('A short number in a list matches whole codes only, not inside longer codes or names',()=>{
 const r=search(snapZeros,z('4980; 99','contains'));assert.deepEqual(r.keys,[]);assert.deepEqual(r.missing,['4980','99']);
});
test('Items with letters keep the chosen match type',()=>{assert.deepEqual(search(snapZeros,z('ektorp; kivik','contains')).keys,[2,4]);});
test('A single search (no list) is unchanged: contains still finds 4980 inside codes',()=>{assert.deepEqual(search(snapZeros,z('4980','contains')).keys,[1,2,3,4]);});
