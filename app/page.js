'use client';
import {useEffect,useState,useRef} from 'react';
import {BASE,signOut} from '../lib/client';
import {reportAccess} from '../lib/report14Client';
import {LAYOUT_REVISION} from '../lib/report14.mjs';
import Papa from 'papaparse';

function Plot({spec}) {
 const ref=useRef(null);
 const [error,E]=useState('');
 useEffect(()=>{let active=true,engine;const el=ref.current;E('');
  import('plotly.js-dist-min').then(async p=>{if(!active)return;engine=p.default||p;const {title:unusedTitle,...chartLayout}=spec.layout||{};await engine.newPlot(el,spec.data,{margin:{l:100,r:24,t:25,b:100},...chartLayout},{responsive:true,displaylogo:false,toImageButtonOptions:{filename:'Serra_do_Rabo_relatorio',format:'png',scale:2}});}).catch(e=>{if(active)E(e.message);});
  return ()=>{active=false;if(engine&&el)engine.purge(el);};
 },[spec]);
 return <>{error&&<p role="alert">{error}</p>}<figure style={{margin:'16px 0'}}><div style={{overflowX:"auto",width:"100%"}}><div ref={ref} style={{width:'100%',minWidth:spec.data?.some(x=>x.type==='heatmap')?1000:620,minHeight:Math.max(420,spec.layout?.height||420)}}/></div><figcaption className="small">{spec.title}</figcaption></figure></>;
}
function useAsset(access,path,format){
 const [value,V]=useState(null),[error,E]=useState('');
 useEffect(()=>{let active=true,url;V(null);E('');if(!path)return;
  (async()=>{const b=await access.read(path);let v;if(format==='url'){url=URL.createObjectURL(b);v=url;}else if(format==='json')v=JSON.parse(await b.text());else v=Papa.parse((await b.text()).replace(/^\uFEFF/,''),{skipEmptyLines:true}).data;
   if(active)V(v);else if(url)URL.revokeObjectURL(url);
  })().catch(e=>{if(active)E(e.message);});
  return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
 },[access,path,format]);return {value,error};
}
function Download({access,path,children}){
 const [busy,B]=useState(false),[error,E]=useState('');
 return <><button disabled={busy} onClick={async()=>{B(true);E('');try{const b=await access.read(path);const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=path.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(e){E(e.message);}finally{B(false);}}}>{busy?'Verificando…':children}</button>{error&&<p role="alert">{error}</p>}</>;
}
function Figure({access,entry}){
 const [panel,P]=useState(0),[graph,G]=useState(0);
 const img=useAsset(access,entry.panels[panel].png,'url'),interactive=useAsset(access,entry.interactive,'json');
 return <section className="panel" aria-label={'Figura '+entry.number+' — '+entry.title}>
  {entry.panels.length>1&&<label>Painel <select aria-label="Painel" value={panel} onChange={e=>P(Number(e.target.value))}>{entry.panels.map((_,i)=><option key={i} value={i}>{String.fromCharCode(65+i)}</option>)}</select></label>}
  <p>Edição gráfica de 14/12/2026. Identificadores completos e metadados preservados. {access.manifest.layout_revision===LAYOUT_REVISION?'Títulos nas legendas abaixo das figuras; Abundância relativa (%) e Não classificado: nomenclatura padronizada.':''}</p>
  <figure style={{margin:'16px 0'}}>{img.error?<p role="alert">{img.error}</p>:img.value?<a href={img.value} target="_blank" rel="noreferrer"><img src={img.value} alt={'Figura '+entry.number+' do relatório'} style={{display:'block',maxWidth:'100%',margin:'auto'}}/></a>:<p>Carregando figura…</p>}<figcaption><strong>Figura {entry.number}{entry.panels.length>1?String.fromCharCode(65+panel):''} — {entry.title}</strong>{entry.panels[panel].caption?<p>{entry.panels[panel].caption}</p>:null}</figcaption></figure>
  <div className="controls"><Download access={access} path={entry.panels[panel].png}>PNG do relatório</Download><Download access={access} path={entry.panels[panel].pdf}>PDF do relatório</Download></div>
  {entry.interactive?<><h3>Exploração interativa dos mesmos dados</h3><p className="small">Visualização dos valores recalculados ou resultados R rastreados. Nos Venns, a representação interativa em barras preserva as contagens de interseção. Os gráficos de detecção incluem estação, área amostral e geofácies; os perfis por unidade usam os códigos completos das áreas.</p>
   {interactive.error?<p role="alert">{interactive.error}</p>:interactive.value?.length?<><label>Visualização <select aria-label="Visualização" value={graph} onChange={e=>G(Number(e.target.value))}>{interactive.value.map((p,i)=><option key={i} value={i}>{p.title}</option>)}</select></label><Plot spec={interactive.value[graph]}/></>:<p>Carregando dados…</p>}
  </>:<p>Mapa de fonte externa reproduzido como no relatório; clique na imagem para ampliar.</p>}
 </section>;
}
function Table({access,entry}){
 const data=useAsset(access,entry.path,'csv');
 return <section className="panel"><h2>Tabela {entry.number}</h2><Download access={access} path={entry.path}>Exportar CSV</Download>
 {data.error?<p role="alert">{data.error}</p>:data.value?<div className="scrolltable"><table><thead><tr>{data.value[0].map((v,i)=><th key={i}>{v}</th>)}</tr></thead><tbody>{data.value.slice(1).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} style={{whiteSpace:'pre-wrap'}}>{v}</td>)}</tr>)}</tbody></table></div>:<p>Carregando tabela…</p>}
 </section>;
}
export default function Page(){
 const [access,A]=useState(null),[error,E]=useState(''),[tab,T]=useState('figures'),[index,I]=useState(0);
 useEffect(()=>{let active=true;reportAccess().then(x=>{if(!active)return;if(!x)location.replace(BASE+'/login/');else A(x);}).catch(e=>{if(active)E(e.message);});return()=>{active=false;};},[]);
 if(error)return <main className="loading"><h1>Serra do Rabo</h1><p role="alert">{error}</p><a href={BASE+'/login/'}>Entrar na área restrita</a></main>;
 if(!access)return <main className="loading"><div className="brandmark">ITS</div><p>Verificando acesso e edição técnica…</p></main>;
 const m=access.manifest;
 return <main className="admin-workspace" style={{maxWidth:1200,margin:'auto',padding:'24px 16px'}}>
  <header><h1>Serra do Rabo · Relatório técnico</h1><p>14/12/2026 · Revisão gráfica {m.layout_revision.split('-').at(-1)} · 14 figuras, 23 painéis e 13 tabelas · {access.mode==='public'?'Acesso público aprovado':'Acesso restrito'}</p><div className="controls">{access.mode==='private'?<button onClick={signOut}>Sair</button>:<a href={BASE+'/login/'}>Entrar</a>}<a href={BASE+'/admin/'}>Administração</a></div></header>
  {m.layout_revision!==LAYOUT_REVISION&&<p role="status" className="note">Revisão anterior verificada. A revisão LAYOUT4, sem títulos internos, será exibida somente quando os arquivos forem publicados e verificados. Os dados existentes não foram alterados.</p>}
  <nav className="controls" aria-label="Conteúdo do relatório"><button aria-pressed={tab==='figures'} onClick={()=>{T('figures');I(0);}}>Figuras interativas e exportações</button><button aria-pressed={tab==='tables'} onClick={()=>{T('tables');I(0);}}>Tabelas do relatório</button></nav>
  <label>{tab==='figures'?'Figura':'Tabela'} <select aria-label={tab==='figures'?'Figura':'Tabela'} value={index} onChange={e=>I(Number(e.target.value))}>{m[tab].map((f,i)=><option key={f.number} value={i}>{f.number}{f.title?' — '+f.title:''}</option>)}</select></label>
  {tab==='figures'?<Figure key={index} access={access} entry={m.figures[index]}/>:<Table key={index} access={access} entry={m.tables[index]}/>}
 </main>;
}
