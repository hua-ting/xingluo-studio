import {journal} from './journal.mjs';
import {effectEditor} from './effect-editor.mjs';
import {showroom} from './showroom.mjs';
import {health} from './health.mjs';
import {componentsUI} from './widget-ui.mjs';
import {format,layout} from './widgets.mjs';
import {sampleFlows} from './engine.mjs';
import {eventUI} from './event-ui.mjs';
import {rule,scene,validate,kinds,modes,bounds,assetId,uses,onair} from './project.mjs';
import {simulator} from './simulator.mjs';
import {makeStage,resultName} from './stage.mjs';
import {panels} from './panels.mjs';
import {load,drop,media,mixer,verifyImage,wav} from './media.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','/icons.svg#'+name);svg.append(use);svg.setAttribute('aria-hidden','true');return svg;
}
document.querySelectorAll('[data-i]').forEach(i=>i.replaceWith(icon(i.dataset.i)));
const uid=()=>crypto.randomUUID();
const set=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
let arcadeUI,edits,effects;
let timer,data,project,s,r,dirty=false,saving=false,modalAction,playing,clients=0,sdk=false;
function toast(text){clearTimeout(timer);$('toast').hidden=false;set('toast',text);timer=setTimeout(()=>$('toast').hidden=true,3300)}
const safe=fn=>async(...args)=>{try{return await fn(...args)}catch(e){if($('dialog').open)set('error',e.message);else toast(e.message)}};
function btn(title,action,cls){
  const node=el('button',title,cls);node.type='button';node.onclick=safe(action);return node;
}
function options(node,values,value){
  node.replaceChildren(...Object.entries(values).map(([k,v])=>new Option(v,k)));node.value=value;
}
function field(parent,title,input){const node=el('label',title);node.append(input);parent.append(node);return input}
function modal(title,submit,action){
  $('body').replaceChildren();set('dialogTitle',title);set('error','');
  set('confirm',submit);modalAction=action;if(!$('dialog').open)$('dialog').showModal();return $('body');
}
$('close').onclick=()=>$('dialog').close();
$('form').onsubmit=safe(async e=>{
  e.preventDefault();$('confirm').disabled=true;
  try{if(await modalAction?.()!==false)$('dialog').close()}finally{$('confirm').disabled=false}
});
function ask(title,text,action){
  const b=modal(title,'确认',action);b.append(el('p',text));
}
function textPrompt(title,initial,done){
  const input=el('input');input.value=initial;input.required=true;input.maxLength=20;input.id='editName';
  const b=modal(title,'确定',async()=>{const next=input.value.trim();if(!next)throw Error('请输入名称');await done(next)});
  b.append(input);input.focus();input.select();
}
async function api(path,body,binary=false){
  const res=await fetch('/api/'+path,body===undefined?(path==='state'?{signal:AbortSignal.timeout(3000)}:{}):{method:'POST',headers:{'Content-Type':binary?'application/octet-stream':'application/json'},body:binary?body:JSON.stringify(body)});
  const value=await res.json();if(!res.ok)throw Error(value.error||'工作台连接失败');return value;
}
function download(name,json){
  const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(json,null,2)],{type:'application/json'}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function mark(flag=true){
  dirty=flag;if(flag)edits?.edit();set('saveState',dirty?'有未保存更改':'已保存 · 本机');$('saveState').classList.toggle('hot',dirty);
}
function thumb(kind,skin,material){
  const cv=el('canvas');cv.width=cv.height=120;
  if(assetId.test(skin)){
    load(skin).then(item=>{
      if(!item||!cv.isConnected)return;
      const img=item.at(0),w=img.displayWidth||img.naturalWidth,h=img.displayHeight||img.naturalHeight,k=106/Math.max(w,h);
      cv.getContext('2d').drawImage(img,60-w*k/2,60-h*k/2,w*k,h*k);
    }).catch(()=>{});
  }else if(skin==='auto'&&material&&material!=='auto'){
    const c=cv.getContext('2d');c.translate(60,60);StarMaterials.draw(c,material);
  }else StarScene(cv,{thumbnail:skin&&skin!=='auto'?skin:kind});
  return cv;
}
const lake=new Image();lake.src='/night.svg';
const portrait=el('video');portrait.muted=true;portrait.src='/portrait.webm';portrait.preload='auto';
function sceneThumb(item){
  const cv=el('canvas');cv.width=186;cv.height=126;
  const ctx=cv.getContext('2d');ctx.scale(.18,.18);ctx.translate(-121,0);
  if(item.mode==='face'){
    const render=()=>{ctx.drawImage(portrait,0,0,1280,720);cv.dispatchEvent(new Event('painted'))};
    if(portrait.readyState>=2)render();else portrait.addEventListener('loadeddata',render,{once:true});
  }else{
    const render=img=>{
      if(item.alpha){
        for(let x=0;x<1280;x+=80)for(let y=0;y<720;y+=80){ctx.fillStyle=(x+y)%160?'#48516a':'#333d53';ctx.fillRect(x,y,80,80)}
      }else ctx.drawImage(img,0,0,1280,720);
      queueMicrotask(()=>cv.dispatchEvent(new Event('painted')));
      if(item.mode==='cat'){ctx.translate(-380,-215);ctx.scale(1.6,1.6);StarScene(cv,{brushes:true}).character(0,640,365)}
      else{ctx.strokeStyle='#95f5e0';ctx.lineWidth=18;ctx.beginPath();ctx.arc(640,350,125,0,7);ctx.moveTo(640,154);ctx.lineTo(640,545);ctx.moveTo(445,350);ctx.lineTo(835,350);ctx.stroke()}
    };
    (item.background==='lake'?lake.decode().then(()=>lake):load(item.background).then(a=>a.at(0))).then(render).catch(()=>{});
  }
  return cv;
}
function row(active,cv,title,sub,id,action){
  const b=btn('',action,active?'chosen':'');b.dataset.id=id;b.setAttribute('aria-pressed',active);
  const label=el('span');label.append(el('b',title),el('small',sub));b.append(cv,label);if(active)b.append(icon('check'));return b;
}
function sceneList(){
  $('scenes').replaceChildren(...project.scenes.map(item=>row(s===item,sceneThumb(item),item.name,modes[item.mode],item.id,async()=>{
    if(item!==s){mark();await activate(item)}
  })));
  $('deleteScene').disabled=project.scenes.length<2;
  set('title',s.name);$('title').title=s.name;
}
function ruleList(){
  $('rules').replaceChildren(...s.rules.map(a=>row(a===r,thumb(a.kind,a.skin,a.material),a.name,(a.enabled?'弹幕 · '+a.chat:'已停用'),a.id,()=>{
    r=a;ruleForm();ruleList();tab(false);stage.update(r)
  })));
  set('count',s.rules.length);$('deleteRule').disabled=s.rules.length===1;
}
const ranges={size:['尺寸',' px'],duration:['飞行时间',' ms'],gap:['连发间隔',' ms'],gravity:['重力',''],spin:['旋转角度','°'],offset:['水平瞄准','%'],splash:['飞溅量','%'],bounce:['弹力','%']};
function skinName(a){return data.assets.find(i=>i.id===a)?.name||'自定义素材'}
function tab(settings){
  const target=settings===true?'scene':settings||'rule';
  for(const [id,key] of [['inspect','rule'],['scenePanel','scene'],['gamePanel','game'],['layerPanel','layer'],['widgetPanel','widget']]){
    $(id).hidden=target!==key;$(key+'Tab').classList.toggle('chosen',target===key);
  }
  if(target==='widget')components.populate();editor.refreshTab();
}
function useRule(){mark();stage.update(r);ruleList();ruleForm()}
function updateMessage(){events?.update()}
function ruleForm(){
  set('current',r.name);$('gift').value=r.name;$('chat').value=r.chat;$('enabled').checked=r.enabled;
  $('trail').checked=r.trail;options($('kind'),kinds,r.kind);updateMessage();
  const clips=Object.fromEntries(data.assets.filter(a=>a.format==='wav').map(a=>[a.id,a.name]));
  options($('audio'),{auto:'碰撞原声',none:'静音',...clips},r.audio);
  $('pickers').replaceChildren(...Object.entries({egg:'鸡蛋',tomato:'番茄',ball:'弹力球',star:'星星',heart:'爱心',box:'礼盒'}).map(([id,title])=>{
    const active=(r.skin==='auto'?r.material!=='auto'&&r.material?r.material:r.kind:r.skin)===id;
    const b=btn('',()=>{r.skin=id;r.material='auto';r.fx={};if(Object.hasOwn(kinds,id)){r.kind=id;r.skin='auto'}useRule()},active?'chosen':'');
    b.append(thumb(id));b.title=title;b.setAttribute('aria-label',title);b.dataset.skin=id;return b;
  }));
  $('skinInfo').hidden=!assetId.test(r.skin);set('skinInfo',skinName(r.skin)+' · 更换');
  $('direction').replaceChildren(...Object.entries({left:'左侧',right:'右侧',alternate:'交替',top:'上方'}).map(([id,title])=>btn(title,()=>{ThrowModel.preset(r,id);useRule()},r.direction===id?'chosen':'')));
  $('sliders').replaceChildren();
  for(const [key,[name,unit]] of Object.entries(ranges)){
    if(key==='bounce'&&r.kind!=='ball'||key==='splash'&&r.kind==='ball')continue;
    const [min,max]=bounds[key],input=el('input'),out=el('output',r[key]+unit);
    Object.assign(input,{type:'range',min,max,value:r[key],id:key});
    field($('sliders'),name,input);input.after(out);
    input.oninput=()=>{mark();r[key]=+input.value;out.textContent=input.value+unit;stage.update(r)};
  }
  effects?.refresh();
}
function sceneForm(){
  options($('mode'),modes,s.mode);
  const face=s.mode==='face';$('facePanel').hidden=!face;$('bgPanel').hidden=face;
  for(const k of ['guide','alpha','hud'])$(k).checked=s[k];
  for(const k of ['x','y','volume'])$(k).value=s[k];
  const images=Object.fromEntries(data.assets.filter(a=>a.format!=='wav').map(a=>[a.id,a.name]));
  options($('background'),{lake:'夜色湖畔',...images},s.background);
  set('assets',data.assets.length+' 项');
}
async function activate(item,selected,revise=false){
  arcadeUI?.stop();
  project.active=item.id;s=item;r=selected||item.rules[0];
  events?.activated()
  sceneList();ruleList();ruleForm();sceneForm();editor.bind();components.populate();components.refresh();
  set('event','选择礼物，发送模拟消息试投');
  if(revise)await stage.revise(s,r);else await stage.change(s,r);
}
function monitor(a){
  if(!s)return;
  if(playing!==a.playing){playing=a.playing;$('play').replaceChildren(icon(playing?'player-pause':'player-play'))}
  $('loading').hidden=a.ready;set('loading',a.fail||'正在载入场景…');
  const face=a.mode==='face';
  const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
  set('clock',clock(a.t)+(face&&a.duration?' / '+clock(a.duration):''));
  $('seek').hidden=!face;$('spacer').hidden=face;
  if(face&&a.duration&&!$('seek').matches(':active')){$('seek').max=a.duration;$('seek').value=a.t}
  $('demo').hidden=!face||a.custom;
  $('sample').disabled=!a.custom;
  $('sync').checked=outputStage.info().sync;
  set('fps',a.playing&&a.rate?a.rate+' fps':s.frame.width+' × '+s.frame.height);
  set('target',face?(a.locked?'人脸已锁定':'等待人脸'):s.mode==='cat'?'接星喵':'固定靶点');
  for(const key of ['fired','hits','dodges'])set(key,a.score[key]);
  set('contacts',a.stats.contacts);set('waiting','排队 '+a.queue);
  if(a.last)set('event',a.last.name+' · '+resultName(a.last.result));
  else if(!a.queue&&!a.score.fired&&!a.stats.contacts)set('event','选择礼物，发送模拟消息试投');
  if(face)set('tracking','检测 '+a.found+' / '+a.measured+' 帧 · '+a.cost.toFixed(1)+' ms');
  for(const key of ['send','play','pair','balls','reset','capture','demo','clear'])$(key).disabled=!a.ready;
  events?.refresh();
  editor.monitor(a);arcadeUI?.refresh(a);
}
const stage=makeStage($('view'),$('video'),toast,monitor,$('capture'));
let events;
const outputStage=makeStage($('program'),el('video'),toast,a=>events?.programState(a),null,stage);
const components=componentsUI({$,el,field,options,toast,scene:()=>s,rule:()=>r,stage,pg:outputStage,tab,editor:()=>editor,uid,mark,
 assets:()=>data.assets,api,choose,thumb,project:()=>project,assetData:()=>data,dirty:()=>edits?.dirty??dirty,drop,
 referenced:(item,id)=>item?uses(item,id):events.inUse(id,uses),
 draw:()=>{sceneForm();ruleList();ruleForm();editor.refreshTab();stage.update(r)},
 createDemo:async (deck,portrait=false)=>{
   const code=portrait?'portrait08':'studio08';
   let item=project.scenes.find(x=>x.id===code);
   if(!item){
     if(project.scenes.length>=20)throw Error('请先腾出一个场景位置');
     const base=portrait?'竖屏互动现场':'星光互动夜';let title=base,i=1;while(project.scenes.some(x=>x.name===title))title=base+' '+(++i);
     item=scene(code,title,portrait?'face':'cat');item.guide=false;
     if(portrait){item.frame=format(720,1280);item.layers[0].x=350;item.layers[0].y=820;}
     deck(item);project.scenes.push(item);
   }
   if(s!==item){mark();await activate(item)}
   if(portrait&&item.mode==='face'&&!stage.info().live)await stage.goLive('mock');else await stage.play();tab('widget');
   toast('试发礼物、点赞或输入「排队」');
 }});
