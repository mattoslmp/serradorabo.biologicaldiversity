'use client';
import {useEffect,useState} from 'react';
import {BASE} from '../lib/client';
import {reportAccess} from '../lib/report14Client';
import {LAYOUT_REVISION} from '../lib/report14.mjs';
import Atlas from './Atlas';
import {Localized} from './Language';
import {useAsset,Download} from './ReportAssets';

function Panel({access,entry,panel}){
 const p=entry.panels[panel],img=useAsset(access,p.png,'url');
 return <div style={{minWidth:0}}>
 <figure style={{margin:'16px 0'}}>{img.error?<p role="alert">{img.error}</p>:img.value?<a href={img.value} target="_blank" rel="noreferrer"><img src={img.value} alt={entry.number===2 && p.caption ? 'Figura 2'+p.caption : 'Figura '+entry.number+' do relatório'} style={{display:'block',maxWidth:'100%',margin:'auto'}}/></a>:<p>Carregando figura…</p>}
 <figcaption><strong>Figura {entry.number}{entry.panels.length>1?String.fromCharCode(65+panel):''} — {entry.title}</strong>{(p.caption||entry.captions?.[panel])&&<p>{p.caption||entry.captions[panel]}</p>}</figcaption></figure>
 <div className="controls"><Download access={access} path={p.png}>PNG do painel</Download><Download access={access} path={p.pdf}>PDF do painel</Download></div>

 </div>;
}
function Figure({access,entry}){
 const [panel,P]=useState(0);
 return <section className="panel" aria-label={'Figura '+entry.number+' — '+entry.title}>
  {entry.panels.length>1&&<label>Painel <select aria-label="Painel" value={panel} onChange={e=>P(Number(e.target.value))}>{entry.panels.map((_,i)=><option key={i} value={i}>{String.fromCharCode(65+i)}</option>)}</select></label>}
  <Panel key={panel} access={access} entry={entry} panel={panel}/>
 </section>;
}
export default function Page(){
 const [access,A]=useState(null),[error,E]=useState(''),[index,I]=useState(0);
 useEffect(()=>{let active=true;reportAccess().then(x=>{if(!active)return;if(!x)location.replace(BASE+'/login/');else A(x);}).catch(e=>{if(active)E(e.message);});return()=>{active=false;};},[]);
 if(error)return <main className="loading"><h1>Serra do Rabo</h1><p role="alert">{error}</p><a href={BASE+'/login/'}>Entrar na área restrita</a></main>;
 if(!access)return <main className="loading"><div className="brandmark">ITS</div><p>Verificando acesso e edição técnica…</p></main>;
 if(access.mode==='private')return <Localized><Atlas reportAccess={access}/></Localized>;
 // An explicitly approved public report never grants access to Atlas modules.
 const m=access.manifest;
 return <main className="admin-workspace" style={{maxWidth:1200,margin:'auto',padding:'24px 16px'}}>
  <header><h1>Serra do Rabo · Relatório técnico</h1><p>{m.edition.split('-').reverse().join('/')} · {m.layout_revision===LAYOUT_REVISION?'Figura 2 por nível taxonômico':'Edição anterior'} · 14 figuras, 23 painéis · Acesso público aprovado</p><div className="controls"><a href={BASE+'/login/'}>Entrar</a><a href={BASE+'/admin/'}>Administração</a></div></header>
  {m.layout_revision!==LAYOUT_REVISION&&<p role="status" className="note">Revisão anterior verificada. As letras da Figura 2 seguem a edição anterior. A revisão de 15/12 agrupa famílias em 2A e 2B e gêneros em 2C e 2D.</p>}
  <label>Figura <select aria-label="Figura" value={index} onChange={e=>I(Number(e.target.value))}>{m.figures.map((f,i)=><option key={f.number} value={i}>{f.number} — {f.title}</option>)}</select></label>
  <Figure key={index} access={access} entry={m.figures[index]}/>
 </main>;
}
