// The report comes from the authenticated catalogue. Article artwork stays in its original edition.
import {LAYOUT_REVISION} from './report14.mjs';
const titles=['Sampling plot locations','Composition by sampling area and geofacies','Families and genera by sampling unit','Species by sampling unit, area and geofacies','Family detection','Genus presence and absence','Species presence and absence by sampling unit','Regional overlap and recurrence with original PIMBA names','Intersections between plateaus','Seasonal overlap between ITS2 and the field survey','Overlap between seasons','Relative abundance by microhabitat','Rarefaction and alpha diversity','Beta diversity using Bray–Curtis and Jaccard'];
export function reportFigures(manifest,previous=[]){
 if(!manifest)return previous;
 const report=manifest.figures.map(f=>{
  const paired=f.number===2&&manifest.layout_revision===LAYOUT_REVISION;
  const panels=f.panels.map((p,i)=>({...p,caption:p.caption||f.captions?.[i],
   label:String(f.number)+(f.panels.length>1?String.fromCharCode(65+i):'')}));
  const pages=paired?[panels.slice(0,2),panels.slice(2)]:panels.map(p=>[p]);
  return {source:'report',number:String(f.number),pt:f.title,en:titles[f.number-1]||f.title,
   current:true,thumbnail:panels[0].png,pages};
 });
 return [...report,...previous.filter(f=>f.source==='article')];
}
