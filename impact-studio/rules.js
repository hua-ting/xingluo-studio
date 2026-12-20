// Shared by the SDK widget and the offline playground. No network or rendering.
(function(root) {
  'use strict';
  const gap = 275, flight = 920, goal = 5;
  const range = (value,min,max,fallback) => Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
  function configure(options={}) {
    const key = typeof options.keyword==='string' && options.keyword.trim() || '流星雨';
    return {keyword:Array.from(key).slice(0,10).join(''), cooldown:range(options.cooldown,3,30,5),
      volume:range(options.volume,0,100,70), reduced:options.reduced===true,
      rain:options.rain!==false,cat:options.cat!==false,hud:options.hud!==false,
      x:range(options.x,0,1280,568),y:range(options.y,0,720,369)};
  }
  function classify(name) {
    if (/心|爱|玫瑰|花|摸摸|小猫/.test(name)) return 'heart';
    if (/星|月|光|烟火/.test(name)) return 'star';
    return 'box';
  }
  function create(react,options,resolve) {
    let at=0;
    const world=Projectiles.create((type,e)=>{
      if(type==='target')hit(e,at);
      else react(type,{...e,time:at});
    });
    function hit(shot,now){
      stats.hits++;
      const groupHits=++shot.group.hits;
      react('hit',{...shot,groupHits,time:now});
      if(stats.hits%goal===0){
        stats.crowns++;
        react('crown',{time:now});
      }
    }
    const seen=new Set(), pending=[], airborne=[];
    const stats={gifts:0,units:0,comboFlags:0,hearts:0,stars:0,boxes:0,ignoredUnits:0,
      thrown:0,hits:0,crowns:0,chats:0,misses:0,rains:0,cooling:0,duplicates:0};
    let settings=configure(options), lastRain=-Infinity, nextThrow=-Infinity;
    function accept(e,now) {
      if (!e || e.platform!=='douyin' || !['chat','gift'].includes(e.type) ||
          typeof e.msgId!=='string' || !e.msgId.trim() || e.msgId.length>512) return;
      const chat=e.type==='chat';
      if (chat ? typeof e.content!=='string' :
        (!Number.isSafeInteger(e.giftCount)||e.giftCount<1||e.giftCount>1000000||typeof e.giftName!=='string')) return;
      const id=e.type+'/'+e.msgId;
      if (seen.has(id)) {stats.duplicates++;return}
      seen.add(id);
      if (seen.size>4096) seen.delete(seen.values().next().value);
      if (chat) {
        stats.chats++;
        if(!settings.rain||e.content.trim()!==settings.keyword) {stats.misses++;return}
        if(now-lastRain<settings.cooldown*1000) {stats.cooling++;return}
        lastRain=now;
        stats.rains++;
        react('rain',{time:now});
        return;
      }
      // The desktop simulator reports units in a single message. No live cumulative inference.
      const profile=resolve?.(e);
      if(resolve&&!profile){stats.ignoredUnits+=e.giftCount;return}
      const kind=profile?.rule.kind||classify(e.giftName), combo=e.comboGift===true;
      stats.gifts++;stats.units+=e.giftCount;stats.comboFlags+=Number(combo);
      if(!Projectiles.physical(kind))stats[kind==='box'?'boxes':kind+'s']+=e.giftCount;
      const count=Math.min(12,e.giftCount,24-pending.length);
      stats.ignoredUnits+=e.giftCount-count;
      const group={hits:0};
      for(let i=1;i<=count;i++)pending.push({kind,combo,i,count,profile,group});
    }
    function tick(now) {
      at=now;world.advance(now);
      // Use real time for flight, but avoid flushing a whole queue after a paused renderer.
      // A later, faster projectile may arrive before a slower one.
      for(let i=0;i<airborne.length;) {
        if(now<airborne[i].due){i++;continue}
        const [shot]=airborne.splice(i,1);
        hit(shot,now);
      }
      if(pending.length && now>=nextThrow){
        const item=pending.shift(), r=item.profile?.rule;
        nextThrow=now+(r?.gap??gap);
        const duration=r?.duration??flight;
        const motion=item.profile?.trajectory(item.i-1);
        const shot={...item,time:now,duration,due:now+duration,motion,side:motion?.side??(stats.thrown%2 ? 1 : -1)};
        stats.thrown++;
        if(Projectiles.physical(shot.kind))world.launch(shot);
        else airborne.push(shot);
        react('throw',shot);
      }
    }
    // Deliberately aim two bodies above the target. This diagnostic is only started
    // by the editor and has no gift, SDK, or score side effects.
    function clash(now,mode){
      at=now;world.advance(now);
      for(const side of [-1,1]){
        const kind=mode==='balls'?'ball':side<0?'egg':'tomato';
        const rule={size:133,trail:true,kind,spin:305,gravity:1550,bounce:76,splash:115,audio:'auto',picture:''};
        const shot={kind,time:now,duration:940,side,profile:{rule},motion:{side,x:640+side*558,y:456,tx:640,ty:235,accel:352}};
        if(world.launch(shot,true)){stats.thrown++;react('throw',shot)}
      }
    }
    function clear(){
      pending.length=airborne.length=0;
      world.clear();
      nextThrow=lastRain=-Infinity;
      for(const name of Object.keys(stats))stats[name]=0;
    }
    return {accept,tick,clear,clash,world,airborne,stats, get settings(){return settings},
      configure:opts=>{settings=configure({...settings,...opts})},
      snapshot:()=>({...stats,...world.snapshot(),waiting:pending.length,
        flying:airborne.length+world.bodies.filter(b=>!b.hit).length})};
  }
  const api={create,flight,goal};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.StarCatch=api;
})(globalThis);
