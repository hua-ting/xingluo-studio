import './materials.js';
const {resolve,ids,catalog,ranges}=globalThis.StarMaterials;
const config=[
 ['飞行与碰撞',[['mass','质量','%','影响空中互撞时的动量'],['drag','空气阻力','%','加大时出手更快，随后减速'],['wind','横向风力',' px/s²','负数向左。轨迹会自动补偿风力，保持原瞄准点'],['friction','摩擦','%','反弹和硬质碎片落地时的切向减速'],['spread','随机弧度','%','每次发射的轨迹差异，瞄准点不变']]],
 ['飞溅与碎片',[['chance','特效概率','%','控制粒子、贴附、震动和数字，实际命中始终计数'],['particles','粒子基数',' 个','叠加飞溅强度和总量限制'],['scale','碎片大小','%'],['speed','扩散速度','%'],['life','持续时间',' ms','碎片和贴附的基准寿命']]],
 ['受击反馈',[['shake','画面震动',' px','只影响画面，不改变命中判定'],['damage','飘字数值','','仅视觉反馈，0 隐藏，不改变玩法计分']]]
];
export function effectEditor({$,el,btn,stage,rule,refresh,toast}){
 const launch=btn('',edit);launch.id='effectEditor';$('pickers').after(launch);
 const box=el('dialog',undefined,'effectBox'),header=el('div',undefined,'heading'),area=el('div',undefined,'effectBody'),foot=el('div',undefined,'effectFoot');
 const title=el('h2'),cancel=btn('关闭',()=>box.close(),'light');
 header.append(title,el('span','','grow'),cancel);box.append(header,area,foot);document.body.append(box);
 function status(){
   const r=rule();if(!r)return;
   launch.textContent='材质与特效  ·  '+resolve(r).name+(Object.keys(r.fx||{}).length?'  ✓':'')+'   ›';
 }
 function edit(){
   const r=rule(),draft=structuredClone(r);
   title.textContent='材质与特效 · '+r.name;
   area.replaceChildren();foot.replaceChildren();
   const side=el('div',undefined,'effectSide'),opts=el('div',undefined,'effectOpts'),grid=el('div',undefined,'materialGrid');
   const skin=el('input');skin.type='checkbox';skin.checked=r.skin!=='auto';skin.disabled=r.skin==='auto';
   const skinLabel=el('label','保留现有图片外观','switch');skinLabel.append(skin);
   const summary=el('p');
   side.append(el('h3','选择投掷物'),grid,skinLabel,summary);
   const bind=()=>({...draft,skin:skin.checked?r.skin:'auto',fx:{...draft.fx}});
   const mat=()=>resolve(draft);
   function controls(){
     const m=mat();
     for(const b of grid.children)b.setAttribute('aria-pressed',m.id===b.dataset.material);
     summary.textContent=m.name+' · '+({egg:'碎裂',tomato:'爆浆',ball:'反弹'})[m.kind]+'。切换材质时恢复对应的默认参数。';
     opts.replaceChildren();
     for(const [name,rows] of config){
       const group=el('div',undefined,'efGroup');group.append(el('h3',name));
       for(const [key,label,unit,tip] of rows){
         const row=el('label',label),v=el('input'),n=el('output');
         row.title=tip||label;Object.assign(v,{type:'range',id:'ef-'+key,min:ranges[key][0],max:ranges[key][1],value:m.fx[key]});
         n.textContent=v.value+unit;v.oninput=()=>{draft.fx[key]=+v.value;n.textContent=v.value+unit};
         row.append(v,n);group.append(row);
       }
       opts.append(group);
     }
     const more=el('div',undefined,'efExtra'),tint=el('input'),stain=el('input'),label=el('label','保留命中贴附','switch');
     Object.assign(stain,{type:'checkbox',checked:m.fx.stain,id:'ef-stain'});stain.onchange=()=>draft.fx.stain=stain.checked;
     Object.assign(tint,{type:'color',value:m.fx.color||m.color,id:'ef-color'});tint.oninput=()=>draft.fx.color=tint.value;
     label.append(stain);tint.setAttribute('aria-label','自定义特效颜色');
     more.append(label,tint,btn('原色',()=>{draft.fx.color='';tint.value=m.color},'light'));
     opts.append(more,el('p','自定义颜色使用统一飞溅效果。音效、飞行时间、弹力与重力可在投掷面板设置。'));
   }
   for(const id of ids){
     const m=catalog[id],b=btn('',()=>{draft.kind=m.kind;draft.material=id;draft.fx={};controls()});
     b.dataset.material=id;
     const cv=el('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');c.translate(64,64);
     StarMaterials.draw(c,id);b.append(cv,el('span',m.name));grid.append(b);
   }
   const note=el('small','先在工作台预览，满意后应用。');
   const test=btn('试投效果',async()=>{
     if(rule()!==r||!stage.info().ready||stage.info().demo){note.textContent='请先等待预览就绪';return}
     stage.unlock();
     try{
       await stage.previewAsset(bind(),null);
       note.textContent='已试投，未更改礼物绑定';box.classList.add('testing');
       clearTimeout(box.fade);box.fade=setTimeout(()=>box.classList.remove('testing'),Math.min(3400,draft.duration+1300));
     }catch(e){note.textContent=e.message}
   });test.id='effectTry';
   const apply=btn('应用效果',()=>{
     if(rule()!==r){toast('当前礼物已切换');box.close();return}
     const {kind,material,fx,skin}=bind();Object.assign(r,{kind,material,fx,skin});refresh();box.close();toast('已应用到「'+r.name+'」');
   },'primary');apply.id='effectApply';
   foot.append(btn('恢复默认',()=>{draft.fx={};controls()},'light'),note,el('span','','grow'),test,apply);
   area.append(side,opts);controls();box.showModal();
   box.onclose=()=>{clearTimeout(box.fade);box.classList.remove('testing')};
 }
 return {refresh:status};
}
