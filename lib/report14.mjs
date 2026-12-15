// The technical report is an explicit allowlist, not the historical release catalogue.
export const PANELS=Object.freeze([1,4,3,3,1,2,2,1,1,1,1,1,1,1]);
export const TABLES=Object.freeze(['1','2','3','4','5','6','M1','S1','S2','S3','S4','S5','S6']);
export const LAYOUT_REVISION='2026-12-15-M1-PIMBA-FIG2-AB-CD';
export const LAST_PROVENANCE='2026-12-14-M1-LAYOUT5';
const expected2=[
 ['Family','Sample_Area','A: famílias por área amostral e estação.'],
 ['Family','Geoambiente','B: famílias por geofácies e estação.'],
 ['Genus','Sample_Area','C: gêneros por área amostral e estação.'],
 ['Genus','Geoambiente','D: gêneros por geofácies e estação.']
];
export const LEGACY_LAYOUT='2026-12-14-M1-LAYOUT4';
// Continue to serve an explicitly labelled previous, verified release until the new one is activated.
export const PREVIOUS_LAYOUT='2026-12-14-M1-LAYOUT3';
export const OLDER_LAYOUT='2026-12-14-M1-LAYOUT2';
export const SOURCE='dfab84db5233775f5c11be956862237e8e5b1013adae6062ec1853aa70c028be';
export const MANIFEST='report14_manifest.json';
export const pointerName='report14-current.json';
export const privateReleasePattern=/^report14-[a-f0-9]{16}$/;
export const publicReleasePattern=/^public-report14-[a-f0-9]{16}$/;
const digest=/^[a-f0-9]{64}$/;
const fail=()=>{throw Error('Catálogo não corresponde a uma edição técnica validada.');};
const name=(n,j)=>'Figura_'+String(n).padStart(2,'0')+(PANELS[n-1]>1?'_'+String.fromCharCode(65+j):'');
function validateLegacy(m){
 if(!m||m.schema!=='serra-report-14'||m.edition!=='2026-12-14'||![LEGACY_LAYOUT,PREVIOUS_LAYOUT,OLDER_LAYOUT].includes(m.layout_revision)||m.source_sha256!==SOURCE||m.figures?.length!==14||m.tables?.length!==13||!m.files)fail();
 const allowed=new Set();
 for(let i=0;i<14;i++){
  const f=m.figures[i],n=i+1;if(f.number!==n||typeof f.title!=='string'||f.panels?.length!==PANELS[i])fail();
  if(m.layout_revision===LEGACY_LAYOUT&&(!Array.isArray(f.captions)||f.captions.length!==PANELS[i]||f.captions.some(x=>typeof x!=='string'||!x.trim())))fail();
  for(let j=0;j<PANELS[i];j++)for(const ext of ['png','pdf']){
   const path='figures/'+name(n,j)+'.'+ext;if(f.panels[j][ext]!==path)fail();allowed.add(path);
  }
  const inter=n===1?null:'interactive/Figura_'+String(n).padStart(2,'0')+'.json';
  if(f.interactive!==inter)fail();if(inter)allowed.add(inter);
 }
 for(let i=0;i<TABLES.length;i++){const t=m.tables[i],p='tables/Tabela_'+TABLES[i]+'.csv';if(t.number!==TABLES[i]||t.path!==p)fail();allowed.add(p);}
 if(allowed.size!==72||Object.keys(m.files).length!==allowed.size||[...allowed].some(p=>!digest.test(m.files[p])))fail();
 return m;
}
const DATA_COUNTS=Object.freeze([[1],[3,3,3,3],[3,3,3],[3,3,3],[2],[2,2],[2,2],[2],[1],[2],[2],[3],[5],[5]]);
export function validateManifest(m){
 if(m?.schema==='serra-report-14')return validateLegacy(m);
 const gallery=m?.schema==='serra-report-14-gallery'&&m.layout_revision===LAYOUT_REVISION;
 if(!m||(!gallery&&m.schema!=='serra-report-14-provenance')||!((m.edition==='2026-12-15'&&m.layout_revision===LAYOUT_REVISION)||(m.edition==='2026-12-14'&&m.layout_revision===LAST_PROVENANCE))||m.source_sha256!==SOURCE||m.figures?.length!==14||!m.files||m.tables!==undefined)fail();
 const allowed=new Set(['scripts/report14_source.zip']);
 const nonempty=s=>typeof s==='string'&&s.trim().length>0;
 for(let i=0;i<14;i++){
  const f=m.figures[i],n=i+1;
  if(f.number!==n||!nonempty(f.title)||f.panels?.length!==PANELS[i]||f.interactive!==undefined)fail();
  for(let j=0;j<PANELS[i];j++){
   const panel=f.panels[j],stem=name(n,j);
   if(n===2 && m.layout_revision===LAYOUT_REVISION){
    const [rank,view,caption]=expected2[j];
    if(panel?.rank!==rank||panel.view!==view||panel.caption!==caption)fail();
   }
   if(!panel||!['caption','input','output','source_files'].every(k=>nonempty(panel[k]))||panel.script!=='scripts/report14_source.zip'||!Array.isArray(panel.data)||panel.data.length!==(gallery?0:DATA_COUNTS[i][j]))fail();
   for(const ext of ['png','pdf']){const p='figures/'+stem+'.'+ext;if(panel[ext]!==p)fail();allowed.add(p);}
   for(let k=0;k<panel.data.length;k++){const d=panel.data[k],p='data/'+stem+'_'+String(k+1).padStart(2,'0')+'.csv';if(!d||!nonempty(d.label)||d.path!==p)fail();allowed.add(p);}
  }
 }
 if(allowed.size!==(gallery?47:108)||Object.keys(m.files).length!==allowed.size||[...allowed].some(p=>!digest.test(m.files[p])))fail();
 return m;
}
export function allowedAsset(m,path){validateManifest(m);if(!Object.hasOwn(m.files,path))fail();return path;}
export async function hashBlob(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
