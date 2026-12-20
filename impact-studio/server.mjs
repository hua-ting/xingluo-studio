// Local editor and browser-source transport. No live credentials, external URLs or arbitrary files.
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync,readFileSync,renameSync,existsSync,unlinkSync} from 'node:fs';
import M from './model.js';
const mime={png:'image/png',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',wav:'audio/wav',
  html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml'};
const limit=8*1024*1024;
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const sdkHash='4027fe383632c709baf6dca2a0309dedb6cb49fe5180f6d5e1c2f40e8b1ea9aa';
const sdkPath='/widget-sdk/zbj-widget-sdk.js';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function mediaType(b){
  const sig=b.subarray(0,12).toString('latin1');
  if(sig.startsWith('\x89PNG\r\n\x1a\n'))return 'png';
  if(sig.startsWith('\xff\xd8\xff'))return 'jpeg';
  if(/^GIF8[79]a/.test(sig))return 'gif';
  if(sig.startsWith('RIFF')&&sig.endsWith('WEBP'))return 'webp';
  if(sig.startsWith('RIFF')&&sig.endsWith('WAVE')&&b.length>=46&&b.length<=264644&&
    b.readUInt16LE(20)===1&&b.readUInt16LE(22)===1&&b.readUInt32LE(24)===44100&&b.readUInt16LE(34)===16)return 'wav';
  throw Error('请选择有效的图片、GIF 或已转换的音效');
}
async function payload(req,max){
  const chunks=[];let size=0;
  for await(const part of req){size+=part.length;check(size<=max,'文件过大');chunks.push(part)}
  return Buffer.concat(chunks);
}
export function atomic(path,data){
  const temp=path+'.'+randomUUID()+'.tmp';
  writeFileSync(temp,data,{flag:'wx'});renameSync(temp,path);
}
async function desktopSDK(){
  const r=await fetch('http://127.0.0.1:9855'+sdkPath,{redirect:'error',signal:AbortSignal.timeout(2500)});
  const buf=Buffer.from(await r.arrayBuffer());
  check(r.ok&&hash(buf)===sdkHash,'聚光岛 SDK 版本不匹配，需要 2.8.2');
  return buf;
}
export async function start(port=31950,dir=fileURLToPath(new URL('../.impact-studio/',import.meta.url))){
  mkdirSync(dir,{recursive:true});
  const dataPath=join(dir,'project.json');
  const project=existsSync(dataPath)?JSON.parse(readFileSync(dataPath,'utf8')):{revision:0,config:M.initial(),assets:[]};
  const media=new Map(project.assets.map(a=>[a.id,a]));
  project.config=M.validate(project.config,media);
  const save=p=>{atomic(dataPath,JSON.stringify(p,null,2));Object.assign(project,p)};
  const files=new Map();
  for(const [name,source,type] of [['mint.gif','薄荷精灵.gif',mime.gif],['drop.wav','水滴.wav',mime.wav]]){
    const path=new URL('../evidence/throw-studio/'+source,import.meta.url);
    if(existsSync(path))files.set('/samples/'+name,[type,readFileSync(path)]);
  }
  for(const name of ['index.html','source.html','editor.js','model.js','player.js','output.js','style.css','bridge.js','bridge.html',
      '../studio/night.svg','scene.js','rules.js','physics.js','effects.js']){
    files.set('/'+name.split('/').at(-1),[mime[name.split('.').at(-1)],readFileSync(new URL(name,import.meta.url))]);
  }
  const peers=new Map();
  let origin;
  const broadcast=(type,msg)=>{
    const body='event: '+type+'\ndata: '+JSON.stringify(msg)+'\n\n';
    for(const peer of peers.values())peer.res.write(body);
  };
  const state=()=>({...project,peers:[...peers.values()].map(p=>p.status)});
  const server=createServer(async(req,res)=>{
    const reply=(status,body,type='application/json; charset=utf-8')=>{
      res.writeHead(status,{'Content-Type':type});res.end(Buffer.isBuffer(body)?body:JSON.stringify(body));
    };
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:9855/ws");
    try{
      if('http://'+req.headers.host!==origin||req.headers.origin&&req.headers.origin!==origin)return reply(403,{error:'只允许本机同源访问'});
      const u=new URL(req.url,origin);
      let path=u.pathname;
      if(req.method==='GET'){
        if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
        if(path==='/')path='/index.html';
        if(path==='/source')path='/source.html';
        if(files.has(path)){const [type,data]=files.get(path);return reply(200,data,type)}
        if(path==='/api/state')return reply(200,state());
        if(path==='/api/sdk'){
          try{await desktopSDK();return reply(200,{ok:true})}catch{return reply(200,{ok:false})}
        }
        if(path===sdkPath&&project.config.desktop)return reply(200,await desktopSDK(),mime.js);
        if(path.startsWith('/assets/')){
          const id=path.slice(8);
          if(M.assetId.test(id)&&media.has(id))return reply(200,readFileSync(join(dir,id)),mime[id.split('.').at(-1)]);
        }
        if(path==='/api/feed'){
          check(peers.size<12,'画面源过多');
          const id=randomUUID();
          res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});
          peers.set(id,{res,status:{ready:false}});
          res.on('close',()=>peers.delete(id));
          res.write('event: open-source\ndata: '+JSON.stringify({id,config:project.config,revision:project.revision})+'\n\n');
          return;
        }
        return reply(404,{error:'未找到资源'});
      }
      if(req.method!=='POST'||req.headers.origin!==origin)return reply(403,{error:'仅支持本机工作台'});
      if(path==='/api/media'){
        check(req.headers['content-type']==='application/octet-stream','文件格式无效');
        const b=await payload(req,limit),format=mediaType(b),id=hash(b)+'.'+format;
        if(media.has(id))return reply(200,media.get(id));
        check(media.size<120&&project.assets.reduce((s,f)=>s+f.size,0)+b.length<=256*1024*1024,'本地素材库已满，最多 120 个文件、256 MB');
        const name=(u.searchParams.get('name')||'本地素材').replace(/[\x00-\x1f/\\]/g,'').slice(0,60)||'本地素材';
        const item={id,name,format,size:b.length};
        atomic(join(dir,id),b);
        save({...project,assets:[...project.assets,item]});media.set(id,item);
        return reply(200,item);
      }
      check(req.headers['content-type']==='application/json','需要本机 JSON 请求');
      const b=JSON.parse(await payload(req,65536));
      if(path==='/api/ack'){
        const peer=peers.get(b.id);
        check(peer,'源已断开');
        const status={ready:b.ready===true,bridge:['off','waiting','ready','error'].includes(b.bridge)?b.bridge:'off',
          audio:['running','suspended','idle','closed'].includes(b.audio)?b.audio:'idle'};
        for(const k of ['revision','hits','thrown','waiting','flying','rains','ignoredUnits','gifts','comboFlags','cooling','simulated','sdkEvents',
          'cracks','splats','contacts','bounces','ground','misses','dropped','bodies','fragments','stains']){
          status[k]=Number.isSafeInteger(b[k])?b[k]:0;
        }
        peer.status=status;return reply(200,{ok:true});
      }
      if(path==='/api/apply'){
        if(b.revision!==project.revision)return reply(409,{error:'另一页面已保存新配置。请先重新载入再编辑。'});
        const config=M.validate(b.config,media);
        save({...project,config,revision:project.revision+1});
        broadcast('apply',{config,revision:project.revision});
        return reply(200,state());
      }
      if(path==='/api/remove'){
        check(M.assetId.test(b.id)&&media.has(b.id),'找不到该素材');
        check(!project.config.rules.some(r=>[r.picture,r.audio].includes(b.id)),'有已应用的规则使用了该素材，请先更换并保存');
        save({...project,assets:project.assets.filter(a=>a.id!==b.id)});media.delete(b.id);
        unlinkSync(join(dir,b.id));return reply(200,{ok:true});
      }
      if(path==='/api/test'){
        check(b.revision===project.revision,'配置尚未同步');
        check([...peers.values()].some(p=>p.status.ready&&p.status.revision===project.revision),'请先连接画面源，等待配置加载完成');
        let msg={platform:'douyin',msgId:randomUUID(),type:b.type};
        if(b.type==='clash'){
          check(['mix','balls'].includes(b.mode),'请选择对撞类型');msg.mode=b.mode;
        }else if(b.type==='gift'){
          const r=project.config.rules.find(r=>r.id===b.rule);
          check(r?.enabled&&Number.isInteger(b.count)&&b.count>=1&&b.count<=12,'请启用礼物，单次试投 1 至 12 件');
          Object.assign(msg,{giftCount:b.count,giftName:r.name,comboGift:b.count>1});
        }else{
          check(b.type==='chat'&&project.config.rain,'口令未开启');msg.content=project.config.keyword;
        }
        broadcast('sample',msg);return reply(200,msg);
      }
      if(path==='/api/clear'){broadcast('clear',{});return reply(200,{ok:true})}
      reply(404,{error:'未知请求'});
    }catch(e){reply(400,{error:e.code?'本地读写失败，请检查素材或客户端':e.message})}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
  origin='http://127.0.0.1:'+server.address().port;
  const ping=setInterval(()=>{for(const p of peers.values())p.res.write(': ping\n\n')},8000);
  return {origin,state,close:()=>{clearInterval(ping);for(const p of peers.values())p.res.end();server.close();server.closeAllConnections()}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const open=origin=>execFile('rundll32.exe',['url.dll,FileProtocolHandler',origin],{windowsHide:true},err=>{if(err)console.log(origin)});
  const port=31950;
  try{
    const s=await start(port);
    console.log('星落物理投掷工作台  '+s.origin+'\nOBS 浏览器源        '+s.origin+'/source\n保留本窗口，按 Ctrl+C 关闭服务。');
    if(process.platform==='win32'&&process.argv.includes('--open'))open(s.origin);
    process.once('SIGINT',()=>s.close());
  }catch(e){
    if(e.code!=='EADDRINUSE')throw e;
    const url='http://127.0.0.1:'+port;
    const r=await fetch(url+'/api/state',{redirect:'error',signal:AbortSignal.timeout(2000)});
    check(r.ok&&(await r.json()).config?.version===1,'端口已被占用');
    if(process.platform==='win32'&&process.argv.includes('--open'))open(url);
    console.log('工作台已在运行 '+url);
  }
}
