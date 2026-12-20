import {scene,validate,uses} from './project.mjs';
import {modes,titles,advanced} from './arcade.mjs';
import {emblem,tones} from './arcade-art.mjs';
import {layer} from './layers.mjs';
import {defaults as widget} from './widgets.mjs';

function uniqueName(name,names){
 let next=name,n=1;
 while(names.has(next)){const end=' '+(++n);next=name.slice(0,20-end.length)+end}
 names.add(next);return next;
}
function starter(key,id,name){
 const s=scene(id,name);
 Object.assign(s.games,{active:key,roundSeconds:90,teamGoal:15,target:10,hp:24});
 Object.assign(s.layers[0],{x:640,y:600,w:670,h:129});
 s.rules.forEach(r=>{r.gap=390;r.duration=760});
 const add=(kind,x,y,w,h,params,title)=>s.layers.push(layer('widget','show-'+kind,{x,y,w,h,name:title,widget:{...widget(kind),...params}}));
 const theme=({extend:'mint',raid:'rose',fortune:'ink',arena:'sky'})[key];
 add('chat',224,348,364,242,{theme,rows:5,font:19,bg:80},'互动现场');
 add('stats',1057,180,358,97,{theme,font:20},'场内统计');
 add('rank',1057,353,358,208,{theme,font:21,rows:4},'点赞榜');
 return s;
}
const description={
 extend:'送礼或发「加油」，攒够 10 分。每分多 3 秒，最多延长 60 秒。',
 raid:'发「攻击」、点赞或送礼，合力击破 24 点护盾，看看谁的伤害最高。',
 fortune:'发「许愿」，随机抽到星尘、加时、双倍或星雨。只计本局积分。',
 arena:'发 A 或 B 选队，点赞和礼物争积分。先到 15 分或结束时领先的一队赢。'
};
const nicknames=['小满','小北','木棉','夏至'];
const gift=(who,n,i=0)=>[who,'gift',n,i],like=(who,n)=>[who,'like',n],chat=(who,text)=>[who,'chat',text];
function guide(p){
 switch(p.active){
   case 'extend':return '口令「'+p.boost+'」或每件礼物 +1 分，加时 '+p.extra+' 秒，目标 '+p.target+' 分。';
   case 'raid':return '发「'+p.attack+'」攻击 1 点，每件礼物 −'+p.damage+'，每 '+p.likeUnit+' 赞 −1。';
   case 'fortune':return '口令「'+p.drawWord+'」或送礼抽一次，间隔 '+p.drawGap+' 秒。';
   case 'arena':return '发 A 或 B 选队，首次 +1 分。每件礼物 +'+p.teamPower+'，每 '+p.likeUnit+' 赞 +1。';
 }
}
function suggestions(p){
 const l=p.likeUnit;
 return ({
  extend:[['小满 · 加时',chat(0,p.boost)],['小北 · 礼物 ×3',gift(1,3)],['木棉 · 礼物 ×5',gift(2,5,1)]],
  raid:[['口令攻击',chat(0,p.attack)],['点赞 ×'+(l*2),like(2,l*2)],['小满 · 礼物 ×3',gift(0,3)],['小北 · 礼物 ×2',gift(1,2,1)]],
  fortune:[['小满 · 抽一次',chat(0,p.drawWord)],['小北 · 礼物抽取',gift(1,1,1)]],
  arena:[['小满 · A',chat(0,'A')],['小北 · B',chat(1,'B')],['小满 · 礼物 ×2',gift(0,2)],['小北 · 礼物 ×2',gift(1,2,1)]]
 })[p.active];
}
function script(p){
 const l=p.likeUnit;
 return ({
  extend:[chat(0,p.boost),gift(1,2),like(2,30),chat(3,p.boost),gift(2,3,1),gift(1,2),chat(3,p.boost)],
  raid:[chat(0,p.attack),gift(1,2),like(2,2*l),gift(3,2,1),gift(0,2),chat(2,p.attack),like(2,2*l)],
  fortune:[chat(0,p.drawWord),gift(1,1),chat(3,p.drawWord),gift(0,1,1),chat(2,p.drawWord)],
  arena:[chat(0,'A'),chat(1,'B'),chat(2,'B'),chat(3,'A'),gift(0,2),gift(1,3,1),like(3,l*3),gift(2,1),gift(0,2)]
 })[p.active];
}
export function showroom({$,el,set,btn,stage,pg,project,data,sceneNow,tab,activate,mark,api,toast,uid}){
 const box=$('showroom'),body=$('roomBody');
 let key='',showTimer=0,activeRun=null,busy=false;
 function stop(){
   clearTimeout(showTimer);showTimer=0;activeRun=null;
   if($('tour'))set('tour','自动演示');
 }
 function send(action){
   const s=sceneNow(),[i,type,v,index]=action;
   const e={platform:'douyin',source:'local',type,msgId:uid(),nick:nicknames[i],userId:'trial-'+i};
   if(type==='gift'){
     const list=s.rules.filter(r=>r.enabled);const rule=list[index]||list[0];
     if(!rule){toast('请先启用一个礼物绑定');return}
     Object.assign(e,{giftName:rule.name,giftCount:v,mode:'single'});
   }else if(type==='like')e.count=v;
   else e.content=v;
   const n=stage.accept(e,true);
   if(!n)toast(stage.queue.history.at(-1)?.status||'本次未触发');
 }
 async function play(action){
   if(activeRun){stop();if(!action)return}
   const s=sceneNow(),mode=s.games.active;
   if(!stage.info().ready||!advanced(mode)||stage.info().demo)throw Error('请等待画面就绪');
   stage.unlock();
   if(!action||stage.info().round.phase!=='running')await stage.startRound();
   else if(!stage.info().playing)await stage.play();
   if(sceneNow()!==s||s.games.active!==mode)return;
   if(action){send(action);return}
   const steps=script(s.games);activeRun={s,mode};set('tour','停止演示');
   function next(){
     if(!activeRun||s!==sceneNow()||mode!==s.games.active||stage.info().round.phase!=='running'||!stage.info().playing||!steps.length){stop();return}
     send(steps.shift());
     if(!steps.length){stop();return}
     showTimer=setTimeout(next,mode==='fortune'?s.games.drawGap*1000+250:1250);
   }
   next();
 }
 function refresh(a){
   const s=sceneNow();if(!s)return;
   if(activeRun&&(activeRun.s!==s||activeRun.mode!==s.games.active||a.round.phase!=='running'||!a.playing||a.demo))stop();
   const visible=advanced(s.games.active)&&!a.demo;
   $('arcadeTools').hidden=!visible;
   if(!visible){key='';return}
   const next=[s.id,s.games.active,guide(s.games)].join('|');
   if(next===key)return;
   key=next;
   const tour=btn('自动演示',()=>play(),'trialAction');tour.id='tour';
   $('quickPlay').replaceChildren(tour,...suggestions(s.games).map(([name,action])=>btn(name,()=>play(action))));
   set('quickTip',guide(s.games)+' 以上按钮仅发往预览。');
 }
 for(const id of ['clear','startRound','endRound','reset','play','undo','demo'])$(id).addEventListener('click',stop);
 function button(text,fn,cls=''){
   const b=el('button',text,cls);b.type='button';
   b.onclick=async()=>{
     if(busy)return;
     set('roomError','');busy=true;b.disabled=true;
     try{await fn()}catch(e){if(box.open)set('roomError',e.message);else toast(e.message)}
     finally{b.disabled=false;busy=false}
   };return b;
 }
 function open(title){
   stop();body.replaceChildren();set('roomTitle',title);set('roomError','');
   if(!box.open)box.showModal();
 }
 $('exitRoom').onclick=()=>{if(!busy)box.close()};
 box.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 async function startTrial(mode,auto){
   const p=project();if(!p)throw Error('请等待载入');
   if(stage.info().live&&pg.info().sync&&pg.current?.mode==='face')throw Error('切换人物输入会中断播出，请先停止真人输出');
   stage.unlock();let item=p.scenes.find(s=>s.id==='trial-'+mode&&s.games.active===mode);
   if(!item){
     if(p.scenes.length>=20)throw Error('场景已满，请先腾出一个位置');
     const code='trial-'+mode;
     item=starter(mode,p.scenes.some(s=>s.id===code)?uid():code,uniqueName(titles[mode],new Set(p.scenes.map(s=>s.name))));
     p.scenes.push(item);
   }
   box.close();mark();await activate(item);tab('game');
   if(!stage.info().ready)return;
   $('type').value='gift';$('message').value=item.rules[0].name;$('qty').disabled=false;$('message').disabled=false;
   $('qty').value='1';$('simMsg').value='';$('simMode').value='single';$('simDelay').value='0';
   $('type').dispatchEvent(new Event('change'));
   if(auto)await play();else await stage.startRound();
   document.querySelector('.preview').scrollIntoView({block:'nearest'});
 }
 function gallery(){
   open('玩法体验');
   const top=el('div',undefined,'roomLead');
   top.append(el('h2','选一场，马上开始'),el('p','演示使用虚拟观众，只在本机预览。无需摄像头、账号或 OBS。'));
   const grid=el('div',undefined,'demoGrid');
   for(const id of ['raid','extend','fortune','arena']){
     const card=el('article',undefined,'modeCard'),cv=el('canvas'),title=el('div',undefined,'roomLine');
     card.style.setProperty('--tone',tones[id][0]);
     cv.width=180;cv.height=150;cv.setAttribute('aria-hidden','true');
     emblem(cv.getContext('2d'),id,90,78,1.52);
     const labels=el('div');labels.append(el('small',modes[id]),el('h2',titles[id]));title.append(cv,labels);
     const actions=el('div',undefined,'roomLine');actions.append(button('播放演示',()=>startTrial(id,true),'trialAction'),button('自己玩',()=>startTrial(id,false)));
     card.append(title,el('p',description[id]),actions);grid.append(card);
   }
   const foot=el('div',undefined,'roomLine');
   foot.append(el('small','示例会作为场景加入项目，可在右侧调整规则。'),el('span','','grow'),button('导入模板',templates),button('进入工作台',()=>box.close(),'light'));
   body.append(top,grid,foot);grid.querySelector('button')?.focus({preventScroll:true});
 }
 function templates(){
   open('模板中心');
   const p=project(),mode=el('select'),summary=el('p'),download=button('导出模板',pack,'primary'),upload=el('input');
   mode.append(new Option('当前场景 · '+sceneNow().name,'one'),new Option('全部场景 · '+p.scenes.length+' 个','all'));
   const selected=()=>mode.value==='all'?p:{version:1,active:sceneNow().id,scenes:[sceneNow()]};
   const area=el('div',undefined,'packArea'),imp=el('div',undefined,'packArea');
   function info(){
     const {scenes}=selected(),assets=data().assets.filter(a=>scenes.some(s=>uses(s,a.id)));
     const restricted=scenes.some(s=>s.flows.some(f=>f.users.length));
     summary.textContent=scenes.length+' 个场景，'+assets.length+' 项素材，约 '+(assets.reduce((n,a)=>n+a.size,0)/1048576).toFixed(1)+' MB。'+(restricted?'规则含指定观众 ID，分享前请确认。':'');
   }
   async function pack(){
     const clean=validate(selected()),name=mode.value==='all'?'整套场景':clean.scenes[0].name;
     const res=await fetch('/api/pack',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(clean)});
     if(!res.ok)throw Error((await res.json()).error);
     const url=URL.createObjectURL(await res.blob()),a=el('a');a.href=url;
     a.download='星落-'+name.replace(/[\\/:*?"<>|]/g,'-')+'.xingluo';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
   }
   mode.onchange=info;info();
   const line=el('div',undefined,'roomLine');line.append(mode,download);
   area.append(el('h3','打包分享'),line,summary,el('p','包含当前编辑的场景、玩法、事件规则、图层和引用的素材。不会打包互动历史、摄像头、本地人物视频或未用素材。只分享有权使用的内容。'));
   upload.type='file';upload.accept='.xingluo';upload.hidden=true;
   const preview=el('p','导入会追加新场景，同名场景自动改名，原有配置保留。仅打开可信来源的文件。');
   const replace=el('input'),choiceLabel=el('label','作为整套项目载入，替换当前草稿','switch');
   replace.type='checkbox';choiceLabel.append(replace);
   const load=button('追加到工作台',async()=>{
     const file=upload.files[0];if(!file)return;
     if(stage.info().live&&pg.info().sync&&pg.current?.mode==='face')throw Error('请先停止真人输出');
     if(replace.checked&&!confirm('本次将替换未保存的草稿，已保存的场景将在下次保存项目时才被覆盖。确认载入？'))return;
     const state=data();
     const result=await api('unpack?revision='+state.revision,file,true);
     if(data()!==state)throw Error('项目已切换，请重载');
     state.assets=result.assets;state.revision=result.revision;
     const keep=replace.checked?[]:p.scenes;
     const names=new Set(keep.map(s=>s.name)),incoming=result.project;
     let choice;
     for(const s of incoming.scenes){
       if(s.id===incoming.active)choice=s;
       s.id=uid();s.name=uniqueName(s.name,names);
     }
     const merged=[...keep,...incoming.scenes];
     validate({version:1,active:choice.id,scenes:merged},new Set(state.assets.map(a=>a.id)));
     if(replace.checked)for(const s of p.scenes)stage.forget(s.id);
     p.scenes=merged;mark();box.close();await activate(choice);tab('game');
     toast('已载入 '+incoming.scenes.length+' 个场景和 '+result.added+' 项新素材，请保存项目');
   },'primary');load.hidden=true;
   upload.onchange=async()=>{
     set('roomError','');load.hidden=true;
     const f=upload.files[0];if(!f)return;
     try{
       if(f.size>276435464||f.size<9)throw Error('模板文件大小异常');
       const head=await f.slice(0,8).arrayBuffer(),size=new DataView(head).getUint32(4,true);
       if(new TextDecoder().decode(head.slice(0,4))!=='XLS9'||size>8000000||size+8>f.size)throw Error('请选择星落 0.9 的模板文件');
       const m=JSON.parse(await f.slice(8,size+8).text());
       if(m.version!==1||!Array.isArray(m.assets)||m.assets.length>120)throw Error('不支持的模板版本');
       const clean=validate(m.project,new Set(m.assets.map(a=>a.id)));
       if(!replace.checked&&clean.scenes.length+p.scenes.length>20)throw Error('可选择整套载入，或先腾出 '+(clean.scenes.length+p.scenes.length-20)+' 个位置');
       preview.textContent=(replace.checked?'将载入 ':'将追加 ')+clean.scenes.map(s=>'「'+s.name+'」').join('、')+'，包含 '+m.assets.length+' 项素材。素材立即入库，场景需点击保存。';
       load.hidden=false;
     }catch(e){set('roomError',e.message);preview.textContent='可切换载入方式或重新选择文件。'}
   };
   replace.onchange=()=>{load.textContent=replace.checked?'载入整套项目':'追加到工作台';if(upload.files[0])upload.onchange()};
   const actions=el('div',undefined,'roomLine');actions.append(button('选择 .xingluo 文件',()=>upload.click()),upload,load);
   imp.append(el('h3','导入模板'),choiceLabel,preview,actions);
   body.append(area,imp);
 }
 $('packs').onclick=templates;$('tryGames').onclick=gallery;
 return {refresh,gallery,stop,startTrial};
}
