import assert from 'node:assert/strict';
import {PANELS,TABLES,SOURCE,LAYOUT_REVISION,validateManifest,allowedAsset} from '../lib/report14.mjs';
const files={};
function add(p){files[p]='a'.repeat(64);return p}
const figures=PANELS.map((n,i)=>({number:i+1,title:'Figure '+(i+1),captions:Array.from({length:n},(_,j)=>'Painel '+(j+1)),interactive:i?add('interactive/Figura_'+String(i+1).padStart(2,'0')+'.json'):null,panels:Array.from({length:n},(_,j)=>{const p='figures/Figura_'+String(i+1).padStart(2,'0')+(n>1?'_'+String.fromCharCode(65+j):'');return {png:add(p+'.png'),pdf:add(p+'.pdf')}})}));
const tables=TABLES.map(number=>({number,path:add('tables/Tabela_'+number+'.csv')}));
const m={schema:'serra-report-14',edition:'2026-12-14',source_sha256:SOURCE,layout_revision:LAYOUT_REVISION,figures,tables,files};
assert.equal(validateManifest(m),m);const missingCaption=structuredClone(m);delete missingCaption.figures[0].captions;assert.throws(()=>validateManifest(missingCaption));assert.equal(validateManifest({...m,layout_revision:'2026-12-14-M1-LAYOUT3'}).layout_revision,'2026-12-14-M1-LAYOUT3');assert.equal(validateManifest({...m,layout_revision:'2026-12-14-M1-LAYOUT2'}).layout_revision,'2026-12-14-M1-LAYOUT2');assert.equal(m.figures[1].panels.length,4);assert.throws(()=>validateManifest({...m,layout_revision:'old'}));assert.equal(Object.keys(files).length,72);
assert.throws(()=>allowedAsset(m,'article/manuscript.docx'));
assert.throws(()=>allowedAsset(m,'phylogeny/tree.nwk'));
assert.throws(()=>validateManifest({...m,files:{...files,'article/manuscript.docx':'a'.repeat(64)}}));
const bad=structuredClone(m);bad.figures[0].panels[0].png='../article.png';assert.throws(()=>validateManifest(bad));
console.log('PASS report scope: exactly 14 figures, 23 panels, 13 tables, 13 interactive data files; deny all extra paths.');
