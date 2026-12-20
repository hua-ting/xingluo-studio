import {desktop} from './events.mjs';
// Only start monitoring after the operator has explicitly enabled the local simulator.
// A quiet chat is normal. Reconnect only after handshake failure or loss of the verified local SDK.
export function simulator(receive,status){
 let wanted=false,attempt=0,timer=0,version=0,misses=0;
 const bridge=desktop(receive,(text,on)=>{
   if(!wanted)return;
   if(!on){recover();return}
   status(text,true);
   if(text.includes('就绪')){
     attempt=0;misses=0;clearTimeout(timer);
     timer=setTimeout(()=>probe(version),12000);
   }
 });
 async function probe(id){
   if(!wanted||id!==version)return;
   let healthy=false;
   try{
     const r=await fetch('/widget-sdk/zbj-widget-sdk.js',{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(3500)});
     healthy=r.ok;
   }catch{}
   if(!wanted||id!==version)return;
   misses=healthy?0:misses+1;
   if(misses>=2){recover();return}
   timer=setTimeout(()=>probe(id),12000);
 }
 function recover(){
   bridge.stop();clearTimeout(timer);version++;
   if(!wanted)return;
   if(attempt>=4){stop();status('本机模拟器已离线，已切回本地模拟',false);return}
   attempt++;
   status('模拟器重连 '+attempt+' / 4',true);
   timer=setTimeout(()=>{if(wanted)bridge.start()},1000*2**attempt);
 }
 function stop(){wanted=false;version++;clearTimeout(timer);bridge.stop();attempt=misses=0}
 window.addEventListener('pagehide',stop);
 return {stop,start(){stop();wanted=true;bridge.start()}};
}
