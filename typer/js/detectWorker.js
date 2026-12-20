importScripts('bubbleDetector.js');

// Differences on a coarse grid give candidate text locations. Always trace the
// actual boundary on the clean scan, independently of the size of the lettering.
function candidates(page, original) {
  const scale = Math.min(1,720/page.width);
  const w = Math.ceil(page.width*scale), h = Math.ceil(page.height*scale);
  const tile = new OffscreenCanvas(w,512);
  const ctx = tile.getContext('2d',{willReadFrequently:true});
  const found = [];
  for(let y=0;y<h;y+=512) {
    const read = image => {
      ctx.clearRect(0,0,w,512);
      ctx.drawImage(image,0,-y,w,h);
      return ctx.getImageData(0,0,w,512).data;
    };
    const clean=read(page.cleanImg), orig=read(original);
    for(let j=0;j<512;j+=16) for(let i=0;i<w;i+=16) {
      let count=0,x=0,row=0;
      for(let v=j;v<j+16;v++) for(let u=i;u<Math.min(i+16,w);u++) {
        const k=4*(v*w+u);
        if(clean[k]>180 && clean[k+1]>180 && clean[k+2]>180 &&
            clean[k]+clean[k+1]+clean[k+2]-orig[k]-orig[k+1]-orig[k+2]>210) {
          count++; x+=u; row+=v;
        }
      }
      if(count>=12) found.push({x:x/count/scale,y:(y+row/count)/scale,count});
    }
  }
  return found.sort((a,b)=>b.count-a.count);
}
function automatic(page,original) {
  const items=[], tried=[];
  for(const point of candidates(page,original)) {
    const {x,y}=point;
    if(items.some(b=>x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h)) continue;
    if(tried.some(p=>Math.hypot(p.x-x,p.y-y)<page.width*.055)) continue;
    if(tried.length>=120) break;
    tried.push(point);
    const b=BubbleDetector.detect(page,x,y);
    if(!b || Math.min(b.w,b.h)<page.width*.034 || b.w>page.width*.86 ||
        b.h>page.width || Math.max(b.w/b.h,b.h/b.w)>4) continue;
    const density=b.contour.rows.reduce((n,[a,z])=>n+z-a,0)/(b.w*b.contour.rows.length);
    if(density>.52) items.push(b);
  }
  return items.sort((a,b)=>a.y-b.y || a.x-b.x);
}
onmessage=async ({data:{scans,x,y,auto}})=>{
  const images=[];
  const decode=async blob=>{const img=await createImageBitmap(blob); images.push(img); return img;};
  try {
    for(const scan of scans) scan.cleanImg=await decode(scan.cleanBlob);
    const [page,...neighbors]=scans;
    postMessage({result:auto?automatic(page,await decode(page.origBlob)):BubbleDetector.detect(page,x,y,neighbors)});
  } catch(error) {postMessage({error:error.message});}
  finally {images.forEach(img=>img.close());}
};
