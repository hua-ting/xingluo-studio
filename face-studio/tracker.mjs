import {FilesetResolver,FaceLandmarker} from './vendor/vision_bundle.mjs';
export async function loadTracker(){
  const wasm=await FilesetResolver.forVisionTasks('/vendor/wasm');
  const detector=await FaceLandmarker.createFromOptions(wasm,{
    baseOptions:{modelAssetPath:'/vendor/face_landmarker.task',delegate:'CPU'},
    numFaces:1,runningMode:'VIDEO',minFaceDetectionConfidence:.55,
    minFacePresenceConfidence:.55,minTrackingConfidence:.6
  });
  let timestamp=-1;
  return {async reset(){
    // Clear the video ROI and temporal filters before a discontinuous seek.
    await detector.setOptions({runningMode:'VIDEO',numFaces:1});
  },detect(frame,rect,ms){
    // The detector clock must keep increasing across rewinds and clip changes.
    timestamp=Math.max(timestamp+1,Math.round(ms));
    const face=detector.detectForVideo(frame,timestamp).faceLandmarks[0];
    if(!face)return null;
    const point=i=>[rect.x+rect.w*face[i].x,rect.y+rect.h*face[i].y];
    const L=point(234),R=point(454),A=point(10),B=point(152),nose=point(4);
    const left=point(33),right=point(263);
    const w=Math.hypot(R[0]-L[0],R[1]-L[1]),h=Math.hypot(A[0]-B[0],A[1]-B[1]);
    const a=Math.atan2(right[1]-left[1],right[0]-left[0]);
    const x=(L[0]+R[0])*.36+nose[0]*.28,y=(A[1]+B[1])*.4+nose[1]*.20;
    if(![x,y,w,h,a].every(Number.isFinite)||w<44||h<55||w>950||h>950||x<0||x>1280||y<0||y>720)return null;
    return {x,y,w,h,a};
  },close:()=>detector.close()};
}
