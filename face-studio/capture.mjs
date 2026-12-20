// No media permissions. Only the output canvas and this tab's synthetic effects enter the file.
export function attachRecorder(button,canvas,audio,show){
  let active,started,timer;
  const label=[...button.childNodes];
  const stop=()=>{if(active?.state==='recording')active.stop()};
  function start(){
    if(typeof MediaRecorder==='undefined'||!canvas.captureStream)throw Error('此浏览器无法录制，请使用 Chrome 或 Edge');
    const mimeType=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mimeType)throw Error('此浏览器不支持 WebM 录制');
    const stream=canvas.captureStream(30),chunks=[];
    let input;
    const cleanup=()=>{
      clearInterval(timer);input?.release();
      for(const track of stream.getTracks())track.stop();
      active=null;button.replaceChildren(...label);button.classList.remove('capturing');
    };
    try{
      input=audio.tap();stream.addTrack(input.track);
      const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4900000,audioBitsPerSecond:128000});
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      rec.onstop=()=>{
        cleanup();
        if(!chunks.length){show('未取得录制帧，请在播放时录制');return}
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));
        a.download='星落投掷-'+new Date().toISOString().replace(/[:.]/g,'-')+'.webm';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);show('录像已导出，仅包含画面和投掷音效。');
      };
      rec.onerror=()=>{cleanup();show('录制中断，请重新开始')};
      rec.start(500);active=rec;started=performance.now();button.classList.add('capturing');
      stream.getVideoTracks()[0].requestFrame?.();
      const update=()=>{
        const elapsed=Math.floor((performance.now()-started)/1000);
        button.textContent='停止录制 '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
        if(elapsed>=120)stop();
      };
      update();timer=setInterval(update,250);
      show('录制中，最长 2 分钟。点「停止录制」保存。');
    }catch(e){cleanup();throw e}
  }
  button.onclick=()=>{try{if(active)stop();else start()}catch(e){show(e.message)}};
  return {stop,get active(){return !!active}};
}
