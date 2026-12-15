'use client';
import {createClient} from '@supabase/supabase-js';
import {LAYOUT_REVISION} from './report14.mjs';
import {matrixFingerprint} from './reviewEdition.mjs';
import config from './project.json';
import {verifyIdentity,identityReview,reviewFloristica} from './identityAudit.mjs';
export const BASE=process.env.NEXT_PUBLIC_BASE_PATH||'';
let client,activeRelease=config.release;
export function supabase(){if(!client)client=createClient(config.supabaseUrl,config.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});return client;}
export async function member(){const s=supabase();const {data,error}=await s.auth.getUser();if(error||!data.user||data.user.is_anonymous)return false;const r=await s.from('atlas_members').select('user_id').eq('user_id',data.user.id).eq('enabled',true).maybeSingle();return !r.error&&Boolean(r.data);}
export async function signIn(user,password){
 const name=String(user||'').trim().toLowerCase();
 if(!name)throw Error('Informe o usuário cadastrado ou seu e-mail.');
 let email=name;
 if(name===config.username){
   email=config.loginEmail;
 }else if(!name.includes('@')){
   if(!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(name))throw Error('Informe o usuário cadastrado ou seu e-mail.');
   const domain=config.loginEmail.split('@')[1];
   email=`${name}@${domain}`;
 }
 const {error}=await supabase().auth.signInWithPassword({email,password});
 if(error||!await member()){
   await supabase().auth.signOut({scope:'local'});
   throw Error('Credenciais inválidas ou conta ainda não habilitada.');
 }
}
export function recoveryRedirect(){
 if(typeof window==='undefined')throw Error('Recuperação disponível no navegador.');
 return window.location.origin+BASE+'/reset-password/';
}
export async function sendPasswordRecovery(email){
 const address=String(email||'').trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))throw Error('Informe um e-mail válido.');
 const {error}=await supabase().auth.resetPasswordForEmail(address,{
   redirectTo:recoveryRedirect()
 });
 if(error)throw Error('Não foi possível enviar o e-mail de recuperação: '+error.message);
}

