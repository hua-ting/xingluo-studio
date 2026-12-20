import {mixer,load} from './media.mjs';
import {attachRecorder} from './capture.mjs';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const id=crypto.randomUUID(),audio=mixer();
const onlyChat=new URLSearchParams(location.search).has('chat');
const feed=new EventSource('/events?id='+id+(onlyChat?'&chat':''));
let last=0,rendered=0,errors=0,seq=0,stamp=0,run='',playing=false,score={},t=0,sounded=0;
let scene='',stats={},extra={},decodeMs=0,lagMs=null,opened=0;
feed.onerror=()=>{if(last&&performance.now()-last>1500)clear()};
const debug=new URLSearchParams(location.search).has('record');
if(debug){
  const button=document.createElement('button');
  button.id='capture';button.textContent='录制输出';button.style.cssText='position:fixed;bottom:12px;right:12px;border:0;border-radius:8px;padding:10px 15px;color:#101f2a;background:#64eed1;font:600 15px Microsoft YaHei';
  document.body.append(button);
  attachRecorder(button,canvas,audio,m=>button.title=m);
}
function clear(){
  stamp++;last=0;playing=false;
  ctx.clearRect(0,0,canvas.width,canvas.height);audio.stop();
}
feed.addEventListener('clear',clear);
feed.addEventListener('frame',async e=>{
  const m=JSON.parse(e.data),key=m.id+'/'+m.epoch;
  if(key!==run){clear();run=key;rendered=seq=errors=sounded=0}
  const group=stamp,img=new Image(),began=performance.now();
  try{
    // Deliver audio in stream order even if image decoding completes out of order.
    for(const id of m.preload||[])load(id).catch(()=>{});
    if(m.volume){
      if(audio.state!=='running')audio.open();
      for(const cue of m.cues){audio.cue(cue,m.volume);sounded++}
    }else audio.stop();
    img.src=m.image;await img.decode();
    if(group!==stamp||m.seq<=seq)return;
    seq=m.seq;rendered++;t=m.t;score=m.score;last=performance.now();playing=m.playing;
    scene=m.scene;stats=m.stats;
    extra={onlyChat,widgets:m.widgets,width:img.width,height:img.height,live:m.live,caption:m.caption,eventStats:m.eventStats,round:m.round,layerCount:m.layerCount};
    if(canvas.width!==img.width||canvas.height!==img.height){canvas.width=img.width;canvas.height=img.height}
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);
    decodeMs=Math.round(performance.now()-began);lagMs=m.emitted?Math.max(0,Date.now()-m.emitted):null;
  }catch{errors++}
});
function report(){
  if(last&&performance.now()-last>3200)clear();
  const status={opened,decodeMs,lagMs,updated:Date.now(),state:last?(playing?'播放中':'已暂停'):'等待同步',ready:!!last,rendered,seq,errors,t,score,sounded,scene,stats,...extra,custom:audio.played,audioErrors:audio.failed,audio:audio.state};
  fetch('/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,status})}).catch(()=>{});
}
feed.onopen=()=>{opened++;report()};setInterval(report,400);
