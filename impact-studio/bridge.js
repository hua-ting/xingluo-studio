'use strict';
if(window.ZBJ?.sdkVersion===1){
  ZBJ.ready(()=>{
    const receive=event=>parent.receiveDesktop(window,event);
    for(const type of ['gift','chat'])ZBJ.on(type,receive);
    parent.receiveDesktop(window,'ready');
    addEventListener('pagehide',()=>{for(const type of ['gift','chat'])ZBJ.off(type,receive)});
  });
}else parent.receiveDesktop(window,'error');
