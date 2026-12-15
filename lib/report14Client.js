'use client';
import {memberReport} from './reportMember.mjs';
import {supabase,member} from './client';
import config from './project.json';
import {publicationStatus,publicAssetURL} from './publication';
import {validateManifest,allowedAsset,hashBlob,MANIFEST,pointerName,privateReleasePattern,publicReleasePattern} from './report14.mjs';
export async function reportAccess(){
 let setting=null;
 try{setting=await publicationStatus();}catch{ /* private authentication still required */ }
 const authenticated=await member().catch(()=>false);
 if(!authenticated&&setting?.enabled&&publicReleasePattern.test(setting.release)){
  const release=setting.release;
  const get=async p=>{const r=await fetch(publicAssetURL(release,p),{cache:'no-store'});if(!r.ok)throw Error('Edição pública do relatório indisponível.');return r.blob();};
  const manifest=validateManifest(JSON.parse(await (await get(MANIFEST)).text()));
  if(manifest.schema!=='serra-report-14')throw Error('A edição com dados e scripts exige acesso restrito.');
  return {manifest,mode:'public',read:async p=>{allowedAsset(manifest,p);const b=await get(p);if(await hashBlob(b)!==manifest.files[p])throw Error('Integridade do arquivo não confirmada.');return b;}};
 }
 if(!authenticated)return null;
 const edition=await memberReport(supabase());
 if(edition)return edition;
 const get=async p=>{const {data,error}=await supabase().storage.from(config.bucket).download(p);if(error||!data)throw Error('Edição técnica indisponível.');return data;};
 const pointer=JSON.parse(await (await get(pointerName)).text());
 if(!privateReleasePattern.test(pointer.release)||! /^[a-f0-9]{64}$/.test(pointer.manifest_sha256))throw Error('Ponteiro do relatório inválido.');
 const release=pointer.release,blob=await get(release+'/'+MANIFEST);
 if(await hashBlob(blob)!==pointer.manifest_sha256||release!=='report14-'+pointer.manifest_sha256.slice(0,16))throw Error('Integridade do catálogo não confirmada.');
 const manifest=validateManifest(JSON.parse(await blob.text()));
 return {manifest,mode:'private',read:async p=>{allowedAsset(manifest,p);const b=await get(release+'/'+p);if(await hashBlob(b)!==manifest.files[p])throw Error('Integridade do arquivo não confirmada.');return b;}};
}
