// Canvas artwork is procedural. Particle transforms come from physics.js.
function ImpactArt(c,drawSkin){
  'use strict';
  const tau=2*Math.PI,{sin,cos}=Math,ink='#392737',shine='#fff8dc';
  const clamp=v=>Math.max(0,Math.min(1,v));
  const layer=(x,y,rot=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(rot);c.scale(w,h)};
  const end=()=>c.restore();
  function paint(fill,stroke,width,path){
    if(fill){c.fillStyle=fill;path?c.fill(path):c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;path?c.stroke(path):c.stroke()}
  }
  function path(d,fill,edge,w=2){paint(fill,edge,w,new Path2D(d))}
  function oval(x,y,w,h,fill,edge,width=1.8){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);paint(fill,edge,width);
  }
  function grad(x,y,r,...colors){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  function gloss(x,y,s,tilt=-.48){
    layer(x,y,tilt,s);
    oval(0,0,8,4,'#ffffffdb');
    oval(11,2,2.5,2.4,'#ffffffea');end();
  }
  function leaf(){
    const d='M-3 -3 Q-17 -14 -31 -9 Q-16 -6 -15 0 Q-25 1 -31 11 Q-16 4 -6 6 Q1 11 -3 17 Q7 14 9 5 Q21 4 30 12 Q26 2 16 0 Q22 -7 29 -7 Q15 -12 4 -4 Q8 -17 16 -19 L10 -24 Q0 -20 -3 -3Z';
    path(d,grad(-6,-12,35,'#e6ff72','#6fc636','#217144'),'#19462d',2.5);
    path('M-22 -8 Q-10 -7 -3 -1 L-12 2 M1 -2 Q3 -14 11 -19 M7 1Q18 -5 21 -5',null,'#cdf568',2);
  }
  function item(kind){
    if(kind==='egg'){
      const d='M0 -48 C-21 -48 -39 -10 -38 10 C-37 34 -20 47 0 47 C23 47 39 33 38 9 C37 -14 22 -48 0 -48Z';
      path(d,grad(-15,-24,77,'#fffcdd','#ffdda0','#e88b42','#b85c28'),ink,3.2);
      path('M-5 -44 Q-23 -41 -32 -5 Q-28 -30 -5 -44Z','#fffbdc');
      path('M-32 17 Q-23 48 9 42',null,'#ffe2a3',3);
      for(let i=0;i<28;i++){
        const x=cos(i*4.2)*(15+16*sin(i*9.3)),y=sin(i*.32)*27+6;
        oval(x,y,.7+(i%3)*.44,.8+(i%4)*.23,'#9d4d2357');
      }
      gloss(-16,-21,1.05,-.91);
    }else if(kind==='tomato'){
      const d='M0 -28 C18 -47 47 -27 47 -1 C47 25 24 44 0 42 C-32 44 -53 15 -45 -9 Q-33 -42 0 -28Z';
      path(d,grad(-16,-20,65,'#ff9362','#ff4035','#ef1d28','#a50e27'),ink,3.2);
      path('M-38 12 Q-24 39 4 37 M36 11 Q28 34 9 36',null,'#ff7962',2.8);
      path('M-2 -23 Q-13 -8 -7 11 M11 -24 Q28 -17 26 3',null,'#c6182c55',2.3);
      gloss(-26,-10,1.18,-.87);gloss(21,-13,.54,.62);
      layer(0,-25,.12);leaf();end();
    }else{
      const g=grad(-18,-24,73,'#cbfff4','#37efcc','#09aca9','#036594');
      oval(0,0,44,44,g,ink,3.8);
      layer(0,0,.18);
      c.beginPath();c.arc(0,0,42,0,tau);c.clip();
      path('M-17 -48 Q31 -9 0 45 L45 36 Q68 -16 11 -44Z',grad(8,-20,70,'#fffdef','#fef2d4','#8cc8df'),ink,2.3);
      path('M-17 -44 Q-50 -4 -14 48 L-42 32 Q-69 -13 -17 -44Z','#ffc44d',ink,2.4);
      path('M12 -43 Q55 -11 31 40 L49 20 L52 -36Z','#ff7c42',ink,2.2);
      path('M-49 0 Q-11 -17 49 7',null,'#264159',2);
      oval(-7,-10,8,5,'#ff9f32',ink,2.3);end();
      gloss(-18,-26,1.3);path('M-32 18 Q-18 42 7 39',null,'#fff5ca',2.3);
    }
  }
  function droplet(x,y,r,fill,edge,glossy=true){
    oval(x,y,r,r,fill,edge,Math.min(1.8,r*.24));
    if(glossy&&r>3)oval(x-r*.28,y-r*.36,r*.28,r*.19,'#ffffe3c9');
  }
  function special(s){
    const t=s.age/s.life,color=s.tint,mat=s.material;
    const sc=s.scale*(1-Math.exp(-s.age*25));
    layer(s.x,s.y,s.roll||0,sc,s.floor?sc*.28:sc);c.globalAlpha*=clamp((1-t)*3.2);
    if(['bomb','brick','pan','gem','ball'].includes(mat)){
      c.globalAlpha*=clamp(1-s.age*1.9);
      const size=50+155*(1-Math.pow(1-Math.min(1,t*2.6),3));
      oval(0,0,size,size,null,color,6);
      oval(0,0,size*.78,size*.78,null,'#fff8dc',2);
      if(mat==='bomb')oval(0,0,size*.74,size*.74,grad(0,0,size*.74,'#fffef5','#fda633b9','#ed4a0900'));
      for(let i=0;i<12;i++){
        layer(0,0,i*tau/12);path('M-7 44 L0 136 L7 44Z',i%2?color:'#fff9dd');end();
      }
    }else if(['heart','plush','feather','donut'].includes(mat)){
      c.scale(1.35,1.35);globalThis.StarMaterials.draw(c,mat);
      for(let i=0;i<4;i++){layer(0,0,i*1.57+t*2.7);path('M0 44 L4 53 L11 56 L3 59 L0 70 L-3 59 L-11 56 L-4 53Z','#fff6b5');end()}
    }else{
      const count=mat==='snow'?7:12;
      for(let i=0;i<count;i++){
        const a=s.seed+i*tau/count,r=44+19*sin(7*i),x=cos(a)*r,y=sin(a)*r;
        oval(x,y,23+9*sin(i),25+7*cos(2*i),color+'db');
        if(y>5&&mat!=='snow'){
          const bottom=y+Math.min(s.age*s.age*69,88+i*3);
          path('M'+x+' '+y+' v'+(bottom-y),null,color,8);
          droplet(x,bottom,6,color);
        }
      }
      oval(0,0,57,52,grad(-14,-18,90,'#fffef8',color,color+'c9'));
      for(let i=0;i<8;i++){
        const a=i*tau/8+s.seed;
        layer(cos(a)*44,sin(a)*44,a);
        if(mat==='watermelon')oval(0,0,5,2,ink);
        else if(mat==='snow')path('M0 0 L47 0 M30 0 L40 -12 M30 0 L40 12',null,'#fff',4);
        else gloss(0,0,.65);end();
      }
    }
    end();
  }
  function splat(s){
    if(s.material){special(s);return}
    const t=s.age*(1.87/(s.life||1.87)),egg=s.kind==='egg';
    const life=clamp((1.82-t)/.57);
    const growth=.19+.81*(1-Math.exp(-22*t))+.14*Math.sin(t*24)*Math.exp(-5*t);
    const sc=s.scale*growth*(.77+.23*s.strength);
    layer(s.x,s.y+(s.floor||s.anchor?0:20*t*t),s.floor?0:s.tilt*.3+(s.roll||0),sc,sc*(s.floor?.28:1));
    c.globalAlpha*=life;
    const a=s.seed;
    const red='#ac1630',pale='#fff3c5',orange='#ff9822';
    const shape=()=>{
      c.beginPath();
      const lobes=11,step=tau/lobes;
      for(let i=0;i<lobes;i++){
        const w=step*i+a,n=w+step/2;
        const R=94+sin(i*3.4+a)*39+sin(i*24.8)*13;
        const bx=cos(w)*53,by=sin(w)*47,ex=cos(w+step)*53,ey=sin(w+step)*47;
        if(i===0)c.moveTo(bx,by);
        c.bezierCurveTo(cos(w+.18)*48,sin(w+.18)*45,cos(n-.14)*R,sin(n-.14)*R*.83,cos(n)*R,sin(n)*R*.83);
        c.bezierCurveTo(cos(n+.135)*R,sin(n+.135)*R*.83,cos(w+step-.18)*45,sin(w+step-.18)*43,ex,ey);
      }
      c.closePath();
    };
    if(!s.floor){
      for(let i=0;i<4;i++){
        const x=(i-1.5)*20, y=31,drip=clamp((t-.13-i*.07)/1.03);
        const r=5+2*sin(i+a),h=drip*drip*(48+44*(1+sin(a+i*9)));
        if(h>1){
          c.beginPath();c.moveTo(x-r*1.8,y-5);
          c.bezierCurveTo(x-r*.5,y+22,x-r*.6,y+h*.87,x-r,y+h);
          c.bezierCurveTo(x-r*1.5,y+h+r*2,x+r*1.5,y+h+r*2,x+r,y+h);
          c.bezierCurveTo(x+r*.5,y+h*.65,x+r,y+27,x+r*1.8,y-5);
          paint(egg?'#ffbc27':'#ec1e20',egg?'#df7315':red,1.8);
          oval(x-r*.38,y+h,r*.22,r*.6,'#fff4b4');
        }
      }
    }
    shape();paint(egg?grad(0,0,122,'#fff8d9','#fff8eac9','#fffbd6af'):grad(-20,-28,133,'#ff8552','#ff3920','#cf1524'),egg?'#fffde5':red,3);
    layer(0,0,0,.83);
    shape();paint(egg?'#fffdf2c7':'#ff583a94',null);end();
    for(let i=0;i<10;i++){
      const w=i*2.4+s.seed,R=67+(i*41)%88;
      droplet(cos(w)*R,sin(w)*R*.84,3+(i%3)*2,egg?'#fff7d3':'#fc2d26',egg?'#fffbe5':red);
    }
    if(egg){
      layer(0,3+12*t,.17,1+.12*sin(t*22)*Math.exp(-3*t),1-.15*sin(t*22)*Math.exp(-3*t));
      oval(0,0,38,33,grad(-9,-12,50,'#fffb91','#ffcb11',orange,'#f4860e'),'#db750d',2.5);
      path('M-31 6 Q-23 24 -1 28',null,'#ffec53',3);
      gloss(-14,-16,1.33);end();
    }else{
      oval(0,0,45,38,grad(-17,-13,68,'#ff7539','#ff3018','#ea1e20'));
      for(let i=0;i<11;i++){
        const w=i*2.4+a;
        layer(cos(w)*(22+i*2),sin(w)*(20+i),w-.35);oval(0,0,5,2.6,'#ffde70','#e46519',1);end();
      }
      gloss(-23,-23,1.05);
    }
    end();
  }

  function fragment(p){
    const alpha=clamp((p.life-p.age)*4);
    if(p.type==='number'){
      layer(p.x,p.y,0,1+Math.exp(-p.age*10)*.45);c.globalAlpha*=alpha;
      c.textAlign='center';c.font='900 38px Segoe UI';c.lineWidth=7;c.strokeStyle='#301d38';c.strokeText(p.text,0,0);
      c.fillStyle='#fff1a4';c.fillText(p.text,0,0);end();return;
    }
    if(p.type==='special'){
      const i=p.variant,m=p.mat,k=p.radius;
      layer(p.x,p.y,p.angle,k);c.globalAlpha*=alpha;
      if(m==='watermelon'&&i%3===0){
        path('M0 -1 L1 .5 Q0 1.6 -1 .5Z',p.color,'#387f35',.25);oval(0,.06,.08,.15,ink);
      }else if(['heart','plush','feather','donut'].includes(m)){
        c.scale(.024,.024);globalThis.StarMaterials.draw(c,m==='plush'?'heart':m);
      }else if(m==='snow'||m==='gem'||m==='pan'){
        path('M0 -1.25 L.34 -.28 L1.05 0 L.36 .27 L0 1.25 L-.34 .28 L-1.05 0 L-.35 -.25Z',i%3?p.color:shine,'#ffffffb5',.08);
      }else if(m==='brick'||m==='bomb'){
        path('M-.8 -.85 L.85 -.5 L.91 .74 L-.26 .98 L-.93 .44Z',i%3?p.color:m==='bomb'?'#ffe98a':'#be634d',ink,.08);
        path('M-.8 -.85 L.85 -.5 L0 -.2Z','#ffffff8c');
      }else droplet(0,0,1,i%3?p.color:'#fff7eb',p.color);
      end();return;
    }
    const stretch=p.hard?1:Math.min(2.3,1+Math.hypot(p.vx,p.vy)*.0013);
    layer(p.x,p.y,p.hard?p.angle:Math.atan2(p.vy,p.vx),p.radius*stretch,p.radius/stretch**.45);
    c.globalAlpha*=alpha;
    if(p.type==='half'){
      path('M-1.04 -.27 L-.72 -.57 L-.28 -.23 L.01 -.63 L.43 -.18 L.61 -.47 L1.01 -.31 C.87 1.48 -.9 1.44 -1.04 -.27Z',
        grad(-.45,-.12,1.43,'#fff5ca','#ffcf82','#c06026'),ink,.097);
      path('M-1.02 -.27 L-.72 -.57 L-.28 -.23 L.01 -.63 L.43 -.18 L.61 -.47 L1 -.31 Q0 .43 -1.02 -.27Z',
        '#fffbe2','#f0d7a1',.056);
      path('M-.79 .06 Q-.62 .49 -.28 .53',null,'#fff2c9',.1);
    }else if(p.type==='chip'){
      path('M-.91 -.62 L.1 -.86 L.3 -.26 L1 -.19 L.34 .92 L-.56 .49Z',p.variant<.5?'#ffce87':'#ffedd6','#9f5826',.11);
      path('M-.91 -.62 L.1 -.86 L.3 -.26 L1 -.19',null,'#fffcdf',.15);
    }else if(p.type==='leaf'){
      layer(0,0,0,1/24);leaf();end();
    }else if(p.type==='seed')oval(0,0,1,.68,'#ffeb9c','#d3691e',.2);
    else {
      const fill={pulp:'#db1425',gold:'#ffb619',white:'#fff6e3',juice:'#ff4029'}[p.type];
      const edge={pulp:'#a30e14',gold:'#d07417',white:'#ffe2b6',juice:'#b51b22'}[p.type];
      oval(0,0,1,1,fill,edge,.14);
      oval(-.19,-.4,.38,.18,'#fff9dcb5');
    }
    end();
  }
  function body(b){
    const r=b.radius,alpha=clamp((5.8-b.age)/.55);
    c.save();c.globalAlpha*=alpha;
    const gap=Math.max(0,Projectiles.FLOOR-b.y-r);
    if(gap<306)oval(b.x,Projectiles.FLOOR+2,r*1.1,8,'rgba(9,11,36,'+(.42*(1-gap/306))+')');
    const tint=b.tint||{egg:'#ffebbc',tomato:'#ff5940',ball:'#46edcd'}[b.kind];
    if(b.trail.length>1){
      for(let i=1;i<b.trail.length;i++){
        const [x,y]=b.trail[i],[a,l]=b.trail[i-1],f=i/b.trail.length;
        c.beginPath();c.moveTo(a,l);c.lineTo(x,y);
        c.globalAlpha=alpha*.38*f;
        paint(null,tint,r*f*.87);
      }
      c.globalAlpha=alpha;
    }
    const scale=b.shot.profile.rule.size/102;
    layer(b.x,b.y,0,scale*(1+b.squash),scale*(1-b.squash));
    c.rotate(b.rotation);if(!drawSkin?.(b)&&!(b.material&&globalThis.StarMaterials?.draw(c,b.material,b.age*1000)))item(b.kind);end();end();
  }
  function render(world){
    for(const s of world.stains)splat(s);
    for(const p of world.pieces)fragment(p);
    for(const b of world.bodies)body(b);
  }
  return {item,render};
}
function impactAudio(kind,ctx,level,voices,note,force=1,output){
  if(!ctx||!level)return;
  const t=ctx.currentTime;
  function noise(offset,len,hz,amp,Q){
    const data=ctx.createBuffer(1,Math.floor(ctx.sampleRate*len),ctx.sampleRate);
    const a=data.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    src.buffer=data;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=Q;
    gain.gain.setValueAtTime(amp*level/100,t+offset);
    gain.gain.exponentialRampToValueAtTime(.0001,t+offset+len);
    src.connect(filter).connect(gain).connect(output||ctx.destination);
    voices.add(src);src.onended=()=>voices.delete(src);src.start(t+offset);
  }
  if(['pan','gem','heart','donut'].includes(kind)){
    const f={pan:930,gem:1230,heart:560,donut:720}[kind];note(f,f*.91,0,.32,.16);note(f*1.49,f*1.47,.07,.29,.09);noise(0,.09,4350,.26,.72);
  }else if(['snow','water','watermelon','cake'].includes(kind)){
    noise(0,.31,kind==='snow'?4700:1100,.69,.76);note(280,61,0,.19,.19);
    if(kind!=='snow')for(let i=0;i<6;i++)note(240+30*i,710+i*42,.05+.027*i,.084,.069);
  }else if(['brick','bomb'].includes(kind)){
    noise(0,.38,320,.75,.84);noise(0,.15,2200,.37,1);note(120,38,0,.33,.26,'triangle');
    if(kind==='bomb')noise(.11,.56,122,.7,1);
  }else if(kind==='feather'||kind==='plush'){
    noise(0,.21,3800,.15,.48);note(640,890,0,.12,.08);note(910,630,.09,.16,.07);
  }else if(kind==='egg'){
    noise(0,.12,3750,.68,.86);
    for(let i=0;i<6;i++)noise(.02+i*.023,.074,1800+450*i,.36,1.4);
    note(220,67,0,.18,.19,'triangle');note(620,405,.21,.105,.055);
  }else if(kind==='tomato'){
    noise(0,.36,670,.72,.6);noise(.046,.24,2600,.23,.85);
    note(216,49,0,.26,.24);
    for(let i=0;i<7;i++)note(170+i*41,330+i*81,.04+.035*i,.12,.095);
  }else{
    note(208+80*force,72,0,.265,.22*force,'triangle');
    note(97,52,0,.15,.145*force);
    noise(0,.105,1000,.33*force,1);
  }
}
