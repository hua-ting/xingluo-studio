import {menuRows,clock,eventText,themes,events,materialText} from './widgets.mjs';
export function paint(c,l,s,run,now,brush,media,tasks=[]){
 const a=l.widget,x=run.state(l),kind=a.kind,W=l.w,H=l.h;
 const [,base,accent,fg]=themes[a.theme],soft=fg+'bd',f=a.font;
 const rect=(u,v,w,h,r,color,stroke=0)=>{
   if(w<=0||h<=0)return;
   c.beginPath();c.roundRect(u,v,w,h,Math.min(r,w/2,h/2));c.fillStyle=color;c.fill();
   if(stroke){c.lineWidth=stroke;c.strokeStyle=accent+'88';c.stroke()}
 };
 const text=(str,u,v,size,color=fg,align='left',limit=W-u-12,weight=600)=>{
   if(limit<=0)return;
   c.font=weight+' '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
   c.fillText(String(str),u,v,limit);
 };
 const art=(id,u,v,size)=>{
   const img=media(id)?.at(now);
   if(img){
     const w=img.displayWidth||img.naturalWidth,h=img.displayHeight||img.naturalHeight,k=size/Math.max(w,h);
     c.drawImage(img,u-w*k/2,v-h*k/2,w*k,h*k);
   }else if(['egg','tomato','ball','star','heart','box'].includes(id)){
     c.save();c.translate(u,v);c.scale(size/104,size/104);brush.gift(id);c.restore();
   }else if(globalThis.StarMaterials?.ids.includes(id)){
     c.save();c.translate(u,v);c.scale(size/104,size/104);StarMaterials.draw(c,id,now);c.restore();
   }
 };
 const person=(e,u,v,sz)=>{
   if(!a.avatars)return 0;
   rect(u,v-sz/2,sz,sz,sz,accent+'30');
   if(e.avatar&&media(e.avatar))art(e.avatar,u+sz/2,v,sz);
   else text(Array.from(e.nick)[0],u+sz/2,v,sz*.52,accent,'center',sz);
   return sz+9;
 };
 const floating=kind==='chat'&&a.mode==='fly';
 c.save();c.translate(-W/2,-H/2);
 c.beginPath();c.roundRect(0,0,W,H,Math.min(a.radius,W/2,H/2));c.clip();
 if(!floating)rect(0,0,W,H,a.radius,base+Math.round(a.bg*2.55).toString(16).padStart(2,'0'),a.border*2);
 const margin=Math.min(18,W/15),heading=Math.min(49,H*.31);
 const header=(subtitle='')=>{
   rect(margin,heading/2-7,5,15,3,accent);
   text(l.name,margin+14,heading/2+1,Math.min(f,heading*.55),fg,'left',W*.59);
   text(subtitle,W-margin,heading/2+1,Math.min(f*.79,heading*.49),accent,'right',W*.31);
 };
 const empty=message=>text(message,W/2,(H+heading)/2,Math.min(f*.87,24),soft,'center',W-2*margin,400);
 function list(rows,fn){
   const h=(H-heading-9)/a.rows;
   for(let i=0;i<Math.min(rows.length,a.rows);i++)fn(rows[i],heading+h*(i+.5),Math.min(f,h*.66),i);
 }
 if(kind==='menu'){
   const items=menuRows(a,s),rows=Math.max(1,Math.ceil(items.length/a.columns)),g=Math.min(a.gap,Math.max(0,(H-heading-12)/rows*.24),W/a.columns*.15);
   header(items.length+' 项');
   if(!items.length)empty('添加礼物或同步绑定');
   const w=(W-2*margin-g*(a.columns-1))/a.columns,h=(H-heading-12-g*(rows-1))/rows;
   const d=Math.min(h*.78,w*.22,64);
   if(w>0&&h>0)items.forEach((r,i)=>{
     const u=margin+(i%a.columns)*(w+g),v=heading+Math.floor(i/a.columns)*(h+g);
     rect(u,v,w,h,Math.min(a.radius,13),fg+'10');
     art(r.icon,u+7+d/2,v+h/2,d);
     const size=Math.min(f,h*(r.detail?.length ? .35:.48));
     const nameWidth=Math.min(w*.48,w*.67-d-28);
     text(r.name,u+d+15,v+h*(r.detail?.length ? .32:.5),size,fg,'left',nameWidth);
     text(r.caption,u+w-9,v+h*.5,size*.89,accent,'right',w*.33);
     if(r.detail)text(r.detail,u+d+15,v+h*.74,size*.77,soft,'left',nameWidth,400);
   });
 }else if(kind==='timer'){
   header(x.paused?'已暂停':x.ms?'倒计时':'已到时');
   text(clock(x.ms),W/2,heading+(H-heading)*.48,Math.min(H*.47,f*2.16),x.ms?accent:'#ff967f','center',W-2*margin,800);
 }else if(kind==='counter'||kind==='wish'){
   const k=Math.min(1,x.count/a.goal);
   header(x.complete?'达成':Math.floor(k*100)+'%');
   const sub=a.match||(kind==='wish'?'全部礼物':events[a.source]);
   text(sub,margin,H*.56,f*.85,soft,'left',W*.41);
   text(x.count+' / '+a.goal,W-margin,H*.55,Math.min(f*1.2,H*.24),accent,'right',W*.45,800);
   rect(margin,H*.79,W-margin*2,H*.082,8,fg+'30');
   rect(margin,H*.79,(W-margin*2)*k,H*.082,8,accent);
   if(x.complete&&now-x.doneAt<2300)for(let i=0;i<14;i++){
     const t=(now-x.doneAt)/2300;rect((i*.618%1)*W,H*(1-t)+Math.sin(t*10+i)*12,5,8,2,i%2?accent:fg);
   }
 }else if(kind==='ticker'){
   const message=x.last?materialText(a.template,x.last,run.totals):materialText(a.template,null,run.totals);
   const t=Math.max(0,now-(x.last?.at||0))/1000;
   const dy=a.mode==='float'?Math.max(0,1-t*3)*22:0;
   const k=a.mode==='pop'?1+.22*Math.sin(Math.PI*Math.min(t*2,1)):1;
   text(a.mode==='type'?Array.from(message).slice(0,1+Math.floor(t*a.speed/5)).join(''):message,W/2,H/2+dy,Math.min(H*.71,f*k),accent,'center',W-26,700);
 }else if(kind==='stats'){
   ['gift','like','chat'].forEach((k,i)=>{
     const mid=(i+.5)*W/3;
     text(events[k],mid,H*.29,f*.77,soft,'center',W/3-8);
     text(run.totals[k],mid,H*.68,f*1.35,accent,'center',W/3-8,800);
   });
 }else if(floating){
   c.font='bold '+f+'px "Microsoft YaHei UI",sans-serif';
   for(const [i,e] of x.rows.entries()){
     const txt=e.nick+'   '+eventText(e),w=Math.min(W,c.measureText(txt).width+36);
     const u=W-(now-e.at)*a.speed/1000,v=(H/a.rows)*(e.slot%a.rows+.5);
     if(u+w<0)continue;
     rect(u,v-f,w,f*2,16,base+'db');text(txt,u+16,v,f,i%2?fg:accent,'left',w-32);
   }
 }else{
   const rows=kind==='jobs'?tasks:x.rows;
   header(kind==='rank'?'TOP '+a.rows:kind==='line'?rows.length+' 位':kind==='jobs'?rows.length+' 项':kind==='chat'?'实时':'最近');
   if(!rows.length)empty(({rank:'等待第一位点赞',line:x.called?'已叫号 · '+x.called:'发「'+a.keyword+'」加入',history:'等待第一份礼物',jobs:'当前没有任务',chat:'等待新消息'})[kind]);
   list(rows,(e,y,size,i)=>{
     if(kind==='chat'||kind==='history'){
       const indent=person(e,margin,y,Math.min(32,size*1.4));
       const start=margin+indent,block=Math.min(W*.28,size*3.3);
       text(e.nick,start,y,size*.86,accent,'left',block);
       text(eventText(e),start+block+9,y,size*.92,fg,'left',W-start-block-9-margin,500);
     }else{
       text(String(i+1).padStart(2,'0'),margin,y,size*.78,i===0?accent:soft);
       text(kind==='jobs'?e.name:e.nick,margin+34,y,size*.95,fg,'left',W*.47);
       text(kind==='rank'?e.n:kind==='jobs'?(e.started?'执行':'等待'):(i?'等候':'下一位'),W-margin,y,size*.83,accent,'right',W*.25);
     }
   });
 }
 c.restore();
}