const editor=panels({$,el,set,btn,field,icon,safe,toast,options,stage,mark,tab,scene:()=>s,rule:()=>r,assets:()=>data.assets,upload,components});
events=eventUI({$,el,btn,options,field,toast,download,choose,set,mark,stage,outputStage,scene:()=>s,rule:()=>r,project:()=>project,assets:()=>data.assets,uid,validate});
const sdkClient=simulator(event=>events.external(event), (msg,enabled)=>{sdk=enabled;set('sdkState',msg);if(!enabled)toast(msg)});
arcadeUI=showroom({$,el,set,btn,stage,pg:outputStage,project:()=>project,data:()=>data,sceneNow:()=>s,tab,activate,mark,api,toast,uid});
const meters=health({$,el,set,stage,pg:outputStage,download});
effects=effectEditor({$,el,btn,stage,rule:()=>r,scene:()=>s,mark,refresh:useRule,toast,assets:()=>data.assets,load});
const validateLocal=p=>validate(p,new Set(data.assets.map(a=>a.id)));
async function applySnapshot(value){
  const active=value.scenes.find(item=>item.id===value.active);
  project=value;
  await activate(active,active.rules.find(x=>x.id===r?.id),true);
  dirty=edits.dirty;
}
edits=journal({$,snapshot:()=>JSON.stringify(project),validate:validateLocal,apply:applySnapshot,toast,set,
  locked:()=>saving||stage.info().requested||!stage.info().ready});
