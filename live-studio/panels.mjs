import {layout} from './widgets.mjs';
import {layer,transform,relative,stickers} from './layers.mjs';
import {advanced,hints as moreHints,summary} from './arcade.mjs';
import {games} from './games.mjs';
import {cameras} from './camera.mjs';
import {load} from './media.mjs';
const clamp=(n,l,h)=>Math.round(Math.max(l,Math.min(h,n)));
import {halfExtents,snapPosition} from './snap.mjs';
export function panels({$,el,set,btn,field,icon,safe,toast,options,stage,mark,tab,scene,rule,assets,upload,components}){
  const ctx=$('overlay').getContext('2d'),view=$('view'),undo=[],redo=[];
  let selected,drag,s,gameKey,historyOwner;
  const selectedLayer=()=>s?.layers.find(a=>a.id===selected);
  const redraw=()=>{mark();stage.update(rule())};
  const edit=()=>$('layerPanel').hidden===false;
  const snap=el('input');snap.type='checkbox';snap.id='snapLayers';snap.checked=true;
  const align=el('div',undefined,'layerAlign');
  const snapLabel=el('label','吸附对齐线','switch');snapLabel.append(snap);
  snapLabel.title='吸附画面、其他图层和安全区。拖动时按 Alt 可暂时关闭。';
  const alignRow=el('div',undefined,'layerAlignRow');
  for(const [axis,position,name] of [['x',-1,'左'],['x',0,'水平居中'],['x',1,'右'],['y',-1,'上'],['y',0,'垂直居中'],['y',1,'下']]){
    const button=btn(name,()=>{
      const l=selectedLayer();if(!l||l.locked||l.track)return;
      const span=axis==='x'?layout(s).w:layout(s).h,half=halfExtents(l)[axis];
      commit(()=>l[axis]=clamp(span/2+position*Math.max(0,span/2-half),0,span));
    });
    button.dataset.align=axis+position;button.title='相对画布'+(position?'靠'+name+'对齐':name);
    button.setAttribute('aria-label',button.title);alignRow.append(button);
  }
  align.append(snapLabel,alignRow);$('properties').before(align);
  view.tabIndex=0;view.setAttribute('aria-label','画面预览，编辑图层时可用方向键微调');
  view.addEventListener('keydown',e=>{
    if(!edit()||e.ctrlKey||e.metaKey||e.altKey||drag||stage.info().demo)return;
    const l=selectedLayer(),delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!delta||!l||!visible(l))return;
    e.preventDefault();const n=e.shiftKey?10:1,{w,h}=layout(s);
    commit(()=>{
      if(l.track){l.dx=clamp(l.dx+n*delta[0],-200,200);l.dy=clamp(l.dy+n*delta[1],-200,200)}
      else {l.x=clamp(l.x+n*delta[0],0,w);l.y=clamp(l.y+n*delta[1],0,h)}
    });
  });
  function snapshot(){
    undo.push(structuredClone(s.layers));if(undo.length>50)undo.shift();redo.length=0;
  }
  function commit(fn){snapshot();fn();redraw();form()}
  function rewind(from,to){
    if(!from.length)return;to.push(structuredClone(s.layers));s.layers=from.pop();redraw();form()
  }
  $('undoLayer').onclick=()=>rewind(undo,redo);$('redoLayer').onclick=()=>rewind(redo,undo);
  function add(item){
    if(s.layers.length>=25)return toast('每场最多添加 24 个图层');
    const {w,h}=layout(s);
    item.x=clamp(item.x,item.w/2,w-item.w/2);item.y=clamp(item.y,item.h/2,h-item.h/2);
    commit(()=>{s.layers.push(item);selected=item.id});
  }
  const fresh=(type,v={})=>layer(type,crypto.randomUUID(),v);
  $('textAdd').onclick=()=>add(fresh('text',{x:335,y:556}));
  $('stickerAdd').onclick=()=>add(fresh('sticker',{x:1000,y:200}));
  $('imgAdd').onclick=()=>upload('layer');
  async function image(item){
    const before=s,img=(await load(item.id)).at(0);
    if(s!==before)return;
    const w=img.naturalWidth||img.displayWidth,h=img.naturalHeight||img.displayHeight,k=Math.min(320/w,240/h);
    tab('layer');add(fresh('image',{content:item.id,name:item.name.slice(0,22).trim()||'图片',w:clamp(w*k,32,1280),h:clamp(h*k,20,720)}))
  }
  function select(id){selected=id;form();outline()}
  function actions(l){
    const at=s.layers.indexOf(l);
    $('raise').disabled=l.locked||at===s.layers.length-1;$('lower').disabled=l.locked||at===0;
    $('cloneLayer').disabled=$('dropLayer').disabled=l.locked||l.type==='games';
    $('centerLayer').disabled=l.locked;
    for(const b of alignRow.children)b.disabled=l.locked||l.track;
    for(const [id,d] of [['raise',1],['lower',-1]])$(id).onclick=()=>commit(()=>{s.layers.splice(at,1);s.layers.splice(at+d,0,l)});
    $('dropLayer').onclick=()=>commit(()=>s.layers.splice(at,1));
    $('cloneLayer').onclick=()=>add({...structuredClone(l),id:crypto.randomUUID(),name:l.name.slice(0,18)+' 副本',x:l.x+36,y:l.y+36});
    $('centerLayer').onclick=()=>commit(()=>Object.assign(l,l.track?{dx:0,dy:0}:{x:Math.round(layout(s).w/2),y:Math.round(layout(s).h/2)}));
  }
  function form(){
    if(!s)return;
    if(!selectedLayer())selected=s.layers.at(-1).id;
    const l=selectedLayer();actions(l);
    $('undoLayer').disabled=!undo.length;$('redoLayer').disabled=!redo.length;
    $('layerList').replaceChildren(...s.layers.slice().reverse().map(item=>{
      const row=el('div',undefined,l===item?'chosen':'');
      const b=btn('',()=>select(item.id));b.dataset.layer=item.id;b.append(icon(({text:'letter-t',image:'photo',games:'device-gamepad-2',sticker:'star',widget:'layers-intersect'})[item.type]),el('span',item.name));
      const toggle=(key,yes,no,title)=>{
        const control=btn('',()=>commit(()=>{selected=item.id;item[key]=!item[key]}),'icon');
        control.title=title;control.setAttribute('aria-label',title);control.dataset.key=key;
        control.append(icon(item[key]?yes:no));return control;
      };
      row.append(b,toggle('visible','eye','eye-off',item.visible?'隐藏':'显示'),toggle('locked','lock','lock-open',item.locked?'解锁':'锁定'));
      return row;
    }));
    $('properties').disabled=l.locked;
    const kind=$('typeSettings');kind.replaceChildren();
    const simple=(id,key)=>{
      $(id).value=l[key];$(id).onchange=()=>commit(()=>l[key]=$(id).value.trim()||l[key]);
    };
    simple('layerName','name');
    if(l.type==='widget')components.settings(kind,l,commit);
    if(l.type==='text'){
      const input=field(kind,'文字内容',el('input'));input.id='caption';input.maxLength=60;simple('caption','content');
      const row=el('div',undefined,'two');kind.append(row);
      const color=field(row,'文字颜色',el('input'));color.type='color';color.value=l.color;color.onchange=()=>commit(()=>l.color=color.value);
      const back=field(row,'底色',el('input'));back.type='checkbox';back.checked=l.back;back.onchange=()=>commit(()=>l.back=back.checked);
    }
    if(l.type==='sticker'||l.type==='image'){
      const select=field(kind,l.type==='image'?'素材库':'贴纸样式',el('select'));select.id='sprite';
      options(select,l.type==='image'?Object.fromEntries(assets().filter(a=>a.format!=='wav').map(a=>[a.id,a.name])):stickers,l.content);
      select.onchange=safe(async()=>{const next=select.value;if(l.type==='image')await load(next);if(l===selectedLayer())commit(()=>l.content=next)});
    }
    const {w:vw,h:vh}=layout(s);
    for(const [id,key,lo,hi] of [['lx',l.track?'dx':'x',l.track?-200:0,l.track?200:Math.round(vw)],['ly',l.track?'dy':'y',l.track?-200:0,l.track?200:Math.round(vh)],['lw','w',32,Math.round(vw)],['lh','h',20,Math.round(vh)]]){
      const input=$(id);Object.assign(input,{value:l[key],min:lo,max:hi});
      input.onchange=()=>commit(()=>l[key]=clamp(+input.value,lo,hi));
    }
    $('xpos').firstChild.textContent=l.track?'水平偏移 %':'中心 X';$('ypos').firstChild.textContent=l.track?'垂直偏移 %':'中心 Y';
    for(const [id,key,unit] of [['la','angle','°'],['lo','opacity','%']]){
      const input=$(id);input.value=l[key];set(id+'Text',l[key]+unit);let saved=false;
      input.oninput=()=>{if(!saved){snapshot();saved=true}l[key]=+input.value;set(id+'Text',l[key]+unit);redraw()};
      input.onchange=form;
    }
    $('followRow').hidden=l.type==='widget'||s.mode!=='face'&&!l.track;$('follow').checked=l.track;
    $('follow').onchange=()=>commit(()=>l.track=$('follow').checked);
    set('layerHint',l.locked?'已锁定。点击锁图标可继续编辑。':l.type==='games'&&s.games.active==='classic'?'自由投掷不显示玩法面板。切换到其他玩法后可编辑。':l.track?'偏移相对于脸宽和脸高。跟踪丢失时隐藏。':'拖动角点等比缩放。按 Alt 拖动可暂时关闭吸附，按 Shift 拖动可锁定方向。选中后用方向键微调，按住 Shift 每次移动 10。');
    outline();
  }
  function visible(l){return l.visible&&!l.locked&&(l.type!=='games'||s.games.active!=='classic')&&(!l.track||s.mode==='face')}
  function getBox(l){return l&&visible(l)?transform(l,stage.face):null}
  function outline(){
    if(!s)return;
    const {w,h,width,height,scale}=layout(s);
    if(ctx.canvas.width!==width||ctx.canvas.height!==height){ctx.canvas.width=width;ctx.canvas.height=height}
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
    if(!stage.info().ready)return;
    if(s.frame.safe&&edit()){
      ctx.save();ctx.strokeStyle='#9bffeea8';ctx.lineWidth=1.8;ctx.setLineDash([9,7]);ctx.strokeRect(w*.04,h*.05,w*.92,h*.90);ctx.restore();
    }
    if(!edit()){stage.drawGuide(ctx);return}
    if(stage.info().demo)return;
    const b=getBox(selectedLayer());if(!b)return;
    if(drag?.guides?.length){
      ctx.save();ctx.lineWidth=1.8;ctx.strokeStyle='#ffcc72';ctx.shadowColor='#301a01';ctx.shadowBlur=2;
      for(const guide of drag.guides){
        ctx.beginPath();
        if(guide.axis==='x'){ctx.moveTo(guide.at,0);ctx.lineTo(guide.at,h)}
        else {ctx.moveTo(0,guide.at);ctx.lineTo(w,guide.at)}
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rad);ctx.lineWidth=3;ctx.strokeStyle='#6ef6d9';
    ctx.shadowColor='#05201f';ctx.shadowBlur=4;ctx.strokeRect(-b.w/2,-b.h/2,b.w,b.h);
    for(const i of [-1,1])for(const j of [-1,1]){
      ctx.fillStyle='#fff';ctx.fillRect(i*b.w/2-7,j*b.h/2-7,14,14);
      ctx.strokeRect(i*b.w/2-7,j*b.h/2-7,14,14);
    }
    ctx.restore();
  }
  function coords(e){
    const rect=view.getBoundingClientRect(),{w,h}=layout(s);return [(e.clientX-rect.left)*w/rect.width,(e.clientY-rect.top)*h/rect.height];
  }
  view.addEventListener('pointerdown',e=>{
    if(!edit())return;e.stopImmediatePropagation();
    if(!stage.info().ready||stage.info().demo||drag||e.button!==0)return;
    const [x,y]=coords(e),current=selectedLayer(),b=getBox(current),p=b&&relative(b,x,y);
    const resize=b&&Math.abs(Math.abs(p.x)-b.w/2)<19&&Math.abs(Math.abs(p.y)-b.h/2)<19;
    const l=resize?current:[...s.layers].reverse().find(item=>{
      const box=getBox(item);if(!box)return false;
      const local=relative(box,x,y);return Math.abs(local.x)<=box.w/2&&Math.abs(local.y)<=box.h/2;
    });
    if(!l)return;
    select(l.id);const box=getBox(l);
    const peers=s.layers.filter(other=>other.type!=='games'||s.games.active!=='classic');
    drag={item:l,pointer:e.pointerId,init:{...l},box,x,y,resize,peers,len:Math.max(1,Math.hypot(x-box.x,y-box.y))};
    view.focus({preventScroll:true});
    view.setPointerCapture(e.pointerId);
  },true);
  view.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    const [x,y]=coords(e),{item,init,box,resize,len}=drag;
    if(!drag.saved){
      if(Math.hypot(x-drag.x,y-drag.y)<1)return;
      snapshot();drag.saved=true;
    }
    const {w,h}=layout(s);
    if(resize){
      const k=Math.min(w/init.w,h/init.h,Math.max(32/init.w,20/init.h,Math.hypot(x-box.x,y-box.y)/len));
      item.w=clamp(init.w*k,32,w);item.h=clamp(init.h*k,20,h);
    }else if(item.track){
      const f=stage.face;if(!f)return;
      const diff=relative({x:drag.x,y:drag.y,rad:f.a},x,y);
      item.dx=clamp(init.dx+100*diff.x/f.w,-200,200);item.dy=clamp(init.dy+100*diff.y/f.h,-200,200);
    }else{
      const dx=x-drag.x,dy=y-drag.y;
      const axis=e.shiftKey?(Math.abs(dx)>Math.abs(dy)?'x':'y'):'';
      const tolerance=snap.checked&&!e.altKey?Math.min(18,w*6/Math.max(1,view.getBoundingClientRect().width)):0;
      const next=snapPosition(init,{x:init.x+dx,y:init.y+dy},{w,h},drag.peers,tolerance,s.frame.safe);
      item.x=axis==='y'?init.x:next.x;item.y=axis==='x'?init.y:next.y;
      drag.guides=next.guides.filter(g=>!axis||g.axis===axis);
    }
    redraw();outline();
  });
  view.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId){drag=null;form()}});
  const hints={...moreHints,
    classic:'礼物和口令按投掷绑定触发，可同时发射并碰撞。切换玩法会清场。',
    vote:'开局后发 A 或 B 投票。绑定的礼物按件数累加。本局只计票，结束后显示结果。',
    combo:'开局后用礼物或弹幕试投。连续命中达到目标即获胜，躲避、拦截和跟踪中断都会打断连击。',
    rain:'开局后发送口令或指定礼物触发星雨，间隔 2 秒。其他绑定仍可投掷。'
  };
  function applyGame(){
    mark();stage.update(rule(),true);settings();form();
  }
  function settings(){
    const p=s.games;
    $('games').replaceChildren(...Object.entries(games).map(([id,title],i)=>{
      const row=el('div',undefined,id===p.active?'chosen':'');
      const pick=btn('',()=>{if(id!==p.active){p.active=id;applyGame()}});
      pick.dataset.game=id;pick.append(icon(['target','clock-play','chart-bar','comet','clock-play','target','sparkles','chart-bar'][i]),el('span',title));
      pick.disabled=!p.enabled.includes(id);
      const check=el('input');check.type='checkbox';check.checked=!pick.disabled;check.disabled=id===p.active;
      check.setAttribute('aria-label','启用'+title);
      check.onchange=()=>{p.enabled=check.checked?[...p.enabled,id]:p.enabled.filter(x=>x!==id);mark();settings()};
      row.append(pick,check);return row;
    }));
    const box=$('settings');box.replaceChildren();
    const mode=p.active;
    const input=(name,key,min,max)=>{
      const v=field(box,name,el('input'));v.id='game_'+key;v.value=p[key];
      if(min)Object.assign(v,{type:'number',min,max});else v.maxLength=max;
      v.onchange=()=>{
        const next=min?clamp(+v.value,min,max):v.value.trim();
        if(!next||key==='a'&&next===p.b||key==='b'&&next===p.a){v.value=p[key];return toast('队名不能重复或为空')}
        p[key]=next;applyGame();
      };
    };
    const gift=(key,title)=>{
      const input=field(box,title,el('select'));input.id='game_'+key;
      options(input,{'':'不绑定',...Object.fromEntries(s.rules.map(r=>[r.id,r.name+(r.enabled?'':' · 停用')]))},p[key]);
      input.onchange=()=>{
        const next=input.value;
        if(mode==='vote'&&next&&next===p[key==='giftA'?'giftB':'giftA']){input.value=p[key];return toast('两队礼物不能相同')}
        p[key]=next;applyGame();
      };
    };
    if(advanced(mode)){
      input('本局时间 / 秒','roundSeconds',10,3600);
      if(mode==='extend'){input('目标积分','target',1,1000000);input('加时口令','boost',0,16)}
      if(mode==='extend'||mode==='fortune'){input('每次加时 / 秒','extra',1,180);input('总加时上限 / 秒','extraLimit',1,3600)}
      if(mode==='raid'){input('守卫生命值','hp',1,1000000);input('单件伤害','damage',1,999);input('攻击口令','attack',0,16)}
      if(mode==='arena'){input('A 队名称','a',0,8);input('B 队名称','b',0,8);input('获胜积分','teamGoal',1,1000000);input('单件积分','teamPower',1,999)}
      if(mode==='arena'||mode==='raid')input('每点所需点赞','likeUnit',1,10000);
      if(mode==='fortune'){
        input('抽取口令','drawWord',0,16);input('冷却 / 秒','drawGap',1,60);
        ['星尘 +5','加时 +1 星','双倍 10 秒','星雨 +10'].forEach((name,i)=>{
          const pct=Math.round(p.weights[i]*100/p.weights.reduce((a,b)=>a+b,0));
          const n=field(box,name+' · '+pct+'%',el('input'));
          Object.assign(n,{type:'number',min:0,max:100,value:p.weights[i],title:'相对权重，0 表示关闭'});
          n.onchange=()=>{
            const next=clamp(+n.value,0,100);
            if(!next&&!p.weights.some((v,j)=>v&&j!==i)){n.value=p.weights[i];return toast('至少保留一种事件')}
            p.weights[i]=next;applyGame();
          };
        });
      }
      const quiet=field(box,'减弱动效',el('input'));quiet.type='checkbox';quiet.checked=p.quiet;
      quiet.onchange=()=>{p.quiet=quiet.checked;mark();stage.update(rule())};
    }
    if(['combo','vote'].includes(mode))input('本局时间 / 秒',mode==='vote'?'voteSeconds':'seconds',10,300);
    if(mode==='combo')input('连续命中目标','goal',1,99);
    if(mode==='vote'){
      input('A 队名称','a',0,8);gift('giftA','A 队礼物');input('B 队名称','b',0,8);gift('giftB','B 队礼物');
    }
    if(mode==='rain'){input('触发口令','keyword',0,12);gift('rainGift','触发礼物');input('每场星星数量','amount',8,48)}
    set('gameHint',hints[mode]+' 修改参数会重置本局。');$('editGameLayer').hidden=mode==='classic';
  }
  $('editGameLayer').onclick=()=>{tab('layer');select(s.layers.find(l=>l.type==='games').id)};
  $('playMode').onclick=()=>tab('game');
  $('startRound').onclick=safe(async()=>{stage.unlock();await stage.startRound()});
  $('endRound').onclick=()=>stage.endRound();
  for(const [id,k] of [['voteA','a'],['voteB','b'],['shower','rain']]){
    $(id).onclick=()=>{
      const n=stage.accept({platform:'douyin',type:'chat',msgId:crypto.randomUUID(),content:k==='rain'?s.games.keyword:k},true);
      if(!n)toast('请稍候再试，当前口令在冷却中');
    };
  }
  async function refresh(){
    const devices=await cameras();const prev=$('devices').value;
    options($('devices'),{'':'默认摄像头',...Object.fromEntries(devices.map((d,i)=>[d.deviceId,d.label||'设备 '+(i+1)]))},devices.some(d=>d.deviceId===prev)?prev:'');
  }
  $('refreshCam').onclick=safe(refresh);
  for(const id of ['camera','mock'])$(id).onclick=safe(async()=>{
    stage.unlock();await stage.goLive(id,$('devices').value);if(id==='camera')await refresh();
  });
  $('stopCam').onclick=safe(()=>stage.stopLive());
  $('mirror').onchange=()=>{s.mirror=$('mirror').checked;mark();stage.update(rule(),true)};
  function monitor(a){
    if(!s)return;
    const face=a.mode==='face',live=!!a.live||a.requested;
    $('inputDock').hidden=!face;
    if(face){
      $('camera').hidden=$('mock').hidden=$('devices').hidden=$('refreshCam').hidden=live;
      $('stopCam').hidden=!live;
      $('inputState').classList.toggle('connected',live);
      set('inputState',a.requested?'请求视频中…':live?(a.live==='mock'?'模拟摄像头':'摄像头')+' · '+a.sourceSize?.join(' × '):a.custom?'本机视频':'示例视频');
      if(live){$('seek').hidden=true;$('spacer').hidden=false;$('demo').hidden=true;$('reset').disabled=true}
      $('play').title=live?'关闭实时输入':'播放或暂停';
    }
    const r=a.round,key=[r.mode,r.phase,a.ready,a.demo].join('|');
    if(key!==gameKey){
      gameKey=key;
      const running=r.phase==='running',classic=r.mode==='classic';
      set('playMode',games[r.mode]+' ›');
      $('playDock').hidden=a.demo;
      $('startRound').hidden=classic;$('startRound').disabled=!a.ready;
      set('startRound',running?'重新开始':'开始本局');
      $('endRound').hidden=classic||!running;
      $('voteA').hidden=$('voteB').hidden=r.mode!=='vote'||!running;
      $('shower').hidden=r.mode!=='rain'||!running;
      $('pair').hidden=$('balls').hidden=!classic;
    }
    set('roundState',r.mode==='classic'?'':r.phase==='idle'?'等待开局':(r.verdict||'')+
      (advanced(r.mode)?'  '+summary(r):r.mode==='vote'?'  '+r.a+' ∶ '+r.b:r.mode==='rain'?'  '+r.showers+' 场':'  '+r.streak+' 连击')+(r.remaining&&r.phase==='running'?' · '+r.remaining+'s':''));
    if(!a.demo&&r.phase!=='running')$('send').disabled=true;
    outline();
  }
  function bind(){
    if(historyOwner!==scene()){undo.length=redo.length=0;selected=undefined;drag=null;historyOwner=scene()}
    s=scene();$('mirror').checked=s.mirror;
    if(s.mode==='face')refresh().catch(()=>{});
    settings();form();
  }
  function refreshTab(){
    view.parentElement.classList.toggle('edit',edit());if(s){form();settings();outline()}
  }
  return {bind,monitor,refreshTab,image,add,select,commit,selectedLayer,reframe(){undo.length=redo.length=0;redraw();form()}};
}
