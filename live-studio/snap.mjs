const clamp=(n,l,h)=>Math.round(Math.max(l,Math.min(h,n)));
// Layout coordinates are independent of the CSS preview size and output resolution.
export function halfExtents(layer){
  const radians=layer.angle*Math.PI/180,a=Math.abs(Math.sin(radians)),b=Math.abs(Math.cos(radians));
  return {x:(layer.w*b+layer.h*a)/2,y:(layer.w*a+layer.h*b)/2};
}
export function snapPosition(item,desired,frame,peers=[],threshold=0,safe=false){
  const half=halfExtents(item),at={guides:[]};
  for(const axis of ['x','y']){
    const span=axis==='x'?frame.w:frame.h,pad=span*(axis==='x'?.04:.05);
    const value=desired[axis],radius=half[axis];
    let best;
    const consider=(target,offset=0)=>{
      const center=target-offset,diff=Math.abs(value-center);
      if(center<0||center>span||diff>threshold||best&&diff>=best.diff)return;
      best={center,diff,target};
    };
    if(threshold>0){
      consider(span/2);
      for(const dir of [-1,1]){
        consider(dir<0?0:span,dir*radius);
        if(safe)consider(dir<0?pad:span-pad,dir*radius);
      }
      for(const other of peers){
        if(!other.visible||!other.opacity||other.track||other.id===item.id)continue;
        const mid=other[axis],r=halfExtents(other)[axis];
        consider(mid);
        for(const target of [mid-r,mid+r])if(target>=0&&target<=span){
          consider(target,radius);consider(target,-radius);
        }
      }
    }
    at[axis]=clamp(best?.center??value,0,span);
    if(best)at.guides.push({axis,at:best.target});
  }
  return at;
}
