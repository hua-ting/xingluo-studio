export async function verifyImage(file){
  if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw Error('请使用 8 MB 以内的 PNG、JPG、WebP 或 GIF');
  const image=await createImageBitmap(file);
  try{
    if(image.width*image.height>16777216)throw Error('图片尺寸过大，请控制在 1600 万像素内');
  }finally{image.close()}
}
export async function wav(file){
  if(file.size>8*1024*1024)throw Error('请选择 8 MB 以内的音频');
  const decoder=new OfflineAudioContext(1,1,44100);
  const sample=await decoder.decodeAudioData(await file.arrayBuffer());
  const n=Math.min(sample.length,132300),bytes=new ArrayBuffer(44+2*n),v=new DataView(bytes);
  function put(at,word){for(let i=0;i<word.length;i++)v.setUint8(at+i,word.charCodeAt(i))}
  put(0,'RIFF');v.setUint32(4,36+2*n,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,44100,true);v.setUint32(28,88200,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,2*n,true);
  const channels=Array.from({length:sample.numberOfChannels},(_,i)=>sample.getChannelData(i));
  for(let i=0;i<n;i++){
    const s=channels.reduce((a,ch)=>a+ch[i],0)/channels.length;
    v.setInt16(44+i*2,Math.round(32767*Math.max(-1,Math.min(1,s))),true);
  }
  return bytes;
}
import {sounds} from './render.mjs';
import {assetId} from './project.mjs';
const cache=new Map();
export function media(id){return cache.get(id)?.value}
export function drop(id){
  const item=cache.get(id);cache.delete(id);
  item?.value?.dispose?.();
}
async function decode(id){
  const url='/assets/'+id;
  if(id.endsWith('.wav')){
    const res=await fetch(url);
    if(!res.ok)throw Error('未找到音效');
    return new OfflineAudioContext(1,1,44100).decodeAudioData(await res.arrayBuffer());
  }
  const img=new Image();img.src=url;await img.decode();
  if(!id.endsWith('.gif'))return {at:()=>img};
  if(typeof ImageDecoder==='undefined')throw Error('动图需要支持 ImageDecoder 的 Chrome 或 Edge');
  const d=new ImageDecoder({type:'image/gif',data:await (await fetch(url)).arrayBuffer()});
  const frames=[];let length=0;
  try{
    await d.tracks.ready;
    const n=d.tracks.selectedTrack.frameCount;
    if(n>180||n*img.naturalHeight*img.naturalWidth>15000000)throw Error('动图过大，请减少到 180 帧和总计 1500 万像素以内');
    for(let i=0;i<n;i++){
      const {image}=await d.decode({frameIndex:i});
      length+=Math.max(20,(image.duration||100000)/1000);
      frames.push({image,end:length});
    }
    return {at:ms=>frames.find(f=>f.end>ms%length).image,dispose:()=>frames.forEach(f=>f.image.close())};
  }catch(e){frames.forEach(f=>f.image.close());throw e}finally{d.close()}
}
export async function load(id){
  if(!assetId.test(id))return;
  if(!cache.has(id)){
    const entry={};
    cache.set(id,entry);
    entry.pending=decode(id).then(v=>{if(cache.get(id)===entry)entry.value=v;else v.dispose?.();return v})
      .catch(e=>{if(cache.get(id)===entry)cache.delete(id);throw e});
  }
  return cache.get(id).pending;
}
export function mixer(){
  const audio=sounds();
  let token=0,played=0,failed=0;
  return {open:audio.open,tap:audio.tap,get state(){return audio.state},get played(){return played},get failed(){return failed},
    stop(){token++;audio.stop()},
    cue([type,kind,power,detail],volume){
      const {audio:id,result}=detail;
      if(!volume||id==='none')return;
      if(audio.state!=='running')audio.open();
      audio.level=volume;
      if(type==='result'&&result==='hit'&&assetId.test(id)){
        const key=token;
        load(id).then(buffer=>{if(key===token){audio.sample(buffer);played++}}).catch(()=>failed++);
      }else if(type==='launch'||id==='auto'||result==='dodge')audio.play(type,{kind,power,result});
    }};
}
