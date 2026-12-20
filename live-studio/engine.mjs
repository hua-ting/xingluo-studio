// No UI, wall-clock timers or external calls. The stage passes a monotonic clock to both lanes.
import {extraCommands} from './arcade.mjs';
export const triggers={gift:'礼物',chat:'弹幕',like:'点赞',follow:'关注',enter:'入场',open:'开通',hotkey:'热键'};
export const roles={member:'专属会员',guard:'守护',star:'星守护',fans:'粉丝团'};
export const periods={month:'月度',year:'年度',monthly:'连续包月',yearly:'连续包年'};
export const actionNames={text:'文字',throw:'投掷',sound:'声音',game:'玩法',wait:'等待',clear:'清等待项'};
export const keys=['F2','F4','F6','F7','F8','F9',...'1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const modes=['single','delta','cumulative','unknown'],sources=['local','sdk','replay','debug','key'];
const ok=(v,m)=>{if(!v)throw Error(m)};
const integer=(v,min,max,label='数值')=>{ok(Number.isSafeInteger(v)&&v>=min&&v<=max,label+' 范围为 '+min+'–'+max);return v};
function word(v,max,allow=false){
  ok(typeof v==='string'&&(allow||v.trim())&&v.length<=max&&!/[\u0000-\u001f]/.test(v),'字段为空、过长或含控制字符');
  return v.trim();
}
function member(v,allowed){ok(allowed.includes(v),'未知选项');return v}
function list(v,n,fn){
  ok(Array.isArray(v)&&v.length<=n,'选项超限');return [...new Set(v.map(fn))];
}
const choices=o=>Object.keys(o);
export const newFlow=(id,ref)=>({id,name:'欢迎关注',enabled:true,type:'follow',value:'',match:'exact',qty:'any',tiers:[],
 users:[],level:'any',fans:0,roles:[],period:'',cooldown:0,scope:'user',priority:5,immediate:false,repeat:1,gap:500,
 actions:[{type:'text',text:'欢迎 {昵称} 关注',ms:2600},{type:'wait',ms:320},{type:'throw',ref,count:1}]});
export function sampleFlows(rules,id){
  const ref=rules[1]?.id||rules[0].id,first=rules[0];
  const flows=[
   ['enter','新朋友入场','欢迎 {昵称} 来到星落',{}],
   ['like','点赞庆祝','{昵称} 点亮了 {数量} 颗星',{}],
   ['open','开通致谢','感谢 {昵称} 的支持',{}],
   ['hotkey','手动庆祝','全场一起欢呼',{value:'F8'}],
   ['chat','口令 · 出发','{昵称} 发出指令 · {弹幕}',{value:'出发',cooldown:3000}],
   ['follow','关注致谢','谢谢 {昵称} 的关注',{}]
  ].map(([type,name,text,extra])=>({...newFlow(id(),ref),type,name,...extra,actions:[{type:'text',text,ms:2600},{type:'wait',ms:360},{type:'sound',ref},{type:'throw',ref,count:1}]}));
  flows.push({...newFlow(id(),first.id),type:'gift',name:'礼物连击答谢',priority:9,value:first.name,qty:'min',tiers:[1],
    actions:[{type:'text',text:'谢谢 {昵称} 送来 {礼物} ×{数量}',ms:2600},{type:'wait',ms:320},{type:'sound',ref:first.id},{type:'throw',ref:first.id,count:0}]});
  return flows;
}
export function validateFlows(raw=[],rules){
  ok(Array.isArray(raw)&&raw.length<=40,'每场景最多 40 条事件');
  const ids=new Set(),names=new Set();
  return raw.map(f=>{
    const id=word(f.id,42),name=word(f.name,28),type=member(f.type,choices(triggers));
    ok(/^[a-z0-9_-]+$/i.test(id)&&!ids.has(id)&&!names.has(name),'事件编号或名称重复、无效');
    ids.add(id);names.add(name);
    ok(typeof f.enabled==='boolean'&&typeof f.immediate==='boolean','开关无效');
    const value=word(f.value,80,true);
    if(type==='hotkey')member(value,keys);
    if(type==='open'&&value)member(value,choices(roles));
    const tiers=list(f.tiers,16,v=>integer(v,1,1e9,'数量档位')).sort((a,b)=>a-b);
    ok(f.qty==='any'||tiers.length,'请填写数量档位');
    ok(Array.isArray(f.actions)&&f.actions.length>0&&f.actions.length<=16,'请保留 1 至 16 个动作');
    const actions=f.actions.map(a=>{
      const type=member(a.type,choices(actionNames));
      if(type==='text')return {type,text:word(a.text,96),ms:integer(a.ms,200,15000,'显示时长')};
      if(type==='wait')return {type,ms:integer(a.ms,0,30000,'等待时间')};
      if(type==='clear')return {type};
      if(type==='game')return {type,command:member(a.command,['shower','voteA','voteB',...Object.keys(extraCommands)]),amount:integer(a.amount,0,999,'动作数量')};
      ok(rules.some(r=>r.id===a.ref),'找不到动作引用的投掷绑定');
      return type==='sound'?{type,ref:a.ref}:{type,ref:a.ref,count:integer(a.count,0,24,'投掷次数')};
    });
    const repeat=integer(f.repeat,1,10,'循环次数'),gap=integer(f.gap,0,10000,'循环间隔');
    ok(actions.length*repeat<=80,'单次事件最多执行 80 步');
    const cost=actions.reduce((n,a)=>n+(a.type==='wait'?a.ms:a.type==='throw'?((a.count||6)-1)*rules.find(r=>r.id===a.ref).gap:0),0);
    ok(cost*repeat+(repeat-1)*gap<=120000,'单次事件预计超过两分钟，请减少循环或等待');
    return {id,name,enabled:f.enabled,type,value,match:member(f.match,['exact','contains']),qty:member(f.qty,['any','exact','cross','min']),tiers,
      users:list(f.users,50,v=>word(v,100)),level:member(f.level,['any','eq','min','max']),fans:integer(f.fans,0,999,'粉丝等级'),
      roles:list(f.roles,4,v=>member(v,choices(roles))),period:member(f.period,['',...choices(periods)]),
      cooldown:integer(f.cooldown,0,3600000,'冷却'),scope:member(f.scope,['user','all']),priority:integer(f.priority,0,99,'优先级'),immediate:f.immediate,repeat,gap,actions};
  });
}
export function normalize(raw){
  const type=member(raw.type,choices(triggers)),source=member(raw.source??'local',sources);
  ok(raw.platform==='douyin','不支持的消息平台');
  const e={platform:'douyin',type,source,room:word(raw.room??'local',80),session:word(raw.session??'1',80),
    msgId:word(raw.msgId,256),userId:word(String(raw.userId||raw.openId||''),100,true),
    nick:word(raw.nick??raw.nickName??'',50,true)||'观众',roles:list(raw.roles??[],4,x=>member(x,choices(roles))),
    level:raw.level==null?null:integer(raw.level,0,999,'等级')};
  if(source==='local'&&typeof raw.avatar==='string'&&/^[a-f0-9]{64}\.(png|jpeg|webp|gif)$/.test(raw.avatar))e.avatar=raw.avatar;
  if(type==='gift'){
    e.giftName=word(raw.giftName,80);e.giftCount=integer(raw.giftCount,1,1e6,'礼物数量');
    e.value=raw.value==null?null:integer(raw.value,0,1e9,'单件价值');
    e.mode=member(raw.mode??(source==='sdk'?'unknown':'single'),modes);
    if(['cumulative','delta'].includes(e.mode)){
      e.combo=word(raw.combo,80);ok(e.userId,'连击需要观众 ID');
    }
  }else if(type==='like')e.count=integer(raw.count??1,1,1e6,'点赞数量');
  else if(type==='chat')e.content=word(raw.content,160);
  else if(type==='hotkey')e.content=member(raw.content,keys);
  else if(type==='open'){e.open=member(raw.open,choices(roles));e.period=member(raw.period??'',['',...choices(periods)])}
  return e;
}
function trigger(f,e){
  if(!f.enabled||f.type!==e.type)return false;
  if(!f.value)return true;
  if(f.type==='gift')return f.value===e.giftName;
  if(f.type==='open')return f.value===e.open;
  if(f.type==='chat'&&f.match==='contains')return e.content.includes(f.value);
  return !['hotkey','chat'].includes(f.type)||e.content===f.value;
}
function filter(f,e){
  if(f.users.length&&!f.users.includes(e.userId))return '观众 ID 不符';
  if(f.level!=='any'&&(e.level==null||!(f.level==='min'?e.level>=f.fans:f.level==='max'?e.level<=f.fans:e.level===f.fans)))return '粉丝等级不符';
  if(f.roles.length&&!f.roles.some(x=>e.roles.includes(x)))return '身份不符';
  if(f.type==='open'&&f.period&&f.period!==e.period)return '周期不符';
  if(['gift','like'].includes(f.type)&&f.qty!=='any'&&!f.tiers.some(n=>f.qty==='exact'?e.total===n:f.qty==='cross'?e.before<n&&e.total>=n:e.total>=n))return '数量未命中';
  return '';
}
export function expand(template,e){
  const vars={昵称:e.nick,礼物:e.giftName||'',数量:e.added,价值:e.value==null?'未知':e.value*e.added,累计:e.total,弹幕:e.content||'',类型:triggers[e.type]};
  return template.replace(/\{(昵称|礼物|数量|价值|累计|弹幕|类型)\}/g,(_,k)=>vars[k]).slice(0,110);
}
const key=(...parts)=>JSON.stringify(parts);
const blank=()=>({received:0,accepted:0,gifts:0,likes:0,duplicates:0,cooling:0,ignored:0,merged:0,launched:0,expired:0,canceled:0,completed:0,overflow:0});
export function createEngine(){
  const seen=new Set(),totals=new Map(),cool=new Map(),jobs=[],history=[],stats=blank();
  let serial=0,paused=false,frozen=0,offset=0,readyAt=0,room='local',session='1',generation=0;
  const time=t=>(paused?frozen:t)-offset;
  function record(t){
    const row={id:++serial,at:Math.round(t),time:Date.now(),generation,results:[],added:0,status:'收到'};
    if(history.length>=100000)history.splice(0,1000);history.push(row);stats.received++;
    return row;
  }
  function finish(j,reason){
    j.result.state=reason;
    if(reason==='已完成')stats.completed++;
    else if(reason.includes('过期'))stats.expired++;
    else stats.canceled++;
    const i=jobs.indexOf(j);if(i>=0)jobs.splice(i,1);
  }
  function cancel(id,onlyWaiting=false,reason='已取消'){
    for(const j of [...jobs])if((id==null||j.id===id)&&(!onlyWaiting||!j.started))finish(j,reason);
  }
  function pause(flag,t){
    if(flag===paused)return;
    if(flag)frozen=t;else offset+=t-frozen;
    paused=flag;
  }
  function clear(){
    cancel(null,false,'已清场');cool.clear();paused=false;offset=0;readyAt=0;
  }
  function switchSession(nextRoom,nextSession){
    const r=word(nextRoom,80),s=word(nextSession,80);
    if(r===room&&s===session)return false;
    clear();seen.clear();totals.clear();Object.assign(stats,blank());generation++;
    room=r;session=s;return true;
  }
  function accept(s,input,t,route=()=>null,debug=null,blocked='',observe=()=>false){
    const row=record(t);row.scene=s.id;
    const reject=reason=>{row.status=reason;stats.ignored++;return 0};
    let e;
    try{e=normalize(input)}catch(err){return reject(err.message)}
    row.input=e;
    if(e.room!==room||e.session!==session)return reject('其他房间或已结束场次');
    const id=key(e.platform,e.source,e.room,e.session,e.type,e.msgId);
    if(seen.has(id)){stats.duplicates++;return reject('重复消息')}
    if(seen.size>=100000)return reject('消息容量已满，请导出并换场');
    if(e.mode==='unknown')return reject('数量口径待核');
    const combo=e.combo&&key(e.source,e.userId,e.giftName,e.combo);
    const prior=totals.get(combo);
    if(prior&&prior.mode!==e.mode)return reject('连击口径冲突');
    seen.add(id);
    const before=prior?.n||0,n=e.giftCount??e.count??1;
    const total=e.mode==='cumulative'?Math.max(n,before):before+n;
    if(combo)totals.set(combo,{mode:e.mode,n:total});
    if(total===before)return reject('累计重复或回退');
    const added=total-before;
    row.added=added;row.total=total;
    if(!debug&&e.type==='gift')stats.gifts+=added;
    if(!debug&&e.type==='like')stats.likes+=added;
    if(blocked)return reject(blocked);
    const event={...e,before,total,added,msgId:String(row.id),giftCount:added};
    const observed=!debug&&observe(event);
    const targeted=!debug&&(s.flows||[]).some(f=>trigger(f,event)&&f.actions.some(a=>a.type==='game'));
    const handled=debug||targeted?null:route(event);
    row.routed=handled;
    const matched=debug?[debug]:(s.flows||[]).filter(f=>trigger(f,event));
    // Explicit triggers own their matching inputs even on a failed condition, to avoid a fallback bypass.
    if(!matched.length&&handled===null&&['gift','chat'].includes(e.type)){
      const r=s.rules.find(r=>r.enabled&&(e.type==='gift'?e.giftName===r.name:e.content===r.chat));
      if(r)matched.push({...newFlow('base:'+r.id,r.id),name:r.name,type:e.type,cooldown:e.type==='chat'?3000:0,
        actions:[{type:'throw',ref:r.id,count:0}],base:true});
    }
    let accepted=!!handled;
    for(const f of matched){
      const result={name:f.name,state:'等待',steps:[],fired:0};row.results.push(result);
      const who=f.scope==='all'?'*':e.userId||'anonymous';
      const bucket=key(e.source,s.id,f.id,who);
      let reason=debug?'':filter(f,event);
      if(!reason&&!debug&&t-(cool.get(bucket)??-Infinity)<f.cooldown){stats.cooling++;reason='冷却中'}
      if(!reason&&jobs.length>=128){stats.overflow++;reason='动画队列已满，已保留计数'}
      const actions=f.actions.map(a=>a.ref?{...a,rule:{...s.rules.find(r=>r.id===a.ref)}}:{...a});
      if(!reason&&actions.some(a=>a.ref&&!a.rule.enabled))reason='引用的绑定已停用';
      if(reason){result.state=reason;continue}
      if(f.cooldown&&!debug)cool.set(bucket,t);
      if(cool.size>20000)cool.delete(cool.keys().next().value);
      const j={id:++serial,scene:s.id,fid:f.id,base:f.base,debug:!!debug,priority:f.priority,immediate:f.immediate,
        actions,event,result,started:false,due:time(t),expires:time(t)+30000,index:0,left:0,repeat:f.repeat,gap:f.gap,loop:1};
      jobs.push(j);accepted=true;
    }
    jobs.sort((a,b)=>b.priority-a.priority||a.id-b.id);
    if(observed&&!accepted){row.status='组件已接收';stats.accepted+=added;return added}
    if(!accepted)return reject(row.results[0]?.state||(handled===0?'玩法未开始、口令无效或冷却中':'未匹配规则'));
    stats.accepted+=added;row.status=handled?'玩法已接收':debug?'单条调试':'已接收';
    return added;
  }
  function tick(s,t,fx){
    if(typeof fx==='function')fx={throw:fx,text(){},sound(){},game(){return '没有玩法绑定'}};
    if(paused)return;
    const now=time(t);
    for(const j of [...jobs]){
      if(j.scene!==s.id||(!j.base&&!j.debug&&!s.flows?.some(f=>f.id===j.fid&&f.enabled))||
        j.actions.some(a=>a.ref&&!s.rules.some(r=>r.id===a.ref&&r.enabled)))finish(j,'规则已停用');
      else if(now>j.expires)finish(j,j.started?'执行过期':'等待过期');
    }
    const serialJob=jobs.find(j=>j.started&&!j.immediate)??jobs.find(j=>!j.immediate);
    let budget=24;
    for(const j of [...jobs]){
      if(!jobs.includes(j)||(!j.immediate&&j!==serialJob)||j.due>now||budget<=0)continue;
      if(j.ending){finish(j,'已完成');continue}
      if(!j.started){j.started=true;j.expires=now+150000;j.result.state='执行中'}
      while(jobs.includes(j)&&now>=j.due&&budget-->0){
        const a=j.actions[j.index],result=j.result;
        result.step=j.index+1;result.loop=j.loop;
        const label=actionNames[a.type];
        if(a.type==='throw'){
          if(!j.left){
            const amount=a.count||j.event.added;
            j.left=a.count||Math.min(6,amount);
            if(amount>j.left){
              stats.merged+=amount-j.left;
              result.steps.push('合并 '+amount+' 件为 '+j.left+' 发');
              fx.text(j.event.nick+' · '+(j.event.giftName||triggers[j.event.type])+' ×'+amount,3600,'amount');
            }
          }
          if(now<readyAt||!fx.throw(a.rule))break;
          result.fired++;stats.launched++;readyAt=now+a.rule.gap;
          if(--j.left){j.due=readyAt;break}
        }else if(a.type==='text')fx.text(expand(a.text,j.event),a.ms);
        else if(a.type==='sound')fx.sound(a.rule);
        else if(a.type==='game'){
          const reason=fx.game(a.command,a.amount||j.event.added,j.event);
          if(reason){result.steps.push(reason);finish(j,reason);break}
        }
        else if(a.type==='wait')j.due=now+a.ms;
        else if(a.type==='clear')cancel(null,true,'被动作清除');
        result.steps.push(label+(a.type==='wait'?' '+a.ms+' ms':''));
        if(++j.index===j.actions.length){
          if(j.loop>=j.repeat){
            if(j.due>now){j.ending=true;break}
            finish(j,'已完成');break;
          }
          j.index=0;j.loop++;j.due=Math.max(now,j.due)+j.gap;
        }
      }
    }
  }
  return {accept,tick,stats,history,pause,cancel,clear,switchSession,
    get generation(){return generation},get waiting(){return jobs.length},get paused(){return paused},get room(){return room},get session(){return session},
    get tasks(){return jobs.map(j=>({id:j.id,name:j.result.name,started:j.started,priority:j.priority,step:j.index+1,repeat:j.loop,viewer:j.event.nick}))},
    get last(){return history.at(-1)}};
}
// Stable pseudonyms only within this file. Free-form chat and gift names are retained for matching.
export function replayFile(history){
  const map=new Map();
  const alias=(scope,value)=>{
    if(!value)return '';
    const id=key(scope,value);if(!map.has(id))map.set(id,scope+(map.size+1));return map.get(id);
  };
  const events=[];
  for(const {input:e,at,generation} of history){
    if(!e||e.source==='debug'||e.source==='replay')continue;
    events.push({at,generation,type:e.type,platform:'douyin',source:'replay',nick:alias('观众',e.userId||e.nick),
      userId:alias('用户',e.userId),msgId:alias('消息',key(e.source,e.type,e.msgId)),roles:e.roles,level:e.level,
      giftName:e.giftName,giftCount:e.giftCount,value:e.value,count:e.count,mode:e.mode,combo:alias('连击',e.combo),content:e.content,period:e.period,open:e.open});
  }
  return {format:'xingluo-replay-1',events};
}
export function readReplay(file){
  ok(file?.format==='xingluo-replay-1'&&Array.isArray(file.events)&&file.events.length>0&&file.events.length<=100000,'请选择 1–100000 条星落回放记录');
  return file.events.map(x=>normalize({...x,source:'replay',room:'local',session:'1'}));
}
