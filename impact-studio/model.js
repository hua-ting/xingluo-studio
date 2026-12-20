// Shared validation and motion in a fixed 1280 × 720 design space.
(function(root){
  'use strict';
  const dimensions={width:1280,height:720};
  const kinds=['egg','tomato','ball','star','heart','box'];
  const limits={
    x:[0,1280],y:[0,720],duration:[350,1800],gravity:[0,3800],spin:[-720,720],
    size:[32,224],gap:[100,900],volume:[0,100],cooldown:[3,60],bounce:[15,94],splash:[35,165]
  };
  const fresh=(id,name,kind='egg')=>({id,name,enabled:true,kind,picture:'',audio:'auto',bounce:68,splash:100,
    direction:'left',x:66,y:503,duration:950,gravity:2080,spin:360,size:108,gap:280,trail:true});
  function initial(){
    return {version:1,x:620,y:341,cat:true,hud:true,keyword:'流星雨',cooldown:5,volume:65,
      rain:true,desktop:false,rules:[
        {...fresh('meteor','流星之约'),size:133,spin:300,gravity:1820,gap:365},
        {...fresh('love','心悦于你','tomato'),direction:'right',x:1214,spin:-245,gravity:1680,size:137,gap:360},
        {...fresh('lunar','中秋锦盒','ball'),direction:'alternate',size:107,gravity:1650,spin:340,gap:250},
        {...fresh('other','其他礼物','box'),enabled:false,direction:'top',x:420,y:42,gravity:680}
      ]};
  }
  function check(ok,msg){if(!ok)throw Error(msg)}
  const int=(n,k)=>{const [min,max]=limits[k];check(Number.isInteger(n)&&n>=min&&n<=max,'参数超出范围 '+k);return n};
  const bool=n=>{check(typeof n==='boolean','开关参数无效');return n};
  const word=(s,max)=>{check(typeof s==='string'&&s.trim()&&s.trim().length<=max&&!/[\x00-\x1f]/.test(s),'请检查名称或口令');return s.trim()};
  const assetId=/^[a-f0-9]{64}\.(png|jpeg|webp|gif|wav)$/;
  function validate(data,assets) {
    check(data?.version===1&&Array.isArray(data.rules)&&data.rules.length>0&&data.rules.length<=41,'配置格式错误，最多支持 40 种礼物');
    const names=new Set(),ids=new Set();
    function asset(id,isAudio){
      check(typeof id==='string'&&assetId.test(id)&&id.endsWith('.wav')===isAudio&&(!assets||assets.has(id)),'素材不可用，请重新选择');
      return id;
    }
    const rules=data.rules.map(r=>{
      const name=word(r.name,36);
      check(!names.has(name),'礼物名称重复，请使用不同名称');
      check(typeof r.id==='string'&&/^[\w-]{1,50}$/.test(r.id)&&!ids.has(r.id),'绑定编号无效');
      names.add(name);ids.add(r.id);
      check((r.id==='other')===(name==='其他礼物'),'其他礼物是保留名称');
      check(kinds.includes(r.kind)&&['left','right','alternate','top','custom'].includes(r.direction),'请选择投掷物和方向');
      const result={id:r.id,name,enabled:bool(r.enabled),kind:r.kind,direction:r.direction,trail:bool(r.trail),
        picture:r.picture===''?'':asset(r.picture,false),
        audio:['auto','bell','pop','none'].includes(r.audio)?r.audio:asset(r.audio,true)};
      for(const k of ['x','y','duration','gravity','spin','size','gap','bounce','splash'])result[k]=int(r[k],k);
      return result;
    });
    check(ids.has('other'),'缺少其他礼物规则');
    return {version:1,x:int(data.x,'x'),y:int(data.y,'y'),cat:bool(data.cat),hud:bool(data.hud),
      rain:bool(data.rain),desktop:bool(data.desktop),keyword:word(data.keyword,10),cooldown:int(data.cooldown,'cooldown'),
      volume:int(data.volume,'volume'),rules};
  }
  function match(config,name){
    const rule=config.rules.find(r=>r.id!=='other'&&r.name===name.trim())||config.rules.find(r=>r.id==='other');
    return rule?.enabled?rule:null;
  }
  function preset(r,dir){
    const p={left:[66,503],right:[1214,503],alternate:[66,503],top:[640,28]}[dir];
    if(p){r.direction=dir;[r.x,r.y]=p}
  }
  // Exact position integrals for dv/dt = a - k*v, shared by the dashed guide
  // and the fixed-step solver. Both use the same precomputed initial velocity.
  function factors(t,k){
    const B=k?-Math.expm1(-t*k)/k:t;
    return {B,C:k?(t-B)/k:.5*t*t};
  }
  function axis(start,end,a,T,k,min,max){
    const {B,C}=factors(T,k);
    const velocity=force=>(end-start-force*C)/B;
    // The only possible interior extremum is where v(t) = 0.
    function inside(force){
      const v=velocity(force);
      if(!force||!v||k&&1-k*v/force<=0)return true;
      const t=k?Math.log1p(-k*v/force)/k:-v/force;
      if(t<=0||t>=T)return true;
      const f=factors(t,k),pos=start+v*f.B+force*f.C;
      return pos>=min&&pos<=max;
    }
    if(!inside(a)){
      let low=0,high=1;
      for(let i=0;i<18;i++){const mid=(low+high)*.5;if(inside(a*mid))low=mid;else high=mid}
      a*=low;
    }
    return {a,v:velocity(a)};
  }
  function trajectory(profile,index=0){
    const {rule:r,tx,ty}=profile;
    const x=r.direction==='alternate'&&index%2?1280-r.x:r.x;
    const y=r.y;
    // Solve initial velocity for the chosen target and time. Limit upward travel so the
    // centre stays in frame even when the configured gravity would overshoot.
    const margin=Math.max(0,Math.min(y,ty,r.size/2+8));
    const accel=Math.min(.5*r.gravity*(r.duration/1000)**2,
      (Math.sqrt(y-margin)+Math.sqrt(ty-margin))**2);
    const base={x,y,tx,ty,accel,side:x<tx?-1:1};
    const fx=root.StarMaterials?.resolve(r).fx||r.fx;
    if(!fx||!(fx.drag||fx.wind||fx.spread))return base;
    const T=r.duration/1000,k=(fx.drag||0)*.009;
    // Per-shot perturbations are repeatable from the launch index. They bend
    // the arc without moving the target, even on the alternate launch side.
    const vary=(fx.spread||0)/100,random=n=>{
      const f=Math.sin((index+1)*731.9+n*51.43)*23847.15;
      return 2*(f-Math.floor(f))-1;
    };
    const radius=r.size*.43;
    const h=axis(x,tx,(fx.wind||0)+random(5)*vary*570,T,k,
      Math.min(x,tx,radius),Math.max(x,tx,1280-radius));
    const v=axis(y,ty,Math.max(0,r.gravity+random(2)*vary*1450),T,k,margin,Math.max(y,ty,695-radius));
    return {...base,T,k,ax:h.a,g:v.a,vx:h.v,vy:v.v};
  }
  function point(m,p){
    if(!m.T)return [m.x+(m.tx-m.x)*p,m.y+(m.ty-m.y)*p-m.accel*p*(1-p)];
    const {B,C}=factors(m.T*p,m.k);
    return [m.x+m.vx*B+m.ax*C,m.y+m.vy*B+m.g*C];
  }
  const api={dimensions,limits,initial,validate,fresh,match,preset,trajectory,point,assetId};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ThrowModel=api;
})(globalThis);
