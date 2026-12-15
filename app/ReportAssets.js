'use client';
import {useState,useEffect} from 'react';
import Papa from 'papaparse';

export function useAsset(access,path,format){
 const [value,V]=useState(null),[error,E]=useState('');
 useEffect(()=>{let active=true,url;V(null);E('');if(!path)return;
  (async()=>{const b=await access.read(path);let v;if(format==='url'){url=URL.createObjectURL(b);v=url;}else {const parsed=Papa.parse((await b.text()).replace(/^\uFEFF/,''),{skipEmptyLines:true});if(parsed.errors.length)throw Error('CSV inválido.');v=parsed.data;}
   if(active)V(v);else if(url)URL.revokeObjectURL(url);
  })().catch(e=>{if(active)E(e.message);});
  return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
 },[access,path,format]);return {value,error};
}
export function Download({access,path,children}){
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
export function PanelProvenance({access,panel}){
 if(!panel.data||access.mode!=='private')return <p className="small">As tabelas e os scripts associados a cada painel estarão disponíveis na edição privada validada.</p>;
 return <div style={{marginTop:20}}><h3>{panel.data.length?"Dados e reprodutibilidade":"Métodos e código"}</h3>
  {panel.data.map(entry=><DataTable key={entry.path} access={access} entry={entry}/>)}
  <dl><dt><strong>Input — dados de entrada</strong></dt><dd>{panel.input}</dd><dt><strong>Output — resultado</strong></dt><dd>{panel.output}</dd><dt><strong>Scripts utilizados</strong></dt><dd>{panel.source_files}</dd></dl>

 </div>;
}
