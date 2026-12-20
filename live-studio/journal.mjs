// Project mutations only. Live frames, camera streams and audience events never enter this journal.
export function timeline(limit=60,maxChars=12000000){
 let current='',saved='',batch=false;
 const back=[],forth=[];
 function push(list,s){
   list.push(s);
   while(list.length>limit||list.length>1&&list.reduce((n,x)=>n+x.length,0)>maxChars)list.shift();
 }
 function reset(s){current=saved=s;back.length=forth.length=0;batch=false}
 function record(s,group=false){
   if(current===s)return false;
   if(!batch||!group)push(back,current);
   batch=group;current=s;forth.length=0;return true;
 }
 function move(redo,apply){
   const src=redo?forth:back,dst=redo?back:forth;
   batch=false;
   while(src.length){
     const next=src.at(-1);
     if(!apply(next)){src.pop();continue}
     push(dst,current);current=src.pop();return true;
   }
   return false;
 }
 return {reset,record,move,commit(s){saved=s;batch=false},end(){batch=false},
   get dirty(){return current!==saved},get state(){return current},get before(){return back.length},get after(){return forth.length}};
}
export function journal({$,snapshot,validate,apply,toast,set,locked}){
 const steps=timeline(),owner=crypto.randomUUID();
 let key,base,timer,drag=false,pending=false,moving=false,version=0;
 const state=(label)=>{set('saveState',label);$('saveState').classList.toggle('hot',steps.dirty)};
 const controls=()=>{
   $('projectUndo').disabled=moving||!steps.before;$('projectRedo').disabled=moving||!steps.after;
 };
 function erase(all=false){
   try{if(all||JSON.parse(localStorage.getItem(key))?.owner===owner)localStorage.removeItem(key)}catch{}
 }
 function write(){
   clearTimeout(timer);if(!key||!steps.dirty)return;
   try{
     validate(JSON.parse(steps.state));
     localStorage.setItem(key,JSON.stringify({owner,base,at:Date.now(),body:steps.state}));
     state('已暂存草稿');
   }catch{state('未暂存 · 请保存')}
 }
 function changed(){
   controls();clearTimeout(timer);
   if(!steps.dirty){erase();state('已保存 · 本机');return}
   state('有未保存更改');timer=setTimeout(write,550);
 }
 function flush(){
   if(!pending||moving||!key)return;
   pending=false;steps.record(snapshot(),drag);changed();
 }
 function edit(){
   if(!key||pending||moving)return;
   pending=true;queueMicrotask(flush);
 }
 function init(d,discard=false){
   clearTimeout(timer);pending=false;version++;
   key='xingluo.092.draft.'+d.workspace;base=d.revision;steps.reset(snapshot());
   if(discard)erase(true);controls();
   let item;
   try{item=JSON.parse(localStorage.getItem(key))}catch{}
   if(!item||!item.body||item.body===steps.state)return;
   try{
     const value=validate(JSON.parse(item.body));
     return {value,time:new Date(item.at).toLocaleString(),older:item.base!==d.revision};
   }catch{toast('上次草稿所需素材不全，已保留正式项目')}
 }
 function commit(s,revision){
   flush();base=revision;steps.commit(s);erase(true);
   steps.record(snapshot());changed();
 }
 async function jump(redo){
   if(moving||locked()||document.querySelector('dialog[open]'))return;
   flush();let value,skipped=0;
   // Keep field order for trusted in-memory snapshots. Validation rebuilds objects
   // in schema order, which otherwise looks like a new edit and discards redo.
   const moved=steps.move(redo,s=>{try{value=JSON.parse(s);validate(value);return true}catch{skipped++;return false}});
   if(!moved){controls();if(skipped)toast('历史含已移除的素材，无法恢复');return}
   const v=version;moving=true;controls();
   try{await apply(value)}catch(e){toast(e.message)}
   finally{
     moving=false;
     if(v===version){steps.record(snapshot());changed();if(skipped)toast('跳过了素材已移除的记录')}
   }
 }
 $('projectUndo').onclick=()=>jump(false);$('projectRedo').onclick=()=>jump(true);
 window.addEventListener('keydown',e=>{
   if(!(e.ctrlKey||e.metaKey)||e.isComposing||e.altKey||e.target.closest('input,textarea,select,[contenteditable="true"]')||document.querySelector('dialog[open]'))return;
   if(['z','y'].includes(e.key.toLowerCase())){e.preventDefault();jump(e.shiftKey||e.key.toLowerCase()==='y')}
 });
 window.addEventListener('pointerdown',e=>{if(e.target.closest('#view,input[type="range"]'))drag=true},true);
 function end(){if(drag){flush();drag=false;steps.end()}}
 for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,end);
 window.addEventListener('pagehide',()=>{flush();write()});
 return {init,edit,commit,discard:()=>erase(true),get dirty(){return pending||steps.dirty}};
}
