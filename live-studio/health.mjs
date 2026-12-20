// Aggregate diagnostics only. No scene names, viewer identities, text, frames or file paths.
export function health({$,el,set,stage,pg,download}){
 const modal=$('healthBox'),history=[],grid=$('readings'),log=$('healthLog');
 const begin=performance.now();
 let last='',previous=null,latest={},failures=0;
 const readings=[
  ['rate','预览推进','fps'],['output','播出推进','fps'],['delivery','主源显示','fps'],
  ['lag','合成到显示','ms'],['rtt','本地请求','ms'],['queue','待处理任务','项'],
  ['received','场次收件','条'],['duplicates','已去重','条'],['skipped','合并输出帧','帧'],
  ['faults','图像 / 音频错误','次'],['recovered','输出恢复','次'],['rss','本机服务内存','MB']
 ];
 for(const [id,title,unit] of readings){
   const item=el('div'),v=el('strong','—');v.id='met-'+id;item.append(el('small',title),v,el('small',unit));grid.append(item);
 }
 const samples=[];let session=null;
 function update(out){
   const a=stage.info(),b=pg.info(),s=b.sync?b:a,ts=Date.now(),link=b.link;
   const peers=out?.outputs||[],main=peers.find(x=>x.ready&&!x.onlyChat);
   failures=out?0:failures+1;
   const stale=!!peers.length&&peers.every(x=>!x.ready||ts-(x.updated||0)>3500);
   const faults=peers.reduce((n,x)=>n+(Number(x.errors)||0)+(Number(x.audioErrors)||0),0);
   const delivery=main&&previous&&main.opened===previous.opened&&main.rendered>=previous.rendered&&ts>previous.ts?
     Math.round(1000*(main.rendered-previous.rendered)/(ts-previous.ts)):null;
   previous=main?{ts,rendered:main.rendered,opened:main.opened}:null;
   const status=!out?'服务断开':a.fail||b.fail?'画面异常':link.waiting?'等待重连':faults?'输出有误':s.events.overflow?'曾限流':
     b.sync&&stale?'等待画面':b.sync?'输出中':a.playing?'预览中':'本机待机';
   const warning=!out||link.waiting||faults||s.fail||b.sync&&stale||s.events.overflow;
   latest={ts,elapsed:Math.round((performance.now()-begin)/1000),status,rate:a.playing?a.rate:0,output:b.sync?b.rate:null,
     delivery,lag:main?.lagMs??null,rtt:b.sync?link.rtt:null,queue:s.queue,received:s.events.received,duplicates:s.events.duplicates,
     skipped:link.skipped,faults,recovered:link.recovered,rss:out?Math.round(out.rss/1048576):null,clients:peers.length,
     lost:link.lost,overflow:s.events.overflow,expired:s.events.expired,ready:peers.filter(x=>x.ready).length,frames:link.frames};
   if(last!==status){
     last=status;history.unshift({ts,status});history.length=Math.min(history.length,60);
     log.replaceChildren(...history.slice(0,6).map(h=>el('p',new Date(h.ts).toLocaleTimeString()+'　'+h.status)));
   }
   samples.push(latest);if(samples.length>5800)samples.shift();
   set('meterLabel',status);$('meter').classList.toggle('warn',!!warning);
   $('healthRetry').disabled=!link.waiting;
   set('meterMessage',failures?'请保持启动窗口打开。服务恢复后可重试。':link.waiting?'正在等待输出页重新连接 · 已尝试 '+link.attempt+' 次。90 秒后停止，旧音效不补播。':
     '已显示 '+latest.ready+' / '+peers.length+' 个画面源 · '+(b.sync?'播出':'预览')+'场次 · 限流 '+latest.overflow+' · 过期 '+latest.expired);
   if(session&&!session.end){
     const s=session,now=performance.now(),lastPoint=s.points.at(-1);
     if(lastPoint)s.maxGap=Math.max(s.maxGap,Math.round((now-s.at)-lastPoint.ms));
     s.points.push({...latest,ms:Math.round(now-s.at)});
     if(status==='服务断开')s.offline++;
     if(status==='等待重连')s.retry++;
     if(s.points.length>6600||now-s.at>=s.minutes*60000)finish();
     else set('sessionResult','记录中 · '+Math.floor((now-s.at)/1000)+' / '+s.minutes*60+' 秒');
   }
   if(modal.open)paint();
 }
 function paint(){
   for(const [id] of readings)set('met-'+id,latest[id]??'—');
   const cv=$('meterGraph'),c=cv.getContext('2d'),w=cv.width,h=cv.height,points=samples.slice(-60);
   c.clearRect(0,0,w,h);c.strokeStyle='#334056';c.lineWidth=1;
   for(let i=0;i<=3;i++){const y=10+i*(h-20)/3;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
   for(const [id,color] of [['rate','#75efcd'],['delivery','#ffcf8e']]){
     c.strokeStyle=color;c.lineWidth=3;c.beginPath();let start=true;
     points.forEach((s,i)=>{
       if(s[id]==null){start=true;return}
       const y=h-10-Math.min(36,s[id])*(h-20)/36;c[start?'moveTo':'lineTo']((60-points.length+i)*w/59,y);start=false;
     });c.stroke();
   }
 }
 $('meter').onclick=()=>{modal.showModal();paint()};
 $('healthClose').onclick=()=>modal.close();
 $('healthRetry').onclick=()=>pg.retry();
 function finish(){
   session.end=Date.now();session.duration=Math.round((performance.now()-session.at)/1000);
   set('sessionResult','已记录 '+session.duration+' 秒 · 最大采样间隔 '+(session.maxGap/1000).toFixed(1)+' 秒');
   set('sessionTrack','重新记录');$('sessionLength').disabled=false;
 }
 $('sessionTrack').onclick=()=>{
   if(session&&!session.end){finish();return}
   if(session&&!confirm('上一次记录将被覆盖。请先导出需要保留的记录，确定继续？'))return;
   session={start:Date.now(),at:performance.now(),minutes:+$('sessionLength').value,maxGap:0,points:[],offline:0,retry:0};
   $('sessionLength').disabled=true;set('sessionTrack','结束记录');set('sessionResult','等待下一次采样…');
 };
 $('healthExport').onclick=()=>download('星落-运行记录.json',{version:'0.9.2',history,session,samples:session?undefined:samples});
 return update;
}
