import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine,newFlow,readReplay,replayFile,validateFlows} from './engine.mjs';
import {initial,validate} from './project.mjs';
import {rounds} from './games.mjs';
const gift=(id,n=1,more={})=>({platform:'douyin',type:'gift',userId:'a',giftName:'流星之约',giftCount:n,msgId:String(id),...more});
const chat=(id,userId='a')=>gift(id,1,{type:'chat',content:'鸡蛋',userId});
function setup(){
 const s=initial().scenes[0],q=createEngine(),out=[];
 const fx={throw:r=>!!out.push(r.kind),text:t=>out.push(t),sound:r=>out.push('音'+r.id)};
 const send=(e,t=0)=>q.accept(s,e,t),tick=t=>q.tick(s,t,fx);
 const flow=(extra={})=>{const f={...newFlow('test'+s.flows.length,'egg'),name:'事件'+s.flows.length,type:'gift',...extra};s.flows.push(f);return f};
 return {s,q,out,fx,send,tick,flow};
}
test('66 件完整入账，动画合并 6 发，画面明确 ×66',()=>{
 const {q,send,tick,out}=setup();assert.equal(send(gift(1,66)),66);
 for(let t=0;t<12000;t+=20)tick(t);
 assert.equal(q.stats.gifts,66);assert.equal(q.stats.merged,60);assert.equal(q.stats.launched,6);
 assert.match(out[0],/×66/);assert.equal(q.last.results[0].state,'已完成');
});
test('间隔 2 秒的 24 件不再漏记，明确 24 发的动作可跨越 30 秒',()=>{
 const {s,send,q,tick,flow}=setup();s.rules[0].gap=2000;flow({actions:[{type:'throw',ref:'egg',count:24}]});
 send(gift(1,24));for(let t=0;t<=50000;t+=100)tick(t);
 assert.equal(q.stats.launched,24);assert.equal(q.stats.gifts,24);assert.equal(q.stats.expired,0);
});
test('单笔、增量、累计及重投同号分别计数。旧值、冲突、未知口径不触发',()=>{
 for(const mode of ['single','delta','cumulative','unknown']){
  const {q,send}=setup();
  for(const n of [1,2,3,3])send(gift(n,n,{mode,combo:'A'}));
  assert.equal(q.stats.gifts,mode==='unknown'?0:mode==='cumulative'?3:6);
  if(mode==='cumulative'){
   assert.equal(send(gift('old',1,{mode,combo:'A'})),0);
   assert.equal(send(gift('new',5,{mode:'delta',combo:'A'})),0);
   assert.equal(send(gift('b',3,{mode,combo:'A',userId:'b'})),3);
  }
 }
});
test('不同观众同口令互不影响，窗口内同一人冷却。可选全局冷却',()=>{
 const {q,send,flow}=setup();assert.equal(send(chat(1)),1);assert.equal(send(chat(2,'b'),100),1);
 assert.equal(send(chat(3),1000),0);assert.equal(send(chat(4),3000),1);
 flow({type:'chat',cooldown:500,scope:'all'});assert.equal(send(chat(5),3001),1);assert.equal(send(chat(6,'b'),3200),0);
 assert.equal(q.stats.cooling,2);
});
test('清队列保留去重。跨平台拒绝。切场隔离和换场重用编号',()=>{
 const {q,send}=setup();send(gift(1));q.clear();assert.equal(send(gift(1)),0);
 assert.equal(send(gift(1,4,{platform:'other'})),0);q.switchSession('r','2');
 assert.equal(send(gift(2)),0);assert.equal(send(gift(1,3,{room:'r',session:'2'})),3);
 assert.equal(send(gift(1,3,{room:'r',session:'2',source:'sdk',mode:'single'})),3);
 assert.equal(q.stats.gifts,6);
});
test('跨档、指定用户、身份、等级必须同时满足，条件落空无默认投掷',()=>{
 const {flow,send,q}=setup();flow({users:['a'],roles:['guard','star'],level:'min',fans:8,qty:'cross',tiers:[10,66]});
 const ev=(n,more)=>gift(n,n,{mode:'cumulative',combo:'1',level:8,roles:['star'],...more});
 assert.equal(send(ev(9)),0);assert.equal(send(ev(11)),2);assert.equal(send(ev(12)),0);
 assert.equal(send(ev(66,{roles:['member']})),0);assert.equal(send(ev(72,{level:6})),0);
 assert.equal(send(ev(99,{userId:'b'})),0);assert.equal(q.waiting,1);
});
test('六类事件和热键，指定开通周期，弹幕包含，日志区分失败原因',()=>{
 const {flow,send,q}=setup();
 for(const type of ['chat','gift','enter','like','follow','open','hotkey']){
   flow({type,value:type==='chat'?'星':type==='hotkey'?'F8':'',match:'contains',period:type==='open'?'month':''});
   assert.ok(send(gift(type,1,{type,content:type==='hotkey'?'F8':'小星星',open:'member',period:'month',count:5})));
 }
 assert.equal(send(gift('other',1,{type:'open',open:'member',period:'year'})),0);
 assert.equal(q.last.status,'周期不符');assert.equal(q.stats.likes,5);assert.equal(q.waiting,7);
});
test('同名多规则按优先级稳定排序，延时、循环、立即通道和取消',()=>{
 const {flow,send,tick,q,out}=setup();
 const text=t=>({type:'text',text:t,ms:500});
 flow({actions:[text('low')],priority:1});flow({actions:[text('{数量}'),{type:'wait',ms:500},{type:'sound',ref:'egg'}],priority:9,repeat:2,gap:50});
 flow({actions:[text('fast')],immediate:true});send(gift(1,3));tick(0);assert.deepEqual(out,['3','fast']);
 tick(499);tick(500);tick(550);assert.deepEqual(out,['3','fast','音egg','3']);
 q.cancel(q.tasks[0].id);tick(600);tick(2000);assert.equal(out.at(-1),'low');assert.equal(q.waiting,0);
});
test('暂停冻结等待，清等待保留当前，清场取消后续声音，末尾等待可结束',()=>{
 const {flow,send,tick,q,out}=setup();
 flow({actions:[{type:'wait',ms:200},{type:'sound',ref:'egg'},{type:'wait',ms:500}]});
 send(gift(1));send(gift(2));tick(0);q.pause(true,100);tick(40000);q.cancel(null,true);q.pause(false,41000);
 tick(41099);assert.deepEqual(out,[]);tick(41100);assert.deepEqual(out,['音egg']);tick(41600);assert.equal(q.waiting,0);
 send(gift(3),42000);tick(42000);q.clear();tick(44000);assert.equal(out.length,1);
});
test('投票使用归一化新增量，重连或重放不二次加票',()=>{
 const {s,q}=setup(),r=rounds();s.games.active='vote';r.start(s.games,0);
 for(const n of [1,2,3,3])q.accept(s,gift(n,n,{mode:'cumulative',combo:'x'}),n,e=>r.route(s,e,n));
 assert.equal(r.current.a,3);assert.equal(q.stats.gifts,3);
});
test('旧版配置可迁移，引用、循环、字段无效时拒绝导入',()=>{
 const p=initial();delete p.scenes[0].flows;assert.deepEqual(validate(p),initial());
 const f=newFlow('ok','egg'),rules=p.scenes[0].rules;assert.deepEqual(validateFlows([f],rules),[f]);
 for(const change of [{actions:[]},{repeat:11},{qty:'exact'},{actions:[{type:'throw',ref:'gone',count:3}]},{actions:[{type:'eval'}]}])assert.throws(()=>validateFlows([{...f,...change}],rules));
});
test('回放文件替换观众、场次和消息标识，可重放原始重复与连击序列',()=>{
 const {send,q}=setup();
 for(const n of [1,2,3,3])send(gift('personal'+n,n,{userId:'personal',nick:'personal',mode:'cumulative',combo:'personal'}));
 const file=replayFile(q.history);assert.ok(!JSON.stringify(file).includes('personal'));
 const next=setup();for(const e of readReplay(file))next.send(e);
 assert.equal(next.q.stats.gifts,3);assert.equal(next.q.stats.duplicates,1);
});
test('突发 10000 笔，限流和过期不改变统计，内存历史有界',()=>{
 const {q,send,tick}=setup();for(let i=0;i<10000;i++)send(gift(i,3),i);
 assert.equal(q.stats.gifts,30000);assert.equal(q.stats.overflow,9872);
 assert.equal(q.history.length,10000);assert.equal(q.waiting,128);tick(45000);assert.equal(q.stats.expired,128);
});

test('事件可以给队伍加票，投票与显式动作只结算一次，星雨限流',()=>{
 const {s,q,fx,flow}=setup(),r=rounds();s.games.active='vote';r.start(s.games,0);
 flow({actions:[{type:'game',command:'voteB',amount:0}]});
 fx.game=(command,n)=>r.command(s.games,command,n,10);
 const e=gift('giftA',66);q.accept(s,e,0,input=>r.route(s,input,0));q.tick(s,1,fx);
 assert.equal(r.current.a,0);assert.equal(r.current.b,66);
 s.games.active='rain';r.start(s.games,2);assert.equal(r.command(s.games,'shower',120,4),'');
 assert.equal(r.burst.count,48);assert.ok(r.command(s.games,'shower',120,100));
});
test('给动作清等待项，保持当前及下一条新消息，金额与昵称按文本替换',()=>{
 const {q,flow,send,tick,out}=setup();flow({actions:[{type:'clear'},{type:'text',text:'{昵称} {价值}',ms:2000}]});
 send(gift(1,3,{nick:'小明',value:20}));send(gift(2));tick(0);assert.equal(q.stats.canceled,1);
 assert.deepEqual(out,['小明 60']);send(gift(3));tick(10);assert.equal(q.stats.completed,2);
});
