import {labels} from './motion.mjs';
const mint='#5af3c8',ink='#0c1623',font='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const clamp=k=>Math.max(0,Math.min(1,k));
export function renderer(canvas){
  const c=canvas.getContext('2d'),art=ImpactArt(c);
  const txt=(str,x,y,size,color='#fff',align='left',weight=700)=>{
    c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.fillText(str,x,y);
  };
  function panel(x,y,w,h,r=15,bg='rgba(9,17,35,.82)'){
    c.fillStyle=bg;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function guide(f){
    const w=f.w*.56,h=f.h*.54;
    c.save();c.translate(f.x,f.y);c.rotate(f.a);
    c.shadowBlur=4;c.shadowColor='#0a1a26aa';c.lineWidth=3.5;
    c.strokeStyle=mint;c.lineCap='round';
    for(const a of [-1,1])for(const b of [-1,1]){
      c.beginPath();c.moveTo(a*(w-24),b*h);c.lineTo(a*(w-10),b*h);
      c.quadraticCurveTo(a*w,b*h,a*w,b*(h-10));c.lineTo(a*w,b*(h-24));c.stroke();
    }
    c.restore();
  }
  function aim(b){
    const {tx,ty}=b.shot.motion;
    c.save();c.translate(tx,ty);
    c.lineWidth=2.7;c.strokeStyle='#ffffff';c.shadowBlur=5;c.shadowColor=ink;
    c.rotate(b.age*.88);
    for(let i=0;i<4;i++){
      c.beginPath();c.arc(0,0,22,.15,1.42);c.stroke();c.beginPath();c.moveTo(18,0);c.lineTo(29,0);c.stroke();c.rotate(Math.PI/2);
    }
    dot(0,0,3,'white');c.restore();
  }
  function card(t,e){
    const age=t-e.time;
    if(age<0||age>1.79)return;
    const hit=e.result==='hit',escape=e.result==='dodge',color=hit?'#ffdb75':escape?mint:'#c0cce0';
    const word=hit?'命中':escape?'躲开了':e.result==='lost'?'跟踪丢失':'未击中';
    const delta=e.face?Math.round(Math.hypot(e.face.x-e.start.x,e.face.y-e.start.y)):0;
    const line=hit?(e.kind==='ball'?'碰撞反弹':'特效跟随中'):escape?'移开 '+delta+' px':'本次不计分';
    c.save();c.globalAlpha=clamp(age*18)*clamp((1.79-age)*3);
    const shift=50*Math.exp(-age*14);c.translate(990+shift,273);
    panel(0,0,252,142,24);panel(18,20,65,25,8,color);txt(labels[e.kind],51,33,16,ink,'center');
    txt(word,18,76,37,color);txt(line,20,116,19,'#f4f7ff','left',500);
    c.translate(194,69);c.rotate(-.25+.19*Math.exp(-age*7)*Math.sin(age*28));c.scale(.69,.69);art.item(e.kind);
    c.restore();
  }
  function draw(frame,game,t,options){
    c.clearRect(0,0,1280,720);
    if(!options.alpha){
      c.drawImage(frame,0,0,1280,720);
      if(options.hud){
        const g=c.createLinearGradient(0,0,0,720);g.addColorStop(0,'#07132473');g.addColorStop(.23,'#080c1900');
        g.addColorStop(.74,'#080c1900');g.addColorStop(1,'#07132488');c.fillStyle=g;c.fillRect(0,0,1280,720);
      }
    }
    const f=game.face,shot=game.world.bodies.find(b=>!b.shot.done);
    if(options.guide){
      if(f)guide(f);
      if(shot)aim(shot);
    }
    art.render({bodies:game.world.bodies,pieces:game.world.pieces,stains:game.stains});
    if(!options.hud)return;
    const {hits,dodges}=game.score;
    panel(32,30,172,50,25);dot(58,55,7,f?mint:'#ffc268');txt(f?'人脸已锁定':'寻找人脸',77,56,21);
    panel(964,30,284,54,27);
    txt('命中',990,57,20);txt(String(hits).padStart(2,'0'),1046,58,28,'#ffe29b');
    panel(1102,45,2,24,1,'#ffffff45');txt('躲避',1123,57,20);txt(String(dodges).padStart(2,'0'),1180,58,28,mint);
    const last=game.history.at(-1);if(last)card(t,last);
    const stress=options.demo&&t>=18.5;
    const scene=options.demo?stress?'模拟横移':t>=13.6&&t<16.1?'擦边测试':'原速视频':'自由试投';
    panel(32,627,372,60,17);panel(44,638,113,38,11,stress?'#ffd68c':mint);txt(scene,100.5,658,21,ink,'center');
    const hud=!f?'等待人脸入画':options.ended?'本轮测试结束':shot?labels[shot.kind]+'飞行中':game.stains.some(s=>s.anchor)?'贴附 · 跟随面部':options.playing?'跟踪中':'已暂停';
    txt(hud,177,658,21);txt(t.toFixed(1).padStart(4,'0')+' s',1244,659,23,'#fff','right');
    if(options.demo){panel(0,714,1280,6,0,'#15203485');panel(0,714,1280*clamp(t/options.end),6,0,mint)}
  }
  return {draw};
}
export function sounds(){
  let ctx,mix,volume=48;
  const voices=new Set();
  function open(){
    try{
      if(!ctx){ctx=new AudioContext();mix=ctx.createGain();mix.connect(ctx.destination)}
      if(ctx.state==='suspended')ctx.resume();
    }catch{}
  }
  function note(f,to,delay,len,level,type='sine'){
    if(!ctx||!volume)return;
    const n=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;
    n.type=type;n.frequency.setValueAtTime(f,t);n.frequency.exponentialRampToValueAtTime(to,t+len);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level*volume/100,t+.013);g.gain.exponentialRampToValueAtTime(.0001,t+len);
    n.connect(g).connect(mix);voices.add(n);n.onended=()=>voices.delete(n);n.start(t);n.stop(t+len);
  }
  return {open,set level(v){volume=v},get state(){return ctx?.state||'idle'},
    sample(buffer){
      if(!ctx||!volume)return;
      const src=ctx.createBufferSource(),gain=ctx.createGain();
      src.buffer=buffer;gain.gain.value=volume/100;
      src.connect(gain).connect(mix);voices.add(src);
      src.onended=()=>voices.delete(src);src.start();
    },
    tap(){
      open();if(!ctx)throw Error('无法创建录音通道');
      const out=ctx.createMediaStreamDestination();mix.connect(out);
      return {track:out.stream.getAudioTracks()[0],release:()=>mix.disconnect(out)};
    },
    stop:()=>{for(const n of voices)try{n.stop()}catch{}voices.clear()},
    play:(type,e)=>{
      if(type==='launch')note(255,789,0,.24,.09);
      if(type==='result'&&e.result==='dodge'){note(640,1150,0,.12,.11);note(940,1580,.105,.21,.135)}
      if(type==='bounce'||type==='break')impactAudio(e.kind,ctx,volume,voices,note,e.power,mix);
    }};
}
