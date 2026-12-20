// World units: pixels, seconds. The incoming acceleration is solved by the editor's
// arc model. Once deflected, gravity and contact impulses determine the remaining path.
(function(root){
  'use strict';
  const W=1280,FLOOR=695,H=1/180,TAU=Math.PI*2;
  const physical=kind=>['egg','tomato','ball'].includes(kind);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const length=Math.hypot;
  function create(onEvent=()=>{},movingTarget=null){
    const bodies=[],pieces=[],stains=[];
    const stats={cracks:0,splats:0,contacts:0,bounces:0,ground:0,misses:0,dropped:0};
    const shake={x:0,y:0};
    let tremor=0,clock=0;
    let prev=null,lag=0,serial=0,seed=9032;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function launch(shot,duel=false){
      if(bodies.length>=48){
        const old=bodies.findIndex(b=>b.settled||b.hit);
        if(old<0){stats.dropped++;return}
        bodies.splice(old,1);stats.dropped++;
      }
      const r=shot.profile.rule,m=shot.motion,T=shot.duration/1000;
      const radius=r.size*(shot.kind==='egg'?.367:.428);
      const body={id:++serial,shot,kind:shot.kind,x:m.x,y:m.y,vx:(m.tx-m.x)/T,
        vy:(m.ty-m.y-m.accel)/T,g:2*m.accel/(T*T),radius,mass:(radius/46)**2,
        restitution:r.bounce/100,age:0,rotation:r.spin*Math.PI/180*m.side,omega:-r.spin*Math.PI/180*m.side/T,
        squash:0,hit:false,dead:false,settled:false,deflected:false,duel,trail:[],lastBounce:-1,
        lastPoints:0,wallReady:false};
      if(m.T){Object.assign(body,{vx:m.vx,vy:m.vy,g:m.g,k:m.k,ax:m.ax})}
      if(root.StarMaterials&&(r.material||r.fx)){
        const {id,fx,color}=root.StarMaterials.resolve(r);
        body.material=id;body.fx=fx;body.tint=fx.color||color;
        body.mass*=fx.mass/100;
      }
      bodies.push(body);return body;
    }
    function sound(type,b,x=b.x,y=b.y,power=1){
      onEvent(type,{...b.shot,x,y,power});
    }
    function pulse(b,x,y,reason){
      const f=b.fx;
      if(!f)return true;
      if(f.chance<100&&rand()*100>=f.chance)return false;
      tremor=Math.max(tremor,f.shake);
      if(f.damage&&reason==='target'){
        pieces.push({type:'number',text:'-'+f.damage,x,y:y-58,vx:22,vy:-182,gravity:125,age:0,life:1.08,
          radius:28,angle:0,spin:0,color:b.tint});
      }
      const custom=!['egg','tomato','ball'].includes(b.material)||f.color;
      if(!custom&&b.kind!=='ball')return true;
      const n=Math.round(f.particles*b.shot.profile.rule.splash/100),mat=b.material;
      const hard=['pan','gem','brick','donut','watermelon'].includes(mat);
      const feather=mat==='feather'||mat==='heart';
      const force=f.speed/100*clamp(1/Math.sqrt(f.mass/100),.65,1.55);
      for(let i=0;i<n;i++){
        const a=TAU*(i+rand())/n,v=(155+rand()*514)*force;
        const radius=(hard&&i<6?16+rand()*9:3+rand()*8)*f.scale/100;
        pieces.push({type:'special',mat,color:b.tint,variant:i,hard,x,y,vx:Math.cos(a)*v+b.vx*.08,vy:Math.sin(a)*v-134,
          radius,age:0,spin:rand()*13-6,angle:rand()*TAU,life:f.life/1000*(.65+.35*rand()),
          gravity:feather?115:mat==='snow'?465:1050,friction:f.friction/100,bounces:0,k:feather?2.5:f.drag*.008,ax:f.wind});
      }
      if(pieces.length>520)pieces.splice(0,pieces.length-520);
      if(f.stain||mat==='bomb'||mat==='pan'){
        const stain={x,y,kind:b.kind,material:mat,tint:b.tint,scale:b.shot.profile.rule.size/125,age:0,life:f.life/1000,seed:rand()*TAU,
          tilt:clamp(b.vx/1600,-.46,.46),strength:1,floor:reason==='floor'};
        if(f.stain&&reason==='target'&&b.anchor)stain.anchor=b.anchor;
        stains.push(stain);if(stains.length>12)stains.shift();
      }
      return false;
    }
    function scatter(b,x,y,reason){
      if(b.dead)return;
      const egg=b.kind==='egg',r=b.shot.profile.rule;
      const scale=clamp(r.size/125,.56,1.45),strength=r.splash/100;
      b.dead=true;stats[egg?'cracks':'splats']++;
      if(!b.hit)stats.misses++;
      sound('break',b,x,y);
      if(!pulse(b,x,y,reason))return;
      const f=b.fx;
      const imprint={x,y,kind:b.kind,scale,age:0,life:(f?.life??1870)/1000,seed:rand()*TAU,
        tilt:clamp(b.vx/1600,-.46,.46),floor:reason==='floor',strength};
      if(reason==='target'&&b.anchor)imprint.anchor=b.anchor;
      if(f?.stain!==false)stains.push(imprint);if(stains.length>12)stains.shift();
      const n=Math.round((f?.particles??(egg?32:45))*strength);
      for(let i=0;i<n;i++){
        const a=TAU*((i+rand())/n),u=rand(),v=(175+rand()*560)*(.74+.26*strength);
        const type=egg?(i<2?'half':i<10?'chip':i%3?'white':'gold'):
          (i===0?'leaf':i%4===1?'seed':i%3===0?'pulp':'juice');
        const hard=type==='half'||type==='chip'||type==='leaf';
        let vx=clamp(b.vx*.18,-165,165)+Math.cos(a)*v,vy=Math.sin(a)*v-130;
        if(type==='half'){vx=(i===0?-1:1)*(235+rand()*104)+b.vx*.065;vy=-410-rand()*125}
        if(type==='leaf'){vy=-570;vx=-Math.sign(b.vx)*260}
        if(reason==='floor')vy=-Math.abs(vy)*.78;
        const mult=(f?.speed??100)/100;
        pieces.push({type,hard,x,y:y-3,vx:vx*mult,vy:vy*mult,k:(f?.drag||0)*.008,ax:f?.wind||0,friction:(f?.friction||0)/100,angle:rand()*TAU,spin:rand()*17-8,age:0,
          radius:(type==='half'?31:type==='leaf'?25:type==='chip'?6+u*10:type==='seed'?4+u*3:3+u*8)*scale*(f?.scale??100)/100,
          life:(hard?2.25+rand()*.65:.62+rand()*.93)*(f?.life??1870)/1870,gravity:1000+rand()*380,variant:rand(),bounces:0});
      }
      if(pieces.length>520)pieces.splice(0,pieces.length-520);
    }
    function reflect(b,nx,ny,e){
      const vn=b.vx*nx+b.vy*ny;
      if(vn>=0)return 0;
      b.vx-=(1+e)*vn*nx;b.vy-=(1+e)*vn*ny;
      const friction=(b.fx?.friction||0)/100,tangent=(b.vx*ny-b.vy*nx)*friction;
      b.vx-=tangent*ny;b.vy+=tangent*nx;
      b.omega=clamp(.7*b.omega+.3*(b.vx*ny-b.vy*nx)/b.radius,-26,26);
      return -vn;
    }
    function bounce(b,speed,type){
      if(speed<85||b.age-b.lastBounce<.055)return;
      stats.bounces++;if(type==='floor')stats.ground++;
      b.lastBounce=b.age;b.squash=Math.min(.27,speed/3200);
      if(type==='target')pulse(b,b.x,b.y,type);
      sound('bounce',b,b.x,b.y,Math.min(1,speed/750));
    }
    function goal(b,x0,y0,ms){
      if(b.hit||b.duel)return;
      // With a moving target the launch coordinates are only an aim point.
      // The target resolver owns contact, including frames where tracking is lost.
      const contact=movingTarget?.(b,x0,y0,ms);
      if(movingTarget&&!contact)return;
      const {tx,ty}=contact||b.shot.motion;
      const dx=b.x-x0,dy=b.y-y0;
      // Swept centre segment vs the target disc, including very fast edge shots.
      const p=clamp(((tx-x0)*dx+(ty-y0)*dy)/(dx*dx+dy*dy||1),0,1);
      const ax=x0+p*dx-tx,ay=y0+p*dy-ty;
      const dist=length(ax,ay);
      if(!contact&&dist>12+b.radius*.74)return;
      if(contact)b.anchor=contact.anchor;
      b.hit=true;
      sound('target',b,tx,ty);
      if(b.kind!=='ball'){scatter(b,tx,ty,'target');return}
      const speed=length(b.vx,b.vy)||1;
      const nx=contact?.nx??(dist>.01?ax/dist:-b.vx/speed),ny=contact?.ny??(dist>.01?ay/dist:-b.vy/speed);
      const impulse=reflect(b,nx,ny,b.restitution);
      b.ax=0;b.g=clamp(b.shot.profile.rule.gravity,840,2300);
      b.vx=clamp(b.vx,-1010,1010);b.vy=clamp(b.vy,-955,955);
      bounce(b,impulse,'target');
    }
    function boundaries(b){
      const r=b.radius;
      // Allow a projectile to enter through the chosen edge before enforcing walls.
      if(!b.wallReady&&b.x>=r&&b.x<=W-r)b.wallReady=true;
      if(b.wallReady&&(b.x<r||b.x>W-r)){
        const left=b.x<r;
        b.x=left?r:W-r;
        bounce(b,reflect(b,left?1:-1,0,b.restitution),'wall');
      }
      if(b.y<r&&b.vy<0&&b.age>.05&&b.deflected){
        b.y=r;bounce(b,reflect(b,0,1,b.restitution),'wall');
      }
      if(b.y+r>=FLOOR&&b.vy>=0){
        if(b.kind!=='ball'){scatter(b,b.x,FLOOR-4,'floor');return}
        b.y=FLOOR-r;
        const speed=reflect(b,0,-1,b.restitution);
        bounce(b,speed,'floor');
        if(Math.abs(b.vy)<32)b.vy=0;
        b.vx*=Math.exp(-H*2.9);
        b.omega=b.vx/r;
        if(!b.hit){stats.misses++;b.hit=true}
        if(Math.abs(b.vx)<5&&Math.abs(b.vy)<1){b.vx=b.omega=0;b.settled=true}
      }
    }
    function pair(a,b,events){
      if(a.dead||b.dead)return;
      const dx=b.x-a.x,dy=b.y-a.y,range=a.radius+b.radius;
      if(Math.abs(dx)>range||Math.abs(dy)>range)return;
      const d=length(dx,dy);if(d>=range)return;
      const nx=d?dx/d:1,ny=d?dy/d:0;
      const invA=1/a.mass,invB=1/b.mass;
      const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      const push=.82*Math.max(0,range-d-.01)/(invA+invB);
      a.x-=nx*push*invA;a.y-=ny*push*invA;b.x+=nx*push*invB;b.y+=ny*push*invB;
      if(relative>=0)return;
      const j=-(1+Math.min(a.restitution,b.restitution))*relative/(invA+invB);
      a.vx-=j*nx*invA;a.vy-=j*ny*invA;b.vx+=j*nx*invB;b.vy+=j*ny*invB;
      if(!events||relative> -85)return;
      stats.contacts++;
      const x=a.x+nx*a.radius,y=a.y+ny*a.radius;
      for(const body of [a,b]){
        body.deflected=true;body.settled=false;
        if(body.kind!=='ball'&&relative< -145)scatter(body,body.x,body.y,'pair');
        else{
          body.g=clamp(body.shot.profile.rule.gravity,840,2300);
          body.squash=.2;body.omega=clamp(body.omega+ny*8,-22,22);
        }
      }
      if(!a.dead&&!b.dead)sound('contact',a,x,y,Math.min(1,-relative/600));
    }
    function step(ms){
      clock+=H;tremor*=Math.exp(-H*11);
      shake.x=tremor*Math.sin(clock*122);shake.y=tremor*Math.cos(clock*83)*.72;
      for(const b of bodies){
        b.age+=H;b.squash*=.90;
        if(b.age>5.8){
          if(!b.hit)stats.misses++;
          b.dead=true;continue;
        }
        const x=b.x,y=b.y;
        const k=b.k||0,B=k?-Math.expm1(-H*k)/k:H,C=k?(H-B)/k:H*H*.5,ax=b.ax||0;
        b.x+=b.vx*B+ax*C;b.y+=b.vy*B+b.g*C;
        b.vx+=(ax-k*b.vx)*B;b.vy+=(b.g-k*b.vy)*B;b.rotation+=b.omega*H;
        if(b.shot.profile.rule.trail&&++b.lastPoints%2===0){
          b.trail.push([b.x,b.y]);if(b.trail.length>18)b.trail.shift();
        }
        goal(b,x,y,ms);
      }
      for(let k=0;k<4;k++){
        for(let i=0;i<bodies.length;i++)
          for(let j=i+1;j<bodies.length;j++)pair(bodies[i],bodies[j],k===0);
        for(const b of bodies)if(!b.dead)boundaries(b);
      }
      for(let i=bodies.length-1;i>=0;i--)if(bodies[i].dead)bodies.splice(i,1);
      for(let i=pieces.length-1;i>=0;i--){
        const p=pieces[i];p.age+=H;
        if(p.k||p.ax){p.vx+=((p.ax||0)-(p.k||0)*p.vx)*H;p.vy-=(p.k||0)*p.vy*H}
        p.vy+=p.gravity*H;p.y+=p.vy*H;p.x+=p.vx*H;p.angle+=p.spin*H;
        const bottom=FLOOR-p.radius*.73;
        if(p.y>=bottom){
          p.y=bottom;
          if(p.hard){
            if(p.vy>70)p.bounces++;
            p.vy=p.vy>70?-p.vy*.36:0;
            const loss=p.vy?.74*(1-(p.friction||0)):Math.exp(-H*5);
            p.vx*=loss;p.spin*=loss;
          }else p.life=Math.min(p.life,p.age+.12);
        }
        if(p.age>=p.life||p.x< -90||p.x>1370)pieces.splice(i,1);
      }
      for(let i=stains.length-1;i>=0;i--)if((stains[i].age+=H)>(stains[i].life??1.87))stains.splice(i,1);
    }
    function advance(ms){
      if(prev===null)prev=ms;
      lag+=clamp((ms-prev)/1000,0,.25);prev=ms;
      while(lag+1e-10>=H){step(ms-(lag-H)*1000);lag-=H}
    }
    function clear(){
      bodies.length=pieces.length=stains.length=0;
      for(const k of Object.keys(stats))stats[k]=0;
      prev=null;lag=0;serial=0;seed=9032;clock=tremor=shake.x=shake.y=0;
    }
    return {launch,advance,clear,bodies,pieces,stains,stats,shake,
      snapshot:()=>({...stats,bodies:bodies.length,fragments:pieces.length,stains:stains.length})};
  }
  const api={create,physical,FLOOR};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Projectiles=api;
})(globalThis);
