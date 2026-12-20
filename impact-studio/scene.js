// Original canvas artwork. All coordinates are in a 1280 × 720 design space.
function StarScene(canvas, hooks) {
  'use strict';
  hooks=hooks||{};
  const c=canvas.getContext('2d'), {sin,cos,PI}=Math, TAU=2*PI;
  const ink='#212044',cream='#fff5d7',gold='#ffcc52',mint='#6ffaea';
  const tones={heart:['#ff629a','#ffc3df'],star:['#ffb641','#fff4a8'],box:['#4bdfff','#c8fffa']};
  Object.assign(tones,{egg:['#ffd56a','#ffedbe'],tomato:['#ff5833','#ffc0a2'],ball:['#48e8ce','#affff2']});
  const artFx=ImpactArt(c);
  const game=StarCatch.create(react,undefined,hooks.resolve);
  const voices=new Set();
  let now=0, lastHit, win=-1e5, rain=-1e5, sound, art, sample;
  const dust=[];
  const clamp=v=>Math.max(0,Math.min(1,v));
  const age=t=>(now-t)/1000;
  function layer(x,y,angle=0,sx=1,sy=sx){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
  }
  const end=()=>c.restore();
  function grad(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function paint(color,edge,w=3,p) {
    if(color){c.fillStyle=color;p?c.fill(p):c.fill()}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;p?c.stroke(p):c.stroke()}
  }
  const path=(d,...args)=>{
    const [color,stroke,w]=args;paint(color,stroke,w,new Path2D(d));
  };
  function oval(x,y,a,b,...colors){
    c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);paint(...colors);
  }
  function rect(x,y,w,h,r,...colors){
    c.beginPath();c.roundRect(x,y,w,h,r);paint(...colors);
  }
  function glow(x,y,r,col,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');
    c.save();c.globalAlpha*=alpha;oval(x,y,r,r,g);end();
  }
  function text(v,x,y,size,fill='#fff',edge=null,w=6,align='center'){
    c.font='900 '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.lineWidth=w;
    if(edge){c.strokeStyle=edge;c.strokeText(v,x,y)}
    c.fillStyle=fill;c.fillText(v,x,y);
  }
  const starD='M-6 -29 Q0 -42 6 -29 L14 -14 L32 -11 Q44 -9 34 1 L21 14 L24 31 Q25 42 15 36 L0 28 L-15 36 Q-25 42 -24 31 L-21 14 L-34 1 Q-44 -9 -32 -11 L-14 -14 Z';
  function star(x,y,r,fill,edge,rot=0){
    layer(x,y,rot,r/38);path(starD,fill,edge,4);end();
  }
  function glint(x,y,r,fill,rot=0){
    layer(x,y,rot,r/10);path('M0 -14 Q1 -1 10 0 Q1 1 0 14 Q-1 1 -10 0 Q-1 -1 0 -14',fill);end();
  }
  function crown(x,y,s,angle=0){
    layer(x,y,angle,s);
    path('M-45 -26 L-21 -8 L0 -37 L21 -8 L45 -26 L35 13 L-35 13Z',
      grad(-35,52,'#fff8b5','#ffd653','#ff8328'),ink,5);
    rect(-37,9,74,11,5,'#ffd145',ink,4);
    for(const [a,b] of [[-44,-27],[44,-27],[0,-37]])oval(a,b,6,6,'#ffec90',ink,3);
    path('M0 -15 L8 -5 L0 4 L-8 -5Z','#ff5d84','#fff8bc',2);end();
  }
  function gift(kind,image=art) {
    if(Projectiles.physical(kind)){artFx.item(kind);return}
    if(image) {
      const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
      if(!w||!h)return;
      const k=92/Math.max(w,h);
      c.drawImage(image,-w*k/2,-h*k/2,w*k,h*k);
      return;
    }
    if(kind==='heart'){
      const d='M0 -23 C-29 -58 -72 -14 -34 16 L-7 39 Q0 45 7 39 L34 16 C72 -14 29 -58 0 -23Z';
      path(d,'#c82869','#ffebfa',6);
      layer(0,-4,0,.96,.92);path(d,grad(-34,70,'#ffa4b6','#ff4f85','#e42360'));end();
      path('M-35 -9 Q-33 -24 -19 -24',null,'#fff6e5',7);glint(22,8,9,'#ffdaeb');
    }else if(kind==='box'){
      path('M0 -18 C-67 -20 -26 -75 0 -22 C23 -73 68 -23 0 -18',null,cream,14);
      path('M0 -18 C-67 -20 -26 -75 0 -22 C23 -73 68 -23 0 -18',null,'#ff8b72',8);
      rect(-34,-12,68,51,7,grad(-12,51,'#276de0','#74e7fb','#499dfd'),cream,4);
      rect(-39,-24,78,19,5,grad(-24,19,'#c0fff9','#43cdfd'),cream,4);
      rect(-8,-26,16,67,3,'#ff6a73',cream,2);star(0,4,13,gold,cream);
      glint(-25,-12,6,'#fff');
    }else{
      star(0,0,47,'#ff821e',cream);
      layer(0,-4);path(starD,grad(-35,70,'#ffffca','#ffe966','#ffba27'));end();
      oval(-11,1,3.5,6,ink);oval(11,1,3.5,6,ink);
      path('M-4 9 Q0 14 4 9',null,ink,3);
      glint(-6,-20,7,'white');
    }
  }
  function cat(){
    const h=lastHit?age(lastHit.time):10, d=lastHit?.side||1, t=now/1000;
    const force=game.settings.reduced?0:Math.exp(-5.6*h)*sin(h*22);
    const royal=age(win)<3.3, show=royal || age(rain)<3;
    const jump=royal?sin(PI*clamp(age(win)/.7))*32:0;
    const x=640-42*force*d+6*sin(t*1.7),y=417+8*sin(t*2.8)+32*force-jump;
    const lead=game.airborne[0];
    const gaze=lead?lead.side*(1-clamp((now-lead.time)/lead.duration))*10:3*sin(t*1.7);
    const light=royal?'#ffdb64':'#5cfbf1';
    layer(640,580,0,1,.15);glow(0,0,160,light,.38);oval(0,0,86,21,'#ffffff40');end();
    layer(x,y,d*force*-.22+.026*sin(t*2),1+.18*force,1-.15*force);
    glow(0,0,208,light,royal?.44:.25);
    // Stabilizers, glass canopy and luminous engine.
    for(const side of [-1,1]){
      layer(0,0,0,side,1);
      path('M97 63 Q159 20 179 30 Q184 47 145 65 Q170 63 157 76 Q138 90 100 84Z',
        grad(30,55,'#fff8de',light,'#489be5'),ink,5);
      path('M129 62 L166 41',null,'#fff',4);end();
    }
    oval(0,105,78,21,light,ink,5);
    oval(0,85,122,35,grad(77,41,'#6353a0','#322952'),ink,6);
    for(let j=-2;j<=2;j++)oval(37*j,104-j*j*2.6,8,4,j%2===0?light:'#ff91ae');
    oval(0,62,140,37,grad(52,40,'#fffdf3','#97fff4','#2c8acf'),ink,6);
    oval(0,56,119,25,'#293258',ink,4);
    // Scarf tails and kitten.
    layer(-46,41,.13*sin(5*t));
    path('M0 -6 Q-49 -36 -123 -14 L-100 0 L-117 14 Q-67 4 -28 27Z','#f8536b',ink,5);
    path('M-74 -19 L-58 10',null,'#ffcb65',9);end();
    oval(0,40,68,36,'#ff9c54',ink,5);
    rect(-70,27,140,35,17,'#ff5674',ink,5);
    const face='M-94 -56 Q-110 -145 -82 -133 Q-52 -125 -29 -101 Q0 -107 29 -101 Q57 -127 85 -133 Q111 -141 94 -55 C136 31 58 45 0 44 C-72 45 -132 24 -94 -56Z';
    path(face,grad(-120,172,'#fff1c6','#fffcf1','#ffedcf','#f9b976'),ink,7);
    for(const side of [-1,1]){
      layer(0,0,0,side,1);
      path('M46 -88 Q67 -108 84 -115 Q90 -99 85 -71 Q69 -83 46 -88','#ff91a0');
      path('M95 -50 L78 -44 L98 -34 M100 -28 L84 -20 L99 -15','#ffb55b');
      oval(60,3,17,8,'#ff9598');
      path('M75 -6 L116 -16 M78 5 L112 10',null,ink,4);
      oval(62,2,4,2,'#ffd1cb');end();
    }
    path('M-35 -95 Q-20 -101 0 -101 Q20 -101 35 -95 Q32 -61 23 -70 L14 -86 Q6 -50 -2 -63 L-12 -86 Q-28 -46 -35 -95','#ffac56');
    for(const side of [-1,1]){
      layer(39*side,-18);
      if(h<.19 || (t%4.7<.12 && !show)){
        layer(0,0,0,side,1);path('M11 -10 L-9 0 L11 9',null,ink,7);end();
      }else{
        oval(gaze,-2,13,18,ink);
        if(show)star(gaze,-3,10,gold,null,.1);
        else{oval(gaze-4,-10,5,5,'white');oval(gaze+4,6,2.75,2.75,'#9bdfff')}
      }
      end();
    }
    if(show||h<.38) {
      oval(0,6,12,13,ink);oval(0,12,8,5,'#ff8790');
    }else path('M-13 2 Q-8 15 0 3 Q8 15 13 2',null,ink,4);
    path('M-5 -4 Q0 -6 5 -4 L0 1 Z','#cc5b5e',ink,2);
    for(const side of [-1,1]){
      layer(76*side,61-(show?14+9*sin(t*9+side):0),side*.26);
      oval(0,0,24,18,grad(-16,35,'#fffbea','#ffc988'),ink,5);
      path('M-7 14 L-7 8 M6 14 L6 8',null,'#c7774f',3);end();
    }
    oval(0,73,25,25,ink,'#fffbcc',4);
    star(0,72,18,light,null,.12);
    if(royal){
      layer(0,-136+6*sin(t*5),.08*sin(t*4),1.15+.25*Math.exp(-age(win)*6));
      glow(0,0,100,gold,.7);crown(0,0,1);end();
    }
    end();
  }

  function shotAt(shot,p) {
    if(shot.motion)return shot.profile.point(shot.motion,p);
    // Constant gravity through the apex, then accelerate into the catch.
    const a=shot.i%3;
    return [640+shot.side*(710-638*p),508-139*p-4*(230+24*a)*p*(1-p)];
  }
  function drawShot(shot){
    const p=clamp((now-shot.time)/shot.duration),[x,y]=shotAt(shot,p);
    const r=shot.profile?.rule;
    const [main,pale]=tones[shot.kind];
    const low=game.settings.reduced;
    for(let i=r?.trail===false?0:48;i>0;i--){
      const u=i/48,q=p-u*(low ? .09 : .32);
      if(q<0)continue;
      const [a,b]=shotAt(shot,q);
      c.globalAlpha=(1-u)*.42;
      oval(a,b,25-19*u,25-19*u,main);
      if(i%9===0)glint(a,b+(i%2?1:-1)*(25+10*u),10-5*u,pale,now/500);
    }
    c.globalAlpha=1;
    const scale=r?r.size/96:1;
    glow(x,y,84*scale,main,.78);
    const size=scale*(.8+.4*sin(PI*p));
    const angle=r?(1-p)*r.spin*PI/180*shot.side:shot.side*(low?.1:((1-p)*TAU+.22));
    if(r?.picture.endsWith('.gif')&&hooks.gif){hooks.gif(shot,x,y,angle,size);return}
    layer(x,y,angle,size);
    gift(shot.kind,shot.profile?.image);end();
  }
  function meteorShower(){
    const h=age(rain);
    if(h>=3.6)return;
    c.globalAlpha=clamp(h*3)*clamp((3.6-h)*2);
    const curtain=grad(0,600,'#181357b0','#4852c54d','#19fafa00');
    c.fillStyle=curtain;c.fillRect(0,0,1280,600);
    for(let i=0;i<(game.settings.reduced?10:37);i++) {
      const p=(h-(i*17%37)*.059)/1.36;
      if(p<0||p>1)continue;
      const x=85+(i*431)%1590-p*571,y=-65+p*803;
      const r=6+i%5*3.6,col=[mint,'#ffce74','#de9bff','#ff9abd'][i%4];
      layer(x,y,.62);
      const g=grad(-r*13,r*13,col+'00',col+'94','#fffee9');
      path('M0 '+(-13*r)+' L'+(-r*.74)+' 0 L'+(r*.74)+' 0 Z',g);
      glow(0,0,r*3,col,.82);
      star(0,0,r,'#fff9cf',col,h*4);end();
      glint(x+r*1.9,y-r*.7,r*.45,'#fff');
    }
    c.globalAlpha=1;
  }
  function burst(x,y,color,n,speed){
    if(game.settings.reduced)n=Math.ceil(n*.28);
    for(let i=0;i<n;i++){
      const a=i*2.4+now*.01,v=speed*(.32+Math.random()*.68);
      dust.push({time:now,x,y,vx:cos(a)*v,vy:sin(a)*v-120,life:.58+.56*Math.random(),
        color:[color,cream,'#ff92bc',mint,gold][i%5],r:4+Math.random()*12,shape:i%4});
    }
    if(dust.length>250)dust.splice(0,dust.length-250);
  }
  function sparks(){
    for(let i=dust.length-1;i>=0;i--){
      const p=dust[i],h=age(p.time);
      if(h>p.life){dust.splice(i,1);continue}
      const x=p.x+p.vx*h,y=p.y+p.vy*h+360*h*h,r=p.r*(1-.65*h/p.life);
      c.globalAlpha=clamp((p.life-h)*3);
      if(p.shape===0)star(x,y,r,p.color,cream,h*6);
      else if(p.shape===1)glint(x,y,r,p.color,h*2);
      else if(p.shape===2)oval(x,y,r*.4,r*.4,p.color);
      else {layer(x,y,h*7);rect(-r*.6,-r*.24,r*1.2,r*.48,2,p.color);end()}
    }
    c.globalAlpha=1;
  }
  function hud(){
    const royal=age(win)<3.3;
    if(game.settings.cat){
    layer(38,36);
    rect(0,0,252,95,28,'#111735ed','#97baff6b',2);
    for(let i=0;i<3;i++)rect(10,18+i*9,35-i*4,5,3,[mint,'#ff97ad',gold][i]);
    star(49,28,21,gold,cream,.28);
    text('接星喵',80,29,26,cream,null,0,'left');
    text('× '+game.stats.hits,228,29,23,mint,null,0,'right');
    const lit=royal&&!(game.stats.hits%5)?5:game.stats.hits%5;
    for(let i=0;i<5;i++){
      if(i<lit)glow(31+36*i,67,24,gold,.35);
      star(31+36*i,67,13,i<lit?gold:'#353d63',i<lit?cream:'#7a83ad');
    }
    crown(214,69,.41,0);end();
    }
    if(game.settings.rain&&!game.world.bodies.some(b=>b.kind==='ball')){
    const prompt='弹幕发「'+game.settings.keyword+'」';
    c.font='900 22px "Microsoft YaHei UI",sans-serif';
    const width=c.measureText(prompt).width+82;
    layer(640,634);rect(-width/2,-26,width,52,26,'#131738ed','#92e8ff81',2);
    layer(-width/2+34,0);rect(-12,-10,24,17,6,mint);
    path('M-7 4 L-8 12 L2 4',mint);
    for(let i=-1;i<=1;i++)oval(i*5,-2,1.5,1.5,ink);end();
    text(prompt,19,0,22,'#fff9e2');end();
    }
    if(age(rain)<3.3){
      caption('流星雨',age(rain),3.3,mint);
    } else if(lastHit && age(lastHit.time)<(royal?2.8:1.35)){
      const h=age(lastHit.time),combo=lastHit.combo;
      const message=lastHit.count===1&&!combo?({egg:'咔嚓！',tomato:'爆浆！',ball:'弹开啦！'}[lastHit.kind]||'接住啦！'):(combo?'连击':'连投')+' × '+lastHit.groupHits;
      caption(message,h,royal?2.8:1.35,tones[lastHit.kind][1]);
    }
    if(royal&&game.settings.cat){
      c.globalAlpha=clamp((3.3-age(win))*3);
      layer(640,554,0,1+.12*Math.exp(-age(win)*5));
      rect(-110,-23,220,46,23,'#391f3e',gold,3);
      text('集满 5 星 · 加冕',0,0,23,'#ffe98e');
      end();c.globalAlpha=1;
    }
  }
  function caption(label,h,duration,col){
    c.save();c.globalAlpha=clamp((duration-h)*3);
    const scale=1+(game.settings.reduced?0:.22*Math.exp(-h*8)*sin(h*21));
    layer(640,123-12*clamp(h*2),-.06,scale);
    text(label,0,7,62,'#8e5071',ink,14);
    text(label,0,0,62,grad(-30,64,'white',col),ink,9);
    for(const d of [-1,1]){
      glint(160*d,-6,14,col,.2);glint(183*d,12,6,cream,.4);
      glint(139*d,24,7,'white');
    }
    end();end();
  }
  function unlock(){
    try{
      if(!sound)sound=new AudioContext();
      if(sound.state==='suspended')sound.resume().catch(()=>{});
    }catch{}
    return sound;
  }
  function note(f,endFreq,delay,len,level,type='sine'){
    if(!game.settings.volume||!unlock())return;
    const v=sound.createGain(),osc=sound.createOscillator(),at=sound.currentTime+delay;
    osc.type=type;
    osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(endFreq,at+len);
    v.gain.setValueAtTime(.0001,at);
    v.gain.exponentialRampToValueAtTime(level*game.settings.volume/100,at+.013);
    v.gain.exponentialRampToValueAtTime(.0001,at+len);
    osc.connect(v).connect(sound.destination);voices.add(osc);osc.onended=()=>voices.delete(osc);
    osc.start(at);osc.stop(at+len+.02);
  }
  let lastThump=-1000;
  function react(type,e){
    hooks.react?.(type,e);
    const audio=e.profile?.rule.audio;
    if((type==='break'||type==='bounce'||type==='contact')&&audio==='auto'&&game.settings.volume){
      if(type==='break'||e.time-lastThump>=55){
        impactAudio(e.kind,unlock(),game.settings.volume,voices,note,e.power);
        if(type!=='break')lastThump=e.time;
      }
    }
    if(type==='throw'&&audio!=='none')note(280,790,0,.26,.09);
    if(type==='rain'){
      rain=e.time;
      [784,988,1175,1568,1319,1175,988,784,1175,1568,1976,2349].forEach((f,i)=>note(f,f*.997,i*.17,1,.115));
    }
    if(type==='hit'){
      lastHit=e;
      if(e.kind!=='egg'&&e.kind!=='tomato')burst(e.motion?.tx??(640+e.side*74),e.motion?.ty??369,tones[e.kind][0],29,380);
      if(audio==='auto'&&Projectiles.physical(e.kind))return;
      if(audio==='none')return;
      const buffer=e.profile?.sample||sample;
      if(buffer && game.settings.volume && unlock()){
        const voice=sound.createBufferSource(),amp=sound.createGain();
        voice.buffer=buffer;amp.gain.value=game.settings.volume/210;
        voices.add(voice);voice.onended=()=>voices.delete(voice);
        voice.connect(amp).connect(sound.destination);voice.start(0,0,Math.min(e.profile?3:1,buffer.duration));
      }else if(audio==='pop'){
        note(800,160,0,.16,.26);note(310,500,.11,.2,.16);
      }else{
        const f=[523,659,784,1047,1175][(e.i-1)%5];
        note(250,85,0,.18,.23,'triangle');note(f,f*1.01,.02,.49,.22);note(f*2,f*2,.032,.24,.065);
      }
    }
    if(type==='crown'&&game.settings.cat){
      win=e.time;
      for(const side of [-1,1])burst(game.settings.x+72+side*172,game.settings.y-15,gold,45,540);
      if(lastHit.profile?.rule.audio!=='none')[784,988,1175,1568,2093].forEach((f,i)=>note(f,f,.18+i*.097,.73,.16));
    }
  }
  function frame(t) {
    now=t;game.tick(t);c.clearRect(0,0,1280,720);
    c.lineCap=c.lineJoin='round';
    for(let i=0;game.settings.cat&&i<24;i++){
      const light=.5+.5*sin(i+t*.002);
      glint(197+(i*97)%912,162+(i*53)%383,1+light*4,i%2?cream:mint);
    }
    meteorShower();
    if(game.settings.cat){
      layer(game.settings.x-568,game.settings.y-369);cat();end();
    }
    if(lastHit && age(lastHit.time)<.39&&lastHit.kind!=='egg'&&lastHit.kind!=='tomato'){
      const p=clamp(age(lastHit.time)/.39);
      layer(lastHit.motion?.tx??(640+lastHit.side*71),lastHit.motion?.ty??370);
      c.globalAlpha=(1-p)**2;
      if(!game.settings.reduced){
        glow(0,0,105,tones[lastHit.kind][1],.78);
        oval(0,0,12+p*118,12+p*118,null,cream,9-p*8);
      }
      glint(0,0,45*(1-p),cream,p);end();
    }
    for(const shot of game.airborne)drawShot(shot);
    artFx.render(game.world);
    sparks();if(game.settings.hud)hud();
    hooks.frame?.(game.airborne,game.snapshot());
    requestAnimationFrame(frame);
  }
  function clear(){
    for(const source of voices)source.stop();
    voices.clear();dust.length=0;lastHit=undefined;lastThump=-1000;win=rain=-1e5;game.clear();
    hooks.frame?.([],game.snapshot());
  }
  if(hooks.brushes){
    return {gift,character(ms,x,y,hit){
      now=ms;
      lastHit=hit;
      c.lineCap=c.lineJoin='round';
      layer(x-640,y-375);cat();end();
    }};
  }
  if(hooks.thumbnail){
    c.lineCap=c.lineJoin='round';layer(60,60,0,1.09);gift(hooks.thumbnail);end();return;
  }
  requestAnimationFrame(frame);
  return {accept:game.accept,clash:game.clash,clear,configure:game.configure,snapshot:game.snapshot,
    demoSound:kind=>impactAudio(kind,unlock(),game.settings.volume,voices,note),
    audio:()=>sound?.state||'idle',unlock,setArt:v=>{art=v},setSound:v=>{sample=v}};
}
