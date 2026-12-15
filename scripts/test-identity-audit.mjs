import assert from 'node:assert/strict';
import {identityReview,groupIdentity,identityHover,reviewFloristica,plateauPatterns,occupancy,mergedRows,namedMatrix} from '../lib/identityAudit.mjs';
const names=['a','b','c','d'],units=['u1','u2','u3'],taxonomy=Object.fromEntries(names.map((id,i)=>[id,{Family:'Fabaceae',Genus:i<3?'Genusa':'Genusb',Species:''}]));
for(const id of names)taxonomy[id].Species=taxonomy[id].Genus+' '+({a:'alba',b:'beta',c:'cana',d:'delta'}[id]);
const data={manifest:{},taxonomy:{},asv_taxonomy:taxonomy,asv_counts:{asvs:names,units,counts:[[2,3,4,5],[0,2,1,0],[0,0,7,2]]},metadata:units.map((u,i)=>({New_Field_ID:u,Sample_Area:'S'+(i+1)+'A',Estacao:'Seca'}))};
const r=identityReview(data,{a:90,b:95,c:98,d:100});
assert.deepEqual(r.identity_review.summary.map(x=>x.ASVs_atribuidas),[4,3,2]);
for(const rank of ['Family','Genus','Species'])assert.deepEqual(r.taxonomy[rank].counts.map(a=>a.reduce((x,y)=>x+y,0)),[14,3,9]);
assert.equal(namedMatrix(r.taxonomy.Species).taxa.length,2);
const h=groupIdentity(r,r.metadata,'New_Field_ID','Species');assert.match(identityHover(h,'u1','Genusa cana'),/98.000/);
assert.equal(mergedRows(r,r.metadata,'Species','New_Field_ID').find(x=>x.ASV==='a').Identidade_pct,90);
const w=names.map(id=>({...taxonomy[id],Family_WCVP:taxonomy[id].Family,Genus_WCVP:taxonomy[id].Genus,Species_WCVP:taxonomy[id].Species}));
const old={resumo:['Original','WCVP v16'].flatMap(Tratamento=>['Família','Gênero','Espécie'].flatMap(Nivel=>[{Tratamento,Escala:'Regional',Grupo:'R',Nivel,Campo:1,Unidades_ITS:3},...['S1','S2','S3'].map(Grupo=>({Tratamento,Escala:'Platô',Grupo,Nivel,Campo:1,Unidades_ITS:1}))]))};
const detail=old.resumo.map(x=>({...x,Taxon:{'Família':'Fabaceae','Gênero':'Genusa','Espécie':'Genusa cana'}[x.Nivel],Registros_campo:1}));
const f=reviewFloristica(r,old,detail,w);assert.equal(f.resumo.find(x=>x.Nivel==='Espécie'&&x.Escala==='Regional').ITS,2);assert.equal(plateauPatterns(f,'Original','Espécie').patterns.find(x=>x.mask===7).N,1);assert.equal(occupancy(f,'Original').find(x=>x.Nivel==='Espécie'&&x.Min_unidades===3).Comuns,1);
assert.throws(()=>identityReview(data,{a:90,b:95,c:98}));assert.throws(()=>reviewFloristica(r,old,detail,w.slice(0,3)));
console.log('PASS: hierarchical identity cutoffs, read conservation, ASV identity, WCVP recalculation, Venn, occupancy, fail-closed source checks.');

const combined=mergedRows(r,r.metadata,'Species','New_Field_ID');
for(const [i,unit] of units.entries()){
 const rows=combined.filter(x=>x.Grupo===unit);
 assert.equal(new Set(rows.map(x=>x.ASV)).size,rows.length);
 assert.equal(rows.reduce((n,x)=>n+x.Leituras,0),[14,3,9][i]);
 assert.ok(Math.abs(rows.reduce((n,x)=>n+x.Percentual_do_grupo,0)-100)<1e-9);
}
assert.deepEqual([...new Set(mergedRows(r,r.metadata,'Species','New_Field_ID','cana').map(x=>x.ASV))],['c']);
const historical=mergedRows(data,data.metadata,'Species','New_Field_ID');
assert.ok(historical.length>0&&historical.every(x=>x.Identidade_pct===null&&x.Taxon_revisado===null));
const shared=r.metadata.map(x=>({...x,Sample_Area:'fixture'}));
assert.equal(mergedRows(r,shared,'Species','Sample_Area').find(x=>x.ASV==='c').Unidades_com_deteccao,3);

