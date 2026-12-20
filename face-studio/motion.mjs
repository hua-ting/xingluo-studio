// All coordinates are in the 1280 x 720 output space. The tracker only sees pixels.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mix=(a,b,k)=>a+(b-a)*k;
export const labels={egg:'鸡蛋',tomato:'番茄',ball:'弹力球'};
export const demoEnd=27.9;
// A paused frame and the first callback after play can be separated by decoder
// startup. Wait for two moving frames before locking a manual or queued shot.
export function launchGate(){
  let last=null,stable=false,count=0;
  return {
    reset(){last=null;stable=false;count=0},
    observe(face){
      const gap=last&&face?face.ms-last.ms:Infinity;
      const pair=gap>0&&gap<=185&&last.serial===face.serial;
      count=pair?count+1:0;
      stable=pair&&(gap<=90||count>=2);
      last=face;
    },
    get ready(){return stable}
  };
}
// Launch times are in seconds. Nothing here prescribes a result or a face location.
export const sequence=[
  [.78,'egg',-.18,-.23,900],[4,'tomato',.21,.08,900],[7.25,'ball',0,0,860],
  [10.6,'egg',.22,-.07,920],[14.78,'tomato',-.412,0,1100],[16.12,'egg',.17,-.2,900],
  [19.18,'tomato',-.17,.05,830],[22.05,'egg',0,0,970],[24.33,'tomato',.13,-.12,860]
];
export function camera(t,w,h,stress){
  const base=Math.min(1280/w,720/h);
  // A reproducible camera movement on the last section. Composite BEFORE detection.
  const ease=u=>.5-.5*Math.cos(Math.PI*clamp(u,0,1));
  const k=stress?ease((t-18.5)/.65):0;
  const dx=k*(-165+330*ease((t-20.12)/1.45)-330*ease((t-22.1)/1.05)+330*ease((t-25.28)/1.58));
  const scale=base*(1+.34*k);
  return {x:(1280-w*scale)/2+dx+k*42,y:(720-h*scale)/2,w:w*scale,h:h*scale};
}
export function local(f,x,y){
  const c=Math.cos(f.a),s=Math.sin(f.a);
  return {u:((x-f.x)*c+(y-f.y)*s)/f.w,v:((y-f.y)*c-(x-f.x)*s)/f.h};
}
export function point(f,u,v){
  const c=Math.cos(f.a),s=Math.sin(f.a);
  return {x:f.x+u*f.w*c-v*f.h*s,y:f.y+u*f.w*s+v*f.h*c};
}
export function distance(face,x,y,r){
  const {u,v}=local(face,x,y);
  return Math.hypot(u/(.39+.38*r/face.w),v/(.415+.38*r/face.h));
}
export function following(stain,face){
  if(!stain.anchor)return stain;
  const {u,v,serial}=stain.anchor;
  if(!face||face.serial!==serial)return null;
  const p=point(face,u,v);
  return {...stain,...p,roll:face.a,scale:clamp(face.w/304,.32,1.42)};
}
export function session(Projectiles,emit=()=>{}){
  let prior=null,prev=null,live=null,now=0,serial=0,id=0;
  const history=[];
  const score={fired:0,hits:0,dodges:0,lost:0,blocked:0};
  const tracked=new Set();
  const world=Projectiles.create((type,e)=>emit(type,e),contact);
  function update(ms,observation){
    prior=prev;prev=live;now=ms;
    if(!observation){
      if(live)serial++;
      live=null;
    }else{
      const jump=prev&&Math.hypot(prev.x-observation.x,prev.y-observation.y)>Math.max(prev.w*.72,94);
      if(prev&&(ms-prev.ms>185||jump)){serial++;prev=null}
      live={...observation,ms,serial};
    }
    world.advance(ms);
    // A shared stage permits several simultaneous throws. A collision can
    // destroy or redirect a body before it reaches the target plane.
    for(const b of tracked){
      if(!b.shot.done&&(b.dead||b.hit||b.deflected||!world.bodies.includes(b))){
        b.shot.done=true;score.blocked++;
        const entry={id:b.shot.id,kind:b.kind,time:now/1000,result:'blocked',profile:b.shot.profile};
        history.push(entry);if(history.length>50)history.shift();
        emit('result',entry);
      }
      if(b.shot.done)tracked.delete(b);
    }
  }
  function pose(ms){
    if(!live||!prev||live.serial!==prev.serial)return null;
    // A flight may end just before the previous video frame, while its last
    // 1/180 s physics step completes just after. Keep that extra timestamp.
    const [a,b]=ms<prev.ms?[prior,prev]:[prev,live];
    if(!a||a.serial!==serial||ms<a.ms-.01)return null;
    const k=clamp((ms-a.ms)/(b.ms-a.ms||1),0,1),f={serial};
    for(const n of ['x','y','w','h','a'])f[n]=mix(a[n],b[n],k);
    return f;
  }
  function contact(b,x0,y0,ms){
    const shot=b.shot,T=shot.duration/1000;
    if(shot.done||(shot.profile.shared&&b.deflected)||b.age+1e-9<T)return null;
    // Intersect the projectile at the face plane, interpolating within the last physics step.
    const k=clamp(1-(b.age-T)*180,0,1),tx=mix(x0,b.x,k),ty=mix(y0,b.y,k);
    const f=pose(ms-(b.age-T)*1000);
    const valid=f&&f.serial===shot.start.serial;
    const atLaunch=distance(shot.start,tx,ty,b.radius);
    const atArrival=valid?distance(f,tx,ty,b.radius):null;
    const result=!valid?'lost':atArrival<=1?'hit':atLaunch<=1?'dodge':'miss';
    shot.done=true;
    const entry={id:shot.id,kind:b.kind,time:now/1000,launch:shot.time/1000,result,tx,ty,atLaunch,atArrival,
      start:shot.start,face:valid?f:null};
    if(shot.profile.shared)entry.profile=shot.profile;
    if(result==='hit')score.hits++;
    else if(result==='dodge')score.dodges++;
    else if(result==='lost')score.lost++;
    else score.blocked++;
    history.push(entry);if(history.length>50)history.shift();
    emit('result',entry);
    if(result!=='hit')return null;
    const {u,v}=local(f,tx,ty);
    const anchor={u:clamp(u,-.32,.32),v:clamp(v,-.32,.32),serial:f.serial,id:shot.id};
    const speed=Math.hypot(b.vx,b.vy)||1;
    return {tx,ty,anchor,nx:-b.vx/speed,ny:-b.vy/speed};
  }
  function fire(kind,u=0,v=0,duration=900,profile=null){
    if(!live||!Object.hasOwn(labels,kind)||(!profile&&world.bodies.some(b=>!b.shot.done)))return false;
    const side=(id%2===0?-1:1),{x:tx,y:ty}=point(live,u,v);
    const rule={size:kind==='ball'?91:100,spin:305,bounce:63,gravity:1610,splash:94,trail:true};
    const accel=clamp((ty+456)*.44,150,365);
    const shot={kind,id:++id,time:now,start:{...live},duration,profile:{rule},
      motion:{tx,ty,x:640+side*575,y:505,side,accel}};
    if(profile){
      shot.profile={...profile,shared:true,tx,ty};
      shot.motion=profile.trajectory(shot.profile,id-1);
    }
    const body=world.launch(shot);
    if(!body)return false;
    if(profile)tracked.add(body);
    score.fired++;emit('launch',shot);return true;
  }
  function clear(){
    tracked.clear();world.clear();world.advance(now);history.length=0;id=0;serial++;live=prev=prior=null;
    for(const key in score)score[key]=0;
  }
  return {get face(){return live},get stains(){return world.stains.map(s=>following(s,live)).filter(Boolean)},
    world,score,history,update,fire,clear};
}
