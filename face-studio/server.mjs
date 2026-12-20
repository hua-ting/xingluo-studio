import http from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {extname} from 'node:path';
import {execFile} from 'node:child_process';
const types={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html; charset=utf-8','.css':'text/css','.webm':'video/webm'};
const paths=['index.html','source.html','source.mjs','style.css','app.mjs','tracker.mjs','motion.mjs','render.mjs','capture.mjs','events.mjs','portrait.webm','vendor/vision_bundle.mjs','vendor/face_landmarker.task',
  ...['internal','nosimd_internal'].flatMap(name=>['wasm','js'].map(ext=>'vendor/wasm/vision_wasm_'+name+'.'+ext))];
const required=(v)=>{if(!v)throw Error('无效的本地请求')};
const sdkPath='/widget-sdk/zbj-widget-sdk.js';
async function verifiedSDK(){
  const r=await fetch('http://127.0.0.1:9855'+sdkPath,{redirect:'error',signal:AbortSignal.timeout(2100)});
  if(!r.ok)return null;
  const data=Buffer.from(await r.arrayBuffer());
  const hash=createHash('sha256').update(data).digest('hex');
  return hash==='4027fe383632c709baf6dca2a0309dedb6cb49fe5180f6d5e1c2f40e8b1ea9aa'?data:null;
}
async function read(req,max){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;required(size<=max);chunks.push(chunk)}
  return Buffer.concat(chunks);
}
export async function start(port=31952,extension={}){
  let origin='',publisher='',until=0;
  const sources=new Map(),assets=new Map();
  for(const file of [...paths,...['physics.js','effects.js','bridge.html','bridge.js'].map(n=>'../impact-studio/'+n)]){
    const path=new URL(file,import.meta.url);
    if(existsSync(path))assets.set('/'+file.replace('../impact-studio/',''),{data:readFileSync(path),type:types[extname(file)]||'application/octet-stream'});
  }
  for(const [path,asset] of extension.files||[])assets.set(path,asset);
  function broadcast(event,data,chat){
    for(const p of sources.values()){
      if(event==='frame'&&p.chat&&!chat)continue;
      if(p.stream.writableLength>750000)continue;
      p.stream.write('event: '+event+'\ndata: '+(p.chat&&chat?chat:data)+'\n\n');
    }
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'");
    const reply=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
    try{
      required('http://'+req.headers.host===origin);
      if(req.headers.origin)required(req.headers.origin===origin);
      const url=new URL(req.url,origin),path=url.pathname;
      if(extension.handle&&await extension.handle({req,res,url,origin,reply,read}))return;
      if(req.method==='GET'||req.method==='HEAD'){
        if(path==='/bridge.html'){
          res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src ws://127.0.0.1:9855 http://127.0.0.1:9855; frame-ancestors 'self'; base-uri 'none'");
          res.setHeader('X-Frame-Options','SAMEORIGIN');
        }
        if(path===sdkPath){
          const sdk=await verifiedSDK().catch(()=>null);
          if(!sdk)return reply(404,{error:'缺少聚光岛本机 SDK 2.8.2'});
          res.writeHead(200,{'Content-Type':types['.js']});return res.end(sdk);
        }
        if(path==='/api/state')return reply(200,{app:extension.app||'face-studio',outputs:Array.from(sources.values(),p=>p.status),
          ...(extension.health?{rss:process.memoryUsage().rss,uptime:Math.floor(process.uptime())}:{})});
        if(path==='/events'){
          const id=url.searchParams.get('id');required(/^[a-f0-9-]{36}$/.test(id)&&sources.size<12);
          const p={stream:res,status:{state:'连接中'},chat:!!extension.chat&&url.searchParams.has('chat')};
          sources.get(id)?.stream.end();sources.set(id,p);
          res.writeHead(200,{'Content-Type':'text/event-stream',Connection:'keep-alive'});res.write(': ready\n\n');
          res.once('close',()=>{if(sources.get(id)===p)sources.delete(id)});return;
        }
        const asset=assets.get(path==='/'?'/index.html':path==='/source'?'/source.html':path);
        if(!asset)return reply(404,{error:'资源不存在'});
        const {type,data}=asset;let from=0,to=data.length-1;
        if(req.headers.range){
          const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
          if(!range||Number(range[1])>to||range[2]&&Number(range[2])<Number(range[1])){
            res.writeHead(416,{'Content-Range':'bytes */'+data.length});return res.end();
          }
          from=+range[1];if(range[2])to=Math.min(to,+range[2]);
          res.setHeader('Content-Range','bytes '+from+'-'+to+'/'+data.length);res.statusCode=206;
        }
        res.setHeader('Content-Length',to-from+1);res.setHeader('Content-Type',type);res.setHeader('Accept-Ranges','bytes');
        res.end(req.method==='HEAD'?undefined:data.subarray(from,to+1));return;
      }
      required(req.method==='POST'&&req.headers.origin===origin);
      required(req.headers['content-type']==='application/json');
      if(path==='/api/frame'){
        const raw=await read(req,extension.maxFrame||1800000),m=JSON.parse(raw);
        required(/^[a-f0-9-]{36}$/.test(m.id));
        if(Date.now()<until&&m.id!==publisher)return reply(409,{error:'已有工作台正在输出'});
        if(!m.stop){
          required(/^data:image\/(jpeg|webp|png);base64,/.test(m.image));
          required(Number.isSafeInteger(m.seq)&&Number.isSafeInteger(m.epoch)&&Array.isArray(m.cues)&&m.cues.length<=16);
          required(m.cues.every(c=>Array.isArray(c)&&c.length===4&&['launch','result','bounce','break'].includes(c[0])));
        }
        publisher=m.id;until=m.stop?0:Date.now()+2800;
        if(m.stop)broadcast('clear','1');
        else{
            const {chatImage,...stage}=m;
            let chat;
            if(extension.chat&&chatImage){
              required(/^data:image\/png;base64,/.test(chatImage));
              chat=JSON.stringify({id:m.id,epoch:m.epoch,seq:m.seq,t:m.t,playing:m.playing,scene:m.scene,emitted:m.emitted,
                image:chatImage,volume:0,cues:[],score:{},stats:{},layerCount:1});
            }
            broadcast('frame',JSON.stringify(stage),chat);
        }
          return reply(200,{ok:true,outputs:sources.size,chatRequested:[...sources.values()].some(p=>p.chat)});
      }
      const body=JSON.parse((await read(req,65536)).toString('utf8'));
      if(path==='/api/report'){
        const p=sources.get(body.id);if(!p)return reply(409,{});
        required(body.status&&typeof body.status==='object');p.status=body.status;return reply(200,{ok:true});
      }
      reply(404,{});
    }catch{reply(400,{error:'无法读取请求，请检查格式和大小'})}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
  origin='http://127.0.0.1:'+server.address().port;
  const pulse=setInterval(()=>{for(const p of sources.values())p.stream.write(': ping\n\n')},10000);
  return {origin,close:()=>{clearInterval(pulse);server.close();server.closeAllConnections()}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const origin='http://127.0.0.1:31952';
  try{await start();console.log('星落 · 人脸追踪测试台  '+origin+'\nOBS 浏览器源  '+origin+'/source\n按 Ctrl+C 关闭本机服务。')}
  catch(e){if(e.code!=='EADDRINUSE'||(await (await fetch(origin+'/api/state')).json()).app!=='face-studio')throw e;}
  if(process.argv.includes('--open')&&process.platform==='win32')execFile('rundll32.exe',['url.dll,FileProtocolHandler',origin],{windowsHide:true});
}
