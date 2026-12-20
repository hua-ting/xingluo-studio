// Procedural artwork and unit-safe defaults. Shared by the editor, live canvas and Node validator.
(function(root){
  'use strict';
  const ranges=Object.freeze({
    mass:[10,500],drag:[0,200],wind:[-1500,1500],friction:[0,100],spread:[0,100],
    particles:[0,120],speed:[10,250],scale:[20,250],life:[100,8000],chance:[0,100],shake:[0,24],damage:[0,9999]
  });
  const legacy={mass:100,drag:0,wind:0,friction:0,spread:0,speed:100,scale:100,life:1870,chance:100,shake:0,damage:0,stain:true,color:''};
  function preset(name,kind,color,particles,opts={}){
    return {name,kind,color,fx:{...legacy,particles,...opts}};
  }
  const catalog={
    egg:preset('鸡蛋','egg','#FFDA77',32),tomato:preset('番茄','tomato','#FF4938',45),ball:preset('弹力球','ball','#49E9D3',0,{stain:false}),
    watermelon:preset('西瓜','tomato','#FF405F',42,{mass:165,drag:12,friction:24,life:2200}),
    water:preset('水球','tomato','#46D8FF',52,{mass:72,drag:25,speed:118,life:1470}),
    cake:preset('奶油蛋糕','tomato','#FFB7D7',34,{mass:82,drag:22,speed:74,friction:34,life:2830}),
    brick:preset('砖头','egg','#F68657',26,{mass:365,drag:4,friction:65,shake:5,speed:78,life:1650}),
    pan:preset('平底锅','ball','#FFD27A',12,{mass:290,drag:15,friction:46,shake:4,life:730}),
    snow:preset('雪球','tomato','#DFFBFF',42,{mass:54,drag:42,friction:17,life:2300}),
    plush:preset('兔子玩偶','ball','#FFBED0',13,{mass:38,drag:55,friction:68,speed:65,life:1320}),
    feather:preset('羽毛','egg','#80EAF0',14,{mass:10,drag:150,friction:55,speed:62,life:2200}),
    bomb:preset('炸弹','egg','#FF9933',40,{mass:245,drag:8,friction:22,speed:125,shake:7,life:860}),
    heart:preset('爱心','tomato','#FF477B',22,{mass:23,drag:49,speed:72,life:2050}),
    gem:preset('极光水晶','egg','#92B8FF',29,{mass:118,drag:12,friction:14,life:1520}),
    donut:preset('星糖甜甜圈','egg','#FF8DBE',31,{mass:64,drag:24,friction:27,life:2080})
  };
  const ids=Object.freeze(Object.keys(catalog));
  for(const data of Object.values(catalog)){Object.freeze(data.fx);Object.freeze(data)}
  Object.freeze(catalog);
  const defaults=id=>({...catalog[Object.hasOwn(catalog,id)?id:'egg'].fx});
  function validate(fx={}){
    if(!fx||typeof fx!=='object'||Array.isArray(fx))throw Error('特效参数格式不正确');
    const out={};
    for(const [key,v] of Object.entries(fx)){
      const valid=key==='stain'?typeof v==='boolean':
        key==='color'?typeof v==='string'&&(!v||/^#[0-9A-Fa-f]{6}$/.test(v)):
        Object.hasOwn(ranges,key)&&Number.isInteger(v)&&v>=ranges[key][0]&&v<=ranges[key][1];
      if(!valid)throw Error('特效参数不正确 '+key);
      out[key]=v;
    }
    return out;
  }
  function resolve(r){
    const id=Object.hasOwn(catalog,r.material)?r.material:Object.hasOwn(catalog,r.kind)?r.kind:'egg';
    return {id,...catalog[id],fx:{...catalog[id].fx,...r.fx}};
  }
  function draw(c,id,t=0){
    if(!Object.hasOwn(catalog,id))return false;
    if(['egg','tomato','ball'].includes(id)){
      if(typeof root.ImpactArt!=='function')return false;
      root.ImpactArt(c).item(id);return true;
    }
    c.save();c.lineJoin='round';c.lineCap='round';
    const ink='#38293d',w='#fffbeb';
    function paint(path,fill,edge=ink,n=3){
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(edge){c.strokeStyle=edge;c.lineWidth=n;c.stroke(path)}
    }
    const d=(s,...args)=>paint(new Path2D(s),...args);
    function dot(x,y,r,fill,edge=null,ry=r,n=3){const p=new Path2D();p.ellipse(x,y,r,ry,0,0,Math.PI*2);paint(p,fill,edge,n)}
    const mix=(a,b,f)=>{const g=c.createLinearGradient(-22,-36,16,42);g.addColorStop(0,a);if(f)g.addColorStop(.56,f);g.addColorStop(1,b);return g};
    if(id==='watermelon'){
      c.rotate(-.26);
      d('M-47 -14 L47 -14 C43 57 -43 57 -47 -14Z','#45ae61');
      d('M-41 -14 H41 C36 43 -36 43 -41 -14Z','#ebff97',null);
      d('M-36 -14 L7 -42 L36 -14 Q0 51 -36 -14Z',mix('#ff8380','#e42243','#fc454c'));
      for(const [x,y] of [[-20,-10],[0,-6],[20,-11],[-8,6],[10,5],[3,-25]])dot(x,y,2.5,'#4e233c',null,4);
      d('M-39 3 L-32 7 M-19 29 L-15 24 M11 28 L12 34 M35 14 L30 10',null,'#126d46',4);
      d('M-26 -16 L5 -36',null,'#ffbab0',3);
    }else if(id==='water'){
      d('M-6 -34 L-12 -46 Q1 -51 12 -46 L5 -34Z','#89f4ff');
      d('M0 -37 C25 -37 43 -4 40 15 C34 55 -33 55 -40 15 C-44 -7 -23 -37 0 -37Z',mix('#cbffff','#2676da','#4cd8ff'));
      d('M-33 6 Q-18 18 1 6 T35 4 Q34 39 1 39 Q-32 35 -33 6Z','#1ba5ed','#8dffff',2);
      dot(-15,-14,8,'#fff',null,10);dot(-23,1,3,w);dot(18,20,5,'#89eaff');
      d('M-6 -35 H6',null,'#2e589b',5);
    }else if(id==='cake'){
      d('M-44 -9 L19 -32 L44 -10 V28 L-17 42 L-44 26Z','#f4ad62');
      d('M-43 5 L-16 20 L43 6 V16 L-17 31 L-43 15Z','#fff5df','#bc5662',1.8);
      d('M-45 -12 L15 -33 Q42 -28 45 -11 V6 Q34 18 28 2 Q17 4 18 15 Q12 24 3 9 L-13 14 Q-22 30 -29 7 L-44 1Z',mix('#fffbe5','#ffa8c4','#ffd7dd'));
      d('M-40 -10 L-16 3 L39 -12',null,'#d16984',2);
      for(const x of [-18,0,18])dot(x,-19,10,w,'#ca7793',7,1.6);
      dot(5,-30,13,'#ff394d',ink);dot(0,-35,3,w);d('M6 -42 Q9 -50 17 -49',null,'#39834c',4);
    }else if(id==='brick'){
      c.rotate(-.24);
      d('M-46 -13 L-22 -32 H45 V14 L23 32 H-46Z','#b44834');
      d('M-46 -13 L-22 -32 H45 L22 -13Z','#ffa878');
      d('M-46 -13 H22 V32 H-46Z',mix('#ffb78c','#db5a43'));
      for(let i=0;i<3;i++)dot(-20+i*20,-22,7,'#9a4431',null,4);
      d('M-29 -12 L-21 1 L-27 7 L-14 20 M-5 31 L5 24',null,'#833d37',2);
      d('M-41 -7 H-31 M-40 0 V13',null,'#ffd5a2');
    }else if(id==='pan'){
      c.rotate(.58);
      d('M10 -10 H45 Q54 -8 48 6 L8 10Z','#e39356');
      dot(42,-1,3,ink);dot(-13,1,36,'#5b6a87',ink);dot(-13,0,30,mix('#99a4bc','#19253b','#394460'),ink);
      d('M-39 -4 Q-35 -22 -18 -26',null,'#dce7ff');
      d('M-22 -15 C-11 -25 -2 -13 3 -6 Q11 13 -11 16 Q-29 21 -31 4 Q-38 -6 -22 -15Z',w,null);
      dot(-14,0,10,'#ffb22f','#e58336',10,1.6);dot(-17,-3,3,w);
    }else if(id==='snow'){
      dot(0,0,42,mix('#ffffff','#8bbded','#e6fbff'),ink);
      for(let i=0;i<12;i++)dot(33*Math.cos(i*.91),32*Math.sin(i*.91),6-i%3,i%2?'#fff':'#c9ecff');
      for(let i=0;i<6;i++){c.rotate(Math.PI/3);d('M0 0V-27 M-7 -19 L0 -13 L7 -19',null,'#64b3e3',4)}
    }else if(id==='plush'){
      for(const s of [-1,1]){
        c.save();c.scale(s,1);c.rotate(.22);dot(10,-27,12,'#fff3ec',ink,25);dot(10,-29,6,'#ffb0c1',null,16);c.restore()
      }
      dot(0,10,39,mix('#fffdec','#f6cadd'),ink,32);
      for(const s of [-1,1]){dot(16*s,6,5,ink,null,6);dot(16*s-1,4,1.8,'white');dot(25*s,17,7,'#f89bb0',null,4)}
      d('M-4 14 Q0 9 4 14 L0 18Z','#bd5474',null);d('M-8 20 Q-4 24 0 18 Q4 24 8 20',null,ink,2);
      d('M0 34 L-15 28 V45 L0 39 L15 45 V28Z','#f65282');dot(0,36,6,'#ffca68',ink);
    }else if(id==='feather'){
      c.rotate(.52);
      d('M0 40 Q-30 16 -29 -9 L-15 -2 L-28 -20 Q-23 -49 9 -49 Q28 -29 25 -2 L13 8 L23 5 Q21 25 0 40Z',mix('#defff7','#21a2bf','#76f4ec'));
      d('M-5 47 Q10 -13 9 -38 M3 7 L-15 -12 M3 -2 L18 -18 M-1 23 L-16 6 M1 16 L16 5',null,'#efffff',3);
    }else if(id==='bomb'){
      c.rotate(.24);
      d('M0 -29 Q0 -50 24 -44',null,ink,7);d('M0 -29 Q0 -50 24 -44',null,'#f8bd77',3);
      dot(26,-42,8+Math.sin(t/42)*3,'#ff8436');dot(26,-42,5,'#fff982');
      d('M-12 -21 V-35 H12 V-21Z','#71809d');
      dot(0,9,37,mix('#8b9ec4','#1a1531','#41415f'),ink);
      d('M-24 -7 Q-20 -15 -12 -15',null,'white',5);
      d('M0 -14 L-12 12 H0 L-3 30 L15 2 H4 L12 -14Z','#ffda79','#f49a45',1);
    }else if(id==='heart'){
      d('M0 43 Q-65 -4 -36 -32 Q-17 -47 0 -24 Q24 -49 40 -27 Q57 -3 0 43Z',mix('#ffb1ce','#db0a52','#ff407e'));
      d('M-31 -12 Q-31 -23 -21 -25',null,'#fff0fa',6);
      d('M17 -6 L22 5 L33 8 L22 11 L17 21 L14 11 L5 8 L14 5Z',w,null);
    }else if(id==='gem'){
      d('M-46 -10 L-26 -37 H26 L46 -10 L0 44Z',mix('#91ffff','#5c55e8','#a88cff'));
      d('M-46 -10 H46 M-26 -37 L-14 -10 L0 42 L14 -10 L26 -37 M-14 -10 L0 -37 L14 -10',null,'#444a92',2);
      d('M-12 -9 L0 34 L11 -8Z','#d3c7ff',null);d('M-42 -12 L-26 -34 L-17 -12Z',w,null);
      d('M20 -31 L23 -20 L34 -18 L23 -15 L20 -3 L17 -15 L6 -18 L17 -20Z','#fff',null);
    }else{
      for(const [width,color] of [[32,ink],[26,'#f5b260'],[20,'#ff85ba']])dot(0,0,29,null,color,29,width);
      for(let i=0;i<22;i++){c.rotate(.2856);d(i%2?'M-4 -31 L3 -35':'M1 -24 L-3 -29',null,[w,'#6fffea','#ffdc67','#823967'][i%4],3)}
    }
    c.restore();return true;
  }
  const api={catalog,ids,ranges,defaults,validate,resolve,draw};
  root.StarMaterials=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