const evidence=identityReview({...data,local_literature:{comparison:[{Rank:'Species',Taxon:'Genusa alba',Reads_ITS:2,Units_ITS:1,Detected_ITS:true}]},literature:{comparison_data:[{Rank:'Species',Taxon:'Genusa cana',Season:'Seca',View:'Sample_Area',Group:'S2A',Study_Reads:99}]},tip_metadata:{a:{Genus:'Genusa',Total_reads:2}}},{a:90,b:95,c:98,d:100});
assert.deepEqual(evidence.local_literature.comparison[0],{Rank:'Species',Taxon:'Genusa alba',Reads_ITS:0,Units_ITS:0,Detected_ITS:false});
assert.equal(evidence.literature.comparison_data[0].Study_Reads,1);
assert.equal(evidence.tip_metadata.a.Identidade_pct,90);
assert.match(evidence.tip_metadata.a.Genus,/Não classificado/);

const {finestAssignment}=await import('../lib/identityAudit.mjs');
const branch={Order:'Order A',Family:'Family A',Genus:'Genus A',Species:'Species A'};
for(const [identity,expected] of [[98,'Species'],[97.999,'Genus'],[95,'Genus'],[94.999,'Family'],[90,'Family'],[89.999,'Order']]){
 if(finestAssignment(branch,identity).rank!==expected)throw Error('Incorrect finest rank at '+identity);
}
if(finestAssignment({...branch,Species:'unassigned',Genus:''},100).rank!=='Family')throw Error('Missing lineage fallback');
if(finestAssignment({},100).rank!==null||finestAssignment(branch,NaN).rank!==null)throw Error('Unverified name or score');

// A field synonym can match an eligible name without relabelling a molecular ASV.
const alias={Family:'Fabaceae',Genus:'Alias',Species:'Alias alba',S1:'x',S2:'x',S3:'x'};
const resolved={Status:'Resolvido',WCVP_ID:'X',Species_WCVP:alias.Species,Genus_WCVP:alias.Genus,Family_WCVP:alias.Family};
const crosswalk=[...w.map((line,i)=>i===2?{...line,...resolved}:line),{...alias,...resolved}];
const evidenceRows=detail.map(x=>({...x,Taxon:alias[{'Família':'Family','Gênero':'Genus','Espécie':'Species'}[x.Nivel]]}));
const fieldInput={regional:[alias],collections:[]};
const fieldResult=reviewFloristica(r,old,evidenceRows,crosswalk,fieldInput);
const sharedField=fieldResult.taxons.filter(x=>x.Tratamento===fieldResult.field_mode&&x.Evidencia==='Compartilhado');
assert.deepEqual(sharedField.map(x=>x.Taxon),['Fabaceae','Genusa','Genusa cana']);
assert.equal(alias.Species,'Alias alba');
assert.throws(()=>reviewFloristica(r,old,evidenceRows,crosswalk,{regional:[{...alias,S1:''}],collections:[]}));
const {fieldReconciler}=await import('../lib/fieldComparison.mjs');
const refs=new Map([[JSON.stringify([alias.Family,alias.Genus,alias.Species]),crosswalk.at(-1)]]);
const lineage=[{names:taxonomy.c,id:'c',a:resolved},{names:taxonomy.d,id:'d',a:resolved}];
const policy={Family:90,Genus:95,Species:98};
assert.equal(fieldReconciler(refs,lineage,{c:99,d:99},policy)(alias).Species,alias.Species);
assert.equal(fieldReconciler(refs,lineage,{c:96,d:96},policy)(alias).Species,alias.Species);
assert.equal(fieldReconciler(refs,lineage,{c:99,d:96},policy)({...alias,Qualificada:true}).Species,'');
console.log('PASS field-only reconciliation, rank eligibility, ambiguous synonyms and qualified determinations.');
