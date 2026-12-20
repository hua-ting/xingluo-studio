import {widget} from './games.mjs';
import {paint} from './widget-art.mjs';
import {validateWidget,materialText} from './widgets.mjs';
export const types={image:'图片',text:'文字',sticker:'贴纸',games:'玩法面板',widget:'互动组件'};
export const stickers={star:'星星',heart:'爱心',box:'礼盒',cat:'接星喵'};
export function layer(type,id,v={}){
  const game=type==='games';
  return {id,type,name:types[type],x:game?937:282,y:game?590:185,w:game?548:type==='text'?360:160,
    h:game?105:type==='text'?78:160,angle:0,opacity:100,visible:true,locked:false,track:false,dx:0,dy:-75,
    content:type==='text'?'欢迎来到直播间':type==='sticker'?'star':'',color:'#fff4d3',back:true,...v};
}
export const standard=()=>[layer('games','score')];
export function validateLayers(rows,asset,frame={w:1280,h:720}){
  const ensure=(ok,message='图层配置不正确')=>{if(!ok)throw Error(message)};
  ensure(Array.isArray(rows)&&rows.length<=25&&rows.filter(l=>l.type==='games').length===1,'每个场景保留一个玩法面板，另可添加 24 层');
  const seen=new Set();
  return rows.map(l=>{
    ensure(typeof l.id==='string'&&/^[a-z0-9_-]{1,42}$/i.test(l.id)&&!seen.has(l.id));
    seen.add(l.id);ensure(typeof l.type==='string'&&Object.hasOwn(types,l.type));
    ensure(typeof l.name==='string'&&l.name.trim()&&l.name.trim().length<=22,'请输入 1 至 22 字的图层名');
    const item=layer(l.type,l.id,{name:l.name.trim()});
    for(const [k,lo,hi] of [['x',0,Math.round(frame.w)],['y',0,Math.round(frame.h)],['w',32,Math.round(frame.w)],['h',20,Math.round(frame.h)],['angle',-180,180],['opacity',0,100],['dx',-200,200],['dy',-200,200]]){
      ensure(Number.isInteger(l[k])&&l[k]>=lo&&l[k]<=hi,'图层参数超出范围 '+k);item[k]=l[k];
    }
    for(const k of ['visible','locked','track','back']){ensure(typeof l[k]==='boolean');item[k]=l[k]}
    ensure(typeof l.color==='string'&&/^#[a-fA-F0-9]{6}$/.test(l.color));item.color=l.color;
    if(l.type==='widget')item.widget=validateWidget(l.widget,asset);
    if(l.type==='image')item.content=asset(l.content);
    if(l.type==='text'){ensure(typeof l.content==='string'&&l.content.length>0&&l.content.length<=60,'文字长度需在 1 至 60 字之间');item.content=l.content}
    if(l.type==='sticker'){ensure(typeof l.content==='string'&&Object.hasOwn(stickers,l.content));item.content=l.content}
    return item;
  });
}
export function transform(item,face){
  if(!item.track)return {...item,rad:item.angle*Math.PI/180};
  if(!face)return null;
  const dx=item.dx*face.w/100,dy=item.dy*face.h/100,co=Math.cos(face.a),sn=Math.sin(face.a);
  const xy={x:face.x+co*dx-sn*dy,y:face.y+sn*dx+co*dy},k=Math.max(.36,Math.min(2.8,face.w/220));
  return {...item,...xy,w:item.w*k,h:item.h*k,rad:face.a+item.angle*Math.PI/180};
}
export function relative(box,x,y){
  const dx=x-box.x,dy=y-box.y,co=Math.cos(box.rad),sn=Math.sin(box.rad);
  return {x:co*dx+sn*dy,y:-sn*dx+co*dy};
}
export function drawLayers(c,scene,face,now,state,brush,media,run,tasks,onlyChat=false){
  for(const item of scene.layers){
    if(onlyChat&&item.widget?.kind!=='chat')continue;
    if(!item.visible||!item.opacity||item.type==='games'&&state.mode==='classic')continue;
    const b=transform(item,face);if(!b)continue;
    c.save();c.translate(b.x,b.y);c.rotate(b.rad);c.globalAlpha=item.opacity/100;
    const {w,h}=b;
    if(b.type==='widget')paint(c,b,scene,run,now,brush,media,tasks);
    else if(b.type==='text'){
      if(b.back){c.fillStyle='#0b1429e6';c.beginPath();c.roundRect(-w/2,-h/2,w,h,Math.min(h*.3,24));c.fill()}
      c.fillStyle=b.color;c.textAlign='center';c.textBaseline='middle';
      c.font='bold '+Math.round(h*.58)+'px "Microsoft YaHei UI",sans-serif';c.fillText(run?materialText(b.content,run.last,run.totals):b.content,0,1,w*.91);
    }else if(b.type==='image'){
      const image=media(b.content)?.at(now);if(image)c.drawImage(image,-w/2,-h/2,w,h);
    }else if(b.type==='games'){c.scale(w/594,h/114);widget(c,scene.games,state,now)}
    else if(b.content==='cat'){c.scale(w/370,h/300);brush.character(now,0,0)}
    else{c.scale(w/102,h/102);brush.gift(b.content)}
    c.restore();
  }
}
