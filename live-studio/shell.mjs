// Workspace chrome is independent of the scene and of the OBS canvas.
import {emblem,guardian,tones} from './arcade-art.mjs';
import {modes,titles} from './arcade.mjs';
const $=id=>document.getElementById(id), body=document.body;
const read=(key,otherwise='')=>{try{return localStorage.getItem('xingluo.ui.'+key)??otherwise}catch{return otherwise}};
const write=(key,val)=>{try{localStorage.setItem('xingluo.ui.'+key,String(val))}catch{}};
const welcome=new URLSearchParams(location.search).has('welcome');
const workspace=$('workspace'),home=$('home');
let mode='raid',showingHome=false,loaded=false,homeDrawn=false;
function drawPromo(){
 const cv=$('previewArt'),c=cv.getContext('2d'),[a,b]=tones[mode],paint=StarScene(cv,{brushes:true});
 const spot=(x,y,r,color)=>{c.beginPath();c.fillStyle=color;c.arc(x,y,r,0,2*Math.PI);c.fill()};
 const star=(x,y,r,color)=>{
   c.fillStyle=color;c.beginPath();c.moveTo(x,y-r);
   for(const [dx,dy] of [[.21,-.22],[.84,0],[.21,.22],[0,1],[-.21,.22],[-.84,0],[-.21,-.22]])c.lineTo(x+dx*r,y+dy*r);
   c.fill();
 };
 c.clearRect(0,0,cv.width,cv.height);
 const glow=c.createRadialGradient(552,374,32,552,374,503);
 glow.addColorStop(0,a+'86');glow.addColorStop(.55,b+'47');glow.addColorStop(1,b+'00');
 spot(552,374,503,glow);
 for(let i=0;i<93;i++){
    const x=99+(i*113)%930,y=6+(i*i*139)%752;
    if(i%6===0)star(x,y,8+i%8,'#fff7cccf');else spot(x,y,1+i%3,'#e1eaff90');
 }
 for(const [w,h,rot] of [[498,206,-.5],[408,302,.47],[387,310,-.57]]){
    c.beginPath();c.ellipse(550,378,w,h,rot,0,2*Math.PI);
    c.strokeStyle=a+'45';c.lineWidth=2;c.stroke();
 }
 c.save();c.translate(554,369);c.rotate(-.11);
 if(mode==='raid'){c.scale(1.95,1.95);guardian(c,0,0,600,{hp:20,at:-5000},false)}
 else emblem(c,mode,0,0,5.3);
 c.restore();
 for(const [kind,x,y,scale,r] of [['heart',285,169,.9,-.33],['egg',915,235,1.35,.5],['tomato',222,552,1.58,-.35],['star',817,569,1.4,.31]]){
   c.save();c.translate(x,y);c.rotate(r);
   for(let i=0;i<2;i++){
    c.strokeStyle=i?a+'47':a+'b0';c.lineWidth=i?3:5;c.lineCap='round';c.beginPath();
    const side=x<500?-1:1;c.moveTo(side*65,i*20-10);c.lineTo(side*(i?123:162),i*20+8);c.stroke();
   }
   c.scale(scale,scale);paint.gift(kind);c.restore();
 }
 star(345,378,19,'#fff7de');star(838,133,26,'#fff5c8');star(614,609,17,a);
}
const captions={
 raid:'和观众一起用弹幕、点赞和礼物击破守卫的护盾。',
 extend:'用礼物和加油口令延长倒计时，在时间耗尽前达成目标。',
 fortune:'发出许愿口令，随机收获星尘、加时、双倍积分或星雨。',
 arena:'发 A 或 B 选择阵营，让两队观众一起争夺胜利。'
};
function feature(key){
 mode=key;
 $('featureKicker').textContent=modes[key];
 $('featureTitle').textContent=titles[key];
 $('featureInfo').textContent=captions[key];
 $('feature').style.setProperty('--highlight',tones[key][0]);
 for(const b of $('features').children)b.setAttribute('aria-pressed',b.dataset.mode===key);
 drawPromo();
}
function artSamples(){
 const brushes=(cv)=>StarScene(cv,{brushes:true});
 for(const [i,cv] of [...document.querySelectorAll('.homeSamples canvas')].entries()){
   const c=cv.getContext('2d'),brush=brushes(cv);
   const [a,b]=Object.values(tones)[i];
   c.fillStyle=b+'26';c.fillRect(0,0,480,152);
   for(let n=0;n<4;n++){
     c.beginPath();c.ellipse(246,66,268-n*34,99-n*17,-.26,0,Math.PI*2);c.strokeStyle=a+'32';c.lineWidth=1.5;c.stroke();
   }
   for(let j=0;j<17;j++){
     c.beginPath();c.arc((j*j*17+19)%480,(j*97)%152,j%4+1,0,Math.PI*2);c.fillStyle=a+'8a';c.fill();
   }
   if(i===3){c.save();c.translate(240,95);c.scale(.65,.65);brush.character(0,0,0);c.restore()}
   else if(i===1){
     c.lineWidth=6;c.strokeStyle=a;
     for(const dx of [-1,1])for(const dy of [-1,1]){
       const x=240+dx*71,y=76+dy*53;
       c.beginPath();c.moveTo(x-dx*27,y);c.lineTo(x,y);c.lineTo(x,y-dy*23);c.stroke();
     }
     c.fillStyle=a;c.beginPath();c.arc(240,76,38,0,Math.PI*2);c.fill();
     for(const x of [228,252]){c.fillStyle='#283146';c.beginPath();c.arc(x,69,4,0,Math.PI*2);c.fill()}
     c.beginPath();c.arc(240,77,15,.13*Math.PI,.87*Math.PI);c.strokeStyle='#283146';c.lineWidth=4;c.stroke();
   }else{
     const list=i?['tomato','star','egg']:['star','box','heart'];
     for(const [j,kind] of list.entries()){
       c.save();c.translate(240+(j-1)*110,76);c.rotate((j-1)*.27);const size=j===1?1.35:.84;c.scale(size,size);brush.gift(kind);c.restore();
     }
   }
 }
}
function homeArt(){
 if(homeDrawn)return;
 for(const id of ['raid','extend','fortune','arena']){
   const button=document.createElement('button'),cv=document.createElement('canvas');
   button.dataset.mode=id;button.textContent=titles[id];cv.width=cv.height=120;
   button.prepend(cv);emblem(cv.getContext('2d'),id,60,62,1.08);
   button.onclick=()=>feature(id);$('features').append(button);
 }
 feature(mode);artSamples();homeDrawn=true;
}
function shelf(){
 if(!showingHome)return;
 const cards=[...$('scenes').querySelectorAll('button')];
 $('sceneCount').textContent=cards.length+' 个';
 $('sceneShelf').replaceChildren(...cards.sort((a,b)=>Number(b.classList.contains('chosen'))-Number(a.classList.contains('chosen'))).map(original=>{
   const b=original.cloneNode(true),cv=b.querySelector('canvas');
   b.removeAttribute('aria-pressed');
   const draw=()=>{if(original.isConnected&&cv.isConnected)cv.getContext('2d').drawImage(original.querySelector('canvas'),0,0)};
   original.querySelector('canvas').addEventListener('painted',draw,{once:true});
   requestAnimationFrame(draw);
   b.onclick=()=>{openHome(false);original.click()};
   return b;
 }));
}
function compact(on,persist=true){
 body.classList.toggle('starter',on);$('starterMode').setAttribute('aria-pressed',on);$('proMode').setAttribute('aria-pressed',!on);
 if(persist)write('mode',on?'starter':'pro');
}
$('starterMode').onclick=()=>compact(true);
$('proMode').onclick=()=>compact(false);
compact(read('mode',welcome?'starter':'pro')==='starter',false);
function openHome(on){
 if(on&&!loaded)return;
 showingHome=on;
 body.classList.toggle('atHome',on);
 workspace.hidden=on;home.hidden=!on;
 for(const b of [$('navHome'),$('navStudio')])b.removeAttribute('aria-current');
 $(on?'navHome':'navStudio').setAttribute('aria-current','page');
 if(on){homeArt();shelf()}
 window.scrollTo(0,0);
}
for(const id of ['brandHome','navHome'])$(id).onclick=()=>openHome(true);
for(const id of ['homeOpen','navStudio'])$(id).onclick=()=>openHome(false);
function startDemo(auto){
 openHome(false);showBoth();
 dispatchEvent(new CustomEvent('xingluo-trial',{detail:{mode,auto}}));
}
$('homeDemo').onclick=()=>startDemo(true);
$('homePlay').onclick=()=>startDemo(false);
for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>{
 if(!loaded)return;
 const id=b.dataset.open;
 if(!['history','flows'].includes(id)){openHome(false);showBoth()}
 $(id).click();
};
function panelTab(id){
 openHome(false);showBoth();$(id).click();document.querySelector('aside.right').scrollIntoView({block:'nearest'});
}
$('navPrefs').onclick=()=>panelTab('sceneTab');
const help=$('shellGuide');
$('navGuide').onclick=$('homeHelp').onclick=()=>help.showModal();
$('dismissGuide').onclick=()=>help.close();
$('goHomeGuide').onclick=()=>{help.close();openHome(true)};
$('goGiftGuide').onclick=()=>{help.close();panelTab('ruleTab')};
$('goLayoutGuide').onclick=()=>{help.close();panelTab('widgetTab')};
$('goOBSGuide').onclick=()=>{help.close();$('obs').click()};
const panes=['left','right'],wide=matchMedia('(min-width:1150px)');
const initial={left:Math.min(275,innerWidth*.176),right:Math.min(350,innerWidth*.23)};
const minWidth={left:208,right:286},maxWidth={left:414,right:490};
const clamp=(x,min,max)=>Math.min(Math.max(min,x),max);
const size={left:0,right:0};
function resize(side,val,persist=true){
 const other=side==='left'?'right':'left',handle=$(side+'Sizer');
 const max=Math.max(minWidth[side],Math.min(maxWidth[side],innerWidth-(size[other]||minWidth[other])-565));
 size[side]=Math.round(clamp(val,minWidth[side],max));
 workspace.style.setProperty('--'+side+'-width',size[side]+'px');
 handle.setAttribute('aria-valuenow',size[side]);handle.setAttribute('aria-valuemin',minWidth[side]);handle.setAttribute('aria-valuemax',maxWidth[side]);
 if(persist)write(side+'-width',size[side]);
}
function restore(){
 for(const side of panes)resize(side,Number(read(side+'-width',initial[side])),false);
}
function collapse(side,on){
 const b=$(side==='left'?'toggleLeft':'toggleRight');
 workspace.classList.toggle(side+'-closed',on);
 b.setAttribute('aria-expanded',!on);b.title=(on?'展开':'收起')+(side==='left'?'场景列表':'属性面板');b.setAttribute('aria-label',b.title);
}
function showBoth(){for(const side of panes)collapse(side,false)}
restore();
for(const side of panes){
 const handle=$(side+'Sizer'),sign=side==='left'?1:-1;
 let from=null;
 handle.ondblclick=()=>resize(side,initial[side]);
 handle.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(side,size[side]+(e.key==='ArrowLeft'?-12:12)*sign)}
  if(e.key==='Home')resize(side,initial[side]);
 };
 handle.onpointerdown=e=>{from={x:e.clientX,w:size[side]};handle.setPointerCapture(e.pointerId)};
 handle.onpointermove=e=>{if(from)resize(side,from.w+(e.clientX-from.x)*sign)};
 handle.onlostpointercapture=()=>from=null;
 $(side==='left'?'toggleLeft':'toggleRight').onclick=()=>collapse(side,!workspace.classList.contains(side+'-closed'));
}
wide.addEventListener('change',showBoth);window.addEventListener('resize',restore);
// CSS dimensions only. All drag handles continue to use the actual canvas client rectangle.
let zoom=1;
function magnify(step){
 zoom=step===0?1:clamp(zoom+step*.25,.5,2.5);
 const mask=$('viewMask'),screen=mask.firstElementChild;
 mask.style.setProperty('--zoom',zoom);mask.classList.toggle('zoomed',zoom!==1);
 $('zoomReset').textContent=zoom===1?'适应':Math.round(zoom*100)+'%';
 $('zoomIn').disabled=zoom>=2.5;$('zoomOut').disabled=zoom<=.5;
 requestAnimationFrame(()=>{mask.scrollLeft=(screen.offsetWidth-mask.clientWidth)/2;mask.scrollTop=(screen.offsetHeight-mask.clientHeight)/2});
}
$('zoomReset').onclick=()=>magnify(0);$('zoomIn').onclick=()=>magnify(1);$('zoomOut').onclick=()=>magnify(-1);
function filter(){
 const term=$('findRule').value.trim().toLowerCase(),enabled=$('filterRules').getAttribute('aria-pressed')==='true';
 let visible=0;
 for(const row of $('rules').children){
   row.hidden=!!(term&&!row.textContent.toLowerCase().includes(term)||enabled&&row.querySelector('small')?.textContent==='已停用');
   if(!row.hidden)visible++;
 }
 const isFiltered=!!term||enabled;
 $('emptyRules').hidden=visible>0||!isFiltered;$('resetRuleSearch').hidden=!isFiltered;
 $('count').textContent=isFiltered?visible+' / '+$('rules').children.length:String($('rules').children.length);
}
function resetSearch(){
 $('findRule').value='';$('filterRules').setAttribute('aria-pressed','false');filter();
}
$('findRule').oninput=filter;
$('filterRules').onclick=e=>{e.currentTarget.setAttribute('aria-pressed',e.currentTarget.getAttribute('aria-pressed')!=='true');filter()};
$('resetRuleSearch').onclick=resetSearch;
$('addRule').addEventListener('click',resetSearch);
$('rules').addEventListener('click',()=>{collapse('right',false);if(innerWidth<=825)document.querySelector('.right').scrollIntoView({block:'start'})});
new MutationObserver(filter).observe($('rules'),{childList:true});
let sceneId='';
new MutationObserver(()=>{
 const next=$('scenes').querySelector('.chosen')?.dataset.id;
 if(sceneId!==next){resetSearch();magnify(0);sceneId=next}
 shelf();
}).observe($('scenes'),{childList:true});
function describe(){
 $('practiceTip').textContent=$('playMode').textContent.includes('自由')?'选好左侧礼物后点「试发」，也可以直接改数量或输入弹幕。试发只影响预览。':'点击「开始本局」后再试发。切换玩法和修改规则会重置本局。';
 for(const label of $('sliders').children){
   const range=label.querySelector('input'),descriptions={
     size:'控制投掷物显示尺寸',duration:'时间越短，飞得越快',gap:'连续投掷两次之间的最短等待时间',gravity:'数值越大，飞行轨迹越弯曲',
     spin:'飞行期间的旋转角度',offset:'负数瞄准偏左，正数瞄准偏右',splash:'控制碰撞后的粒子数量',bounce:'数值越高，反弹越强'
   };
   if(range){label.title=descriptions[range.id]||'';label.classList.toggle('extraSetting',!['size','duration','gap'].includes(range.id))}
 }
}
for(const id of ['sliders','playMode'])new MutationObserver(describe).observe($(id),{childList:true});
describe();
$('testRule').onclick=()=>dispatchEvent(new Event('xingluo-try-rule'));
$('dropGift').onclick=()=>$('import').click();
const drop=$('dropGift');
for(const type of ['dragover','drop'])window.addEventListener(type,e=>{
 if(e.dataTransfer?.types.includes('Files'))e.preventDefault();
});
drop.ondragover=e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();drop.classList.add('dragover')}};
drop.ondragleave=()=>drop.classList.remove('dragover');
drop.ondrop=e=>{
 e.preventDefault();drop.classList.remove('dragover');
 const files=e.dataTransfer?.files;
 if(files?.length!==1||!/^image\/(gif|png|webp|jpeg)$/.test(files[0].type)){
   const old=drop.innerHTML;drop.textContent='请一次拖入一张 PNG、JPG、WebP 或 GIF';setTimeout(()=>{drop.innerHTML=old},2700);return;
 }
 dispatchEvent(new CustomEvent('xingluo-bind-file',{detail:files[0]}));
};
function ready(){
 if(loaded)return;
 loaded=true;
 if(welcome){
   openHome(true);
   const url=new URL(location.href);url.searchParams.delete('welcome');history.replaceState(null,'',url);
 }
}
window.addEventListener('xingluo-ready',ready,{once:true});
if($('scenes').childElementCount&&$('loading').hidden)ready();
