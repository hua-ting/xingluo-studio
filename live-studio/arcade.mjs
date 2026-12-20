// All scoring uses normalized deltas, never the display count used for throws.
export const modes={extend:'加时挑战',raid:'协作打怪',fortune:'随机事件',arena:'多人对抗'};
export const hints={
 extend:'每件已绑定礼物或一句指定口令获得 1 分并加时。达到目标即胜利，累计加时有上限。',
 raid:'所有人共用一条怪物血量。每件已绑定礼物按设定伤害攻击，口令攻击 1 点，同一人的点赞可累积攻击。',
 fortune:'口令或一笔已绑定礼物触发一次随机事件。按权重抽取积分、加时、双倍或星雨，礼物件数不增加抽取次数。',
 arena:'先发 A 或 B 加入一队，首次入队得 1 分，之后锁队。已绑定礼物与点赞会给所在队加分，未选队时自动加入人数较少的一队。'
};
export const extraCommands={extendPoint:'加时 · 增加积分',damage:'协作 · 攻击',draw:'随机 · 抽一次',teamA:'对抗 · A 队加分',teamB:'对抗 · B 队加分'};
export const settings=()=>({roundSeconds:60,target:12,extra:3,extraLimit:60,boost:'加油',hp:30,damage:3,attack:'攻击',
 likeUnit:10,drawWord:'许愿',drawGap:2,weights:[40,20,20,20],teamGoal:30,teamPower:3,quiet:false});
