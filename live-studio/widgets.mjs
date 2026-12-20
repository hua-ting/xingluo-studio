// Output pixels, layout coordinates, and the 1280×720 physics world are distinct.
export const presets={'1280x720':'横屏 720p','1920x1080':'横屏 1080p','720x1280':'竖屏 720p','1080x1920':'竖屏 1080p','960x720':'标准 4∶3','1080x1080':'方形 1∶1',custom:'自定义'};
export function format(width=1280,height=720,safe=true){
 if(![width,height].every(n=>Number.isInteger(n)&&n>=320&&n<=1920&&n%2===0)||width*height>2073600||Math.max(width/height,height/width)>3||typeof safe!=='boolean')
   throw Error('宽高须为 320–1920 的偶数，最多 207 万像素，长短边比例不超过 3');
 return {width,height,safe};
}
export function layout(s){
 const {width,height}=s.frame||format(),scale=Math.min(width,height)/720;
 const w=width/scale,h=height/scale;
 // Keep the whole target in view as much as possible. Tall shots leave room above and below the performer.
 const zoom=Math.max(w/1280,h/720),dx=(w-1280*zoom)/2,dy=(h-720*zoom)/2;
 return {width,height,scale,w,h,zoom,dx,dy};
}
export function projectFace(f,s){
 if(!f)return null;
 const {zoom,dx,dy}=layout(s);
 return {...f,x:dx+zoom*f.x,y:dy+zoom*f.y,w:f.w*zoom,h:f.h*zoom};
}
export function arrange(s){
 const {w,h}=layout(s),portrait=h>=1040,wide=w>=1100;
 const used=new Set();
 for(const l of s.layers){
   if(!l.widget||l.locked)continue;
   const k=l.widget.kind;
   if(used.has(k))continue;used.add(k);
   const wideSlots={timer:[185,145,274,100],wish:[w-200,153,302,116],menu:[209,353,322,280,1],chat:[270,h-125,442,176],rank:[w-200,319,302,182],line:[w-200,h-147,302,184]};
   const tallSlots={timer:[190,149,310,100],wish:[w-190,149,310,100],menu:[w/2,h-146,650,166,2],chat:[w/2,h-331,650,174],rank:[190,293,310,156],line:[w-190,293,310,156]};
   const compactSlots={timer:[w*.26,129,Math.min(310,w*.43),88],wish:[w*.74,129,Math.min(310,w*.43),88],
     menu:[w*.5,247,Math.min(650,w*.9),126,2],chat:[w*.5,h-95,Math.min(650,w*.9),137],line:[w*.78,h-251,Math.min(258,w*.35),138],rank:[w*.22,h-251,Math.min(258,w*.35),138]};
   const slot=(wide?wideSlots:portrait?tallSlots:compactSlots)[k];if(!slot)continue;
   const [x,y,width,height,cols]=slot.map(Math.round);
   Object.assign(l,{x,y,w:width,h:height});
   if(cols)l.widget.columns=cols;
 }
}
export function resize(s,frame,auto=false){
 const a=layout(s),b=layout({frame});
 const fit=(v,d,max)=>Math.round(Math.max(d/2,Math.min(max-d/2,v)));
 for(const l of s.layers){
   const k=Math.min(1,b.w/l.w,b.h/l.h);
   l.w=Math.max(32,Math.floor(l.w*k));l.h=Math.max(20,Math.floor(l.h*k));
   l.x=fit(l.x*b.w/a.w,l.w,b.w);l.y=fit(l.y*b.h/a.h,l.h,b.h);
 }
 s.frame=frame;if(auto)arrange(s);
}
export const widgetNames={menu:'礼物菜单',chat:'弹幕姬',timer:'加播倒计时',counter:'计数挑战',rank:'点赞榜',wish:'心愿单',line:'排队助手',history:'礼物历史',jobs:'事件队列',stats:'互动统计',ticker:'动态文字'};
export const themes={mint:['深海薄荷','#101c31','#76f2d1','#effffa'],plum:['莓果紫','#2b193e','#f6baff','#fff4ff'],sky:['晴空蓝','#0b2747','#83ceff','#e8f6ff'],warm:['暖橙','#351e18','#ffc17c','#fff6eb'],rose:['樱花粉','#421b2d','#ffacc6','#fff3f8'],lime:['青柠','#182d23','#c4f28d','#f6ffec'],ink:['黑金','#18191e','#ffda84','#ffffff'],paper:['云白','#fbfdff','#156d69','#132239'],ice:['冰川','#d9f4fd','#1b5196','#122a48']};
export const events={gift:'礼物件数',chat:'弹幕条数',like:'点赞数',follow:'关注数',enter:'入场数',open:'开通数'};
export const widgetSize={menu:[376,274],chat:[422,230],timer:[300,105],counter:[320,124],rank:[304,194],wish:[312,124],line:[325,190],history:[390,214],jobs:[330,190],stats:[415,107],ticker:[510,76]};
export const defaults=kind=>({kind,theme:'mint',bg:89,border:1,radius:22,gap:8,columns:1,rows:4,font:22,
  source:'gift',match:'',goal:kind==='wish'?10:100,seconds:600,step:10,keyword:'排队',limit:50,mode:'list',speed:100,
  avatars:true,minValue:0,filters:['chat','gift','follow','enter','like','open'],template:'谢谢 {昵称} · {礼物} ×{数量}',menu:[],sync:true});
