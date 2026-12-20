// No permissions at load time. The fallback only captures the silent bundled clip.
export async function cameras(){
  if(!navigator.mediaDevices?.enumerateDevices)return [];
  const devices=await navigator.mediaDevices.enumerateDevices();
  return devices.filter(d=>d.kind==='videoinput'&&d.deviceId);
}
export function liveInput(video,lost){
  let stream,clip,version=0,mode='',mutedTimer,stallTimer;
  function close(){
    version++;clearTimeout(mutedTimer);clearTimeout(stallTimer);
    if(stream)for(const t of stream.getTracks()){t.onended=t.onmute=t.onunmute=null;t.stop()}
    if(clip){clip.pause();clip.removeAttribute('src');clip.load();clip=null}
    if(video.srcObject){video.pause();video.srcObject=null}
    stream=null;mode='';
  }
  function touch(){
    clearTimeout(stallTimer);
    if(stream)stallTimer=setTimeout(()=>lost('视频流长时间未更新，已停止输入和同步'),4200);
  }
  async function open(kind,device){
    close();const request=version;
    let candidate;
    try{
      if(kind==='camera'){
        if(!navigator.mediaDevices?.getUserMedia)throw Error('当前浏览器不支持摄像头，请在本机 Chrome 中打开');
        candidate=await navigator.mediaDevices.getUserMedia({audio:false,video:{...(device?{deviceId:{exact:device}}:{}),
          width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}});
      }else{
        const feed=document.createElement('video');clip=feed;feed.src='/portrait.webm';feed.loop=feed.muted=feed.playsInline=true;
        if(!feed.captureStream)throw Error('请使用支持视频流的 Chrome 浏览器');
        await feed.play();candidate=feed.captureStream();
      }
      if(request!==version){candidate.getTracks().forEach(t=>t.stop());return false}
      stream=candidate;mode=kind;
      const [track]=stream.getVideoTracks();
      if(!track||track.readyState!=='live')throw Error('没有可用的视频轨道');
      track.onended=()=>{if(request===version)lost('视频设备已断开，已停止输入和同步')};
      track.onmute=()=>{clearTimeout(mutedTimer);mutedTimer=setTimeout(()=>{if(request===version)lost('视频设备没有信号，已停止同步')},1600)};
      track.onunmute=()=>clearTimeout(mutedTimer);
      video.onloadeddata=video.onerror=null;video.removeAttribute('src');video.srcObject=stream;
      let timer;
      try{
        await Promise.race([video.play(),new Promise((_,bad)=>timer=setTimeout(()=>bad(Error('视频输入超时')),8000))]);
      }finally{clearTimeout(timer)}
      if(request!==version)return false;
      if(!video.videoWidth)throw Error('没有收到视频画面');
      touch();return true;
    }catch(e){
      if(request!==version)return false;
      close();
      const messages={NotFoundError:'未找到摄像头，可选「模拟摄像头」',NotAllowedError:'未获得摄像头权限，可选「模拟摄像头」',
        NotReadableError:'摄像头正被占用或无法读取',OverconstrainedError:'所选摄像头不可用，请刷新设备'};
      throw Error(messages[e.name]||e.message);
    }
  }
  return {close,open,touch,get active(){return !!stream},get mode(){return mode}};
}
