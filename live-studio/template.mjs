// A versioned manifest followed by the exact media bytes, in manifest order.
// Media paths are derived from content only. No file path from a template is extracted.
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {mediaType} from '../impact-studio/server.mjs';
import {validate,uses,assetId} from './project.mjs';
export const maxBytes=256*1024*1024,maxManifest=8000000;
const check=(ok,text='无法读取模板，请使用星落 0.9 导出的文件')=>{if(!ok)throw Error(text)};
const clean=(s,n)=>String(s||'').replace(/[\\/\x00-\x1f]/g,'').trim().slice(0,n);
function verify(bytes,id){
 check(bytes.length>0&&bytes.length<=8388608&&assetId.test(id),'模板素材大小或编号有误');
 const format=mediaType(bytes);
 check(createHash('sha256').update(bytes).digest('hex')+'.'+format===id,'素材已损坏，无法导入');
 return format;
}
export function exportPack(project,media,dir){
 const p=validate(project,media);
 const assets=[],files=[];let total=0;
 for(const a of media.values()){
   if(!p.scenes.some(s=>uses(s,a.id)))continue;
   const bytes=readFileSync(join(dir,a.id));
   verify(bytes,a.id);files.push(bytes);total+=bytes.length;
   assets.push({id:a.id,name:clean(a.name,60),tag:clean(a.tag,16),size:bytes.length});
 }
 const manifest=Buffer.from(JSON.stringify({version:1,project:p,assets}));
 check(manifest.length<=maxManifest&&total<=maxBytes,'模板容量超出限制，请分场景导出');
 const header=Buffer.alloc(8);header.write('XLS9');header.writeUInt32LE(manifest.length,4);
 return [header,manifest,...files];
}
export function importPack(bytes,media){
 check(bytes.length>=8&&bytes.toString('ascii',0,4)==='XLS9');
 const size=bytes.readUInt32LE(4);let offset=8+size;
 check(size>0&&size<=maxManifest&&offset<=bytes.length&&bytes.length-offset<=maxBytes);
 const m=JSON.parse(bytes.toString('utf8',8,offset));
 check(m.version===1&&Array.isArray(m.assets)&&m.assets.length<=120);
 const names=new Set(),files=[];
 for(const a of m.assets){
   check(typeof a?.id==='string'&&!names.has(a.id)&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=8388608&&offset+a.size<=bytes.length);
   const data=bytes.subarray(offset,offset+a.size);offset+=a.size;
   const format=verify(data,a.id);names.add(a.id);
   if(!media.has(a.id))files.push({item:{format,id:a.id,name:clean(a.name,60)||'模板素材',size:a.size,tag:clean(a.tag,16)},data});
 }
 check(bytes.length===offset,'模板不完整或含多余数据');
 const project=validate(m.project,names);
 for(const id of names)check(project.scenes.some(s=>uses(s,id)),'模板包含未被引用的素材');
 check(media.size+files.length<=120&&[...media.values(),...files.map(f=>f.item)].reduce((s,a)=>s+a.size,0)<=maxBytes,'本机素材库空间不足');
 return {project,files};
}
