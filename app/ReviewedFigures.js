'use client';
import {useEffect, useState} from 'react';
import {useLocale} from './Language';
import {supabase} from '../lib/client';

const activeFiles=new Map();
function fetchFigure(scope,sha){
 const key=scope.matrix+'/'+scope.source+'/'+sha;
 if(!activeFiles.has(key)){
  const task=(async()=>{
   const {data,error}=await supabase().from('atlas_review_figures').select('encoded,mime')
    .eq('matrix_sha256',scope.matrix).eq('source_sha256',scope.source).eq('sha256',sha).single();
   if(error||!data)throw Error('figure');
   const bytes=Uint8Array.from(atob(data.encoded),c=>c.charCodeAt(0));
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),c=>c.toString(16).padStart(2,'0')).join('');
   if(digest!==sha)throw Error('integrity');
   return URL.createObjectURL(new Blob([bytes],{type:data.mime}));
  })();
  activeFiles.set(key,task);
  task.catch(()=>activeFiles.delete(key));
 }
 return activeFiles.get(key);
}

function Artwork({scope,sha,alt,en}){
 const [value,setValue]=useState(null);
 useEffect(()=>{
  let active=true;setValue(null);
  fetchFigure(scope,sha).then(url=>{if(active)setValue({url})},()=>{if(active)setValue({error:true})});
  return ()=>{active=false};
 },[scope.matrix,scope.source,sha]);
 if(value?.error)return <span role="alert">{en?'Image unavailable':'Imagem indisponível'}</span>;
 return value?.url?<img src={value.url} alt={alt} loading="lazy"/>:<span aria-busy="true">{en?'Loading…':'Carregando…'}</span>;
}

async function pngFile(scope,page){
 const picture=new Image();
 picture.src=await fetchFigure(scope,page.sha256);
 await picture.decode();
 const canvas=document.createElement('canvas');
 canvas.width=picture.naturalWidth;canvas.height=picture.naturalHeight;
 canvas.getContext('2d').drawImage(picture,0,0);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'));
}
function save(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
export default function ReviewedFigures({data,initialNumber}){
 const locale=useLocale(),en=locale==='en',index=data.review_edition?.figures||[];
 const scope={matrix:data.review_matrix_sha256,source:data.identity_review.source_sha256};
 const [selectedSource,chooseSource]=useState(null),[selected,choose]=useState(initialNumber||null),[page,setPage]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const source=initialNumber?'report':selectedSource||(en?'article':'report');
 const choices=index.filter(entry=>entry.source===source);
 const figure=choices.find(entry=>entry.number===selected);
 const pageIndex=Math.min(page,Math.max(0,(figure?.pages.length||1)-1));
 const title=f=>(en?'Figure ':'Figura ')+f.number+' · '+f[locale];
 const switchSource=s=>{chooseSource(s);choose(null);setPage(0);setError(false)};
 async function download(format){
  setBusy(true);setError(false);
  try{
   const name=(source==='article'?'Article':'Relatorio')+'_Fig_'+figure.number;
   if(format==='png'){save(await pngFile(scope,figure.pages[pageIndex]),name+'_'+(pageIndex+1)+'.png');return;}
   const {PDFDocument}=await import('pdf-lib');
   const pdf=await PDFDocument.create();pdf.setTitle(title(figure));
   for(const art of figure.pages){
    const png=await pngFile(scope,art);
    const embedded=await pdf.embedPng(await png.arrayBuffer());
    const width=504,height=width*art.height/art.width;
    pdf.addPage([width,height]).drawImage(embedded,{x:0,y:0,width,height});
   }
   save(new Blob([await pdf.save()],{type:'application/pdf'}),name+'.pdf');
  }catch{setError(true);}finally{setBusy(false);}
 }
 return <section translate="no" lang={en?'en':'pt-BR'}>
  {!initialNumber&&<div className="controls"><label>{en?'Document':'Documento'} <select value={source} onChange={e=>switchSource(e.target.value)}>
   <option value="report">{en?'Technical report (Portuguese)':'Relatório técnico (português)'}</option>
   <option value="article">{en?'Manuscript (English)':'Artigo (inglês)'}</option></select></label></div>}
  {figure?<>{!initialNumber&&<button onClick={()=>{choose(null);setPage(0);setError(false)}}>{en?'← All figures':'← Todas as figuras'}</button>}
   <h3>{title(figure)}</h3>
   {figure.pages.length>1&&<div className="controls"><label>{en?'Panel':'Prancha'} <select value={pageIndex} onChange={e=>setPage(Number(e.target.value))}>{figure.pages.map((p,i)=><option key={p.sha256} value={i}>{i+1} / {figure.pages.length}</option>)}</select></label></div>}
   <div className="figure-full"><Artwork scope={scope} sha={figure.pages[pageIndex].sha256} en={en} alt={title(figure)}/></div>
   <div className="controls"><button disabled={busy} onClick={()=>download('png')}>↓ PNG</button><button disabled={busy} onClick={()=>download('pdf')}>↓ PDF</button></div>
   {error&&<p role="alert">{en?'Download failed. Please try again.':'Falha no download. Tente novamente.'}</p>}
  </>:<div className="figure-grid">{choices.map(f=><button className="figure-card" key={f.number} onClick={()=>{chooseSource(source);choose(f.number);setPage(0);setError(false)}}>
   <Artwork scope={scope} sha={f.thumbnail} alt={title(f)} en={en}/><h3>{title(f)}</h3></button>)}</div>}
 </section>;
}
