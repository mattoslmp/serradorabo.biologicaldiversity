'use client';
import {useEffect,useState} from 'react';
import {BASE,signOut} from '../lib/client';
import {reportAccess} from '../lib/report14Client';
import {LAYOUT_REVISION} from '../lib/report14.mjs';
import Papa from 'papaparse';

function useAsset(access,path,format){
 const [value,V]=useState(null),[error,E]=useState('');
 useEffect(()=>{let active=true,url;V(null);E('');if(!path)return;
  (async()=>{const b=await access.read(path);let v;if(format==='url'){url=URL.createObjectURL(b);v=url;}else {const parsed=Papa.parse((await b.text()).replace(/^\uFEFF/,''),{skipEmptyLines:true});if(parsed.errors.length)throw Error('CSV inválido.');v=parsed.data;}
   if(active)V(v);else if(url)URL.revokeObjectURL(url);
  })().catch(e=>{if(active)E(e.message);});
  return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
 },[access,path,format]);return {value,error};
}
function Download({access,path,children}){
 const [busy,B]=useState(false),[error,E]=useState('');
 return <><button disabled={busy} onClick={async()=>{B(true);E('');try{const b=await access.read(path);const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=path.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(e){E(e.message);}finally{B(false);}}}>{busy?'Verificando…':children}</button>{error&&<p role="alert">{error}</p>}</>;
}
function DataTable({access,entry}){
 const [open,O]=useState(false),[page,P]=useState(0);
 const data=useAsset(access,open?entry.path:null,'csv'),rows=data.value?.slice(1)||[],size=50;
 return <details style={{margin:'12px 0'}} onToggle={e=>{O(e.currentTarget.open);P(0);}}>
  <summary style={{cursor:'pointer',fontWeight:600}}>{entry.label}</summary>
  <div className="controls"><Download access={access} path={entry.path}>Baixar CSV completo</Download></div>
  {open&&(data.error?<p role="alert">{data.error}</p>:data.value?.length?<><p className="small">{rows.length} registros · exibindo até {size} por página.</p><div className="scrolltable" style={{overflow:'auto',maxHeight:480}}><table><thead><tr>{data.value[0].map((v,i)=><th key={i}>{v}</th>)}</tr></thead><tbody>{rows.slice(page*size,(page+1)*size).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div><div className="controls"><button disabled={!page} onClick={()=>P(p=>p-1)}>Anterior</button><span>{page+1} / {Math.max(1,Math.ceil(rows.length/size))}</span><button disabled={(page+1)*size>=rows.length} onClick={()=>P(p=>p+1)}>Próxima</button></div></>:<p>Carregando tabela…</p>)}
 </details>;
}
function PanelProvenance({access,panel}){
 if(!panel.data||access.mode!=='private')return <p className="small">As tabelas e os scripts associados a cada painel estarão disponíveis na edição privada validada.</p>;
 return <div style={{marginTop:20}}><h3>{panel.data.length?"Dados e reprodutibilidade":"Métodos e código"}</h3>
  {panel.data.map(entry=><DataTable key={entry.path} access={access} entry={entry}/>)}
  <dl><dt><strong>Input — dados de entrada</strong></dt><dd>{panel.input}</dd><dt><strong>Output — resultado</strong></dt><dd>{panel.output}</dd><dt><strong>Scripts utilizados</strong></dt><dd>{panel.source_files}</dd></dl>
  <Download access={access} path={panel.script}>Baixar scripts das figuras em R e Python (ZIP)</Download>
 </div>;
}
function Panel({access,entry,panel}){
 const p=entry.panels[panel],img=useAsset(access,p.png,'url');
 return <div style={{minWidth:0}}>
 <figure style={{margin:'16px 0'}}>{img.error?<p role="alert">{img.error}</p>:img.value?<a href={img.value} target="_blank" rel="noreferrer"><img src={img.value} alt={entry.number===2 && p.caption ? 'Figura 2'+p.caption : 'Figura '+entry.number+' do relatório'} style={{display:'block',maxWidth:'100%',margin:'auto'}}/></a>:<p>Carregando figura…</p>}
 <figcaption><strong>Figura {entry.number}{entry.panels.length>1?String.fromCharCode(65+panel):''} — {entry.title}</strong>{(p.caption||entry.captions?.[panel])&&<p>{p.caption||entry.captions[panel]}</p>}</figcaption></figure>
 <div className="controls"><Download access={access} path={p.png}>PNG do painel</Download><Download access={access} path={p.pdf}>PDF do painel</Download></div>
 <PanelProvenance key={p.png} access={access} panel={p}/>
 </div>;
}
function Figure({access,entry}){
 const [panel,P]=useState(0);
 const paired=entry.number===2&&access.manifest.layout_revision===LAYOUT_REVISION;
 return <section className="panel" aria-label={'Figura '+entry.number+' — '+entry.title}>
 {paired ? ['Famílias','Gêneros'].map((label,row)=>
  <section className="report-pair" key={label} aria-label={label}>
   <h2>{label}</h2>
   <div className="report-pair-grid">{[2*row,2*row+1].map(i=>
    <Panel key={i} access={access} entry={entry} panel={i}/>)}</div>
  </section>
 ) : <>
  {entry.panels.length>1&&<label>Painel <select aria-label="Painel" value={panel} onChange={e=>P(Number(e.target.value))}>{entry.panels.map((_,i)=><option key={i} value={i}>{String.fromCharCode(65+i)}</option>)}</select></label>}
  <Panel key={panel} access={access} entry={entry} panel={panel}/>
 </>}
 </section>;
}
export default function Page(){
 const [access,A]=useState(null),[error,E]=useState(''),[index,I]=useState(0);
 useEffect(()=>{let active=true;reportAccess().then(x=>{if(!active)return;if(!x)location.replace(BASE+'/login/');else A(x);}).catch(e=>{if(active)E(e.message);});return()=>{active=false;};},[]);
 if(error)return <main className="loading"><h1>Serra do Rabo</h1><p role="alert">{error}</p><a href={BASE+'/login/'}>Entrar na área restrita</a></main>;
 if(!access)return <main className="loading"><div className="brandmark">ITS</div><p>Verificando acesso e edição técnica…</p></main>;
 const m=access.manifest;
 return <main className="admin-workspace" style={{maxWidth:1200,margin:'auto',padding:'24px 16px'}}>
  <header><h1>Serra do Rabo · Relatório técnico</h1><p>{m.edition.split('-').reverse().join('/')} · {m.layout_revision===LAYOUT_REVISION?'Figura 2 por nível taxonômico':'Edição anterior'} · 14 figuras, 23 painéis · {access.mode==='public'?'Acesso público aprovado':'Acesso restrito'}</p><div className="controls">{access.mode==='private'?<button onClick={signOut}>Sair</button>:<a href={BASE+'/login/'}>Entrar</a>}<a href={BASE+'/admin/'}>Administração</a></div></header>
  {m.layout_revision!==LAYOUT_REVISION&&<p role="status" className="note">Revisão anterior verificada. As letras da Figura 2 seguem a edição anterior. A revisão de 15/12 agrupa famílias em 2A e 2B e gêneros em 2C e 2D.</p>}
  {m.schema==="serra-report-14-gallery"&&<p className="note">Galeria restrita com imagens, PDFs e scripts. As tabelas CSV estão disponíveis no pacote privado da entrega.</p>}
  <label>Figura <select aria-label="Figura" value={index} onChange={e=>I(Number(e.target.value))}>{m.figures.map((f,i)=><option key={f.number} value={i}>{f.number} — {f.title}</option>)}</select></label>
  <Figure key={index} access={access} entry={m.figures[index]}/>
 </main>;
}
