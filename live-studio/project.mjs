import './materials.js';
import {validateFlows} from './engine.mjs';
import {format,layout,widgetAssets} from './widgets.mjs';
import {defaults,gameConfig} from './games.mjs';
import {layer,standard,validateLayers} from './layers.mjs';
export const kinds={egg:'鸡蛋碎裂',tomato:'番茄爆浆',ball:'弹力反弹'};
export const skins={auto:'跟随物理类型',star:'星星',heart:'爱心',box:'礼盒'};
export const modes={cat:'接星喵',face:'人脸追踪',pin:'固定靶点'};
export const bounds={size:[44,200],duration:[400,1800],gap:[140,2000],gravity:[0,3600],spin:[-720,720],splash:[35,165],bounce:[15,94],offset:[-60,60],x:[0,1280],y:[0,610]};
export const assetId=/^[a-f0-9]{64}\.(png|jpeg|gif|webp|wav)$/;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
function name(v,n=30){
  check(typeof v==='string'&&v.trim()&&v.trim().length<=n&&!/[\x00-\x1f]/.test(v),'请填写有效的名称或口令');return v.trim();
}
function range(v,lo,hi){check(Number.isInteger(v)&&v>=lo&&v<=hi,'参数超出范围 '+lo+' – '+hi);return v}
function bool(v){check(typeof v==='boolean','开关参数无效');return v}
function one(v,list){check(list.includes(v),'配置项不支持');return v}
function unique(set,s,label){
  check(!set.has(s),label+'重复');set.add(s);return s;
}
function key(v){check(typeof v==='string'&&/^[a-z0-9_-]{1,42}$/i.test(v),'编号无效');return v}
export function rule(id,title,kind='egg',chat=title){
  return {id,name:title,chat,kind,material:'auto',fx:{},enabled:true,skin:'auto',audio:'auto',direction:'left',trail:true,
    size:118,duration:900,gap:620,gravity:1710,spin:310,splash:100,bounce:65,offset:0,x:60,y:503};
}
export function scene(id,title,mode='cat'){
  const face=mode==='face';
  return {id,name:title,mode,frame:format(),x:640,y:353,volume:55,guide:face,hud:true,alpha:false,background:'lake',flows:[],games:defaults(),layers:standard(),mirror:false,
    rules:[rule('egg','流星之约','egg','鸡蛋'),
      {...rule('tomato','心悦于你','tomato','番茄'),direction:'right',x:1220,spin:-245},
      {...rule('ball','中秋锦盒','ball','弹力球'),direction:'alternate',gap:400,size:105},
      {...rule('star','小星星','ball','星星'),skin:'star',direction:'top',x:562,y:12,size:116,gap:350}]};
}
export function initial(){return {version:1,active:'lake',scenes:[scene('lake','月夜接星喵'),scene('portrait','人脸挑战','face'),{...scene('free','透明互动层','pin'),alpha:true,hud:false}]}}
export function onair(id,title){
  const live=scene(id,title,'face');
  live.guide=false;live.mirror=true;
  Object.assign(live.games,{active:'combo',seconds:20,goal:3});
  live.layers[0].y=609;
  live.layers.push(layer('text','caption',{name:'直播标题',x:224,y:646,w:306,h:66,content:'星落  /  互动现场'}),
    layer('sticker','star',{name:'跟随星星',x:1000,y:200,w:104,h:104,track:true,dx:-36,dy:-61,angle:-18}));
  return live;
}
export function validate(p,assets){
  check(p?.version===1&&Array.isArray(p.scenes)&&p.scenes.length>=1&&p.scenes.length<=20,'请保留 1 至 20 个场景');
  const ids=new Set(),titles=new Set();
  function asset(id,audio=false){
    check(typeof id==='string'&&assetId.test(id)&&id.endsWith('.wav')===audio&&(!assets||assets.has(id)),'素材不存在或类型错误');return id;
  }
  const scenes=p.scenes.map(s=>{
    check(Array.isArray(s.rules)&&s.rules.length>0&&s.rules.length<=40,'每个场景需要 1 至 40 个绑定');
    const names=new Set(),chats=new Set(),ruleIds=new Set();
    const rules=s.rules.map(r=>{
      const v={id:unique(ruleIds,key(r.id),'绑定编号'),name:unique(names,name(r.name,36),'礼物名'),
        chat:unique(chats,name(r.chat,16),'弹幕口令'),material:one(r.material??'auto',['auto',...StarMaterials.ids]),fx:StarMaterials.validate(r.fx),enabled:bool(r.enabled),kind:one(r.kind,Object.keys(kinds)),
        skin:Object.hasOwn(skins,r.skin)?one(r.skin,Object.keys(skins)):asset(r.skin),
        audio:['auto','none'].includes(r.audio)?r.audio:asset(r.audio,true),
        direction:one(r.direction,['left','right','top','alternate','custom']),trail:bool(r.trail)};
      check(v.material==='auto'||StarMaterials.catalog[v.material].kind===v.kind,'材质与碰撞类型不一致');
      for(const [k,b] of Object.entries(bounds))v[k]=range(r[k],...b);
      return v;
    });
    const frame=format(s.frame?.width,s.frame?.height,s.frame?.safe);
    return {frame,id:unique(ids,key(s.id),'场景编号'),name:unique(titles,name(s.name,20),'场景名'),mode:one(s.mode,Object.keys(modes)),
      x:range(s.x,120,1160),y:range(s.y,135,530),volume:range(s.volume,0,100),guide:bool(s.guide),hud:bool(s.hud),
      flows:validateFlows(s.flows,rules),games:gameConfig(s.games,rules),layers:validateLayers(s.layers??standard(),asset,layout({frame})),mirror:bool(s.mirror??false),
      alpha:bool(s.alpha),background:s.background==='lake'?'lake':asset(s.background),rules};
  });
  check(ids.has(p.active),'没有此场景');return {version:1,active:p.active,scenes};
}
export function uses(s,id){return s.background===id||s.rules.some(r=>r.skin===id||r.audio===id)||s.layers.some(l=>l.type==='image'&&l.content===id||widgetAssets(l).includes(id))}
export {createEngine as eventQueue} from './engine.mjs';
