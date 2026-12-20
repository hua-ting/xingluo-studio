// Artwork in scene coordinates. Reactions are visual only and don't change physics.
import {modes} from './arcade.mjs';
export const tones={extend:['#73f5df','#30a3ce'],raid:['#ffac92','#f85e90'],fortune:['#ffda82','#f89d4d'],arena:['#94ccff','#8f87f7']};
const TAU=Math.PI*2;
function circle(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
function rect(c,x,y,w,h,r,col){
 if(w<=0||h<=0)return;
 c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fill();
}
function poly(c,pts,color,stroke=''){
 c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
 c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function shine(c,x,y,r,col){
 poly(c,[x,y-r,x+.22*r,y-.22*r,x+r,y,x+.22*r,y+.22*r,x,y+r,x-.22*r,y+.22*r,x-r,y,x-.22*r,y-.22*r],col);
}
function linear(c,x,y,w,h,a,b){const g=c.createLinearGradient(x,y,w,h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function say(c,str,x,y,size,color,max,align='left'){
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font='bold '+size+'px "Microsoft YaHei UI",sans-serif';c.fillText(str,x,y,max);
}
export function guardian(c,x,y,t,r,quiet){
 c.save();const age=t-r.at,hit=!quiet&&age>=0&&age<330?Math.sin(age/330*Math.PI):0;
 const out=r.hp===0?1:0;
 c.translate(x,y+(quiet?0:Math.sin(t/540)*7)-12*hit+19*out);
 c.rotate((quiet?0:Math.sin(t/810)*.042)+hit*.1);
 c.scale(1+.08*hit,1-.1*hit-.19*out);
 const ink='#241c49';c.lineWidth=5;c.lineJoin='round';c.lineCap='round';
 for(const d of [-1,1]){
   c.save();c.scale(d,1);
   c.translate(91,9);c.rotate((quiet?0:Math.sin(t/310)*.12)+out*.4);
   poly(c,[-12,-14,76,-68,65,-21,48,-5,57,4,29,30,-3,43],ink);
   poly(c,[-6,-11,67,-56,52,-24,18,-1,46,1,12,27,-6,33],'#a893f9');
   poly(c,[5,-7,61,-46,44,-22],'#fff2ff');c.restore();
 }
 const g=linear(c,0,-99,0,101,hit>.72?'#fff8ea':'#b89bf5','#5946ae');
 poly(c,[-102,-34,-101,-89,-57,-73,-18,-89,29,-84,77,-64,105,-83,103,-16,113,21,88,74,36,96,-30,99,-88,70,-112,16],g,ink);
 poly(c,[-97,-80,-60,-66,-96,-33],'#ffb28b');poly(c,[95,-70,75,-57,97,-26],'#ffbd91');
 poly(c,[-103,2,-63,-55,-20,-72,-44,-17],'#dcc9ff');
 poly(c,[96,-21,57,-61,30,-53,74,-12],'#9274df');
 poly(c,[-82,54,-38,88,-6,88,-23,73],'#8269e9');
 rect(c,-88,-32,176,92,43,ink);
 rect(c,-82,-26,164,80,38,'#171938');
 for(const d of [-1,1]){
   c.save();c.translate(d*40,10);
   if(out||hit>.5){c.beginPath();c.moveTo(-13,-6);c.lineTo(0,4);c.lineTo(13,-6);c.strokeStyle='#ffde93';c.stroke()}
   else{c.rotate(d*.25);rect(c,-9,-18,19,36,10,'#ffbd6d');circle(c,-1,-8,5,'#fff9dc')}
   c.restore();rect(c,52*d-10,32,20,6,3,'#f97992');
 }
 c.beginPath();c.moveTo(-10,25);c.quadraticCurveTo(0,35,10,25);c.strokeStyle='#efe1ff';c.lineWidth=4;c.stroke();
 c.lineWidth=5;
 poly(c,[-46,-67,-53,-113,-21,-98,0,-130,20,-98,52,-113,44,-67,0,-51],'#ffbd69',ink);
 poly(c,[-40,-76,0,-86,40,-76,0,-58],'#e58242');
 poly(c,[0,-109,12,-89,0,-72,-12,-89],'#fffac4');
 if(!quiet)for(let i=0;i<6;i++){
   const a=i*TAU/6+t/2200;
   shine(c,160*Math.cos(a),138*Math.sin(a),6+4*Math.sin(i+t/310),'#ffe8af');
 }
 c.restore();
}
export function emblem(c,key,x,y,k=1){
 c.save();c.translate(x,y);c.scale(k,k);c.lineJoin='round';c.lineWidth=5;
 const [a,b]=tones[key],ink='#16223a';
 if(key==='raid'){c.scale(.31,.31);guardian(c,0,0,0,{hp:1,at:-1000},true)}
 if(key==='extend'){
   c.rotate(.23);poly(c,[-26,-35,26,-35,24,-15,6,0,24,15,26,35,-26,35,-24,15,-6,0,-24,-15],a,ink);
   poly(c,[-17,-19,17,-19,2,0,0,17,-2,0],'#208caf');poly(c,[-18,28,0,14,18,28],b);
   for(const y of [-38,30])rect(c,-33,y,66,9,5,'#ffda8e');shine(c,30,-13,12,'#fff');
 }
 if(key==='fortune'){
   c.rotate(-.16);rect(c,-35,-35,70,70,17,b);rect(c,-35,-38,68,65,15,a);
   for(const [u,v] of [[0,0],[-18,-18],[18,18],[-18,18],[18,-18]])circle(c,u,v-5,5,ink);
   shine(c,36,-32,16,'white');
 }
 if(key==='arena'){
   for(const d of [-1,1]){
     c.save();c.scale(d,1);
     poly(c,[5,-27,23,-36,47,-26,41,8,24,27,5,13],d<0?a:'#ff9a9e',ink);
     shine(c,25,-6,13,'#fff');c.restore();
   }
   poly(c,[3,-31,-11,5,0,3,-6,35,14,-5,4,-3,11,-31],'#ffe193');
 }
 c.restore();
}
export function scoreboard(c,p,r,t){
 const key=r.mode,[a,b]=tones[key];
 const isRun=r.phase==='running',idle=r.phase==='idle';
 const age=Math.max(0,t-(r.at??-1e5)),pulse=!p.quiet&&age<370?Math.sin(Math.PI*age/370):0;
 c.save();c.translate(-297,-57);
 rect(c,0,0,594,114,22,linear(c,0,0,594,120,'#192848f7','#0b1329f5'));
 c.lineWidth=1.6;c.strokeStyle=a+'99';c.stroke();
 circle(c,53,56,38,b+'2f');emblem(c,key,53,56,.69+pulse*.07);
 const text=(str,x,y,size,col,max,align)=>say(c,str,x,y,size,col,max,align);
 text(modes[key],103,27,21,a,115);
 const status=idle?'等待开局':r.verdict||r.remaining+' 秒';
 text(status,570,27,21,isRun&&r.remaining<=10?'#ff8c94':'#fff1cb',158,'right');
 const hint={extend:'发「'+p.boost+'」或送礼加时',raid:'发「'+p.attack+'」攻击守卫',fortune:'发「'+p.drawWord+'」抽取事件',arena:'发 A 或 B 选队'}[key];
 text(key==='raid'&&r.phase==='ended'?'本局伤害前三':hint,215,27,17,'#ccd6ed',184);
 if(key==='raid'&&r.phase==='ended'&&r.top?.length){
   r.top.forEach(({nick,points},i)=>{
     const x=103+i*156;
     text((i+1)+'  '+nick,x,60,17,i?'#e4eaff':a,140);
     text(String(points)+' 点',x,86,19,'#ffdda5',138);
   });
   c.restore();return;
 }
 const sub={extend:'已加时 '+(r.bonus||0)+' / '+p.extraLimit+' 秒',raid:r.leader?'主攻  '+r.leader+'  ·  '+r.leaderScore:'集结 '+(r.people||0)+' 人',
   fortune:r.multiplier===2?'双倍积分中':(r.draws||0)+' 次奇遇',arena:''}[key];
 let pct=0;
 if(key==='arena'){
   const va=r.a,vb=r.b;pct=va+vb?va/(va+vb):.5;
   text(p.a+'  '+va+' · '+(r.na||0)+'人',103,65,22,a,222);
   text((r.nb||0)+'人 · '+vb+'  '+p.b,569,65,22,'#ffabad',220,'right');
 }else{
   const count=r.points||0,life=r.hp??p.hp;
   const score=key==='extend'?count+' / '+p.target+' 分':key==='raid'?life+' / '+p.hp+' HP':count+' 星';
   text(sub,103,64,19,'#e9efff',237);
   text(score,570,63,25+pulse*3,'#ffffff',205,'right');
   pct=key==='extend'?count/p.target:key==='raid'?life/p.hp:1-(r.drawIn||0)/p.drawGap;
 }
 rect(c,103,88,467,10,5,key==='arena'?'#ff929d':'#485575');
 rect(c,103,88,467*Math.min(1,pct),10,5,linear(c,103,0,570,0,b,a));
 c.restore();
}
export function actionBadge(c,r,p,t,w,h,hud){
 if(!r.activity||t-r.at>2100||!r.beat)return;
 const age=Math.max(0,t-r.at),k=p.quiet?1:Math.min(1,age/145);
 const [a]=tones[r.mode];c.save();
 c.globalAlpha=Math.min(1,k,(2100-age)/300);
 c.translate(w/2,w>=1100?(hud?52:49):h*.24);c.scale(.92+.08*k,.92+.08*k);
 const width=Math.min(w>=1100?435:460,Math.max(194,Array.from(r.activity).length*22+65));
 rect(c,-width/2,-25,width,50,18,'#111c36ed');
 shine(c,22-width/2,0,9,a);say(c,r.activity,11,1,21,a,width-57,'center');
 c.restore();
}
