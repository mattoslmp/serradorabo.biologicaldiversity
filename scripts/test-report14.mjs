import assert from 'node:assert/strict';
import {PANELS,TABLES,SOURCE,LAYOUT_REVISION,LAST_PROVENANCE,LEGACY_LAYOUT,validateManifest,allowedAsset} from '../lib/report14.mjs';
const files={};
function add(p){files[p]='a'.repeat(64);return p}
const figures=PANELS.map((n,i)=>({number:i+1,title:'Figure '+(i+1),captions:Array.from({length:n},(_,j)=>'Painel '+(j+1)),interactive:i?add('interactive/Figura_'+String(i+1).padStart(2,'0')+'.json'):null,panels:Array.from({length:n},(_,j)=>{const p='figures/Figura_'+String(i+1).padStart(2,'0')+(n>1?'_'+String.fromCharCode(65+j):'');return {png:add(p+'.png'),pdf:add(p+'.pdf')}})}));
const tables=TABLES.map(number=>({number,path:add('tables/Tabela_'+number+'.csv')}));
const m={schema:'serra-report-14',edition:'2026-12-14',source_sha256:SOURCE,layout_revision:LEGACY_LAYOUT,figures,tables,files};
assert.equal(validateManifest(m),m);const missingCaption=structuredClone(m);delete missingCaption.figures[0].captions;assert.throws(()=>validateManifest(missingCaption));assert.equal(validateManifest({...m,layout_revision:'2026-12-14-M1-LAYOUT3'}).layout_revision,'2026-12-14-M1-LAYOUT3');assert.equal(validateManifest({...m,layout_revision:'2026-12-14-M1-LAYOUT2'}).layout_revision,'2026-12-14-M1-LAYOUT2');assert.equal(m.figures[1].panels.length,4);assert.throws(()=>validateManifest({...m,layout_revision:'old'}));assert.equal(Object.keys(files).length,72);
assert.throws(()=>allowedAsset(m,'article/manuscript.docx'));
assert.throws(()=>allowedAsset(m,'phylogeny/tree.nwk'));
assert.throws(()=>validateManifest({...m,files:{...files,'article/manuscript.docx':'a'.repeat(64)}}));
const bad=structuredClone(m);bad.figures[0].panels[0].png='../article.png';assert.throws(()=>validateManifest(bad));
console.log('PASS report scope: exactly 14 figures, 23 panels, 13 tables, 13 interactive data files; deny all extra paths.');

const counts=[[1],[3,3,3,3],[3,3,3],[3,3,3],[2],[2,2],[2,2],[2],[1],[2],[2],[3],[5],[5]];
const freshFiles={'scripts/report14_source.zip':'b'.repeat(64)};
const put=p=>{freshFiles[p]='b'.repeat(64);return p};
const freshFigures=PANELS.map((n,i)=>({number:i+1,title:'Figura '+(i+1),panels:Array.from({length:n},(_,j)=>{
 const stem='Figura_'+String(i+1).padStart(2,'0')+(n>1?'_'+String.fromCharCode(65+j):'');
 return {png:put('figures/'+stem+'.png'),pdf:put('figures/'+stem+'.pdf'),caption:'Legenda',input:'Entrada',output:'Saída',source_files:'script.py',script:'scripts/report14_source.zip',data:Array.from({length:counts[i][j]},(_,k)=>({label:'Tabela',path:put('data/'+stem+'_'+String(k+1).padStart(2,'0')+'.csv')}))};
})}));
const fresh={schema:'serra-report-14-provenance',edition:'2026-12-14',source_sha256:SOURCE,layout_revision:LAST_PROVENANCE,figures:freshFigures,files:freshFiles};
assert.equal(validateManifest(fresh),fresh);assert.equal(Object.keys(freshFiles).length,108);
assert.throws(()=>validateManifest({...fresh,files:{...freshFiles,'raw/ASVs.csv':'b'.repeat(64)}}));
const malicious=structuredClone(fresh);malicious.figures[0].panels[0].data[0].path='../raw.csv';assert.throws(()=>validateManifest(malicious));
assert.throws(()=>allowedAsset(fresh,'article/manuscript.docx'));
console.log('PASS LAYOUT5: 23 panels, 61 associated data CSVs and one source archive; reject unexpected paths.');

