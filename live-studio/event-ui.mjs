import {sampleFlows,triggers,roles,periods,actionNames,keys,newFlow,validateFlows,replayFile,readReplay} from './engine.mjs';
const split=v=>v.split(/[,，\s]+/).filter(Boolean);
const optionsOf=a=>Object.fromEntries(a.map(k=>[k,k]));
const target={preview:'工作台预览',program:'OBS 播出'};
const actor={none:'普通观众',...roles};
import {extraCommands} from './arcade.mjs';
export function eventUI({$,el,btn,options,field,toast,download,choose,set,mark,stage,outputStage:pg,scene,rule,project,assets,uid,validate}){
 const box=$('eventBox'),body=$('eventBody'),adv=$('parameters');
 let previous=null,snapshot=null,taking=false,routingTarget='preview',sdkMode='unknown',logTimer,logLane=stage;
 const pending=new Map();
 const err=message=>{if(box.open)set('eventError',message);else toast(message)};
 const run=fn=>async(...args)=>{try{set('eventError','');await fn(...args)}catch(e){err(e.message)}};
 const button=(label,fn,cls='',id='')=>{const b=btn(label,run(fn),cls);if(id)b.id=id;return b};
 function line(node,cls='fxRow'){const d=el('div',undefined,cls);node.append(d);return d}
 function input(node,title,id,value,change,values=null,type='text'){
   const e=el(values?'select':'input');
   if(id)e.id=id;
   if(values)options(e,values,value);
   else{e.type=type;e.value=value;if(type==='number')e.min=0}
   if(change)e.oninput=()=>change(type==='number'?+e.value:e.value);
   field(node,title,e);return e;
 }
 const check=(node,title,value,fn,id)=>{
   const c=el('input');c.type='checkbox';c.checked=value;if(id)c.id=id;
   c.onchange=()=>fn(c.checked);field(node,title,c).parentElement.className='inline';return c;
 };
 function open(title){
   set('eventTitle',title);set('eventError','');body.replaceChildren();box.showModal();
 }
 $('eventClose').onclick=()=>box.close();box.onclose=()=>clearInterval(logTimer);
 const num=(node,name,id,val,change)=>input(node,name,id,val,change,null,'number');
 const value=id=>$(id).value;
 options($('type'),triggers,'gift');
 input(adv,'观众 ID','simId','1001');input(adv,'昵称','simName','小满');
 num(adv,'粉丝等级','simLevel',3);input(adv,'身份','simRole','none',null,actor);
 input(adv,'数量口径','simMode','single',null,{single:'单笔',delta:'连击增量',cumulative:'连击累计',unknown:'待核'});
 num(adv,'单件价值（可留空）','simValue','');input(adv,'连击编号','simCombo','combo-1');input(adv,'开通类型','simOpen','member',null,roles);
 input(adv,'会员周期','simPeriod','month',null,{'':'不限',...periods});
 input(adv,'消息编号（留空自动）','simMsg','');num(adv,'延迟 / 毫秒','simDelay',0);
 input(adv,'本机头像 · 素材库','simAvatar','',null,{'':'默认'});
 const tips=line(adv,'fxRow spanAll');
 tips.append(button('随机试发',()=>{
   const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
   const r=pick(scene().rules),t=pick(['gift','chat','like','open','enter','follow']);
   $('type').value=t;update();$('message').value=t==='chat'?r.chat:t==='gift'?r.name:triggers[t];
   $('qty').value=String(1+Math.floor(Math.random()*10));$('simMsg').value='';$('simMode').value='single';
   return send(stage);
 }));
 tips.append(button('换一位观众',()=>{$('simId').value=String(1000+Math.floor(Math.random()*9000));$('simName').value='观众 '+value('simId')}),
  button('新连击',()=>{$('simCombo').value=uid().slice(0,8);$('simMsg').value=''}),button('取消定时',()=>clearPending()),el('small','跨笔连击请保持观众和连击编号一致。'));
 function update(){
   if(!rule())return;
   options($('simAvatar'),{'':'默认',...Object.fromEntries(assets().filter(a=>a.format!=='wav').map(a=>[a.id,a.name]))},value('simAvatar'));
   const t=value('type');$('qty').disabled=!['gift','like'].includes(t);
   $('message').disabled=!['gift','chat','hotkey'].includes(t);
   $('message').value=t==='gift'?rule().name:t==='chat'?rule().chat:t==='hotkey'?'F8':t==='open'?roles[value('simOpen')]:triggers[t];
   for(const id of ['simMode','simCombo','simOpen','simPeriod','simValue'])$(id).parentElement.hidden=t!==(id==='simMode'||id==='simCombo'||id==='simValue'?'gift':'open');
   set('flowCount',scene().flows.length);
 }
 $('type').onchange=()=>{update();if(value('type')==='open')adv.hidden=false};
 $('simOpen').onchange=update;
 $('moreSim').onclick=()=>{adv.hidden=!adv.hidden;$('moreSim').classList.toggle('active',!adv.hidden)};
 function clearPending(lane){
   for(const [id,tgt] of pending)if(!lane||tgt===lane){clearTimeout(id);pending.delete(id)}
 }
 function sample(){
   const t=value('type'),name=value('message').trim();
   return {source:'local',platform:'douyin',type:t,msgId:value('simMsg').trim()||uid(),content:t==='hotkey'?name.toUpperCase():name,
     giftName:name,giftCount:+value('qty'),count:+value('qty'),level:+value('simLevel'),userId:value('simId'),nick:value('simName'),avatar:value('simAvatar'),
     roles:value('simRole')==='none'?[]:[value('simRole')],open:value('simOpen'),period:value('simPeriod'),
     value:value('simValue')===''?null:+value('simValue'),mode:value('simMode'),combo:value('simCombo')};
 }
 async function send(lane){
   if(lane===pg&&!pg.info().sync)throw Error('播出未开启');
   if(lane===stage){
     stage.unlock();const a=stage.info();
     if(a.demo||a.duration&&a.duration-a.t<2)await stage.change(scene(),rule());
   }
   const e=sample(),delay=+value('simDelay'),current=lane.current;
   if(!Number.isInteger(delay)||delay<0||delay>60000||pending.size>=64)throw Error('延时限 0–60000 毫秒，最多 64 条');
   const dispatch=()=>{
     if(current!==lane.current||lane===pg&&!pg.info().sync)return;
     const n=lane.accept(e,true);
     const note=(lane===pg?'播出':'预览')+' · '+(n?'已接收 '+n:lane.queue.last?.status||'未触发');
     set('event',note);if(!n||lane===pg)toast(note);refresh();
   };
   if(!delay)return dispatch();
   const id=setTimeout(()=>{pending.delete(id);dispatch()},delay);pending.set(id,lane);toast('已定时发送');
 }
 $('send').onclick=run(()=>send(stage));$('sendLive').onclick=run(()=>send(pg));
 $('clear').addEventListener('click',()=>clearPending(stage));
 function refresh(){
   const q=stage.queue,a=q.stats;
   set('summary','收件 '+a.received+' · 礼物 '+a.gifts+' · 去重 '+a.duplicates);
   set('pauseJobs',q.paused?'继续队列':'暂停队列');
 }
 function pause(lane){const q=lane.queue;q.pause(!q.paused,performance.now());refresh()}
 $('pauseJobs').onclick=()=>pause(stage);
 function programState(a){
   $('programBar').hidden=$('sendLive').hidden=!a.sync;
   $('sync').checked=a.sync;$('obs').classList.toggle('on',a.sync);
   if(!a.sync){clearPending(pg);if(!taking){snapshot=previous=null;routingTarget='preview'}return}
   set('programTitle',(a.link?.waiting?'等待重连 · ':'播出中 · ')+(pg.current?.name||''));
   set('programStats','收件 '+a.events.received+' · 礼物 '+a.events.gifts+' · 命中 '+a.score.hits+' · 排队 '+a.queue+(pg.queue.paused?' · 暂停':''));
   $('rollback').disabled=!previous;
 }
 async function take(undo=false){
   if(taking)throw Error('正在应用');
   const selected=undo?null:validate(project()).scenes.find(x=>x.id===scene().id);
   const next=undo?previous:selected;
   if(!next)throw Error('没有可恢复的版本');
   taking=true;
   try{
     await pg.publish(structuredClone(next));
     clearPending(pg);previous=snapshot;snapshot=next;programState(pg.info());
     toast(undo?'已回滚播出配置':'已应用 · 试发只在预览中显示');
   }finally{taking=false}
 }
 $('take').onclick=run(()=>take());$('rollback').onclick=run(()=>take(true));
 $('programStop').onclick=()=>pg.disconnect();$('programReset').onclick=()=>{clearPending(pg);pg.clear()};
 function routing(node){
   input(node,'聚光岛模拟器和热键发送至','routeLane',routingTarget,null,target);
   input(node,'聚光岛模拟礼物数量','sdkMode',sdkMode,null,{unknown:'口径待核 · 只记录',single:'按单笔数量'});
 }
 function applyRouting(){
   if($('routeLane'))routingTarget=value('routeLane');
   if($('sdkMode'))sdkMode=value('sdkMode');
 }
 function external(e){
   const lane=routingTarget==='program'&&pg.info().sync?pg:stage;
   if(!['gift','chat','enter','like'].includes(e?.type))return;
   lane.accept({type:e.type,platform:e.platform,source:'sdk',mode:sdkMode,msgId:e.msgId,userId:e.userId,
     nick:e.nickname||'观众',content:e.content,giftName:e.giftName,giftCount:e.giftCount,count:e.likeCount});
 }
 document.addEventListener('keydown',e=>{
   if(e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]')||
     e.target.closest('input,select,textarea,[contenteditable="true"]'))return;
   const lane=routingTarget==='program'&&pg.info().sync?pg:stage,k=e.key.toUpperCase();
   if(!lane.current?.flows.some(f=>f.enabled&&f.type==='hotkey'&&f.value===k))return;
   e.preventDefault();if(lane===stage)stage.unlock();
   lane.accept({type:'hotkey',source:'key',platform:'douyin',content:k,msgId:uid(),userId:'host',nick:'主播'},true);
 });
 function edit(){
   const s=scene(),items=structuredClone(s.flows);
   open('事件库 · '+s.name);
   const grid=line(body,'fxGrid'),side=line(grid,'fxSide'),panel=line(grid,'fxPanel');
   let f=items[0],search='',sourceFilter='';const refs=Object.fromEntries(s.rules.map(a=>[a.id,a.name]));
   const tools=line(side);tools.append(button('＋ 新建事件',()=>add(), 'primary','newFlow'),button('六条示例',examples,'','flowExamples'));
   const searchField=input(side,'查找事件','findFlow','',v=>{search=v;list()});searchField.placeholder='事件名或口令';
   input(side,'触发方式','filterFlow','',v=>{sourceFilter=v;list()},{'':'全部类型',...triggers});
   const rows=line(side,'fxList');let restore;
   const wipe=button('清空事件',()=>{
     if(restore){items.splice(0,items.length,...restore);restore=null;wipe.textContent='清空事件'}
     else{restore=items.splice(0);wipe.textContent='恢复清空前的事件'}
     f=items[0];render();
   },'light');side.append(wipe,el('small','抖音 · 本地模拟与聚光岛测试'));
   function list(){
     const matches=items.filter(x=>(!sourceFilter||x.type===sourceFilter)&&(x.name+' '+x.value).includes(search));
     rows.replaceChildren(...matches.map(x=>{
       const b=button('',()=>{f=x;render()},x===f?'selected':'');b.dataset.flow=x.id;
       b.append(el('b',x.name||'未命名'),el('small',(x.enabled?triggers[x.type]:'已停用')+' · 优先级 '+x.priority+' · '+x.actions.length+' 步'));return b;
     }));
     if(!matches.length)rows.append(el('p',items.length?'没有匹配的事件':'礼物绑定已生效。新建事件可组合多个动作。'));
   }
   function unique(name){
     let str=name,i=1;while(items.some(x=>x.name===str))str=name.slice(0,20)+' '+(++i);return str;
   }
   function add(seed){
     if(items.length>=40)throw Error('事件数量已达上限');
     f=seed?{...structuredClone(seed),id:uid()}:newFlow(uid(),rule().id);f.name=unique(f.name);
     items.push(f);sourceFilter=search=searchField.value=$('filterFlow').value='';render();
   }
   function examples(){
     if(items.length>34)throw Error('需要 6 个空位');
     for(const seed of sampleFlows(s.rules,uid).slice(0,6))add(seed);
   }
   function action(type){
     if(type==='wait')return {type,ms:500};
     if(type==='game')return {type,command:'voteA',amount:1};
     if(type==='text')return {type,text:'{昵称} · {类型} ×{数量}',ms:2600};
     if(type==='clear')return {type};
     return type==='sound'?{type,ref:rule().id}:{type,ref:rule().id,count:0};
   }
   function render(){
     list();panel.replaceChildren();rows.querySelector('.selected')?.scrollIntoView({block:'nearest'});
     if(!f){
       panel.append(el('h2','把一条互动变成一组动作'),el('p','选择礼物、弹幕、点赞、关注、入场、开通或本地热键。已有投掷绑定可以直接沿用。'),
         el('p','点击「示例」可一次载入六条规则。选择「新建事件」从关注致谢开始。'));
       return;
     }
     const top=line(panel);
     input(top,'事件名称','flowName',f.name,v=>{f.name=v;list()}).maxLength=28;
     check(top,'启用',f.enabled,v=>{f.enabled=v;list()},'flowEnabled');
     top.append(button('复制',()=>add(f)),button('删除',()=>{items.splice(items.indexOf(f),1);f=items[0];render()},'danger','deleteFlow'));
     const choose=(p,label,k,values,redraw=false)=>input(p,label,'flow-'+k,f[k],v=>{f[k]=v;if(redraw)render()},values);
     const n=(p,label,k)=>num(p,label,'flow-'+k,f[k],v=>{f[k]=v;list()});
     const when=line(panel,'fxFields');
     input(when,'触发方式','flow-type',f.type,v=>{
       Object.assign(f,{type:v,value:v==='hotkey'?'F8':'',period:'',qty:'any',tiers:[]});render();
     },triggers);
     if(f.type==='gift'||f.type==='chat'){
       input(when,f.type==='gift'?'礼物全名':'弹幕内容','flow-value',f.value,v=>{f.value=v;list()}).placeholder='留空匹配全部';
       if(f.type==='chat')choose(when,'匹配','match',{exact:'全词',contains:'包含'});
     }
     if(f.type==='hotkey')choose(when,'工作台内按键','value',optionsOf(keys));
     if(f.type==='open'){choose(when,'开通类型','value',{'':'全部',...roles});choose(when,'周期','period',{'':'不限',...periods})}
     if(['like','gift'].includes(f.type)){
       choose(when,'数量判断','qty',{any:'不限',exact:'等于档位',cross:'首次跨档',min:'至少'},true);
       if(f.qty!=='any')input(when,'档位 · 逗号分隔','flow-tiers',f.tiers.join(','),v=>f.tiers=split(v).map(Number)).placeholder='10,66,188';
     }
     n(when,'优先级 0–99','priority');n(when,'冷却 / 毫秒','cooldown');choose(when,'冷却范围','scope',{user:'按观众',all:'全局'});
     const details=el('details');details.append(el('summary','观众 ID、粉丝等级与身份'));panel.append(details);
     details.open=!!(f.users.length||f.roles.length||f.level!=='any');
     const people=line(details,'fxFields');
     input(people,'指定 ID · 逗号分隔','flow-users',f.users.join(','),v=>f.users=split(v)).placeholder='留空不限';
     choose(people,'粉丝团等级','level',{any:'不限',min:'大于等于',eq:'等于',max:'小于等于'});n(people,'等级值','fans');
     const checks=line(details);
     for(const [k,label] of Object.entries(roles))check(checks,label,f.roles.includes(k),on=>f.roles=on?[...f.roles,k]:f.roles.filter(x=>x!==k));
     checks.append(el('small','身份任选其一，空选不限'));
     const head=line(panel);head.append(el('h3','动作顺序'),el('span','','grow'));
     check(head,'立即执行（并行）',f.immediate,v=>f.immediate=v,'flow-immediate');
     const actions=line(panel,'fxSteps');
     function move(i,j){if(j<0||j>=f.actions.length)return;f.actions.splice(j,0,...f.actions.splice(i,1));render()}
     let drag;
     f.actions.forEach((a,i)=>{
       const row=line(actions,'fxStep');const handle=el('b',String(i+1).padStart(2,'0'));
       handle.draggable=true;handle.title='拖动调整顺序';handle.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i))};
       row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();if(drag!=null)move(drag,i);drag=null};
       row.append(handle,el('strong',actionNames[a.type]));
       if(a.type==='wait')num(row,'等待 / 毫秒','',a.ms,v=>a.ms=v);
       if(a.type==='text'){input(row,'显示内容','',a.text,v=>a.text=v).maxLength=96;num(row,'显示 / 毫秒','',a.ms,v=>a.ms=v)}
       if(a.type==='game'){
         input(row,'目标（需已开局）','',a.command,v=>a.command=v,{voteA:'对决 · 给 A 加票',voteB:'对决 · 给 B 加票',shower:'星雨 · 触发',...extraCommands});
         num(row,'数量 · 0 随消息','',a.amount,v=>a.amount=v);
       }
       if(a.ref)input(row,a.type==='sound'?'使用绑定音效':'投掷绑定','',a.ref,v=>a.ref=v,refs);
       if(a.type==='throw')num(row,'发数 · 0 随数量','',a.count,v=>a.count=v);
       const block=line(row);
       for(const [label,fn,alt] of [['↑',()=>move(i,i-1),'上移'],['↓',()=>move(i,i+1),'下移'],['⧉',()=>{if(f.actions.length>=16)throw Error('最多 16 步');f.actions.splice(i,0,{...a});render()},'复制动作'],['×',()=>{f.actions.splice(i,1);render()},'删除动作']]){
         const b=button(label,fn,'light');b.title=alt;b.setAttribute('aria-label',alt);block.append(b);
       }
     });
     const picks=line(panel);
     for(const [k,label] of Object.entries(actionNames))picks.append(button('＋ '+label,()=>{
       if(f.actions.length>=16)throw Error('最多 16 步');f.actions.push(action(k));render();
     },'','add-'+k));
     const loops=line(panel,'fxFields');n(loops,'循环 1–10 次','repeat');n(loops,'循环间隔 / 毫秒','gap');
     panel.append(el('p','变量可用 {昵称}、{类型}、{弹幕}、{礼物}、{数量}、{价值}、{累计}。按数量投掷最多显示 6 发。优先级高的先开始，已开始的任务不会被抢占。'),
       el('p','匹配到事件后，由事件接管默认投掷，即使条件未满足也不再补投。显式玩法动作接管同一条消息的自动计票或星雨，避免双算。'));
   }
   const foot=line(body,'fxFoot');
   const hint=el('small','更改只写入预览，保存项目后保留');foot.append(hint,el('span','','grow'));
   foot.append(button('单条试跑',()=>{
     if(!f)throw Error('请先选择事件');
     const [test]=validateFlows([f],s.rules);stage.unlock();
     const e={...sample(),source:'debug',type:test.type,msgId:uid(),mode:'single',giftName:test.value||rule().name,content:test.value||rule().chat};
     if(!stage.accept(e,true,test))throw Error(stage.queue.last?.status||'未开始');
     box.close();toast('已跳过条件，在预览试跑');
   },'','tryFlow'),button('应用到预览',()=>{
      s.flows=validateFlows(items,s.rules);mark();update();box.close();toast('已更新当前场景事件');
   },'primary','saveFlows'));
   render();
 }
 $('flows').onclick=run(edit);
 function logs(){
   open('消息与队列');logLane=stage;
   const toolbar=line(body);toolbar.classList.add('fxTools');
   const sel=el('select');options(sel,pg.info().sync?target:{preview:target.preview},'preview');sel.id='historyLane';
   const kind=el('select');options(kind,{'':'全部类型',...triggers},'');kind.id='historyType';
   const search=el('input');search.placeholder='查找昵称、ID 或结果';search.id='historySearch';
   let page=0,digest='',showTime=true,showLevel=true,showAvatar=true,indexKey='',filtered=[];
   sel.onchange=()=>{logLane=sel.value==='program'?pg:stage;page=0;draw()};
   kind.onchange=search.oninput=()=>{page=0;draw()};
   const controls=line(body);
   const pauseBtn=button('',()=>{pause(logLane);draw()},'','pauseLane');
   controls.append(pauseBtn,button('清等待',()=>{clearPending(logLane);logLane.queue.cancel(null,true);draw()},'','clearWaiting'),
     button('取消全部任务',()=>{clearPending(logLane);logLane.queue.cancel();draw()},'danger','cancelAll'),
     button('新场次',()=>{clearPending(logLane);logLane.session('local',uid());page=0;draw()},'','newSession'));
   const flags=line(body);
   check(flags,'显示头像',showAvatar,on=>{showAvatar=on;digest='';draw()});
   check(flags,'显示时间',showTime,on=>{showTime=on;digest='';draw()});
   check(flags,'显示粉丝等级',showLevel,on=>{showLevel=on;digest='';draw()});
   flags.append(button('清除历史',()=>{
     const h=logLane.queue.history;h.length=0;draw();set('eventError','已清除消息历史，场次统计、去重和队列保留');
   },'light','clearHistory'),button('导出执行日志',()=>{
     const q=logLane.queue;
     download('星落执行日志.json',{stats:q.stats,history:q.history.map(({input,...r})=>({...r,type:input?.type,source:input?.source}))});
   },'light','exportLog'));
   const stat=el('p');controls.append(stat);
   toolbar.append(sel,kind,search);
   const tasks=line(body,'fxTasks'),table=line(body,'fxTable');
   const footer=line(body,'fxFoot'),pageText=el('small');
   footer.append(button('上一页',()=>{page=Math.max(0,page-1);draw()}),pageText,button('下一页',()=>{page++;draw()}),el('span','','grow'),
    button('导出回放',()=>{
      const q=logLane.queue;
      const file=replayFile(q.history.filter(r=>r.generation===q.generation&&r.input?.room===q.room&&r.input?.session===q.session));
      if(!file.events.length)throw Error('本场暂无可导出的互动');
      download('星落互动回放.json',file);
    },'','saveReplay'),
    button('载入到预览',()=>choose('.json',run(async file=>{
      if(file.size>64000000)throw Error('回放文件过大');
      const list=readReplay(JSON.parse(await file.text()));
      if(stage.info().demo||!stage.info().ready)throw Error('请先退出演示或等待预览就绪');
      clearPending(stage);stage.session('local',uid());stage.unlock();await stage.play();
      const s=stage.current,session=stage.queue.session;
      logLane=stage;sel.value='preview';page=0;kind.value=search.value='';
      let index=0;
      for(const e of list){
        if(index++%500===499)await new Promise(resolve=>setTimeout(resolve,0));
        if(s!==stage.current||session!==stage.queue.session)break;
        stage.accept({...e,session},true);
      }
      draw();toast('已在新预览场次按原顺序快速回放');
    })),'primary','loadReplay'));
   body.append(el('p','两个画面分别记录，最多保留 10 万条。可导出当前场次的互动输入。观众和消息标识会替换，弹幕正文和礼物名称保留。回放仅按顺序快速注入预览，冷却和指定 ID 的结果可能变化。'));
   function draw(){
     const q=logLane.queue,a=q.stats;
     pauseBtn.textContent=q.paused?'继续队列':'暂停队列';
     stat.textContent='收件 '+a.received+' · 礼物 '+a.gifts+' · 点赞 '+a.likes+' · 去重 '+a.duplicates+' · 合并 '+a.merged+' · 过期 '+a.expired+' · 限流 '+a.overflow;
     const filterKey=JSON.stringify([sel.value,kind.value,search.value,q.history.length,q.last?.id,a.completed,a.canceled,a.expired]);
     if(filterKey!==indexKey){
       const term=search.value.trim().toLowerCase();
       filtered=q.history.filter(h=>(!kind.value||h.input?.type===kind.value)&&(!term||
         [h.input?.nick,h.input?.userId,h.input?.content,h.input?.giftName,h.input?.msgId,h.status,...h.results.map(r=>r.name+' '+r.state)].some(x=>x?.toLowerCase().includes(term)))).reverse();
       indexKey=filterKey;
     }
     const list=filtered;
     page=Math.max(0,Math.min(page,Math.ceil(list.length/30)-1));pageText.textContent=(page+1)+' / '+Math.max(1,Math.ceil(list.length/30))+' 页 · '+list.length+' 条';
     const slice=list.slice(page*30,page*30+30),items=q.tasks;
     const next=JSON.stringify([sel.value,items,slice]);if(next===digest)return;digest=next;
     tasks.replaceChildren(...items.map(j=>{
       const b=button((j.started?'执行':'等待')+' · '+j.name+' · P'+j.priority+' ×',()=>{q.cancel(j.id);draw()});
       b.title='取消 '+j.viewer+' 的任务';return b;
     }));
     table.replaceChildren();
     if(!slice.length)table.append(el('p','还没有对应消息。关闭窗口，在「模拟互动」里试发。'));
     for(const h of slice){
       const i=h.input,details=el('details'),row=el('summary');
       const text=i&&(i.giftName||i.content||roles[i.open]||triggers[i.type]);
       row.append(el('small',showTime?new Date(h.time).toLocaleTimeString('zh-CN',{hour12:false}):'·'),el('b',triggers[i?.type]||'无效'),el('span',(i?.nick||'—')+(showLevel&&i?.level!=null?'  Lv.'+i.level:'')),
        el('span',text?(text+' '+(i.type==='gift'||i.type==='like'?'×'+(i.giftCount||i.count):'')):'—'),
        el('span',h.added?'新增 '+h.added:'—'),el('strong',h.results.map(r=>r.state).join(' / ')||h.status));
       if(showAvatar&&i?.avatar&&assets().some(a=>a.id===i.avatar)){
         const pic=el('img');pic.src='/assets/'+i.avatar;pic.width=pic.height=24;pic.alt='';row.children[2].prepend(pic);
       }
       details.append(row,el('p','场次 '+(h.generation+1)+' · '+h.status+' · 消息 '+(i?.msgId||'—')+' · 观众 '+(i?.userId||'—')+' · 来源 '+(i?.source||'—')+' · 累计 '+(h.total||0)));
       if(i?.userId)details.append(button('复制观众 ID',async e=>{await navigator.clipboard.writeText(i.userId);e.currentTarget?.blur();set('eventError','已复制观众 ID')},'light'));
       for(const r of h.results)details.append(el('p',r.name+' · '+r.state+' · 投出 '+r.fired+' · '+r.steps.join(' → ')));
       table.append(details);
     }
   }
   draw();logTimer=setInterval(draw,350);
 }
 $('history').onclick=run(logs);
 return {refresh,update,programState,routing,applyRouting,take,external,activated(){clearPending(stage);refresh()},
   inUse(id,uses){return [snapshot,previous].some(x=>x&&uses(x,id))}};
}