async function reload(discard=false){
  const d=await api('project');outputStage.disconnect();stage.disconnect();data=d;project=d.project;mark(false);
  await activate(project.scenes.find(x=>x.id===project.active));
  const draft=edits.init(d,discard);
  if(d.recovered){toast('已从上一版恢复。请确认后重新保存。');set('saveState','已恢复备份')}
  if(draft){
    const b=modal('有一份未保存的草稿','恢复草稿',async()=>{await applySnapshot(draft.value);mark();toast('草稿已恢复，请确认后保存项目')});
    b.append(el('p',draft.time+' · '+draft.value.scenes.length+' 个场景。'+(draft.older?'本机项目后来有过更新，请核对再保存。':'恢复只会更改当前预览。')),
      btn('放弃草稿',()=>{edits.discard();$('dialog').close()},'danger'));
  }
}
$('save').onclick=safe(async()=>{
  if(saving)return;saving=true;$('save').disabled=true;
  try{
    const encoded=JSON.stringify(project);
    const out=await api('project',{revision:data.revision,project:validate(project)});
    data.revision=out.revision;data.assets=out.assets;mark(JSON.stringify(project)!==encoded);edits.commit(encoded,data.revision);
    toast(dirty?'已保存，另有新的更改':'已保存全部场景');
  }finally{saving=false;$('save').disabled=false}
});
$('undo').onclick=safe(()=>edits.dirty?ask('重新载入','将放弃未保存的修改并停止同步。',()=>reload(true)):reload(true));
window.addEventListener('beforeunload',e=>{if(edits.dirty){e.preventDefault();e.returnValue=''}});
$('ruleTab').onclick=()=>tab(false);$('sceneTab').onclick=()=>tab(true);
$('gameTab').onclick=()=>tab('game');$('layerTab').onclick=()=>tab('layer');
function checkName(name){if(project.scenes.some(item=>item.name===name))throw Error('场景名重复')}
function newScene(copy){
  if(project.scenes.length>=20)return toast('已达到 20 个场景上限');
  textPrompt(copy?'复制场景':'新建场景',copy?s.name.slice(0,16)+' 副本':'新场景',async name=>{
    checkName(name);
    const item=copy?{...structuredClone(s),id:uid(),name}:scene(uid(),name,$('newMode').value);
    project.scenes.push(item);mark();await activate(item);tab(true);
    $('scenes').lastElementChild.scrollIntoView({block:'nearest'});
  });
  if(!copy){const mode=el('select');mode.id='newMode';options(mode,modes,'cat');field($('body'),'目标模式',mode)}
}
$('addScene').onclick=()=>newScene(false);$('duplicate').onclick=()=>newScene(true);
$('eventDemo').onclick=safe(async()=>{
  let item=project.scenes.find(x=>x.id==='seven-preview');
  if(!item){
    if(project.scenes.length>=20)throw Error('场景已满，请先腾出一个位置');
    let title='七种触发示例',i=1;
    while(project.scenes.some(x=>x.name===title))title='七种触发示例 '+(++i);
    item=scene('seven-preview',title,'face');item.flows=sampleFlows(item.rules,uid);item.guide=false;
    project.scenes.push(item);
  }
  if(s!==item){mark();await activate(item)}
  if(!stage.info().ready)return;
  $('type').value='gift';$('qty').value='66';$('simMode').value='single';$('simMsg').value='';$('simDelay').value='0';events.update();
  if(!stage.info().live)await stage.goLive('mock');
  toast('内置视频排练 · 点击试发或按 F8');
});
$('showcase').onclick=safe(async()=>{
  let item=project.scenes.find(x=>x.id==='onair');
  if(!item){
    if(project.scenes.length>=20)throw Error('场景已满，请先腾出一个位置');
    let title='真人互动',n=1;
    while(project.scenes.some(x=>x.name===title))title='真人互动 '+(++n);
    item=onair('onair',title);project.scenes.push(item);
  }
  if(s!==item){mark();await activate(item)}
  tab('game');$('qty').value='3';
  $('scenes').lastElementChild.scrollIntoView({block:'nearest'});
  toast('可点模拟摄像头，再开始本局并发送三连礼物');
});
$('rename').onclick=()=>textPrompt('重命名场景',s.name,name=>{if(name===s.name)return;checkName(name);s.name=name;mark();sceneList();stage.update(r)});
$('deleteScene').onclick=()=>ask('删除场景','从当前项目移除「'+s.name+'」。其他场景和公用素材会保留。',async()=>{
  if(project.scenes.length<=1)return;
  stage.forget(s.id);project.scenes.splice(project.scenes.indexOf(s),1);mark();await activate(project.scenes[0]);
});
$('addRule').onclick=()=>textPrompt('添加礼物绑定','',name=>{
  if(s.rules.length>=40)throw Error('最多 40 条规则');
  const next=rule(uid(),name,'egg',name.slice(0,16));
  if(s.rules.some(x=>x.name===name||x.chat===next.chat))throw Error('礼物或口令重复');
  s.rules.push(next);r=next;tab(false);useRule();$('rules').lastElementChild.scrollIntoView({block:'nearest'});
});
$('deleteRule').onclick=()=>ask('删除绑定','删除当前场景中的「'+r.name+'」绑定？',()=>{
  if(s.rules.length<=1)return;
  if(s.flows.some(f=>f.actions.some(a=>a.ref===r.id)))throw Error('该绑定正被事件使用，请先调整事件动作');
  for(const k of ['giftA','giftB','rainGift'])if(s.games[k]===r.id)s.games[k]='';
  s.rules.splice(s.rules.indexOf(r),1);r=s.rules[0];useRule();
});
for(const [id,k] of [['gift','name'],['chat','chat']])$(id).onchange=()=>{
  const value=$(id).value.trim();if(!value||s.rules.some(a=>a!==r&&a[k]===value)){
    $(id).value=r[k];return toast('名称和口令不能为空或重复');
  }
  r[k]=value;useRule();
};
for(const key of ['enabled','trail','kind','audio'])$(key).onchange=safe(async()=>{
  const target=r,value=$(key).type==='checkbox'?$(key).checked:$(key).value;
  if(key==='audio')await load(value);if(target!==r)return;
  if(key==='kind'){r.material='auto';r.fx={}}
  r[key]=value;useRule();
});
$('defaults').onclick=()=>{
  const {id,name,kind,chat,enabled,skin,audio}=r;Object.assign(r,rule(id,name,kind,chat),{enabled,skin,audio});useRule()
};
for(const k of ['guide','hud','alpha'])$(k).onchange=()=>{s[k]=$(k).checked;mark();sceneList();stage.update(r)};
$('volume').oninput=()=>{s.volume=+$('volume').value;mark();stage.update(r)};
for(const k of ['x','y'])$(k).onchange=()=>{
  const input=$(k);s[k]=Math.round(Math.max(+input.min,Math.min(+input.max,+input.value)));input.value=s[k];mark();stage.update(r)
};
$('mode').onchange=safe(async()=>{s.mode=$('mode').value;s.guide=s.mode==='face';mark();await activate(s,r)});
$('background').onchange=safe(async()=>{const id=$('background').value,item=s;await load(id);if(item===s){s.background=id;mark();sceneList();stage.update(r)}});
$('play').onclick=safe(()=>{stage.unlock();return playing?stage.pause():stage.play()});
$('demo').onclick=safe(()=>{stage.unlock();return stage.change(s,r,0,true,true)});
$('reset').onclick=safe(()=>stage.change(s,r));
$('clear').onclick=safe(()=>{if(stage.info().demo)return stage.change(s,r);stage.update(r,true);set('event','已清场')});
$('seek').onchange=safe(()=>stage.seek(+$('seek').value));
for(const id of ['balls','pair'])$(id).onclick=safe(async()=>{stage.unlock();if(stage.info().demo)await stage.change(s,r);stage.clash(id==='balls');set('event',id==='balls'?'双球对撞':'鸡蛋 × 番茄')});
$('full').onclick=safe(()=>$('view').requestFullscreen());
$('log').onclick=()=>download('星落投掷记录.json',stage.report());
$('download').onclick=safe(()=>download('星落场景配置.json',validate(project)));
function choose(accept,action){
  const input=$('file');input.accept=accept;input.value='';
  input.onchange=safe(async()=>{const file=input.files[0];if(file)await action(file)});
  input.click();
}
$('videoIn').onclick=()=>choose('video/mp4,video/webm',file=>{
  if(!['video/mp4','video/webm'].includes(file.type)||file.size>96*1024*1024)throw Error('请选择 96 MB 以内的 MP4 或 WebM');
  return stage.video(file);
});
$('sample').onclick=safe(()=>stage.video(null));
$('readConfig').onclick=()=>choose('.json',async file=>{
  if(file.size>8000000)throw Error('配置文件过大');
  const next=validate(JSON.parse(await file.text()),new Set(data.assets.map(a=>a.id)));
  ask('载入全部场景','将替换当前草稿并停止同步。配置引用本机素材，保存项目后生效。',async()=>{
    outputStage.disconnect();stage.disconnect();for(const item of project.scenes)stage.forget(item.id);
    project=next;mark();await activate(project.scenes.find(item=>item.id===project.active));
  });
});
async function bind(item,target){
  const before=s,selected=r;await load(item.id);
  if(before!==s||selected!==r)return toast('素材已入库，场景已切换，请重新选择');
  if(target==='layer'){await editor.image(item)}
  else if(target==='background'){s.background=item.id;mark();sceneForm();sceneList();stage.update(r)}
  else{r[item.format==='wav'?'audio':'skin']=item.id;tab(false);useRule()}
  $('dialog').close();toast('已绑定 '+item.name);
}
window.addEventListener('xingluo-try-rule',safe(async()=>{
 if(!stage.info().ready||stage.info().demo)throw Error('请等待场景就绪或结束演示');
 if(!r.enabled)throw Error('请先启用这个绑定');
 stage.unlock();
 if(stage.info().round.phase!=='running')await stage.startRound();
 await stage.previewAsset(r,null);
}));
window.addEventListener('xingluo-trial',safe(e=>arcadeUI.startTrial(e.detail.mode,e.detail.auto)));
window.addEventListener('xingluo-bind-file',safe(async e=>{
 const file=e.detail,a=s,b=r;if(!a||!b||!(file instanceof File))return;
 await verifyImage(file);
 const item=await api('media?name='+encodeURIComponent(file.name),file,true);
 if(!data.assets.some(x=>x.id===item.id))data.assets.push(item);
 sceneForm();ruleForm();if(a===s&&b===r)await bind(item,'skin');else toast('素材已入库，场景或绑定已经切换');
}));
function upload(target){
  const sound=target==='audio',a=s,b=r;
  choose(sound?'audio/mpeg,audio/ogg,audio/wav,audio/x-wav':'image/png,image/jpeg,image/webp,image/gif',async file=>{
    if(!sound)await verifyImage(file);
    const item=await api('media?name='+encodeURIComponent(file.name),sound?await wav(file):file,true);
    if(!data.assets.some(x=>x.id===item.id))data.assets.push(item);
    sceneForm();ruleForm();if(a===s&&b===r)await bind(item,target);else toast('素材已保存到素材库');
  });
}
$('import').onclick=()=>upload('skin');$('importSound').onclick=()=>upload('audio');$('importBg').onclick=()=>upload('background');
$('library').onclick=$('skinInfo').onclick=safe(()=>components.library(bind));
const player=mixer();
$('listen').onclick=safe(async()=>{
  player.open();player.stop();
  if(r.audio==='none'||!s.volume)return toast('当前已静音');
  await load(r.audio);const custom=r.audio!=='auto';
  player.cue([custom?'result':r.kind==='ball'?'bounce':'break',r.kind,1,{audio:r.audio,result:'hit'}],s.volume);
});
$('connect').onclick=()=>{
  const b=modal('互动来源',sdk?'切换到本地模拟':'连接聚光岛模拟器',()=>{
    if(!sdk)sdkClient.start();else{sdkClient.stop();sdk=false;set('sdkState','本地模拟')}
  });
  b.append(el('p','本地模拟不需要登录。可选用聚光岛 2.8.2 的内置模拟器，请选择抖音并保持与真实直播间断开。'));
  b.append(el('p','礼物、弹幕、点赞和入场回调默认送至预览，OBS 中可指定播出。礼物数量口径默认待核，仅在已确认模拟器消息含义后选择按条计数。'));
};
async function poll(){
  const out=await api('state');meters(out);clients=out.outputs.length;const ready=out.outputs.filter(item=>item.ready).length;
  set('obsLabel',clients?'画面源 '+ready+' / '+clients:'OBS 输出');
  if($('peers'))set('peers','已连接 '+clients+' 个画面源，正在显示 '+ready+' 个');
  return clients;
}
setInterval(()=>poll().catch(()=>{meters(null);set('obsLabel','服务断开')}),1250);
async function sync(checked){
  if(!checked)return outputStage.disconnect();
  if(!stage.info().ready||!await poll())throw Error('请等场景就绪，并先打开独立预览或添加 OBS 浏览器源');
  await events.take();
}
$('sync').onchange=safe(async()=>{try{await sync($('sync').checked)}catch(e){$('sync').checked=false;output();throw e}});
function output(){
  const b=modal('OBS 输出','应用',async()=>{await sync($('syncModal').checked);events.applyRouting()});
  const url=el('input');url.readOnly=true;url.value=location.origin+'/source';url.id='sourceURL';
  const copy=btn('复制地址',async()=>{try{await navigator.clipboard.writeText(url.value);copy.textContent='已复制'}catch{url.select()}});
  const line=el('div',undefined,'row');line.append(url,copy);b.append(line);
  const link=el('a','打开独立输出预览');link.target='_blank';link.rel='noopener';link.href='/source?record';
  const chat=el('a','独立透明弹幕源');chat.target='_blank';chat.rel='noopener';chat.href=components.chatUrl;
  b.append(el('p','OBS 浏览器源设为 '+s.frame.width+' × '+s.frame.height+'，30 帧，开启「通过 OBS 控制音频」。切换画幅时同步调整 OBS 来源尺寸。'),link,chat);
  const check=el('input');check.type='checkbox';check.checked=outputStage.info().sync;check.id='syncModal';
  const label=el('label','应用当前场景并启用独立播出','switch');label.append(check);
  const peers=el('small');peers.id='peers';b.append(label,peers,el('p','试发和草稿编辑只影响预览。「发到播出」可发送模拟事件至 OBS。真人模式请先播放，切换或暂停人物输入会停止输出。'));
  events.routing(b);
  poll().catch(()=>{});
}
$('obs').onclick=$('output').onclick=output;
const view=$('view');
let drag;
function coords(e){
  const b=view.getBoundingClientRect(),{w,h,dx,dy,zoom}=layout(s);
  return [Math.round(((e.clientX-b.left)*w/b.width-dx)/zoom),Math.round(((e.clientY-b.top)*h/b.height-dy)/zoom)];
}
view.onpointerdown=e=>{
  if(!s?.guide||!stage.info().ready||stage.info().demo)return;
  const [x,y]=coords(e);
  if(Math.hypot(x-r.x,y-r.y)<58)drag='start';
  else if(s.mode!=='face'&&Math.hypot(x-s.x-r.offset*2.1,y-s.y)<60)drag='target';
  else return;
  view.setPointerCapture(e.pointerId);view.style.cursor='grabbing';
};
view.onpointermove=e=>{
  if(!drag)return;
  const [x,y]=coords(e);
  if(drag==='start'){r.direction='custom';r.x=Math.max(0,Math.min(1280,x));r.y=Math.max(0,Math.min(610,y))}
  else{s.x=Math.max(120,Math.min(1160,Math.round(x-r.offset*2.1)));s.y=Math.max(135,Math.min(530,y))}
  mark();stage.update(r);
};
view.onlostpointercapture=()=>{drag=null;view.style.cursor='';sceneForm();ruleForm()};
reload().then(()=>{
  window.xingluoReady=true;
  window.dispatchEvent(new Event('xingluo-ready'));
}).catch(e=>{set('loading',e.message);toast(e.message)});
