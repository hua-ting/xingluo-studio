'use strict';
// Only the SDK simulator, no platform login. Social and subscription payloads have no verified mapping.
if(window.ZBJ?.sdkVersion===1){
  ZBJ.ready(()=>{
    const types=['gift','chat','like','enter'];
    const receive=event=>parent.receiveDesktop(window,event);
    for(const type of types)ZBJ.on(type,receive);
    parent.receiveDesktop(window,'ready');
    addEventListener('pagehide',()=>{for(const type of types)ZBJ.off(type,receive)});
  });
}else parent.receiveDesktop(window,'error');