export function menuRow(r){
 return {ref:r.id,name:r.name,caption:r.chat,detail:'',icon:r.skin==='auto'?(r.material&&r.material!=='auto'?r.material:r.kind):r.skin,enabled:true};
}
export function menuRows(cfg,s){
 const bound=s.rules.filter(r=>r.enabled);
 const rows=cfg.menu.map(r=>({...r}));
 if(cfg.sync){
   for(const r of bound)if(!rows.some(a=>a.ref===r.id))rows.push(menuRow(r));
   for(const f of s.flows||[])if(f.enabled&&f.type==='gift'&&f.value&&!rows.some(r=>r.name===f.value))
     rows.push({ref:'',name:f.value,caption:f.name,detail:'',icon:'box',enabled:true});
 }
 return rows.filter(a=>a.enabled);
}
export function validateWidget(w,asset){
 const test=(ok,m='组件参数无效')=>{if(!ok)throw Error(m)};
 test(w&&Object.hasOwn(widgetNames,w.kind));
 const v=defaults(w.kind);
 for(const [k,min,max] of [['bg',0,100],['border',0,8],['radius',0,60],['gap',0,32],['columns',1,4],['rows',1,12],['font',12,64],['goal',1,1e9],['seconds',0,86400],['step',-3600,3600],['limit',1,500],['speed',20,500],['minValue',0,1e9]]){
   test(Number.isInteger(w[k])&&w[k]>=min&&w[k]<=max,'组件数值超出范围 '+k);v[k]=w[k];
 }
 for(const [k,values] of [['theme',Object.keys(themes)],['source',Object.keys(events)],['mode',['list','fly','pop','float','type']]]){
   test(values.includes(w[k]));v[k]=w[k];
 }
 for(const [k,max] of [['keyword',32],['match',80],['template',110]]){
    test(typeof w[k]==='string'&&w[k].length<=max);v[k]=w[k];
 }
 test(v.keyword.trim()&&v.template.trim(),'口令和文字模板不可为空');
 for(const k of ['avatars','sync']){test(typeof w[k]==='boolean');v[k]=w[k]}
 test(Array.isArray(w.filters)&&w.filters.length<=6&&w.filters.every(t=>Object.hasOwn(events,t)));
 v.filters=[...new Set(w.filters)];
 test(Array.isArray(w.menu)&&w.menu.length<=80,'礼物菜单最多 80 项');
 v.menu=w.menu.map(r=>{
   for(const k of ['ref','name','caption','detail'])test(typeof r[k]==='string'&&r[k].length<=80);
   test(r.name.trim()&&typeof r.enabled==='boolean','礼物名称不能为空');
   if(!['egg','tomato','ball','star','heart','box',...(globalThis.StarMaterials?.ids||[])].includes(r.icon))asset(r.icon);
   return {ref:r.ref,name:r.name,caption:r.caption,detail:r.detail,icon:r.icon,enabled:r.enabled};
 });
 return v;
}
export const widgetAssets=l=>l.widget?.menu.map(r=>r.icon)??[];
export const person=e=>JSON.stringify([e.source,e.userId||e.nick]);
export function eventText(e){
 return ({chat:e.content,gift:'送出 '+e.giftName+' ×'+e.added,like:'点赞 ×'+e.added,follow:'关注了主播',open:'开通了会员',enter:'进入直播间'})[e.type]||'';
}
export function materialText(t,e,totals){
 const values={昵称:e?.nick,弹幕:e?.content,礼物:e?.giftName,数量:e?.added,累计:e?.total,类型:events[e?.type]?.slice(0,2),礼物总数:totals.gift,点赞总数:totals.like,弹幕总数:totals.chat};
 return t.replace(/\{(昵称|弹幕|礼物|数量|累计|类型|礼物总数|点赞总数|弹幕总数)\}/g,(_,k)=>values[k]??'—');
}
const counted=(w,e)=>e.type===w.source&&(!w.match||!['gift','chat'].includes(e.type)||(e.type==='gift'?e.giftName:e.content)===w.match);
export function widgetRuntime(){
 const map=new Map(),zero=()=>Object.fromEntries(Object.keys(events).map(k=>[k,0]));
 let stamp=0,totals=zero(),generation='',last=null;
 function reset(t=0){map.clear();totals=zero();stamp=t;last=null}
 function attach(s,t,preserve=false){
   if(!preserve||s.id!==generation)reset(t);
   else if(t!==stamp){
     // Publishing a new layout restarts the local scene clock. Keep the age of existing animations.
     for(const x of map.values()){
       if(x.doneAt!==null)x.doneAt+=t-stamp;
       for(const r of x.rows)if(r.at!=null)r.at+=t-stamp;
     }
   }
   generation=s.id;stamp=t;sync(s);
 }
 function state(l){
   const w=l.widget;
   const key=JSON.stringify([w.kind,w.source,w.match,w.keyword,w.seconds]);
   if(map.get(l.id)?.key!==key)map.set(l.id,{key,ms:w.seconds*1000,paused:false,count:0,complete:false,doneAt:null,last:null,rows:[],scores:new Map(),called:'',status:''});
   const x=map.get(l.id);
   if(w.kind==='counter'||w.kind==='wish'){
      if(x.complete&&x.count<w.goal){x.complete=false;x.doneAt=null}
      if(!x.complete&&x.count>=w.goal){x.complete=true;x.doneAt=stamp}
   }
   return x;
 }
 function sync(s){
   const ids=new Set(s.layers.map(l=>l.id));for(const id of map.keys())if(!ids.has(id))map.delete(id);
   for(const l of s.layers)if(l.widget)state(l);
 }
 function tick(s,now){
   sync(s);const delta=Math.max(0,now-stamp);stamp=now;
   for(const l of s.layers)if(l.widget?.kind==='timer'){
     const x=state(l);if(!x.paused)x.ms=Math.max(0,x.ms-delta);
   }
 }
 function receive(s,e,now){
   if(!Object.hasOwn(events,e.type))return false;
   totals[e.type]+=e.added;last=e;
   let hit=false;
   for(const l of s.layers){
     const w=l.widget;if(!w)continue;
     const x=state(l),id=person(e),entry={...e,at:now,id};
     const matches=w.filters.includes(e.type)&&(e.type!=='gift'||!w.minValue||(e.value||0)*e.added>=w.minValue);
     if(w.kind==='chat'||w.kind==='ticker'){
       if(!matches||w.match&&!(e.content||e.giftName||'').includes(w.match))continue;
       entry.slot=((x.last?.slot??-1)+1)%w.rows;
       x.last=entry;x.rows.unshift(entry);x.rows.length=Math.min(x.rows.length,20);
     }else if(w.kind==='history'&&e.type==='gift'){
       x.rows.unshift(entry);x.rows.length=Math.min(50,x.rows.length);
     }else if(w.kind==='rank'&&e.type==='like'){
       const prev=x.scores.get(id);
       x.scores.set(id,{id,nick:e.nick,n:(prev?.n||0)+e.added});
       x.rows=[...x.rows.filter(r=>r.id!==id),x.scores.get(id)].sort((a,b)=>b.n-a.n).slice(0,12);
     }else if(w.kind==='timer'&&counted(w,e)){
       x.ms=Math.min(86400000,Math.max(0,x.ms+w.step*e.added*1000));x.last=entry;
     }else if(w.kind==='counter'&&counted(w,e)||w.kind==='wish'&&e.type==='gift'&&(!w.match||e.giftName===w.match)){
       x.count+=e.added;
       if(!x.complete&&x.count>=w.goal){x.complete=true;x.doneAt=now}
     }else if(w.kind==='line'&&e.type==='chat'&&e.content===w.keyword){
       if(x.rows.some(r=>r.id===id))x.status='已在队中';
       else if(x.rows.length>=w.limit)x.status='队列已满';
       else{x.rows.push(entry);x.status='已加入'}
     }else if(w.kind!=='stats')continue;
     hit=true;
   }
   return hit;
 }
 function control(s,id,op,value=0){
   const l=s.layers.find(l=>l.id===id&&l.widget);if(!l)throw Error('此画面没有该组件');
   const x=state(l),w=l.widget;
   if(op==='reset'){map.delete(id);if(w.kind==='stats')totals=zero();return}
   if(op==='time'&&w.kind==='timer'&&Number.isFinite(value))x.ms=Math.min(86400000,Math.max(0,x.ms+value*1000));
   if(op==='pause'&&w.kind==='timer')x.paused=!x.paused;
   if(op==='next'&&w.kind==='line'){const first=x.rows.shift();if(first)x.called=first.nick;x.status=''}
   if(op==='remove'&&w.kind==='line')x.rows=x.rows.filter(r=>r.id!==value);
   if(op==='first'&&w.kind==='line'){const i=x.rows.findIndex(r=>r.id===value);if(i>0)x.rows.unshift(...x.rows.splice(i,1))}
 }
 function report(s){
   return {totals:{...totals},layers:s.layers.filter(l=>l.widget).map(l=>{
     const x=state(l);return {id:l.id,kind:l.widget.kind,count:x.count,goal:l.widget.goal,complete:x.complete,
       seconds:Math.ceil(x.ms/1000),paused:x.paused,entries:x.rows.length,highest:x.rows[0]?.n,called:!!x.called};
   })};
 }
 return {attach,reset,sync,tick,state,receive,control,report,get totals(){return totals},get last(){return last}};
}
export function clock(ms){
 const secs=Math.ceil(ms/1000);
 return [Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60].map(v=>String(v).padStart(2,'0')).join(':');
}
