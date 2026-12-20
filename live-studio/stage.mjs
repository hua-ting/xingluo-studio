import {guardian,actionBadge} from './arcade-art.mjs';
import {advanced} from './arcade.mjs';
import {session,point,camera,launchGate,sequence,demoEnd} from './motion.mjs';
import {loadTracker} from './tracker.mjs';
import {layout,projectFace,widgetAssets,widgetRuntime} from './widgets.mjs';
import {createEngine} from './engine.mjs';
import {assetId,rule} from './project.mjs';
import {load,media,mixer} from './media.mjs';
import {attachRecorder} from './capture.mjs';
import {liveInput} from './camera.mjs';
import {rounds,drawBurst} from './games.mjs';
import {drawLayers,transform} from './layers.mjs';
const W=1280,H=720,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const iconColor='#7ef3d7',font='"Microsoft YaHei UI",sans-serif';
function picture(c,image,x,y,size){
  const w=image.displayWidth||image.naturalWidth,h=image.displayHeight||image.naturalHeight;
  const k=size/Math.max(w,h);c.drawImage(image,x-w*k/2,y-h*k/2,w*k,h*k);
}
export function makeStage(canvas,v,notify,monitor,recButton,parentStage=null){
  const program=!!parentStage;
  let observer=null,observation=null,sharedLive=null;
  const notices=[],widgets=widgetRuntime(),chatCanvas=document.createElement('canvas');
  const chatCtx=chatCanvas.getContext('2d');
  let chatRequested=false,lowPower=false,painted=-Infinity;
  const preload=s=>s.layers.flatMap(l=>l.type==='image'?[load(l.content)]:widgetAssets(l).map(load));
  function stopObserver(){const fn=observer;observer=null;fn?.(null)}
  const c=canvas.getContext('2d'),base=document.createElement('canvas');
  base.width=848;base.height=477;
  const raw=base.getContext('2d',{alpha:false,willReadFrequently:true});
  const lake=new Image();lake.src='/night.svg';
  const brush=StarScene(canvas,{brushes:true});
  const art=ImpactArt(c,b=>{
    const id=b.shot.profile.rule.skin,sprite=media(id);
    if(sprite){picture(c,sprite.at(b.age*1000),0,0,100);return true}
    if(id&&id!=='auto'&&!assetId.test(id)){brush.gift(id);return true}
    return false;
  });
  const audio=mixer(),queue=createEngine(),gate=launchGate();
  const recorder=program?{stop(){}}:attachRecorder(recButton,canvas,audio,notify);
  const game=session(Projectiles,onEvent);
  const round=rounds(),input=liveInput(v,stopLive);
  let liveZero=null,requested=false,changeToken=0;
  let scene,selected,now=0,busy=false,playing=false,gen=0,tracker,trackerTask,last=0,stamp=-1;
  let demo=false,step=0,measured=0,found=0,lastHit,lastResult,cost=0,custom=false,fail='',frameCount=0,rate=0,rateStart=0;
  const videoURLs=new Map(),cues=[];
  const id=crypto.randomUUID();
  let sync=false,epoch=0,seq=0,sending=false,pending=false,lastSend=0;
  const link={waiting:false,lost:0,recovered:0,frames:0,skipped:0,rtt:null,since:0,attempt:0,next:0};
  const info=()=>({link:{...link},frame:scene?.frame,scene:scene?.id,mode:scene?.mode,playing,demo,custom,ready:!busy&&!fail,fail,t:now/1000,
    live:sharedLive||input.mode,requested,round:round.current,sourceSize:input.active?[v.videoWidth,v.videoHeight]:null,
    duration:scene?.mode==='face'&&!input.active?(demo?demoEnd:v.duration):0,score:{...game.score},stats:{...game.world.stats},queue:queue.waiting,
    events:{...queue.stats},caption:notices.map(x=>x.text),last:lastResult,measured,found,cost,rate,locked:!!game.face,sync,sounded:audio.played});
  const post=body=>fetch('/api/frame',{signal:AbortSignal.timeout(3200),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  function disconnect(){
    if(sync)post({id,stop:true}).catch(()=>{});
    if(program){parentStage.observe(null);playing=false;queue.clear();notices.length=0}
    else stopObserver();
    sync=false;epoch++;cues.length=0;pending=false;
    Object.assign(link,{waiting:false,next:0,attempt:0,since:0});monitor(info());
  }
  async function output(){
    if(!sync||busy||fail)return;
    if(link.waiting&&performance.now()<link.next){cues.length=0;return}
    if(sending){if(pending)link.skipped++;pending=true;return}
    sending=true;lastSend=performance.now();
    const start=epoch;
    try{
      let chatImage;
      if(chatRequested){
        if(chatCanvas.width!==canvas.width||chatCanvas.height!==canvas.height){chatCanvas.width=canvas.width;chatCanvas.height=canvas.height}
        const {scale,w,h}=layout(scene);chatCtx.setTransform(scale,0,0,scale,0,0);chatCtx.clearRect(0,0,w,h);
        drawLayers(chatCtx,scene,null,now,round.current,null,media,widgets,[],true);
        chatImage=chatCanvas.toDataURL('image/png');
      }
      if(link.waiting)cues.length=0;
      const res=await post({id,epoch,chatImage,emitted:Date.now(),widgets:widgets.report(scene),seq:++seq,scene:scene.id,t:now/1000,playing,volume:scene.volume,
        score:game.score,stats:game.world.stats,round:round.current,live:sharedLive||input.mode,eventStats:queue.stats,caption:notices.map(x=>x.text),layerCount:scene.layers.filter(l=>l.visible).length,
        cues:cues.splice(0,16),preload:scene.rules.map(r=>r.audio).filter(a=>assetId.test(a)),
        image:canvas.toDataURL(scene.alpha?'image/png':'image/jpeg',.91)});
      const r=await res.json();
      if(start!==epoch||!sync)return;
      if(!res.ok&&res.status>=400&&res.status<500){disconnect();notify(r.error||'画面被拒绝，已停止同步');return}
      chatRequested=!!r.chatRequested;
      if(!res.ok||!r.outputs)throw Error('没有连接的画面源');
      link.frames++;link.rtt=Math.round(performance.now()-lastSend);
      if(link.waiting){
        link.recovered++;Object.assign(link,{waiting:false,attempt:0,since:0,next:0});notify('已恢复输出，继续当前画面');monitor(info());
      }
    }catch(e){
      if(start===epoch&&sync){
        const t=performance.now();cues.length=0;
        if(!link.waiting){
          link.since=t;link.waiting=true;link.lost++;notify('输出中断，最多等待 90 秒。互动继续计数。');
        }
        if(t-link.since>=90000){disconnect();notify('重连超时，已停止输出。请检查画面源并重新应用。');return}
        link.next=t+Math.min(4000,500*2**Math.min(3,link.attempt++));monitor(info());
      }
    }
    finally{sending=false;if(pending){pending=false;output()}}
  }
  setInterval(()=>{if(sync&&performance.now()-lastSend>950)output()},500);
  function onEvent(type,e){
    if(!['break','launch','bounce','result'].includes(type))return;
    const r=e.profile.rule;
    const cue=[type,['break','bounce'].includes(type)&&r.material&&r.material!=='auto'?r.material:e.kind,e.power||1,{result:e.result,audio:r.audio||'auto'}];
    if(!program)audio.cue(cue,scene.volume);
    if(sync&&cues.length<16)cues.push(cue);
    if(type==='result'){
      round.hit(scene.games,e.result,now);
      lastResult={name:r.name,result:e.result,time:now};
      if(e.result==='hit')lastHit={time:now,side:e.tx<scene.x?-1:1};
    }
  }
  function reset(){
    feedbackBeat=0;round.reset(scene.games.active);
    notices.length=0;game.clear();gate.reset();queue.clear();audio.stop();cues.length=0;epoch++;stamp=-1;
    demo=false;step=0;lastResult=lastHit=null;measured=found=cost=rate=frameCount=0;rateStart=performance.now();
  }
  function fixed(){return {x:scene.x,y:scene.y,w:210,h:226,a:0}}
  function detect(ms){
    const rect=camera(ms/1000,v.videoWidth,v.videoHeight,demo);
    raw.fillStyle='#0c1422';raw.fillRect(0,0,848,477);
    raw.save();
    if(scene.mirror){raw.translate(848,0);raw.scale(-1,1)}
    raw.drawImage(v,rect.x*.6625,rect.y*.6625,rect.w*.6625,rect.h*.6625);
    raw.restore();
    const before=performance.now(),face=tracker.detect(base,{x:0,y:0,w:W,h:H},before);
    cost=performance.now()-before;measured++;if(face)found++;
    return face;
  }
  function fire(r,y=0){
    if(!game.face)return false;
    return game.fire(r.kind,r.offset/100,y,r.duration,{rule:r,trajectory:ThrowModel.trajectory});
  }
  const fx={
    throw:r=>(scene.mode!=='face'||gate.ready)&&fire(r),
    game:(command,n,e)=>round.command(scene.games,command,n,now,e),
    text(text,ms,style='text'){
      if(style==='amount'&&notices.some(x=>x.style==='text'&&x.text.includes(text.slice(text.lastIndexOf('×'))))){
        const banner=notices.find(x=>x.style==='text');banner.end=Math.max(banner.end,now+ms);return;
      }
      const i=notices.findIndex(x=>x.style===style);
      if(i>=0)notices.splice(i,1);
      notices.push({text,style,start:now,end:now+ms});
    },
    sound(r){
      const custom=r.audio!=='auto',cue=[custom?'result':r.kind==='ball'?'bounce':'break',r.kind,1,{audio:r.audio,result:'hit'}];
      if(!program)audio.cue(cue,scene.volume);
      if(sync&&cues.length<16)cues.push(cue);
    }
  };
  let feedbackBeat=0;
  function feedback(){
    const a=round.current;
    if(!advanced(a.mode)||!a.beat||feedbackBeat===a.beat)return;
    feedbackBeat=a.beat;
    const cue=['bounce','ball',a.phase==='ended'?1:.55,{audio:'auto',result:'hit'}];
    if(!program)audio.cue(cue,scene.volume);
    else if(sync&&cues.length<16)cues.push(cue);
  }
  function advance(ms){
    now=ms;widgets.tick(scene,ms);const face=scene.mode==='face';
    round.tick(scene.games,now);
    const detected=face?(program?observation:detect(ms)):fixed();
    game.update(ms,detected);
    if(playing&&observer&&face&&!demo)observer({base,detected,ms,mirror:scene.mirror,live:input.mode});
    if(face&&playing)gate.observe(game.face);
    if(playing){
      if(demo){
        while(step<sequence.length&&ms>=sequence[step][0]*1000){
          const [when,kind,u,y,duration]=sequence[step++];
          const r=scene.rules.find(r=>r.enabled&&r.kind===kind)||rule('demo','演示',kind);
          if(ms-when*1000<320)fire({...r,offset:u*100,duration,size:100,direction:'alternate',x:65,y:505,gravity:930},y);
        }
        if(ms>=demoEnd*1000){playing=false;v.pause();notify('演示结束 · 命中 '+game.score.hits+' 次，躲避 '+game.score.dodges+' 次')}
      }else if(round.current.phase==='running')queue.tick(scene,performance.now(),fx);
      feedback();
      if(round.current.phase==='ended'&&queue.waiting)queue.cancel();
      frameCount++;const t=performance.now();
      if(t-rateStart>700){rate=Math.round(frameCount*1000/(t-rateStart));rateStart=t;frameCount=0}
    }
    draw();
  }
  function tool(c,x,y,col,label){
    c.save();c.translate(x,y);c.strokeStyle=col;c.fillStyle='#101b27aa';c.lineWidth=3;
    c.beginPath();c.arc(0,0,21,0,2*Math.PI);c.fill();c.stroke();
    c.beginPath();c.moveTo(-10,0);c.lineTo(10,0);c.moveTo(0,-10);c.lineTo(0,10);c.stroke();
    c.fillStyle='#101b27df';c.beginPath();c.roundRect(-41,29,82,31,9);c.fill();
    c.font='600 17px '+font;c.textAlign='center';c.fillStyle='#fff';c.fillText(label,0,51);c.restore();
  }
  function guideLayer(c){
    const f=scene.mode==='face'?game.face:fixed();
    if(!f||!selected)return;
    if(scene.mode==='face'){
      c.save();c.translate(f.x,f.y);c.rotate(f.a);c.lineWidth=3;c.strokeStyle=iconColor;
      for(const a of [-1,1])for(const b of [-1,1]){
        const x=a*f.w*.55,y=b*f.h*.53;c.beginPath();c.moveTo(x-27*a,y);c.lineTo(x,y);c.lineTo(x,y-b*27);c.stroke();
      }
      c.restore();
    }
    const active=game.world.bodies.find(b=>!b.shot.done);
    const aim=point(f,selected.offset/100,0);
    const m=active?.shot.motion||ThrowModel.trajectory({rule:selected,tx:aim.x,ty:aim.y},0);
    const {tx,ty}=m;
    c.save();c.setLineDash([7,11]);c.strokeStyle='#ffffffcd';c.lineWidth=3;c.beginPath();
    for(let i=0;i<=60;i++)c.lineTo(...ThrowModel.point(m,i/60));c.stroke();c.restore();
    tool(c,m.x,m.y,iconColor,'起点');tool(c,tx,ty,'#ffcb77','瞄准点');
  }
  function tag(x,y,text,color='#fff'){
    c.save();c.font='bold 22px '+font;
    const w=c.measureText(text).width+42;
    if(x<0)x=layout(scene).w-w+x;
    c.fillStyle='#0a1427df';c.beginPath();c.roundRect(x,y,w,50,17);c.fill();
    c.fillStyle=color;c.fillText(text,x+21,y+33);c.restore();
  }
  function draw(){
    if(busy||fail||!scene)return;
    if(lowPower&&!program&&playing&&performance.now()-painted<350&&!recorder.active){monitor(info());return}
    painted=performance.now();
    const {width,height,w:vw,h:vh,scale,zoom,dx,dy}=layout(scene);
    if(canvas.width!==width||canvas.height!==height){
      recorder.stop();canvas.width=width;canvas.height=height;
      if(!program){
        canvas.style.aspectRatio=width+'/'+height;
        canvas.parentElement.style.setProperty('--ratio',width/height);
        canvas.parentElement.classList.toggle('tall',width<height);
      }
    }
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,vw,vh);widgets.sync?.(scene);
    c.save();c.translate(dx,dy);c.scale(zoom,zoom);
    if(!scene.alpha){
      const bg=scene.mode==='face'?base:media(scene.background)?.at(now)||lake;
      if(bg===base)c.drawImage(bg,0,0,W,H);
      else{
        const w=bg.naturalWidth||bg.displayWidth,h=bg.naturalHeight||bg.displayHeight,k=Math.max(W/w,H/h);
        c.fillStyle='#0c1422';c.fillRect(0,0,W,H);
        c.drawImage(bg,(W-w*k)/2,(H-h*k)/2,w*k,h*k);
      }
    }
    const liveRound=round.current;
    if(game.world.shake)c.translate(game.world.shake.x,game.world.shake.y);
    if(scene.mode==='cat'){
      if(!demo&&liveRound.mode==='raid')guardian(c,scene.x,scene.y,now,liveRound,scene.games.quiet);
      else brush.character(now,scene.x,scene.y,lastHit);
    }
    art.render({bodies:game.world.bodies,pieces:game.world.pieces,stains:game.stains});
    if(!demo&&(!advanced(liveRound.mode)||!scene.games.quiet))drawBurst(c,round.burst,now,brush);
    c.restore();
    const faceBox=scene.mode==='face'?projectFace(game.face,scene):null;
    const compactNotice=vw<1060&&scene.layers.some(l=>l.visible&&l.widget)&&notices.some(n=>now<n.end);
    if(scene.hud&&!compactNotice){
      const {hits,dodges}=game.score;
      tag(28,27,scene.mode==='face'?(game.face?'人脸已锁定':'寻找人脸'):scene.name,iconColor);
      tag(-28,27,'命中  '+hits+'    '+(scene.mode==='face'?'躲避  '+dodges:'碰撞  '+game.world.stats.contacts),'#ffe2a6');
      if(lastResult&&now-lastResult.time<1720){
        const boxes=demo?[]:scene.layers.filter(l=>l.visible&&l.opacity&&(l.type!=='games'||scene.games.active!=='classic'))
          .map(l=>transform(l,faceBox)).filter(Boolean);
        const y=[vh-82,94,vh-194,167].find(y=>boxes.every(b=>{
          const a=Math.abs(Math.sin(b.rad)),k=Math.abs(Math.cos(b.rad));
          return b.x-(k*b.w+a*b.h)/2>505||Math.abs(b.y-y-25)>(a*b.w+k*b.h)/2+35;
        }));
        if(y)tag(28,y,lastResult.name.slice(0,14)+'  ·  '+resultName(lastResult.result));
      }
      if(demo)tag(-28,vh-82,now<18500?'原速视频':'模拟横移',iconColor);
    }
    if(!demo){
      drawLayers(c,scene,faceBox,now,round.current,brush,media,widgets,queue.tasks);
    }
    if(!demo&&advanced(liveRound.mode)&&!notices.length&&scene.layers.some(l=>l.type==='games'&&l.visible&&l.opacity)){
      actionBadge(c,liveRound,scene.games,now,vw,vh,scene.hud);
    }
    for(const item of [...notices]){
      if(now>=item.end){notices.splice(notices.indexOf(item),1);continue}
      const amount=item.style==='amount',k=Math.min(1,(now-item.start)/180),a=Math.min(1,(item.end-now)/260);
      if(compactNotice&&amount&&notices.some(n=>n.style==='text'&&now<n.end))continue;
      const noticeY=compactNotice?51:(amount||vw<1060?112:53);
      c.save();c.globalAlpha=a*(1-(1-k)**3);c.translate(vw/2,noticeY+14*(1-k)**2);
      c.font='bold '+(amount?25:32)+'px '+font;c.textAlign='center';c.textBaseline='middle';
      const width=Math.min(vw-48,amount?920:635,c.measureText(item.text).width+76);
      c.beginPath();c.roundRect(-width/2,-30,width,60,20);c.fillStyle=amount?'#ffd883':'#101b34ed';c.fill();
      c.strokeStyle=amount?'#fff3b5':iconColor;c.lineWidth=2;c.stroke();
      c.fillStyle=amount?'#372718':'#f2ffff';c.fillText(item.text,0,1,width-44);c.restore();
    }
    monitor(info());output();
  }
  function error(e){fail=e.message||String(e);busy=playing=requested=false;input.close();v.pause();recorder.stop();disconnect();notify(fail)}
  function loop(t){
    requestAnimationFrame(loop);
    if(!playing||busy||scene.mode==='face'||t-last<32)return;
    const dt=Math.min(100,t-last);last=t;
    try{advance(now+dt)}catch(e){error(e)}
  }
  requestAnimationFrame(loop);
  function frame(_,m){
    v.requestVideoFrameCallback(frame);
    if(input.active)input.touch();
    if(busy||!playing||scene.mode!=='face'||v.paused||v.seeking)return;
    let t=m.mediaTime;
    if(input.active){
      liveZero??=m.presentationTime;
      t=(m.presentationTime-liveZero)/1000;
    }else if(t>v.currentTime+.18)return;
    if(t<=stamp+.001)return;
    try{stamp=t;advance(stamp*1000)}catch(e){error(e)}
  }
  v.requestVideoFrameCallback(frame);
  v.onended=()=>{playing=false;stopObserver();draw()};
  async function position(sec){
    if(Math.abs(v.currentTime-sec)<.0005&&!v.seeking)return;
    await new Promise((resolve,reject)=>{
      const cleanup=()=>{v.removeEventListener('seeked',done);clearTimeout(timer)};
      const done=()=>{cleanup();resolve()};
      const timer=setTimeout(()=>{cleanup();reject(Error('视频定位超时'))},5000);
      v.addEventListener('seeked',done);v.currentTime=sec;
    });
  }
  async function change(s,r,sec=0,auto=false,asDemo=false){
    if(!program)stopObserver();
    if(input.active||requested){input.close();requested=false;changeToken++;recorder.stop()}
    widgets.attach(s,sec*1000,program&&sync);painted=-Infinity;
    const key=++gen;busy=true;playing=false;v.pause();fail='';scene=s;selected=r;reset();demo=asDemo;
    custom=s.mode==='face'&&videoURLs.has(s.id);
    monitor(info());
    try{
      await Promise.all([lake.decode(),...s.rules.flatMap(x=>[load(x.skin),load(x.audio)]),load(s.background),
        ...preload(s)]);
      if(key!==gen)return;
      if(program){
        busy=false;sharedLive=null;now=0;
        if(s.mode!=='face')advance(0);
        return;
      }
      if(s.mode==='face'){
        const url=videoURLs.get(s.id)||'/portrait.webm';
        const ready=v.getAttribute('src')===url&&v.readyState>=2?Promise.resolve():new Promise((ok,bad)=>{
          v.onloadeddata=ok;v.onerror=()=>bad(Error('无法解码视频，请恢复示例或换一个文件'));v.src=url;v.load();
        });
        trackerTask??=loadTracker().catch(e=>{trackerTask=null;throw e});
        const [,model]=await Promise.all([ready,trackerTask]);if(key!==gen)return;
        tracker=model;
        if(!Number.isFinite(v.duration))throw Error('视频没有可读取的时长');
        await position(sec);if(key!==gen)return;
        await tracker.reset();if(key!==gen)return;
        stamp=sec;
      }
      busy=false;advance(sec*1000);
      if(auto)await play();
    }catch(e){if(key===gen)error(e)}
  }
  async function play(){
    if(busy||fail||playing)return;
    if(scene.mode==='face'&&!input.active&&(v.ended||demo&&now>=demoEnd*1000))return change(scene,selected,0,true);
    gate.reset();last=rateStart=performance.now();frameCount=0;
    if(scene.mode==='face')await v.play();
    playing=true;draw();
  }
  function pause(){stopObserver();if(input.active)return stopLive('已关闭实时输入');playing=false;v.pause();draw()}
  async function stopLive(msg){
    if(!input.active&&!requested)return;
    changeToken++;requested=false;input.close();disconnect();recorder.stop();
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);notify(msg||'已停止实时输入和同步');
    await change(scene,selected);
  }
  async function goLive(kind,device){
    if(scene.mode!=='face'||busy)return;
    disconnect();recorder.stop();playing=false;busy=requested=true;v.pause();
    const token=++changeToken;
    gen++;reset();fail='';monitor(info());
    try{
      trackerTask??=loadTracker().catch(e=>{trackerTask=null;throw e});
      const [ok,model]=await Promise.all([input.open(kind,device),trackerTask]);
      if(!ok||token!==changeToken)return;
      tracker=model;await tracker.reset();if(token!==changeToken)return;
      liveZero=null;stamp=0;now=0;custom=false;busy=requested=false;playing=true;advance(0);
      notify('实时输入已开启，确认画面后可同步至 OBS');
    }catch(e){if(token===changeToken)await stopLive(e.message)}
  }
  addEventListener('pagehide',()=>{changeToken++;input.close();disconnect();recorder.stop()});
  function clearRound(){
    reset();game.update(now,scene.mode==='face'?(program?observation:detect(now)):fixed());stamp=now/1000;
  }
  function accept(e,local=false,debug=null){
    if(!scene)return 0;
    const reason=busy||fail?'场景未就绪':demo?'躲避演示中':!local&&!playing?'已暂停':round.current.phase!=='running'?'请先开始本局':'';
    const n=queue.accept(scene,{room:queue.room,session:queue.session,...e},performance.now(),
      event=>round.route(scene,event,now),debug,reason,event=>widgets.receive(scene,event,now));
    if(n&&local&&!program)play().catch(error);
    return n;
  }
  function clash(balls=false){
    if(busy||fail||demo)return;
    reset();game.update(now,scene.mode==='face'?detect(now):fixed());play().catch(error);
    for(const side of [-1,1]){
      const kind=balls?'ball':side<0?'egg':'tomato',r={...rule('pair','对撞',kind),size:133};
      const shot={id:side,kind,duration:820,done:true,profile:{rule:r},motion:{x:640+side*561,y:454,tx:640,ty:287,accel:385,side}};
      if(game.world.launch(shot,true))onEvent('launch',shot);
    }
  }
  return {change,info,play,pause,accept,clash,disconnect,unlock:audio.open,goLive,stopLive,
    retry(){if(sync&&link.waiting){link.next=0;output()}},
    async revise(next,r){
      if(program||busy||fail||!scene||scene.id!==next.id||scene.mode!==next.mode)return change(next,r);
      const token=gen;
      await Promise.all([load(next.background),...next.rules.flatMap(x=>[load(x.skin),load(x.audio)]),...preload(next)]);
      if(token!==gen)return;
      const restart=JSON.stringify(next.games)!==JSON.stringify(scene.games);
      scene=next;selected=r;widgets.sync(scene);painted=-Infinity;
      if(restart)clearRound();
      draw();
    },
    async previewAsset(r,a){
      if(busy||fail||demo)throw Error('预览尚未就绪');
      if(a?.format==='wav'){audio.cue(['result',r.kind,1,{audio:a.id,result:'hit'}],scene.volume);return}
      await play();
      if(!fire({...r,skin:a?.id??r.skin,fx:{...r.fx}}))throw Error('暂时没有可用靶点');
    },
    widgets,control(id,op,v){widgets.control(scene,id,op,v);painted=-Infinity;draw()},
    power(save){lowPower=save;painted=-Infinity;draw()},
    get face(){return projectFace(game.face,scene)},get rawFace(){return game.face},queue,get current(){return scene},
    observe(fn){observer=fn},
    session(room,session){if(queue.switchSession(room,session)){widgets.reset(now);clearRound();if(program)round.start(scene.games,now);draw()}},
    async publish(snapshot){
      if(!program)throw Error('只能应用到播出画面');
      const face=snapshot.mode==='face';
      if(face&&(!parentStage.info().playing||parentStage.info().demo||parentStage.current.id!==snapshot.id||parentStage.current.mode!=='face'))
        throw Error('请先播放对应的人物画面，再应用至 OBS');
      await Promise.all([lake.decode(),load(snapshot.background),...snapshot.rules.flatMap(r=>[load(r.skin),load(r.audio)]),
        ...preload(snapshot)]);
      if(face&&(!parentStage.info().playing||parentStage.current.id!==snapshot.id||parentStage.info().demo))
        throw Error('人物输入已变化，未应用');
      parentStage.observe(null);
      await change(snapshot,snapshot.rules[0]);
      if(fail)throw Error(fail);
      last=rateStart=performance.now();playing=true;sync=true;epoch++;
      if(!face){round.start(scene.games,0);draw();return}
      let first=null;
      parentStage.observe(frame=>{
        if(!frame){disconnect();notify('人物输入已切换或暂停，已停止真人播出');return}
        try{
          const flip=frame.mirror!==scene.mirror;
          raw.save();if(flip){raw.translate(base.width,0);raw.scale(-1,1)}
          raw.drawImage(frame.base,0,0);raw.restore();
          const d=frame.detected;
          observation=d&&flip?{...d,x:W-d.x,a:-d.a}:d;
          sharedLive=frame.live;
          if(first===null){first=frame.ms;round.start(scene.games,0)}
          advance(frame.ms-first);
        }catch(e){error(e)}
      });
    },
    startRound:async()=>{
      if(busy||fail)return;
      if(demo||!input.active&&scene.mode==='face'&&v.ended)await change(scene,selected);
      clearRound();round.start(scene.games,now);await play();draw();
    },
    endRound(){round.end(scene.games,now);queue.cancel();draw()},
    drawGuide(ctx){
      if(!busy&&!fail&&scene?.guide){
        const {dx,dy,zoom}=layout(scene);ctx.save();ctx.translate(dx,dy);ctx.scale(zoom,zoom);guideLayer(ctx);ctx.restore();
      }
    },
    report:()=>({...info(),widgets:widgets.report(scene),history:game.history.map(({time,kind,id,result,profile})=>({time,kind,id,result,rule:profile?.rule.id}))}),
    clear(){if(!busy&&scene){clearRound();if(program)round.start(scene.games,now);draw()}},
    update(r,clear=false){painted=-Infinity;selected=r;if(busy||fail)return;if(clear)clearRound();draw()},
    seek(sec){return change(scene,selected,sec,playing)},
    async video(file){
      disconnect();recorder.stop();
      if(videoURLs.has(scene.id))URL.revokeObjectURL(videoURLs.get(scene.id));
      if(file)videoURLs.set(scene.id,URL.createObjectURL(file));else videoURLs.delete(scene.id);
      return change(scene,selected);
    },
    forget(id){if(videoURLs.has(id))URL.revokeObjectURL(videoURLs.get(id));videoURLs.delete(id)},
    hasPrivate:id=>videoURLs.has(id)
  };
}
export const resultName=r=>({hit:'命中',dodge:'躲避',miss:'未击中',lost:'跟踪中断',blocked:'空中拦截'})[r]||'等待投掷';
