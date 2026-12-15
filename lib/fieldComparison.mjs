// Mirror the report's field-only crosswalk. Do not rename the molecular lineages.
export const FIELD_MODE='PIMBA original + campo reconciliado';
const key=(...values)=>JSON.stringify(values);
const distinct=(rows,rank)=>new Set(rows.map(r=>r[rank]).filter(Boolean));
const only=s=>s.size===1?s.values().next().value:'';
const resolved=a=>a?.Status==='Resolvido';

export function fieldReconciler(wcvp,mapping,scores,policy){
 const ranks=Object.keys(policy);
 const byGenus=new Map();
 for(const r of wcvp.values()){
  if(!r.Genus)continue;
  if(!byGenus.has(r.Genus))byGenus.set(r.Genus,new Set());
  byGenus.get(r.Genus).add(r.Family);
 }
 const eligible=mapping.map(({id,names,a})=>({a,...Object.fromEntries(
  ranks.map(r=>[r,scores[id]>=policy[r]?names[r]:''])
 )}));
 const families=distinct(eligible,'Family'),genera=distinct(eligible,'Genus');
 const mapped=eligible.filter(r=>resolved(r.a));
 const genusEntry=(family,genus)=>wcvp.get(key(family,genus,''));
 return row=>{
  const {Family,Genus,Species}=row;
  const target={Family,Genus,Species};
  let origin=Family,ref=wcvp.get(key(Family,Genus,Species));
  if(!ref&&Genus){
   origin=only(byGenus.get(Genus)||new Set());
   if(origin)ref=wcvp.get(key(origin,Genus,Species));
  }
  if(resolved(ref)){
   let matched=false;
   if(Species&&ref.WCVP_ID&&ref.Species_WCVP){
    const candidates=mapped.filter(r=>r.a.WCVP_ID===ref.WCVP_ID&&r.a.Species_WCVP===ref.Species_WCVP);
    const possible=distinct(candidates,'Species');
    const chosen=possible.has(Species)?Species:only(possible);
    if(chosen){
     const line=candidates.filter(r=>r.Species===chosen);
     target.Species=chosen;
     for(const r of ['Family','Genus'])target[r]=only(distinct(line,r))||row[r];
     matched=true;
    }
   }
   if(!matched){
    const g=genusEntry(origin,Genus);
    if(!Species&&Genus&&!genera.has(Genus)&&resolved(g)&&g.Genus_WCVP){
     const options=mapped.filter(r=>r.a.Genus_WCVP===g.Genus_WCVP&&r.Genus&&
      mapped.some(other=>{
       const pair=genusEntry(other.Family,r.Genus);
       return other.Genus===r.Genus&&resolved(pair)&&pair.Genus_WCVP===g.Genus_WCVP;
      }));
     target.Genus=only(distinct(options,'Genus'))||Genus;
    }
    if(families.has(ref.Family_WCVP))target.Family=ref.Family_WCVP;
   }
  }
  if([row.Qualified,row.Qualificada].some(q=>String(q).toLowerCase()==='true'))target.Species='';
  return {...row,...target};
 };
}

// Reuse the original sampling strata rather than adding any new groups.
export function fieldCounts(row,rank,records){
 const flag=row.Escala==='Método de campo'?({'Parcelas e subparcelas':'am.','Florística complementar':'flo.'})[row.Grupo]:
  ['Geofácies','Platô'].includes(row.Escala)?row.Grupo:null;
 const rows=row.Escala==='Coletas'?records.collections:records.regional;
 if(!rows?.length||(!flag&&!['Regional','Coletas'].includes(row.Escala))||(flag&&!Object.hasOwn(rows[0],flag)))
  throw Error('Escala do inventário sem registros validados.');
 const out=new Map();
 for(const r of rows){
  if(flag&&r[flag]!=='x')continue;
  if(r[rank])out.set(r[rank],(out.get(r[rank])||0)+1);
 }
 return out;
}
