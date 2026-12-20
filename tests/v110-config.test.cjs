// 1.1.0 package metadata, field wells, Format pane objects and translations.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');const load=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
test('Version 1.1.0 (next after the published 1.0.1; owner keeps it for every fix) everywhere, GUID unchanged',()=>{
 const p=load('pbiviz.json');assert.equal(p.visual.version,'1.1.0.0');assert.equal(load('package.json').version,'1.1.0');
 assert.equal(p.visual.guid,'fieldFindScope6F2E2BC419F64B839AFD02C06EFD2148');
 assert.match(fs.readFileSync(path.join(root,'src/components/TextSearchSlicer.tsx'),'utf8'),/export const RELEASE = '1\.1\.0';/);
});
test('Support link points at the main branch',()=>{assert.equal(load('pbiviz.json').visual.supportUrl,'https://github.com/Med-Hub/Filter-Search-Multiple-Columns-Dates/blob/main/docs/product/SUPPORT.md');});
test('Field wells: Record key no longer says prototype, every role is translatable',()=>{
 const roles=load('capabilities.json').dataRoles;
 assert.equal(roles.find(r=>r.name==='recordKey').displayName,'Record key');
 for(const r of roles){assert.ok(r.displayNameKey,'displayNameKey '+r.name);assert.ok(r.descriptionKey,'descriptionKey '+r.name);assert.ok(r.description,'description '+r.name);}
});
test('Any field well can be filled first: one mapping condition without minimums (welcome screen)',()=>{
 const c=load('capabilities.json').dataViewMappings[0].conditions;
 assert.deepEqual(c,[{recordKey:{max:1},fields:{max:10},dates:{max:5}}]);
});
test('New Format pane properties exist in capabilities',()=>{
 const o=load('capabilities.json').objects;
 for(const p of ['minChars','searchDelay'])assert.ok(o.searchOptions.properties[p],p);
 for(const p of ['showClear','countWord','showTips'])assert.ok(o.optionsRow.properties[p],p);
 assert.deepEqual(o.dates.properties.dateFormat.type.enumeration.map(e=>e.value),['dMonY','dmy','ymd']);
 for(const p of ['quickToday','quickLast7','quickThisMonth','quickLastMonth','quickThisYear'])assert.equal(o.dates.properties[p].type.bool,true);
 assert.equal(o.help.properties.showWelcome.type.bool,true);
 assert.deepEqual(o.help.properties.language.type.enumeration.map(e=>e.value),['auto','en','nl']);
});
test('English and Dutch string resources cover every key the capabilities use',()=>{
 const caps=load('capabilities.json'),keys=new Set();
 const walk=v=>{if(v&&typeof v==='object'){for(const [k,x]of Object.entries(v)){if((k==='displayNameKey'||k==='descriptionKey')&&typeof x==='string')keys.add(x);walk(x);}}};walk(caps);
 assert.ok(keys.size>=6);
 for(const locale of ['en-US','nl-NL']){const r=load(`stringResources/${locale}/resources.resjson`);for(const k of keys)assert.ok(typeof r[k]==='string'&&r[k].trim(),locale+' '+k);}
 assert.equal(load('stringResources/nl-NL/resources.resjson').Role_RecordKey,'Record key');
});
