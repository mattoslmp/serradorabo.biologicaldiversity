'use client';
import {useEffect, useState} from 'react';
import {useLocale} from './Language';
import {reportFigures} from '../lib/atlasReport.mjs';
import {useAsset,Download,PanelProvenance} from './ReportAssets';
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
function FigureDownloads({scope,figure,page,source,en}){
 const [assets,setAssets]=useState(null);
 const [attempt,retry]=useState(0);
 useEffect(()=>{
  let mounted=true;
  const urls=[];
  const makeUrl=blob=>{const url=URL.createObjectURL(blob);urls.push(url);return url;};
  async function prepare(){
   const images=await Promise.all(figure.pages.map(panel=>pngFile(scope,panel)));
   if(!mounted)return;
   const png=images.map(makeUrl);
   setAssets({png});
   const {PDFDocument}=await import('pdf-lib');
   const pdf=await PDFDocument.create();
   pdf.setTitle((source==='article'?'Figure ':'Figura ')+figure.number+' · '+figure[source==='article'?'en':'pt']);
   for(const [index,blob] of images.entries()){
    const image=await pdf.embedPng(await blob.arrayBuffer());
    const width=504,height=width*figure.pages[index].height/figure.pages[index].width;
    pdf.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
   }
   const bytes=await pdf.save();
   if(mounted)setAssets({png,pdf:makeUrl(new Blob([bytes],{type:'application/pdf'}))});
  }
  setAssets(null);
  prepare().catch(()=>{if(mounted)setAssets(old=>({...old,error:true}));});
  return ()=>{mounted=false;urls.forEach(url=>URL.revokeObjectURL(url));};
 },[scope.matrix,scope.source,figure,source,attempt]);
 const name=(source==='article'?'Article':'Relatorio')+'_Fig_'+figure.number;
 return <div className="controls figure-downloads">
  {assets?.png?<a download={name+'_'+(page+1)+'.png'} href={assets.png[page]}>↓ PNG</a>:<button disabled aria-busy={!assets?.error}>↓ PNG</button>}
  {assets?.pdf?<a download={name+'.pdf'} href={assets.pdf}>↓ PDF</a>:<button disabled aria-busy={!assets?.error}>↓ PDF</button>}
  {assets?.error&&<button onClick={()=>retry(n=>n+1)}>{en?'Retry download':'Tentar baixar novamente'}</button>}
 </div>;
}
function CurrentImage({access,path,alt,en,paired=false}){
 const image=useAsset(access,path,'url');
 if(image.error)return <span role="alert">{image.error}</span>;
 if(!image.value)return <span aria-busy="true">{en?'Loading…':'Carregando…'}</span>;
 const img=<img loading="lazy" src={image.value} alt={alt} style={paired?{minWidth:0}:undefined}/>;
 return paired?<a href={image.value} target="_blank" rel="noreferrer">{img}</a>:img;
}

function CurrentPage({figure,panels,access,en}){
 const paired=panels.length>1;
 return <>
  <div className="figure-full">
   <div style={paired?{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,390px),1fr))',gap:12,breakInside:'avoid'}:undefined}>
    {panels.map(p=><div key={p.png}>
     <CurrentImage access={access} path={p.png} alt={(en?'Figure ':'Figura ')+p.label+' · '+(p.caption?.replace(/^[A-Z]:\s*/,'')||figure.pt)} en={en} paired={paired}/>
     {p.caption&&<p className="small">{p.caption}</p>}
    </div>)}
   </div>
  </div>
  <div className="controls figure-downloads">
   {panels.map(p=>['png','pdf'].map(ext=><Download key={p[ext]} access={access} path={p[ext]}>↓ {paired?p.label+' ':''}{ext.toUpperCase()}</Download>))}
  </div>
  {panels.filter(p=>p.script).map(p=><details key={p.png}><summary>{en?'Methods and source files':'Métodos e arquivos de origem'} · {p.label}</summary>
   <PanelProvenance access={access} panel={p}/></details>)}
 </>;
}

export default function ReviewedFigures({data,initialNumber}){
 const locale=useLocale(),en=locale==='en',access=data.reportAccess,index=reportFigures(access?.manifest,data.review_edition?.figures);
 const scope={matrix:data.review_matrix_sha256,source:data.identity_review?.source_sha256};
 const [selectedSource,chooseSource]=useState(null),[selected,choose]=useState(initialNumber||null),[page,setPage]=useState(0);
 const source=initialNumber?'report':selectedSource||(en&&index.some(f=>f.source==='article')?'article':'report');
 const choices=index.filter(entry=>entry.source===source);
 const figure=choices.find(entry=>entry.number===selected);
 const pageIndex=Math.min(page,Math.max(0,(figure?.pages.length||1)-1));
 const title=f=>(en?'Figure ':'Figura ')+f.number+' · '+f[locale];
 const switchSource=s=>{chooseSource(s);choose(null);setPage(0)};
 return <section translate="no" lang={en?'en':'pt-BR'}>
  {!initialNumber&&<div className="controls"><label>{en?'Document':'Documento'} <select value={source} onChange={e=>switchSource(e.target.value)}>
   <option value="report">{en?'Technical report (Portuguese)':'Relatório técnico (português)'}</option>
   <option value="article" disabled={!index.some(f=>f.source==='article')}>{en?'Manuscript (English)':'Artigo (inglês)'}</option></select></label></div>}
  {figure?<>{!initialNumber&&<button onClick={()=>{choose(null);setPage(0)}}>{en?'← All figures':'← Todas as figuras'}</button>}
   <h3>{title(figure)}</h3>
   {figure.pages.length>1&&<div className="controls"><label>{en?'Panel':'Prancha'} <select value={pageIndex} onChange={e=>setPage(Number(e.target.value))}>{figure.pages.map((p,i)=><option key={p.sha256||p[0].png} value={i}>{figure.current?p.map(x=>x.label).join(' + '):(i+1)+' / '+figure.pages.length}</option>)}</select></label></div>}
   {figure.current?<CurrentPage key={figure.pages[pageIndex][0].png} figure={figure} panels={figure.pages[pageIndex]} access={access} en={en}/>:<>
   <div className="figure-full"><Artwork scope={scope} sha={figure.pages[pageIndex].sha256} en={en} alt={title(figure)}/></div>
   <FigureDownloads key={source+':'+figure.number} scope={scope} figure={figure} page={pageIndex} source={source} en={en}/></>}
  </>:<div className="figure-grid">{choices.map(f=><button className="figure-card" key={f.number} onClick={()=>{chooseSource(source);choose(f.number);setPage(0)}}>
   {f.current?<CurrentImage path={f.thumbnail} access={access} alt={title(f)} en={en}/>:<Artwork scope={scope} sha={f.thumbnail} alt={title(f)} en={en}/>}<h3>{title(f)}</h3></button>)}</div>}
 </section>;
}