export function parseSettings(p,range,word){
 const v={...settings(),...p};
 if(!Array.isArray(v.weights)||v.weights.length!==4||!v.weights.some(x=>x>0))throw Error('随机事件至少保留一种正权重');
 if(typeof v.quiet!=='boolean')throw Error('动效设置有误');
 return {roundSeconds:range(v.roundSeconds,10,3600),target:range(v.target,1,1000000),extra:range(v.extra,1,180),extraLimit:range(v.extraLimit,1,3600),
  boost:word(v.boost,16),hp:range(v.hp,1,1000000),damage:range(v.damage,1,999),attack:word(v.attack,16),
  likeUnit:range(v.likeUnit,1,10000),drawWord:word(v.drawWord,16),drawGap:range(v.drawGap,1,60),weights:v.weights.map(n=>range(n,0,100)),
  teamGoal:range(v.teamGoal,1,1000000),teamPower:range(v.teamPower,1,999),quiet:v.quiet};
}
export const advanced=k=>Object.hasOwn(modes,k);
export const titles={extend:'争分夺秒',raid:'星云守卫',fortune:'星愿奇遇',arena:'双星争霸'};
export function summary(r){
 if(r.mode==='extend')return r.points+' 分 · 加时 '+r.bonus+'s';
 if(r.mode==='raid')return '剩余 '+r.hp+' HP · '+r.people+' 人';
 if(r.mode==='arena')return r.a+' ∶ '+r.b+' · '+r.people+' 人';
 return r.draws+' 次 · '+r.points+' 分';
}
export function arcade(random=Math.random){
 const users=new Map();
 let leaders=[];
 let until=0,lastDraw=-Infinity,twice=0,pulse=0;
 function init(s,p,t){
   users.clear();leaders=[];until=t+p.roundSeconds*1000;lastDraw=-Infinity;twice=0;pulse=0;
   Object.assign(s,{remaining:p.roundSeconds,points:0,people:0,bonus:0,draws:0,multiplier:1,hp:p.hp,na:0,nb:0,
     leader:'',leaderScore:0,top:[],activity:'',beat:0,at:-5000,pick:-1,drawIn:0});
 }
 function finish(s,p){
   if(s.mode==='arena')return s.a===s.b?'两队平分':(s.a>s.b?p.a:p.b)+' 胜出';
   if(s.mode==='raid')return s.hp===0?'合力击破':'守卫撤退';
   if(s.mode==='extend')return s.points>=p.target?'挑战成功':'挑战结束';
   return '获得 '+s.points+' 星';
 }
 function tick(s,p,t,end){
   s.remaining=Math.max(0,Math.ceil((until-t)/1000));
   s.multiplier=t<twice?2:1;
   s.drawIn=Math.max(0,Math.ceil((lastDraw+p.drawGap*1000-t)/1000));
   if(!s.remaining)end(p,t);
 }
 function act(s,p,t,e,end,burst,command,n){
   tick(s,p,t,end);if(s.phase!=='running')return 0;
   const key=JSON.stringify([e.source,e.userId||e.nick||'访客']),nick=String(e.nick||'观众').slice(0,12);
   const chat=e.type==='chat',gift=e.type==='gift',like=e.type==='like',word=chat?e.content.trim():'';
   const user=users.get(key)||{team:'',points:0,likes:0,last:-Infinity};
   const join=()=>{if(!users.has(key)){users.set(key,user);s.people++}};
   const reject=()=>{s.ignored++;return 0};
   const note=msg=>{s.activity=nick+'  '+msg;s.at=t;s.beat=++pulse};
   const extra=sec=>{
     const inc=Math.min(sec,Math.max(0,p.extraLimit-s.bonus));
     until+=inc*1000;s.bonus+=inc;s.remaining+=inc;return inc;
   };
   if(!command){
     if(!gift&&!chat&&!(like&&['raid','arena'].includes(s.mode)))return null;
     if(chat&&!(s.mode==='arena'?/^[aAbB]$/.test(word):word===({extend:p.boost,raid:p.attack,fortune:p.drawWord})[s.mode]))return null;
     if(chat&&t-user.last<800)return reject();
     n=gift?e.added:1;
   }
   if(!users.has(key)&&users.size>=100000)return reject();
   if(s.mode==='fortune'){
     if(t-lastDraw<p.drawGap*1000)return reject();
     join();lastDraw=t;s.draws++;s.drawIn=p.drawGap;
     let roll=random()*p.weights.reduce((a,b)=>a+b,0);
     const i=p.weights.findIndex(w=>(roll-=w)<0);s.pick=i;
     const gain=[5,1,1,10][i]*s.multiplier;s.points+=gain;
     if(i===2){twice=t+10000;s.multiplier=2}
     if(i===3)burst(t,32,false);
     const addition=i===1?extra(p.extra):0;
     note(['星尘','加时 +'+addition+' 秒','双倍 10 秒','璀璨星雨'][i]+'  +'+gain+' 星');
   }else if(s.mode==='extend'){
     join();s.points+=n;const inc=extra(n*p.extra);
     note('+'+n+' 分'+(inc?'    +'+inc+' 秒':'    加时已满'));
     if(s.points>=p.target)end(p,t);
   }else{
     join();
     if(!command&&like){
       user.likes+=e.added;n=Math.floor(user.likes/p.likeUnit);user.likes%=p.likeUnit;
     }
     if(s.mode==='raid'){
       const dmg=Math.min(s.hp,n*(gift&&!command?p.damage:1));
       s.hp-=dmg;user.points+=dmg;
       if(dmg){
         leaders=[...leaders.filter(row=>row.key!==key),{key,nick,points:user.points}].sort((a,b)=>b.points-a.points).slice(0,3);
         s.top=leaders.map(({nick,points})=>({nick,points}));
         s.leader=s.top[0].nick;s.leaderScore=s.top[0].points;
       }
       if(dmg)note('攻击 −'+dmg);
       if(!s.hp)end(p,t);
     }else{
       const requested=command?command==='teamA'?'a':'b':word.toLowerCase();
       if(!command&&user.team&&requested)return reject();
       if(!command&&!user.team){user.team=requested||(s.na<=s.nb?'a':'b');s['n'+user.team]++}
       const team=command?requested:user.team;
       const gain=n*(gift&&!command?p.teamPower:1);s[team]+=gain;
       if(gain)note(p[team]+'  +'+gain);
       if(s[team]>=p.teamGoal)end(p,t);
     }
   }
   if(chat)user.last=t;
   return 1;
 }
 function route(s,scene,e,t,end,burst){
   if(e.type==='gift'&&!scene.rules.some(x=>x.enabled&&x.name===e.giftName))return null;
   const ok=act(s,scene.games,t,e,end,burst);
   // Keep the standard throw binding in addition to the game effect.
   return ok&&e.type==='gift'?null:ok;
 }
 function command(s,p,t,action,n,e,end,burst){
   if(({extendPoint:'extend',damage:'raid',draw:'fortune',teamA:'arena',teamB:'arena'})[action]!==s.mode)return '当前玩法不匹配';
   return act(s,p,t,e||{nick:'主播'},end,burst,action,n)?'':'未触发或冷却中';
 }
 return {init,finish,tick,route,command};
}
