const CanvasStrip={};
importScripts('sounds.js','effects.js');

self.onmessage=({data})=>{
  const {item,scale,fx,source}=data;
  let canvas=new OffscreenCanvas(source.width,source.height);
  canvas.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0);
  source.close();
  if((fx.warp && fx.warp!=='none' && fx.bend) || fx.perspectiveX || fx.perspectiveY)
    canvas=CanvasStrip.warpLayer(canvas,item.w,item.h,scale,fx);
  for(const layer of fx.stack||[]) {
    if(!layer.off && layer.bend) canvas=CanvasStrip.soundLayer(canvas,item,scale,layer);
  }
  const bitmap=canvas.transferToImageBitmap();
  self.postMessage(bitmap,[bitmap]);
};
