// Deterministic browser scope test; synthetic fixture, never a live scientific release.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdtemp,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PANELS,TABLES,SOURCE,LAYOUT_REVISION} from '../lib/report14.mjs';
const base=(process.env.NEXT_PUBLIC_BASE_PATH||'').replace(/\/$/,'');
const root=base?await mkdtemp(path.join(tmpdir(),'report14-')):path.resolve('out');
if(base)await symlink(path.resolve('out'),path.join(root,base.slice(1)),'dir');
const site='http://127.0.0.1:3102'+base+'/',release='public-report14-'+'a'.repeat(16);
const server=spawn('python3',['-m','http.server','3102','--bind','127.0.0.1','--directory',root],{stdio:'ignore'});
const asset=new Map(),files={};
function add(p,b){asset.set(p,b);files[p]=createHash('sha256').update(b).digest('hex');return p;}
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXBsAAAAASUVORK5CYII=','base64');
const figures=PANELS.map((n,i)=>({number:i+1,title:'Figura teste '+(i+1),captions:Array.from({length:n},(_,j)=>'Legenda do painel '+(j+1)),interactive:i?add('interactive/Figura_'+String(i+1).padStart(2,'0')+'.json',Buffer.from('[{"title":"Teste","data":[{"type":"bar","x":["A"],"y":[1]}],"layout":{}}]')):null,panels:Array.from({length:n},(_,j)=>{const p='figures/Figura_'+String(i+1).padStart(2,'0')+(n>1?'_'+String.fromCharCode(65+j):'');return {png:add(p+'.png',pixel),pdf:add(p+'.pdf',Buffer.from('%PDF-test'))}})}));
const tables=TABLES.map(number=>({number,path:add('tables/Tabela_'+number+'.csv',Buffer.from('A,B\n1,2\n'))}));
const manifest={schema:'serra-report-14',edition:'2026-12-14',source_sha256:SOURCE,layout_revision:LAYOUT_REVISION,figures,tables,files};
let browser;try{
 for(let i=0;i<60;i++){try{if((await fetch(site)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/rest/v1/atlas_publication**',r=>r.fulfill({json:{public_enabled:true,release},headers:{'access-control-allow-origin':'*'}}));
 await page.route('**/rest/v1/atlas_public_releases**',r=>r.fulfill({json:{release},headers:{'access-control-allow-origin':'*'}}));
 const requested=[];await page.route('**/storage/v1/object/public/serradorabo-public/**',r=>{const p=r.request().url().split(release+'/')[1];requested.push(p);if(p==='report14_manifest.json')return r.fulfill({json:manifest,headers:{'access-control-allow-origin':'*'}});const body=asset.get(p);return r.fulfill({status:body?200:404,body:body||'',headers:{'access-control-allow-origin':'*'}});});
 await page.goto(site);await page.getByRole('heading',{name:'Serra do Rabo · Relatório técnico'}).waitFor();
 await page.locator('img[alt="Figura 1 do relatório"]').waitFor();assert.equal(await page.locator('figure figcaption').first().textContent().then(s=>s.includes('Legenda do painel 1')),true);assert.equal(await page.locator('select[aria-label="Figura"] option').count(),14);
 await page.getByLabel('Figura',{exact:true}).selectOption('1');await page.getByLabel('Painel',{exact:true}).waitFor();assert.equal(await page.locator('select[aria-label="Painel"] option').count(),4);await page.getByLabel('Painel',{exact:true}).selectOption('3');await page.getByRole('button',{name:'Tabelas do relatório'}).click();assert.equal(await page.locator('select[aria-label="Tabela"] option').count(),13);await page.getByRole('cell',{name:'2',exact:true}).waitFor();
 assert(requested.every(p=>p==='report14_manifest.json'||Object.hasOwn(files,p)));assert.equal(errors.length,0);
 console.log('PASS: approved public fixture shows only report figures/tables, with exact file allowlist.');
}finally{await browser?.close();server.kill();if(base)await rm(root,{recursive:true,force:true});}
