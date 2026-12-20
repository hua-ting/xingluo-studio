// Scene settings are persistent. Round data lives only as long as the current performance.
import {arcade,advanced,modes,settings,parseSettings} from './arcade.mjs';
import {scoreboard} from './arcade-art.mjs';
export const games={classic:'自由投掷',combo:'限时连击',vote:'弹幕对决',rain:'流星雨',...modes};
export const defaults=()=>({active:'classic',enabled:Object.keys(games),seconds:30,voteSeconds:30,goal:5,
  a:'鸡蛋队',b:'番茄队',giftA:'egg',giftB:'tomato',rainGift:'star',keyword:'流星雨',amount:22,...settings()});
export function gameConfig(p,rules){
  if(!p)return {...defaults(),giftA:rules[0].id,giftB:rules[1]?.id||'',rainGift:rules[3]?.id||''};
  const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
  const range=(v,l,h)=>{ensure(Number.isInteger(v)&&v>=l&&v<=h,'玩法参数超出范围');return v};
  const word=(v,max)=>{ensure(typeof v==='string'&&v.trim()&&v.trim().length<=max,'请填写玩法名称与口令');return v.trim()};
  ensure(Array.isArray(p.enabled)&&p.enabled.length&&p.enabled.every(id=>typeof id==='string'&&Object.hasOwn(games,id))&&
    p.enabled.includes(p.active)&&new Set(p.enabled).size===p.enabled.length,'请保留并选中一种可用玩法');
  const a=word(p.a,8),b=word(p.b,8);
  ensure(a!==b,'两队名称不能相同');
  for(const id of [p.giftA,p.giftB,p.rainGift])ensure(id===''||rules.some(r=>r.id===id),'玩法绑定的礼物不存在');
  ensure(!p.giftA||p.giftA!==p.giftB,'两队礼物不能相同');
  return {active:p.active,enabled:p.roundSeconds===undefined?[...new Set([...p.enabled,...Object.keys(modes)])]:[...p.enabled],...parseSettings(p,range,word),seconds:range(p.seconds,10,300),goal:range(p.goal,1,99),
    a,b,giftA:p.giftA,giftB:p.giftB,rainGift:p.rainGift,voteSeconds:range(p.voteSeconds,10,300),keyword:word(p.keyword,12),amount:range(p.amount,8,48)};
}
export function rounds(random){
  const play=arcade(random),shine=(at,count,win)=>{burst={at,count,win}};
  let state,burst,finishAt,latest=0;
  const seen=new Set(),userLast=new Map();
  function reset(mode='classic'){
    state={mode,phase:mode==='classic'?'running':'idle',a:0,b:0,streak:0,best:0,showers:0,remaining:0,verdict:'',ignored:0};
    finishAt=0;burst=null;userLast.clear();latest=-Infinity;
  }
  reset();
  function start(p,now){
    reset(p.active);state.phase='running';
    if(advanced(p.active))play.init(state,p,now);
    if(['combo','vote'].includes(p.active)){state.remaining=p.active==='vote'?p.voteSeconds:p.seconds;finishAt=now+state.remaining*1000}
  }
  function end(p,now){
    if(state.phase!=='running')return;
    state.phase='ended';
    if(advanced(state.mode)){
      state.verdict=play.finish(state,p);
      if(!p.quiet&&(state.hp===0||state.mode==='arena'&&state.a!==state.b||state.mode==='extend'&&state.points>=p.target||state.mode==='fortune'&&state.draws))shine(now,32,true);
      return;
    }
    if(state.mode==='vote')state.verdict=state.a===state.b?'平局':(state.a>state.b?p.a:p.b)+' 胜出';
    else if(state.mode==='combo')state.verdict=state.best>=p.goal?'挑战成功':'本局结束';
    else state.verdict='本局结束';
    if(state.mode==='vote'||state.best>=p.goal)burst={at:now,count:32,win:true};
  }
  function tick(p,now){
    if(advanced(state.mode)&&state.phase==='running')play.tick(state,p,now,end);
    if(finishAt&&state.phase==='running'){
      state.remaining=Math.max(0,Math.ceil((finishAt-now)/1000));
      if(!state.remaining)end(p,now);
    }
    if(burst&&now-burst.at>2750)burst=null;
  }
  function hit(p,result,now){
    if(state.phase!=='running'||state.mode!=='combo')return;
    if(result!=='hit'){state.streak=0;return}
    state.streak++;state.best=Math.max(state.streak,state.best);
    if(state.streak>=p.goal)end(p,now);
  }
  function route(s,e,now){
    const p=s.games;
    if(state.phase!=='running')return 0;
    if(advanced(state.mode))return play.route(state,s,e,now,end,shine);
    if(!['vote','rain'].includes(state.mode))return null;
    if(!e||e.platform!=='douyin'||!['gift','chat'].includes(e.type)||typeof e.msgId!=='string'||!e.msgId.trim()||e.msgId.length>256)return 0;
    const chat=e.type==='chat',content=chat?e.content:e.giftName,n=chat?1:e.giftCount;
    if(typeof content!=='string'||!Number.isSafeInteger(n)||n<1||n>1e6)return 0;
    const key=e.type+'/'+e.msgId,text=content.trim();
    const r=chat?null:s.rules.find(v=>v.enabled&&v.name===text);
    if(state.mode==='rain'&&!(chat&&text===p.keyword||r&&r.id===p.rainGift))return null;
    if(seen.has(key)){state.ignored++;return 0}
    seen.add(key);if(seen.size>1024)seen.delete(seen.values().next().value);
    if(state.mode==='vote'){
      const name=chat?text.toLowerCase():r?.id===p.giftA?'a':r?.id===p.giftB?'b':'';
      if(name!=='a'&&name!=='b'){state.ignored++;return 0}
      if(chat){
        const user=String(e.userId||e.openId||'local').slice(0,96);
        if(now-(userLast.get(user)??-Infinity)<800){state.ignored++;return 0}
        userLast.set(user,now);if(userLast.size>1024)userLast.delete(userLast.keys().next().value);
      }
      state[name]+=n;return n;
    }
    if(now-latest<2000){state.ignored++;return 0}
    latest=now;state.showers++;burst={at:now,count:p.amount,win:false};return 1;
  }
  function command(p,action,n,now,event){
    if(state.phase!=='running')return '玩法未开始';
    if(advanced(state.mode))return play.command(state,p,now,action,n,event,end,shine);
    if(state.mode==='vote'&&['voteA','voteB'].includes(action)){
      state[action==='voteA'?'a':'b']+=n;return '';
    }
    if(state.mode==='rain'&&action==='shower'){
      if(now-latest<2000)return '流星雨冷却中';
      latest=now;state.showers++;burst={at:now,count:Math.min(48,n||p.amount),win:false};return '';
    }
    return '当前玩法不匹配';
  }
  return {start,reset,tick,end,hit,route,command,get current(){return {...state}},get burst(){return burst}};
}
const mint='#80f5d9',sand='#ffdc90',ink='#0c1729',face='"Microsoft YaHei UI",sans-serif';
export function widget(c,p,r,now){
  if(advanced(r.mode))return scoreboard(c,p,r,now);
  const vote=r.mode==='vote',rush=r.mode==='combo';
  const box=(x,y,w,h,color,rad=12)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,rad);c.fill()};
  const txt=(s,x,y,n=21,col='#fff',align='left',max=480)=>{
    c.font='bold '+n+'px '+face;c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y,max);
  };
  c.save();c.translate(-297,-57);
  box(0,0,594,114,'rgba(10,19,35,.93)',25);
  c.lineWidth=1.8;c.strokeStyle='#ffffff38';c.stroke();
  box(18,16,117,34,mint,11);txt(games[r.mode],76,34,20,ink,'center');
  const state=r.phase==='idle'?'等待开始':r.verdict||(!vote&&!rush?'已触发 '+r.showers+' 次':r.remaining+' s');
  txt(state,570,33,21,sand,'right',170);
  if(vote){
    txt('弹幕输入 A 或 B',154,34,19,'#d8def0');
    const k=r.a+r.b?r.a/(r.a+r.b):.5;
    txt('A  '+p.a+'   '+r.a,22,73,23,mint,'left',265);
    txt(r.b+'   '+p.b+'  B',571,73,23,'#ffb5b8','right',265);
    box(23,94,546,7,'#ff9297',5);if(k>0)box(23,94,546*k,7,mint,5);
  }else if(rush){
    txt('连续命中 '+p.goal+' 次',155,34,20);
    box(24,73,400,14,'#344258',8);
    if(r.streak)box(24,73,400*Math.min(1,r.streak/p.goal),14,mint,8);
    txt(r.streak+' / '+p.goal,570,78,32,'#fff','right');
  }else{
    txt('弹幕触发',153,34,19,'#c8d0e4');txt('发送「'+p.keyword+'」点亮星空',24,79,25,sand,'left',540);
  }
  c.restore();
}
export function drawBurst(c,burst,now,brush){
  if(!burst)return;
  const dt=(now-burst.at)/1000;
  if(dt<0||dt>2.75)return;
  const rand=i=>{const x=Math.sin(i*213.51+17)*45213;return x-Math.floor(x)};
  c.save();
  for(let i=0;i<burst.count;i++){
    const t=dt-rand(i+7)*.88;if(t<0||t>1.85)continue;
    const k=.28+.57*rand(i+22),v=390+120*rand(i+33);
    const x=burst.win?640+(rand(i+12)-.5)*1470*t:rand(i+20)*1510-200*t;
    const y=burst.win?570-t*(570+rand(i+70)*590)+620*t*t:-58+v*t+178*t*t;
    c.save();c.translate(x,y);c.globalAlpha=Math.min(1,(1.85-t)*3);
    c.lineCap='round';c.lineWidth=13*k;
    const g=c.createLinearGradient(0,0,41,-114);g.addColorStop(0,'#ffdf97');g.addColorStop(1,'#ffe29900');
    c.strokeStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(40,-113);c.stroke();
    c.rotate(t*4+i);c.scale(k,k);brush.gift(i%7===0?'heart':'star');c.restore();
  }
  c.restore();
}
