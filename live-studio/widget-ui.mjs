import {format,presets,layout,resize,arrange,defaults,widgetNames,widgetSize,events,themes,menuRows,menuRow,clock} from './widgets.mjs';
import {layer} from './layers.mjs';
import {paint} from './widget-art.mjs';
import {load,media,verifyImage,wav} from './media.mjs';
const maps=o=>Object.fromEntries(Object.entries(o).map(([k,a])=>[k,a[0]]));
const palette=maps(themes);
export function componentsUI({$,el,field,options,toast,scene,rule,stage,pg,tab,editor,uid,mark,assets,api,choose,thumb,draw,project,assetData,dirty,referenced,drop,createDemo}){
 const box=$('designBox'),root=$('designBody');
 const error=msg=>{if(box.open)$('designError').textContent=msg;else toast(msg)};
 const run=fn=>async(...args)=>{try{$('designError').textContent='';await fn(...args)}catch(e){error(e.message)}};
 function button(text,fn,id='',cls=''){const b=el('button',text,cls);b.type='button';if(id)b.id=id;b.onclick=run(fn);return b}
 function block(p,cls='wxRow'){const v=el('div',undefined,cls);p.append(v);return v}
 function dialog(title,style=''){
   root.replaceChildren();box.className=style;$('designError').textContent='';$('designTitle').textContent=title;
   if(!box.open)box.showModal();
 }
 $('designClose').onclick=()=>box.close();
 function input(p,title,id,value,fn=null,items=null){
   const e=field(p,title,el(items?'select':'input'));if(id)e.id=id;
   if(items)options(e,items,value);else e.value=value;
   if(fn)e.onchange=run(()=>fn(e.value,e));return e;
 }
 function number(p,title,id,v,min,max,fn=null){
   const e=input(p,title,id,v);Object.assign(e,{type:'number',min,max});
   if(fn)e.onchange=run(()=>{const next=Math.min(max,Math.max(min,Math.round(+e.value)));e.value=next;fn(next)});
   return e;
 }
 function toggle(p,title,id,value,fn){
   const e=field(p,title,el('input'));Object.assign(e,{type:'checkbox',checked:value,id});
   e.parentElement.className='switch';e.onchange=run(()=>fn(e.checked));return e;
 }
 function design(){
   const s=scene(),a=s.frame;
   dialog('输出画幅与安全区');
   const node=block(root,'wxForm'),sizes=block(node,'two');
   const width=number(sizes,'宽度 / px','frameW',a.width,320,1920);
   const height=number(sizes,'高度 / px','frameH',a.height,320,1920);
   width.step=height.step=2;
   const key=a.width+'x'+a.height;
   const list=input(node,'常用画幅','framePreset',presets[key]?key:'custom',v=>{
     if(v!=='custom')[width.value,height.value]=v.split('x');
   },presets);
   width.oninput=height.oninput=()=>list.value='custom';
   node.prepend(list.parentElement);
   const safe=toggle(node,'编辑图层时显示安全区','frameSafe',a.safe,()=>{});
   const auto=toggle(node,'切换比例时自动排布常用组件','autoArrange',true,()=>{});
   node.append(el('p','按画幅等比裁切人物和场景，图层位置随比例调整。更改画幅后请检查边缘，OBS 浏览器源应设为相同尺寸。'),
     el('p','宽高为 320–1920 偶数，最多 1920 × 1080 像素，长边不超过短边 3 倍。'));
   node.append(button('应用到预览',()=>{
     const next=format(+width.value,+height.value,safe.checked);
     resize(s,next,auto.checked&&a.width*next.height!==a.height*next.width);editor().reframe();box.close();refresh();
   },'applyFrame','primary'));
 }
 $('frameSettings').onclick=$('framePicker').onclick=run(design);
 $('lowPower').onchange=()=>stage.power($('lowPower').checked);
 const pick=(id)=>{tab('layer');editor().select(id)};
 const make=(kind,v={},a={})=>{
   const [w,h]=widgetSize[kind];
   return layer('widget',uid(),{name:widgetNames[kind],widget:{...defaults(kind),...a},w,h,...v});
 };
 function add(kind){
   const s=scene(),{w,h}=layout(s),n=s.layers.filter(l=>l.widget).length;
   const item=make(kind,{x:Math.round(w/2),y:Math.round(h*.5)+n%4*30});
   if(kind==='wish')item.widget.match=s.rules[0].name;
   if(kind==='rank')item.widget.rows=3;
   if(kind==='ticker'){item.widget.filters=['chat'];item.widget.template='{昵称}   {弹幕}';item.widget.mode='pop'}
   tab('layer');editor().add(item);
 }
 function deck(s){
   const {w,h}=layout(s),tall=h>w,wide=w>=1100;
   const entries=[];
   function place(kind,x,y,b,d,cfg={},title){
     const obj=make(kind,{x:Math.round(x),y:Math.round(y),w:b,h:d},cfg);
     if(title)obj.name=title;entries.push(obj);
   }
   if(tall){
     place('timer',190,132,310,106,{theme:'mint',step:5},'加播倒计时');
     place('wish',w-190,132,310,106,{goal:100,match:s.rules[0].name,theme:'ink'},'今天的心愿');
     place('menu',w/2,h-143,650,164,{columns:2,gap:6,font:21},'礼物互动指南');
     place('chat',w/2,h-350,650,210,{rows:4,font:23,bg:77},'互动现场');
   }else if(wide){
     place('timer',185,145,274,100,{step:5},'加播倒计时');
     place('menu',209,353,322,280,{gap:6,font:20},'礼物互动指南');
     place('chat',270,h-125,442,176,{rows:3,font:21},'互动现场');
     place('wish',w-200,153,302,116,{goal:100,match:s.rules[0].name,theme:'ink'},'今天的心愿');
     place('rank',w-200,319,302,182,{rows:3,font:21},'点赞榜');
     place('line',w-200,h-147,302,184,{rows:3},'互动排队');
   }else{
     place('timer',175,137,282,92,{step:5});place('wish',w-175,137,282,92,{goal:100,theme:'ink'});
     place('chat',w/2,h-117,Math.floor(w-72),160,{rows:3});
   }
   if(s.layers.length+entries.length>25)throw Error('没有足够的空闲图层');
   s.layers.push(...entries);arrange(s);
 }
 $('studioDemo').onclick=run(()=>createDemo(deck));
 $('portraitDemo').onclick=run(()=>createDemo(deck,true));
 $('buildDeck').onclick=run(()=>{
   if(scene().layers.some(l=>l.widget))throw Error('场景已有组件。请在空白场景创建布局，或单独添加。');
   editor().commit(()=>deck(scene()));populate();
 });
 function populate(){
   const list=$('placed');list.replaceChildren();
   for(const l of scene().layers.filter(l=>l.widget)){
     const b=button('',()=>pick(l.id));b.append(el('b',l.name),el('small',(l.visible?'':'隐藏 · ')+widgetNames[l.widget.kind]+' ›'));list.append(b);
   }
   if(!list.children.length)list.append(el('p','还没有组件。选择上方类型直接添加。'));
 }
 for(const [k,title] of Object.entries(widgetNames)){
   const b=button(title,()=>add(k),'addWidget-'+k);
   $('components').append(b);
 }
 $('widgetsManage').onclick=$('layerWidgets').onclick=$('widgetTab').onclick=()=>tab('widget');
 $('resetPosition').onclick=()=>{
   const l=editor().selectedLayer();if(!l||l.locked)return;
   const [w,h]=l.widget?widgetSize[l.widget.kind]:[l.w,l.h],a=layout(scene());
   editor().commit(()=>Object.assign(l,{x:Math.round(a.w/2),y:Math.round(a.h/2),angle:0,dx:0,dy:-75,w,h,opacity:100}));
 };
 const chatUrl=location.origin+'/source?chat';
 $('widgetSource').onclick=run(async()=>{await navigator.clipboard.writeText(chatUrl);toast('已复制透明弹幕源，需添加并播出弹幕姬')});
 function settings(parent,l,commit){
   const a=l.widget,k=a.kind;
   const assign=(key,v)=>commit(()=>{if(key==='source'&&v!==a.source)a.match='';a[key]=v});
   const num=(p,title,key,min,max)=>number(p,title,'w-'+key,a[key],min,max,v=>assign(key,v));
   const choice=(p,title,key,items)=>input(p,title,'w-'+key,a[key],v=>assign(key,v),items);
   const text=(p,title,key,n)=>{const t=input(p,title,'w-'+key,a[key],v=>assign(key,v.trim()||(['keyword','template'].includes(key)?a[key]:'')));t.maxLength=n;return t};
   if(k==='menu'){
     parent.append(button('制作礼物菜单 · 导出 PNG',()=>menu(l,commit),'makeMenu','primary'));
     toggle(parent,'自动加入新绑定','w-sync',a.sync,v=>assign('sync',v));
   }
   if(k==='ticker')text(parent,'文字模板','template',110);
   if(k==='timer'){
     const pair=block(parent,'two');num(pair,'起始 / 秒','seconds',0,86400);num(pair,'每单位加减秒','step',-3600,3600);
   }
   if(['timer','counter'].includes(k))choice(parent,'计数来源','source',events);
   if(['counter','wish'].includes(k))num(parent,'目标值','goal',1,1e9);
   if(['timer','counter','wish'].includes(k)&&(k==='wish'||['gift','chat'].includes(a.source))){
     text(parent,a.source==='chat'?'指定口令':'指定礼物全名','match',80).placeholder='留空不限';
   }
   if(k==='line'){text(parent,'报名口令','keyword',32);num(parent,'人数上限','limit',1,500)}
   if(k==='chat'||k==='ticker'){
     choice(parent,'显示方式','mode',k==='chat'?{list:'滚动列表',fly:'横向飘屏'}:{list:'常规',pop:'弹出',float:'上浮',type:'打字机'});
     if(['fly','type'].includes(a.mode))num(parent,'速度','speed',20,500);
     text(parent,'仅包含关键词','match',80).placeholder='留空显示全部';
     num(parent,'最低礼物总价值','minValue',0,1e9);
     const checks=block(parent,'wxChecks');
     for(const [key,label] of Object.entries(events))toggle(checks,label.slice(0,2),'show-'+key,a.filters.includes(key),on=>assign('filters',on?[...a.filters,key]:a.filters.filter(i=>i!==key)));
     if(k==='ticker')parent.append(el('p','支持 {昵称} {弹幕} {礼物} {数量} {累计} {点赞总数} {礼物总数} {弹幕总数}'));
   }
   if(['chat','history'].includes(k))toggle(parent,'显示头像','w-avatars',a.avatars,v=>assign('avatars',v));
   const pair=block(parent,'two');choice(pair,'样式','theme',palette);num(pair,'字号','font',12,64);
   const next=block(parent,'two');num(next,'底色强度 %','bg',0,100);
   if(['chat','line','history','rank','jobs'].includes(k))num(next,'显示条数','rows',1,12);
   else num(next,'圆角','radius',0,60);
 }
 function menu(l,commit,reset=false){
   const s=scene(),a=reset?defaults('menu'):structuredClone(l.widget);
   let title=l.name,base='grid',rows;
   dialog('礼物菜单制作','wxDesign');
   const grid=block(root,'wxColumns'),left=block(grid,'wxForm'),right=block(grid,'wxForm');
   const wrap=block(left,'wxPreview'),cv=el('canvas');wrap.append(cv);
   const brush=StarScene(cv,{brushes:true});
   function render(){
     const count=Math.ceil(menuRows(a,s).length/a.columns);
     const w=Math.max(l.w,306*a.columns),h=Math.max(116,60+Math.max(count,1)*(54+a.gap));
     cv.width=w;cv.height=h;
     const c=cv.getContext('2d');c.save();c.translate(w/2,h/2);
     paint(c,{...l,name:title,w,h,widget:a},s,stage.widgets,0,brush,media);c.restore();
     wrap.dataset.base=base;
     $('menuSize').textContent=w+' × '+h+' px · 透明 PNG';
   }
   left.append(el('small','',''));left.lastChild.id='menuSize';
   const baseTools=block(left,'two');
   input(baseTools,'菜单标题','menuTitle',title,v=>{title=v.trim().slice(0,22)||l.name;render()}).maxLength=22;
   input(baseTools,'预览底色','menuBackdrop',base,v=>{base=v;render()},{grid:'透明格',black:'深色',white:'白色'});
   const skin=block(left,'two');
   input(skin,'配色','menuTheme',a.theme,v=>{a.theme=v;render()},palette);
   const num=(p,label,k,min,max)=>number(p,label,'menu-'+k,a[k],min,max,v=>{a[k]=v;render()});
   num(skin,'每行项目','columns',1,4);
   for(const [t,k,n,u,y,m] of [['项目间距','gap',32,'字号','font',64],['圆角','radius',60,'边框','border',8]]){
     const pair=block(left,'two');num(pair,t,k,0,n);num(pair,u,y,y==='font'?12:0,m);
   }
   num(left,'背景不透明度 %','bg',0,100);
   const head=block(right);
   head.append(button('同步礼物绑定',()=>{
      const all=menuRows({...a,sync:true,menu:[]},s);
      rows=all.map(r=>({...r,detail:rows.find(x=>r.ref?x.ref===r.ref:x.name===r.name)?.detail||''}));
      a.menu=rows;a.sync=false;items();
   },'syncMenu'),button('＋ 添加一行',()=>{
     if(rows.length>=80)throw Error('最多 80 项');
     rows.push({ref:'',name:'新礼物',caption:'互动',detail:'',icon:'star',enabled:true});items();list.lastElementChild.scrollIntoView({block:'nearest'});
   },'menuAdd'),button('恢复默认',()=>menu(l,commit,true),'menuDefault'));
   const list=block(right,'wxMenuList');
   rows=menuRows(a,s);a.menu=rows;a.sync=false;
   function items(){
     list.replaceChildren();
     rows.forEach((row,i)=>{
       const entry=block(list,'wxEntry'),actions=block(entry);
       actions.append(el('b',String(i+1).padStart(2,'0')),el('span','','grow'));
       const move=to=>{if(to<0||to>=rows.length)return;rows.splice(to,0,...rows.splice(i,1));items()};
       actions.append(button('上移',()=>move(i-1)),button('下移',()=>move(i+1)),button('复制名称',()=>navigator.clipboard.writeText(row.name)),button('删除',()=>{rows.splice(i,1);items()},'','danger'));
       const pair=block(entry,'two');
       for(const [k,t] of [['name','名称'],['caption','正文']]){
          const v=input(pair,t,'',row[k]);v.maxLength=36;v.oninput=()=>{row[k]=v.value;render()};
       }
       const sub=block(entry,'two');
       input(sub,'礼物图标','',row.icon,async v=>{await load(v);row.icon=v;render()},
        {...Object.fromEntries(StarMaterials.ids.map(i=>[i,StarMaterials.catalog[i].name])),star:'星星',heart:'爱心',box:'礼盒',...Object.fromEntries(assets().filter(x=>x.format!=='wav').map(x=>[x.id,x.name]))});
       const detail=input(sub,'副标题','',row.detail);detail.maxLength=48;detail.oninput=()=>{row.detail=detail.value;render()};
     });
     render();
   }
   const foot=block(root,'wxFoot');
   foot.append(el('small','同步会用当前绑定重建列表，保留副标题。应用后为独立菜单，可在图层面板开启追加新绑定。'),button('导出 PNG',()=>{
      const link=el('a');link.href=cv.toDataURL('image/png');link.download='星落礼物菜单.png';link.click();
   },'menuExport'),button('应用菜单',()=>{
     if(!rows.length||rows.length>80||rows.some(r=>!r.name.trim()))throw Error('请保留 1–80 项，名称不能为空');
     const {w,h}=layout(s),k=Math.min(1,w*.95/cv.width,h*.95/cv.height);
     const width=Math.max(32,Math.round(k*cv.width)),height=Math.max(20,Math.round(k*cv.height));
     if(Math.ceil(rows.length/a.columns)*14>height-48)throw Error('行数过多，请增加列数、减少项目或直接导出 PNG');
     commit(()=>{l.widget=a;l.name=title;l.w=width;l.h=height;
       l.x=Math.round(Math.max(width/2,Math.min(w-width/2,l.x)));l.y=Math.round(Math.max(height/2,Math.min(h-height/2,l.y)))});
     box.close();
   },'menuApply','primary'));
   items();
 }
 let controlsKey='',lastUpdate=0;
 function refresh(){
   if(!scene())return;
   const s=scene();
   $('framePicker').textContent=s.frame.width+' × '+s.frame.height;
   const on=pg.info().sync;
   $('runLane').options[1].disabled=!on;if(!on)$('runLane').value='preview';
   const lane=$('runLane').value==='program'?pg:stage;
   const current=lane.current;
   if(!current)return;
   const widgets=current.layers.filter(l=>l.widget&&['timer','wish','counter','line','rank','stats','history','chat'].includes(l.widget.kind));
   $('widgetsRun').hidden=!widgets.length&&!on;
   const key=[current.id,lane===stage,...widgets.map(l=>l.id+l.name)].join('/');
   const controls=$('widgetControls');
   if(key!==controlsKey){
     controlsKey=key;controls.replaceChildren();
     if(!widgets.length)controls.append(el('small','当前画面没有可调组件'));
     for(const l of widgets){
       const row=block(controls);row.dataset.control=l.id;
       const op=(label,type,val)=>button(label,()=>{lane.control(l.id,type,val);lastUpdate=0;refresh()});
       row.append(el('b',l.name),el('small',''),el('span','','grow'));
       if(l.widget.kind==='timer'){
         const pause=op('暂停','pause');pause.dataset.timer='1';
         row.append(op('−1 分','time',-60),op('＋1 分','time',60),pause);
       }
       if(l.widget.kind==='line')row.append(op('下一位','next'),button('管理',()=>waiting(l,lane)));
       row.append(op('重置','reset'));
     }
   }
   if(performance.now()-lastUpdate<160)return;lastUpdate=performance.now();
   for(const [i,l] of widgets.entries()){
     const row=controls.children[i],x=lane.widgets.state(l),a=l.widget;
     row.querySelector('small').textContent=a.kind==='timer'?clock(x.ms):a.kind==='line'?(x.called?'已叫 '+x.called+' · ':'')+x.rows.length+' 位':
      a.kind==='rank'?(x.rows[0]?.nick||'暂无')+' '+(x.rows[0]?.n||''):a.kind==='stats'?'礼物 '+lane.widgets.totals.gift:
      ['history','chat'].includes(a.kind)?x.rows.length+' 条':x.count+' / '+a.goal;
     if(a.kind==='timer')row.querySelector('[data-timer]').textContent=x.paused?'继续':'暂停';
   }
 }
 function waiting(l,lane){
   dialog('排队管理 · '+(lane===pg?'播出':'预览'));
   const s=lane.current;
   function list(){
     root.replaceChildren();
     const x=lane.widgets.state(l);
     root.append(el('p','发送「'+l.widget.keyword+'」报名 · '+(x.called?'已叫号 '+x.called:'未叫号')));
     const act=(op,id)=>{if(lane.current!==s||lane===pg&&!pg.info().sync)throw Error('画面已切换');lane.control(l.id,op,id);list()};
     for(const [i,r] of x.rows.entries()){
       const row=block(root);row.append(el('b',(i+1)+' · '+r.nick),el('span','','grow'),button('置顶',()=>act('first',r.id)),button('移除',()=>act('remove',r.id)));
     }
     root.append(button('叫下一位',()=>act('next'),'callNext','primary'),button('刷新名单',list));
   }
   list();
 }
 $('runLane').onchange=()=>{controlsKey='';lastUpdate=0;refresh()};
 setInterval(refresh,400);
 function library(bind){
   dialog('素材库与批量管理','wxDesign');
   const selected=new Set(),tools=block(root),query=el('input'),category=el('select'),tag=el('select');
   query.id='assetSearch';query.placeholder='搜索素材名称 / 分类';category.id='assetType';tag.id='assetTag';
   options(category,{'':'所有类型',image:'静态图',gif:'GIF',wav:'声音',used:'使用中',free:'闲置'},'');
   const data=assetData();
   function tags(){options(tag,{'':'所有分类',...Object.fromEntries(assets().filter(a=>a.tag).map(a=>[a.tag,a.tag]))},'')}
   tags();
   const list=el('div',undefined,'wxAssets'),count=el('small'),foot=el('div',undefined,'wxFoot');
   const used=id=>project().scenes.some(s=>referenced(s,id))||referenced(null,id);
   function filter(){
     const key=query.value.trim().toLowerCase(),k=category.value;
     return assets().filter(a=>(!tag.value||a.tag===tag.value)&&(a.name+' '+(a.tag||'')).toLowerCase().includes(key)&&
      (!k||(k==='used'?used(a.id):k==='free'?!used(a.id):k==='image'?!['gif','wav'].includes(a.format):a.format===k)));
   }
   const summary=()=>count.textContent='已选 '+selected.size+' / '+assets().length+' 项';
   function render(){
     list.replaceChildren();const rows=filter();
     if(!rows.length)list.append(el('p','暂无匹配素材。可批量导入 PNG、JPEG、WebP、GIF 和音效。'));
     for(const a of rows){
       const card=block(list,'wxAsset'),top=block(card);
       const pick=el('input');pick.type='checkbox';pick.checked=selected.has(a.id);pick.setAttribute('aria-label','选择 '+a.name);
       pick.onchange=()=>{if(pick.checked)selected.add(a.id);else selected.delete(a.id);summary()};
       top.append(pick,el('small',(a.tag||'未分类')+' · '+(used(a.id)?'使用中':'闲置')));
       if(a.format==='wav'){
         const audio=el('audio');audio.controls=true;audio.preload='none';audio.src='/assets/'+a.id;card.append(audio);
       }else{
         const pic=el('img');pic.src='/assets/'+a.id;pic.alt=a.name;card.append(pic);
       }
       card.append(el('b',a.name));
       const actions=block(card);
       actions.append(button('绑定',async()=>{await bind(a,'skin');box.close()}));
       if(a.format!=='wav')actions.append(button('加到图层',async()=>{await bind(a,'layer');box.close()}));
       actions.append(button('试投',async()=>{
          if(stage.info().demo||stage.info().round.phase!=='running')throw Error('请先进入可用的预览玩法');
          await load(a.id);stage.unlock();await stage.previewAsset(rule(),a);box.close();
       }));
     }
     summary();
   }
   async function batch(op){
     if(!selected.size)throw Error('请先选择素材');
     if(op==='delete'){
       if(dirty())throw Error('请先保存项目');
       if([...selected].some(used))throw Error('所选素材仍被场景或播出版本使用，已取消整批操作');
       if(!confirm('确认删除 '+selected.size+' 项闲置素材？'))return;
     }
     const d=await api('assets',{revision:data.revision,ids:[...selected],op,tag:tagName.value.trim()});
     data.assets=d.assets;data.revision=d.revision;
     if(op==='delete')for(const id of selected)drop(id);
     selected.clear();tags();render();draw();
   }
   const file=el('input');file.type='file';file.multiple=true;file.hidden=true;file.accept='image/png,image/jpeg,image/gif,image/webp,audio/ogg,audio/wav,audio/mpeg,audio/x-wav';
   file.onchange=run(async()=>{
     const files=[...file.files];file.value='';let failed=[];
     for(const f of files){
       try{
         const sound=f.type.startsWith('audio/');
         if(!sound)await verifyImage(f);
         const a=await api('media?name='+encodeURIComponent(f.name),sound?await wav(f):f,true);
         if(!assets().some(x=>x.id===a.id))data.assets.push(a);
         selected.add(a.id);
       }catch(e){failed.push(f.name+' · '+e.message)}
     }
     render();draw();if(failed.length)error(failed.join(' / '));
   });
   tools.append(query,category,tag,button('批量导入',()=>file.click(),'assetUpload','primary'),file);
   root.append(list,foot);const tagName=el('input');tagName.id='tagName';tagName.maxLength=16;tagName.placeholder='分类名，留空取消';
   foot.append(count,button('全选筛选结果',()=>{filter().forEach(a=>selected.add(a.id));render()},'assetAll'),button('取消选择',()=>{selected.clear();render()}),tagName,
     button('批量分类',()=>batch('tag'),'assetGroup'),button('删除闲置项',()=>batch('delete'),'assetRemove','danger'));
   query.oninput=category.onchange=tag.onchange=render;render();
   box.onclose=()=>{for(const a of list.querySelectorAll('audio'))a.pause();box.onclose=null};
 }
 function batchRules(){
   dialog('批量设置投掷绑定');
   const s=scene(),checks=[];
   const tools=block(root);tools.append(button('全选',()=>checks.forEach(x=>x.checked=true)),button('反选',()=>checks.forEach(x=>x.checked=!x.checked)));
   const list=block(root,'wxForm');
   for(const r of s.rules)checks.push(toggle(list,r.name,'',r===rule(),()=>{}));
   const controls=block(root,'two');
   const enabled=input(controls,'启用状态','batchEnabled','',null,{'':'保持原值',yes:'启用',no:'停用'});
   const size=number(controls,'尺寸 · 0 不修改','batchSize',0,0,200);
   root.append(button('应用到预览',()=>{
     if(!checks.some(x=>x.checked))throw Error('请选择绑定');
     const n=+size.value;if(!Number.isInteger(n)||n&&n<44||n>200)throw Error('尺寸须为 44–200');
     s.rules.forEach((r,i)=>{if(!checks[i].checked)return;if(enabled.value)r.enabled=enabled.value==='yes';if(n)r.size=n});
     mark();draw();box.close();
   },'batchApply','primary'));
 }
 $('batchRules').onclick=run(batchRules);
 return {settings,refresh,populate,library,chatUrl};
}
