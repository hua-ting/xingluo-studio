// Local simulator and the optional desktop SDK use the same sanitized event path.
// Counts describe units per message; there is no inference about real live combo counters.
export const presets=[
  {kind:'egg',gift:'流星之约',chat:'鸡蛋'},
  {kind:'tomato',gift:'心悦于你',chat:'番茄'},
  {kind:'ball',gift:'中秋锦盒',chat:'弹力球'}
];
export function validate(rows){
  if(!Array.isArray(rows)||rows.length!==presets.length)throw Error('需要三条物品规则');
  const rules=presets.map(({kind},i)=>{
    const r=rows[i];
    if(!r||r.kind!==kind||typeof r.gift!=='string'||typeof r.chat!=='string')throw Error('规则格式错误');
    const gift=r.gift.trim(),chat=r.chat.trim();
    if(!gift||!chat||gift.length>36||chat.length>16)throw Error('请填写礼物名和弹幕口令');
    return {kind,gift,chat};
  });
  for(const k of ['gift','chat'])if(new Set(rules.map(r=>r[k])).size!==rules.length)throw Error('同类礼物名或口令不能重复');
  return rules;
}
export function events(){
  const queue=[],seen=new Set(),last=new Map();
  const stats={accepted:0,ignored:0,duplicates:0,cooling:0,launched:0,expired:0};
  let next=0;
  function accept(event,rules,at,settings){
    if(event?.platform!=='douyin'||!['chat','gift'].includes(event.type)||typeof event.msgId!=='string'||!event.msgId.trim()||event.msgId.length>256)return 0;
    const key=event.type+'/'+event.msgId;
    if(seen.has(key)){stats.duplicates++;return 0}
    const chat=event.type==='chat',name=chat?event.content:event.giftName,n=chat?1:event.giftCount;
    if(typeof name!=='string'||!Number.isSafeInteger(n)||n<1||n>1000000)return 0;
    seen.add(key);if(seen.size>1024)seen.delete(seen.values().next().value);
    const rule=rules.find(r=>r[chat?'chat':'gift']===name.trim());
    if(!rule){stats.ignored+=n;return 0}
    if(chat&&at-(last.get(rule.kind)??-Infinity)<3){stats.cooling++;return 0}
    const size=Math.min(n,12,12-queue.length);
    if(chat&&size)last.set(rule.kind,at);
    stats.accepted+=size;stats.ignored+=n-size;
    for(let i=0;i<size;i++)queue.push({kind:rule.kind,expires:at+25,...settings});
    return size;
  }
  function tick(game,t){
    while(queue.length&&queue[0].expires<t){queue.shift();stats.expired++}
    if(!queue.length||t<next||!game.face)return;
    const item=queue[0];
    if(game.fire(item.kind,item.offset,0,item.duration)){
      queue.shift();stats.launched++;next=t+item.duration/1000+.14;
    }
  }
  function clear(){
    queue.length=0;next=0;last.clear();
    for(const k of Object.keys(stats))stats[k]=0;
  }
  return {accept,tick,clear,get waiting(){return queue.length},stats};
}
export function desktop(onMessage,status){
  let iframe,timer;
  const host='http://127.0.0.1:9855';
  function stop(){
    clearTimeout(timer);iframe?.remove();iframe=null;
  }
  window.receiveDesktop=(sender,event)=>{
    if(!iframe||sender!==iframe.contentWindow)return;
    if(event==='ready'){clearTimeout(timer);status('聚光岛已就绪',true)}
    else if(event==='error'){stop();status('未连接到聚光岛 2.8.2',false)}
    else onMessage(event);
  };
  return {stop,start(){
    stop();status('连接本机模拟器…',true);
    const init={sdkVersion:1,mode:'preview',surface:'canvas',platform:'douyin',widgetId:'xingluo.star-catch',
      instanceId:'face-'+crypto.randomUUID(),config:{},theme:{},widgetState:{},size:{width:1280,height:720},host,wsUrl:host.replace('http:','ws:')+'/ws'};
    iframe=document.createElement('iframe');iframe.hidden=true;
    iframe.src='/bridge.html?zbjHost='+encodeURIComponent(host)+'#zbjInit='+encodeURIComponent(JSON.stringify(init));
    document.body.append(iframe);timer=setTimeout(()=>{stop();status('本机 SDK 未就绪，请使用模拟消息',false)},6500);
  }};
}
