// Reads the same SHA-256 catalogue through the atlas's existing member-only tables.
import {LAYOUT_REVISION,validateManifest,allowedAsset,hashBlob,privateReleasePattern} from './report14.mjs';

export async function memberReport(client) {
 const {data:edition,error}=await client.from('atlas_floristic_edition')
  .select('manifest').eq('base_release',LAYOUT_REVISION).maybeSingle();
 if(error || !edition)return null;
 const pointer=edition.manifest;
 if(!privateReleasePattern.test(pointer?.release)||!/^[0-9a-f]{64}$/.test(pointer?.manifest_sha256)||
    pointer.release!=='report14-'+pointer.manifest_sha256.slice(0,16))
   throw Error('Ponteiro da edição restrita inválido.');
 async function verified(digest,mime){
  const {data,error}=await client.from('atlas_floristic_file')
   .select('part,content').eq('sha256',digest).order('part',{ascending:true});
  if(error||!data?.length||data.some((r,i)=>r.part!==i||typeof r.content!=='string'))
   throw Error('Arquivo da edição restrita incompleto.');
  const bytes=data.map(r=>Uint8Array.from(atob(r.content),c=>c.charCodeAt(0)));
  const blob=new Blob(bytes,{type:mime});
  if(await hashBlob(blob)!==digest)throw Error('Integridade do arquivo não confirmada.');
  return blob;
 }
 const raw=await verified(pointer.manifest_sha256,'application/json');
 const manifest=validateManifest(JSON.parse(await raw.text()));
 if(manifest.layout_revision!==LAYOUT_REVISION)throw Error('Edição do relatório divergente.');
 const types={png:'image/png',pdf:'application/pdf',csv:'text/csv',zip:'application/zip'};
 return {manifest,mode:'private',read:async path=>{
  allowedAsset(manifest,path);
  return verified(manifest.files[path],types[path.split('.').at(-1)]);
 }};
}
