import {exportPack,importPack,maxManifest,maxBytes} from './template.mjs';
import {start as relay} from '../face-studio/server.mjs';
import {atomic,mediaType} from '../impact-studio/server.mjs';
import {validate,initial,uses,assetId} from './project.mjs';
import {mkdirSync,existsSync,readFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
const mime={html:'text/html; charset=utf-8',css:'text/css',mjs:'text/javascript',js:'text/javascript',svg:'image/svg+xml',
 png:'image/png',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',wav:'audio/wav'};
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const app='xingluo-live-092',port=31962;
export async function start(at=port,dir=fileURLToPath(new URL('../.live-studio/',import.meta.url))){
  const files=new Map();
  for(const item of ['index.html','app.mjs','engine.mjs','widgets.mjs','arcade.mjs','arcade-art.mjs','showroom.mjs','health.mjs','simulator.mjs','release.css','widget-art.mjs','widget-ui.mjs','widgets.css','bridge.js','event-ui.mjs','event.css','project.mjs','style.css','stage.mjs','media.mjs','source.mjs','source.html','icons.svg',
    'games.mjs','materials.js','effect-editor.mjs','effect-editor.css','snap.mjs','shell.mjs','shell.css','journal.mjs','layers.mjs','panels.mjs','camera.mjs','panels.css',
    '../impact-studio/model.js','../impact-studio/scene.js','../impact-studio/rules.js','../studio/night.svg']){
    if(!existsSync(new URL(item,import.meta.url)))continue;
    files.set('/'+item.split('/').at(-1),{data:readFileSync(new URL(item,import.meta.url)),type:mime[extname(item).slice(1)]});
  }
  // The same checklist also runs offline when opened directly from the ZIP.
  const form=readFileSync(new URL('feedback.html',import.meta.url),'utf8');
  const page=form.replace(/<script>([\s\S]+?)<\/script>/,(_,js)=>{
    files.set('/feedback.js',{data:Buffer.from(js),type:mime.js});
    return '<script src="/feedback.js"></script>';
  });
  files.set('/feedback.html',{data:Buffer.from(page),type:mime.html});
  mkdirSync(dir,{recursive:true});
  const workspace=createHash('sha256').update(dir).digest('hex').slice(0,20);
  const path=join(dir,'project-092.json'),previous=['project-09.json','project-08.json','project-07.json','project-06.json','project.json'].map(n=>join(dir,n)).find(n=>existsSync(n))??join(dir,'project.json');
  const source=existsSync(path)?path:previous;
  const backup=join(dir,'project-092.previous.json');
  let recovered=false;
  function readProject(file){
    const d=JSON.parse(readFileSync(file,'utf8'));
    assert(Number.isSafeInteger(d.revision)&&Array.isArray(d.assets)&&d.assets.every(a=>assetId.test(a.id)),'项目索引有误');
    d.project=validate(d.project,new Set(d.assets.map(a=>a.id)));return d;
  }
  let data;
  try{data=existsSync(source)?readProject(source):{revision:0,project:initial(),assets:[]}}
  catch(e){
    if(source!==path||!existsSync(backup))throw e;
    data=readProject(backup);recovered=true;
  }
  const media=new Map(data.assets.map(a=>[a.id,a]));
  for(const id of media.keys())assert(assetId.test(id),'素材索引无效');
  data.project=validate(data.project,media);
  const save=next=>{
    if(!recovered&&existsSync(path)){
      const before=new Set(next.assets.map(a=>a.id));
      atomic(backup,JSON.stringify({...data,assets:data.assets.filter(a=>before.has(a.id))}));
    }
    atomic(path,JSON.stringify(next,null,2));data=next;recovered=false;
  };
  async function handle({req,res,url,origin,reply,read}){
    const p=url.pathname;
    if(!['/api/project','/api/pack','/api/unpack','/api/media','/api/remove','/api/assets'].includes(p)&&!p.startsWith('/assets/'))return false;
    try{
      if(req.method==='GET'&&p==='/api/project'){reply(200,{...data,recovered,workspace});return true}
      if(req.method==='GET'&&p.startsWith('/assets/')){
        const id=p.slice(8);
        if(!media.has(id)||!existsSync(join(dir,id))){reply(404,{error:'找不到素材'});return true}
        res.writeHead(200,{'Content-Type':mime[media.get(id).format]});res.end(readFileSync(join(dir,id)));return true;
      }
      assert(req.method==='POST'&&req.headers.origin===origin,'仅限本地同源操作');
      if(p==='/api/pack'){
        assert(req.headers['content-type']==='application/json','需要 JSON');
        const raw=await read(req,maxManifest);
        const chunks=exportPack(JSON.parse(raw.toString('utf8')),media,dir);
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':chunks.reduce((n,b)=>n+b.length,0)});
        for(const part of chunks)res.write(part);
        res.end();return true;
      }
      if(p==='/api/unpack'){
        assert(req.headers['content-type']==='application/octet-stream','请选择模板文件');
        const raw=await read(req,maxManifest+maxBytes+8);
        if(url.searchParams.get('revision')!==String(data.revision)){reply(409,{error:'其他窗口已更新项目，请重载后重试'});return true}
        const {project,files}=importPack(raw,media);
        if(files.length){
          for(const f of files)atomic(join(dir,f.item.id),f.data);
          save({...data,revision:data.revision+1,assets:[...data.assets,...files.map(f=>f.item)]});
          for(const f of files)media.set(f.item.id,f.item);
        }
        reply(200,{project,assets:data.assets,revision:data.revision,added:files.length});return true;
      }
      if(p==='/api/media'){
        assert(req.headers['content-type']==='application/octet-stream','需上传二进制文件');
        const b=await read(req,8*1024*1024),format=mediaType(b),id=createHash('sha256').update(b).digest('hex')+'.'+format;
        if(media.has(id)){reply(200,media.get(id));return true}
        assert(media.size<120&&data.assets.reduce((n,a)=>n+a.size,0)+b.length<=256*1024*1024,'素材库容量不足');
        const item={id,format,size:b.length,name:(url.searchParams.get('name')||'本地素材').replace(/[\x00-\x1f/\\]/g,'').slice(0,60)};
        atomic(join(dir,id),b);save({...data,assets:[...data.assets,item]});media.set(id,item);reply(200,item);return true;
      }
      assert(req.headers['content-type']==='application/json','需要 JSON');
      const m=JSON.parse(await read(req,8000000));
      if(m.revision!==data.revision){reply(409,{error:'其他窗口已更新配置，请先重新载入'});return true}
      if(p==='/api/project'){
        const project=validate(m.project,media);save({...data,project,revision:data.revision+1});
      }else if(p==='/api/assets'){
        assert(Array.isArray(m.ids)&&m.ids.length>0&&m.ids.length<=120&&m.ids.every(id=>media.has(id)),'请重新选择有效素材');
        const ids=new Set(m.ids),revision=data.revision+1;
        if(m.op==='tag'){
          assert(typeof m.tag==='string'&&m.tag.length<=16&&!/[\\/\x00-\x1f]/.test(m.tag),'分类限 16 字');
          save({...data,revision,assets:data.assets.map(a=>ids.has(a.id)?{...a,tag:m.tag.trim()}:a)});
          for(const a of data.assets)media.set(a.id,a);
        }else{
          assert(m.op==='delete'&&![...ids].some(id=>data.project.scenes.some(s=>uses(s,id))),'仅允许移除闲置素材');
          save({...data,revision,assets:data.assets.filter(a=>!ids.has(a.id))});
          for(const id of ids){
            media.delete(id);
            if(!existsSync(previous)&&existsSync(join(dir,id)))unlinkSync(join(dir,id));
          }
        }
      }else if(p==='/api/remove'){
        assert(media.has(m.id)&&!data.project.scenes.some(s=>uses(s,m.id)),'素材不存在或正在使用');
        save({...data,revision:data.revision+1,assets:data.assets.filter(a=>a.id!==m.id)});
        media.delete(m.id);if(!existsSync(previous)&&existsSync(join(dir,m.id)))unlinkSync(join(dir,m.id));
      }else throw Error('未知操作');
      reply(200,data);
    }catch(e){reply(400,{error:e.message})}
    return true;
  }
  return relay(at,{app,files,handle,chat:true,health:true,maxFrame:18000000});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const url='http://127.0.0.1:'+port;
  try{await start();console.log('星落 · 直播工作台  '+url+'\nOBS 浏览器源  '+url+'/source\n按 Ctrl+C 退出。')}
  catch(e){
    if(e.code!=='EADDRINUSE'||(await(await fetch(url+'/api/state',{redirect:'error',signal:AbortSignal.timeout(2000)})).json()).app!==app)throw e;
  }
  if(process.argv.includes('--open')&&process.platform==='win32'){
    const home=url+'/?welcome';
    const locations=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean);
    const browser=locations.flatMap(root=>['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe'].map(file=>join(root,file))).find(file=>existsSync(file));
    const fallback=()=>execFile('rundll32.exe',['url.dll,FileProtocolHandler',home],{windowsHide:true});
    if(browser)execFile(browser,[home],err=>{if(err)fallback()});else fallback();
  }
}