const ordered=structuredClone(fresh);
ordered.layout_revision=LAYOUT_REVISION;
ordered.edition='2026-12-15';
const captions=['A: famílias por área amostral e estação.','B: famílias por geofácies e estação.','C: gêneros por área amostral e estação.','D: gêneros por geofácies e estação.'];
ordered.figures[1].panels.forEach((p,i)=>Object.assign(p,{rank:i<2?'Family':'Genus',view:i%2?'Geoambiente':'Sample_Area',caption:captions[i]}));
assert.equal(validateManifest(ordered),ordered);
for(const key of ['rank','view','caption','png']){
 const wrong=structuredClone(ordered);
 wrong.figures[1].panels[1][key]=ordered.figures[1].panels[2][key];
 assert.throws(()=>validateManifest(wrong));
}
console.log('PASS report 2A/B families and 2C/D genera, including swapped metadata rejection.');

// Synthetic data only. Exercise the member channel and its integrity checks.
const {memberReport}=await import('../lib/reportMember.mjs');
const {createHash}=await import('node:crypto');
const digest=b=>createHash('sha256').update(b).digest('hex');
const example=structuredClone(ordered);
const assetPath=example.figures[1].panels[1].png;
const bytes=Buffer.from('synthetic member file');
const hash=digest(bytes);
example.files[assetPath]=hash;
const payload=Buffer.from(JSON.stringify(example));
const mh=digest(payload);
const edition={manifest:{release:'report14-'+mh.slice(0,16),manifest_sha256:mh}};
const parts=new Map([[mh,[{part:0,content:payload.toString('base64')}]],[hash,[
 {part:0,content:bytes.subarray(0,6).toString('base64')},{part:1,content:bytes.subarray(6).toString('base64')}
]]]);
function testClient(row){
 return {from:table=>({select:()=>({eq:(field,value)=>({
  maybeSingle:()=>({data:table==='atlas_floristic_edition'&&value===LAYOUT_REVISION?row:null}),
  order:()=>({data:table==='atlas_floristic_file'&&field==='sha256'?parts.get(value):null})
 })})})};
}
assert.equal(await memberReport(testClient(null)),null);
const privateReport=await memberReport(testClient(edition));
assert.equal(privateReport.mode,'private');
assert.equal(await (await privateReport.read(assetPath)).text(),bytes.toString());
await assert.rejects(privateReport.read('../invalid'));
parts.get(hash)[1].content='ZmFrZQ==';
await assert.rejects(privateReport.read(assetPath));
parts.get(hash).shift();
await assert.rejects(privateReport.read(assetPath));
console.log('PASS private edition, parts, membership fallback and digest validation.');

const gallery=structuredClone(ordered);
gallery.schema='serra-report-14-gallery';
for(const figure of gallery.figures)for(const p of figure.panels){
 for(const item of p.data)delete gallery.files[item.path];
 p.data=[];
}
assert.equal(validateManifest(gallery),gallery);
assert.equal(Object.keys(gallery.files).length,47);
assert.throws(()=>allowedAsset(gallery,'data/Figura_02_B_01.csv'));
assert.throws(()=>validateManifest({...gallery,files:{...gallery.files,'data/Figura_02_B_01.csv':'a'.repeat(64)}}));
console.log('PASS members-only image gallery denies all CSV and raw paths.');

// Replacing the report must not mix historical report numbers into the gallery.
const {reportFigures}=await import('../lib/atlasReport.mjs');
const article={source:'article',number:'1',pages:[]};
const previous=[article,{source:'report',number:'99',pages:[]}];
const cards=reportFigures(gallery,previous);
assert.equal(cards.length,15);
assert.equal(cards.at(-1),article);
const report=cards.filter(c=>c.source==='report');
assert.deepEqual(report.flatMap(c=>c.pages.flat().map(p=>p.png)),gallery.figures.flatMap(f=>f.panels.map(p=>p.png)));
assert.deepEqual(report[1].pages.map(group=>group.map(p=>p.label)),[['2A','2B'],['2C','2D']]);
assert.equal(reportFigures(m)[1].pages.length,4);
assert.equal(reportFigures(null,previous),previous);
console.log('PASS Atlas report order, rank pairs, historical fallback and independent article gallery.');