export async function signOut(){urls={};await supabase().auth.signOut({scope:'local'});location.assign(BASE+'/login/');}
function safe(path){if(!path||path.includes('\\')||path.split('/').some(x=>!x||x==='.'||x==='..'||x.startsWith('.')))throw Error('Caminho inválido');return activeRelease+'/'+path;}
export async function privateBlob(path){const {data,error}=await supabase().storage.from(config.bucket).download(safe(path));if(error)throw Error('Arquivo privado indisponível: '+path);return data;}
let urls={};
let publicRelease=null;
export function useApprovedPublicRelease(release){
  if(release!==null&&!/^public-[a-z0-9][a-z0-9_-]{2,63}$/.test(release))
    throw new Error('Identificador da publicação inválido.');
  publicRelease=release;
  urls={};
}
export function fileURL(path){
  if(publicRelease!==null){
    if(typeof path!=='string'||path.startsWith('/')||path.includes('..')||
       !/^[A-Za-z0-9._/-]+$/.test(path))
      return undefined;
    return supabase().storage.from('serradorabo-public')
      .getPublicUrl(publicRelease+'/'+path).data.publicUrl;
  }
  return urls[path];
}
export async function loadAtlas(revision){
 if(!await member()){location.assign(BASE+'/login/');throw Error('Sessão encerrada.');}
 const pointer=await supabase().storage.from(config.bucket).download('current.json');
 if(pointer.error)throw Error('A entrega científica ainda não foi ativada.');
 const current=JSON.parse(await pointer.data.text());
 if(!current.validated||!/^r[45]-[a-zA-Z0-9_-]+$/.test(current.release))throw Error('Manifesto de publicação inválido.');
 activeRelease=current.release;
 const data=JSON.parse(await (await privateBlob('atlas_data.json')).text());
 const paths=new Set(['maps/satellite.jpg','README_EXECUCAO.md','programa/ITV_CODIGO_COMPLETO_R5_20261105.zip','manifest.json','publication.json','SHA256SUMS.txt','RELATORIO_ITV_PUBLICACAO.docx','phylogeny/provenance.json','phylogeny/alignment_before_trim.fasta','phylogeny/alignment_trimmed.fasta','phylogeny/tree_original_ids.nwk','phylogeny/tree_untrimmed_original_ids.nwk']);
 for(const f of data.manifest.figures){Object.values(f.files).forEach(p=>paths.add(p));if(f.readme)paths.add(f.readme);}
 for(const f of data.manifest.atlas_heatmaps||[]){Object.values(f.files).forEach(p=>paths.add(p));if(f.readme)paths.add(f.readme);}
 const comparison=data.manifest.floristica;
 if(comparison){
   for(const path of [...comparison.arquivos,comparison.relatorio])paths.add(path);
   for(const figure of comparison.figuras)Object.values(figure.files).forEach(path=>paths.add(path));
 }
 for(const t of data.manifest.tables)paths.add('tables/'+t.name);
 const list=[...paths];const signed=await supabase().storage.from(config.bucket).createSignedUrls(list.map(safe),300);
 if(signed.error)throw Error('Falha ao autorizar os arquivos privados.');
 const fresh={};signed.data.forEach((r,i)=>{if(!r.error&&r.signedUrl)fresh[list[i]]=r.signedUrl;});urls=fresh;
 let reviewed=data;
 try{
  const digest=data.manifest?.raw_inputs?.inputs?.taxonomy?.sha256;
  if(!digest)throw Error('Proveniência PIMBA ausente');
  const audit=await supabase().from('atlas_taxonomy_audit').select('source_sha256,taxonomy_sha256,asv_ids_sha256,scores_sha256,n_asvs,score_encoding,scores_b64').eq('source_sha256',digest).maybeSingle();
  if(audit.error||!audit.data)throw Error('Auditoria de identidade privada indisponível');
  reviewed=identityReview(data,await verifyIdentity(data,audit.data));
  if(comparison){
   try{
    const Papa=(await import('papaparse')).default;
    const read=async file=>{
     const parsed=Papa.parse(await (await privateBlob('floristica/'+file+'.csv')).text(),{header:true,skipEmptyLines:true});
     if(parsed.errors.length)throw Error('CSV inválido: '+file);
     return parsed.data;
    };
    const sources=['Concordancia_taxons','WCVP_v16'];
    if(revision===LAYOUT_REVISION)sources.push('Lume_Tabela5','Coletas_determinacoes');
    const [detail,wcvp,regional,collections]=await Promise.all(sources.map(read));
    const floristica=reviewFloristica(reviewed,comparison,detail,wcvp,regional?{regional,collections}:null);
    reviewed={...reviewed,manifest:{...reviewed.manifest,floristica}};
   }catch(e){
    reviewed={...reviewed,manifest:{...reviewed.manifest,floristica:{...comparison,identity_review_error:e.message}}};
   }
  }
 }catch(e){reviewed={...data,identity_review:{status:'unavailable',error:e.message}};}
 if(reviewed.identity_review?.status==='verified'){
  try{
   const matrixHash=await matrixFingerprint(reviewed);
   const {data:record,error}=await supabase().from('atlas_review_editions').select('edition').eq('matrix_sha256',matrixHash).eq('source_sha256',reviewed.identity_review.source_sha256).maybeSingle();
   if(error)throw error;
   const original=record?.edition;
   const current=revision===LAYOUT_REVISION?original?.reports?.[revision]:null;
   const edition=current?{...original,seasonal:current.seasonal,documents:{...original.documents,report:current.report},revision}:original;
   if(edition?.version===1&&Array.isArray(edition.differential)&&edition.differential.length&&Array.isArray(edition.seasonal)){
    reviewed={...reviewed,review_edition:edition,review_matrix_sha256:matrixHash,statistics:{...reviewed.statistics,da:edition.differential}};
   }
  }catch{
   // The existing release remains readable, with the historical label on its tests and files.
  }
 }
 return reviewed;
}
