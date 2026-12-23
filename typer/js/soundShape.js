// Points are relative to the lettering box so resizing and page offsets are independent.
const SoundShape = {
  mode:'straight',
  valid(shape) {
    return ['straight','curve','fill'].includes(shape?.mode) &&
      (shape.chaos===undefined || typeof shape.chaos==='boolean') &&
      ['lift','turn','stretch'].every(k=>shape[k]===undefined || Number.isFinite(shape[k]) && shape[k]>=0 && shape[k]<=(k==='turn'?60:100)) &&
      (shape.repeat===undefined || typeof shape.repeat==='boolean') &&
      (shape.rows===undefined || Number.isInteger(shape.rows) && shape.rows>=1 && shape.rows<=40) &&
      (shape.variation===undefined || Number.isFinite(shape.variation) && shape.variation>=0 && shape.variation<=100) &&
      (shape.seed===undefined || Number.isFinite(shape.seed)) &&
      (shape.edits===undefined || shape.edits && typeof shape.edits==='object' &&
        Object.entries(shape.edits).every(([k,e])=>/^\d+$/.test(k) && e && typeof e==='object' &&
          Object.values(e).every(Number.isFinite) && (e.scale===undefined || e.scale>=.15 && e.scale<=6))) && Array.isArray(shape.points) &&
      (shape.spacing===undefined || Number.isFinite(shape.spacing) && shape.spacing>=-20 && shape.spacing<=45) &&
      shape.points.length>=(shape.mode==='fill'?3:2) && shape.points.length<=512 &&
      shape.points.every(p=>Array.isArray(p) && p.length===2 && p.every(v=>Number.isFinite(v)&&Math.abs(v)<=.501));
  },
  sample(points) {
    const n=Math.min(points.length,512);
    return Array.from({length:n},(_,i)=>points[Math.round(i*(points.length-1)/(n-1))]);
  },
  fromBubble(item) {
    const {rows,step}=item.contour;
    const edge=k=>rows.map((row,i)=>[Math.max(0,Math.min(1,row[k]/item.w))-.5,Math.min(1,i*step/item.h)-.5]);
    return {mode:'fill',repeat:true,variation:26,points:this.sample([...edge(0),...edge(1).reverse()])};
  },
  fit(item,drag) {
    const {page,points,shape}=drag;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const left=Math.min(...xs),top=Math.min(...ys);
    const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
    const length=points.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-xs[i],p.y-ys[i]),0);
    if(length*AppState.camera.scale<8 || (shape==='fill' && Math.min(width,height)*AppState.camera.scale<5)) return false;
    const cx=left+width/2,cy=top+height/2;
    const padding=shape==='curve'?Math.max(12,length*.15):0;
    const w=width+padding,h=height+padding;
    const path=this.sample(points).map(p=>[(p.x-cx)/w,(p.y-cy)/h]);
    if(shape==='fill' && path.length<3) return false;
    Object.assign(item,{x:cx-(page.xOffset||0)-w/2,y:cy-page.yOffset-h/2,w,h,angle:0,
      soundShape:{mode:shape,points:path,repeat:shape==='fill',variation:shape==='fill'?26:0},textOffsetX:0,textOffsetY:0});
    item.style.fontSize=shape==='curve'?padding*1.25:h;
    return true;
  },
  // Piecewise arc-length parameterization. Sample a chord the width of a letter
  // to smooth small hand movements without flattening the whole stroke.
  curve(points) {
    const dist=[0];
    for(let i=1;i<points.length;i++) dist.push(dist[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    const length=dist.at(-1);
    const at=t=>{
      const d=Math.min(1,Math.max(0,t))*length;
      let i=1;
      while(i<dist.length-1 && dist[i]<d) i++;
      const f=(d-dist[i-1])/(dist[i]-dist[i-1]||1);
      return points[i].map((v,k)=>points[i-1][k]*(1-f)+v*f);
    };
    return {length,at};
  },
  span(points,x) {
    const ys=[];
    let a=points.at(-1);
    for(const b of points) {
      if((a[0]<=x)!==(b[0]<=x)) ys.push(a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]));
      a=b;
    }
    ys.sort((u,v)=>u-v);
    let span=null;
    for(let i=1;i<ys.length;i+=2)
      if(!span || ys[i]-ys[i-1]>span[1]-span[0]) span=[ys[i-1],ys[i]];
    return span;
  },
  baseLayout(ctx,item) {
    const {soundShape,style:st,w,h}=item;
    const points=soundShape.points.map(([x,y])=>[x*w,y*h]);
    const curve=soundShape.mode!=='fill'?this.curve(points):null;
    const text=item.lines.join(' ');
    const word=st.uppercase?text.toUpperCase():text;
    this.segmenter ||= typeof Intl.Segmenter==='function' && new Intl.Segmenter('uk',{granularity:'grapheme'});
    const letters=this.segmenter
      ? Array.from(this.segmenter.segment(word),s=>s.segment) : Array.from(word);
    ctx.save();
    ctx.translate(item.textOffsetX||0,item.textOffsetY||0);
    ctx.font=TextEngine.font(item,100);
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.lineJoin='round';
    const metrics=letters.map(ch=>ctx.measureText(ch));
    const total=metrics.reduce((sum,m)=>sum+m.width,0)||1;
    if(soundShape.mode==='fill' && soundShape.repeat) {
      ctx.restore();
      return this.repeat(item,points,letters,metrics,total);
    }
    const size=st.fontSize||42;
    const glyphs=[];
    const widthFactor=1-(soundShape.spacing??(curve?10:4))/100;
    let index=0;
    let offset=0;
    for(const [i,m] of metrics.entries()) {
      const start=index;index+=letters[i].length;
      const advance=m.width/total,t=offset+advance/2;
      offset+=advance;
      const mw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
      const mh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
      if(!mw || !mh) continue;
      let x,y,sx,sy,angle=0;
      if(curve) {
        [x,y]=curve.at(t);
        const a=curve.at(t-advance*.4),b=curve.at(t+advance*.4);
        angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        sx=curve.length/total;
        sy=soundShape.mode==='straight'?size/100:Math.min(size/100,sx*1.6);
      } else {
        x=(t-.5)*w*.94;
        const span=this.span(points,x);
        if(!span) continue;
        let [top,bottom]=span;
        for(const sign of [-1,1]) {
          const side=this.span(points,x+sign*advance*w*.32);
          if(side) {top=Math.max(top,side[0]);bottom=Math.min(bottom,side[1]);}
        }
        if(bottom<=top) [top,bottom]=span;
        y=(top+bottom)/2;
        sx=advance*w*.88/mw;
        sy=(bottom-top)*.91/mh;
      }
      glyphs.push({x,y,angle,sx:sx*widthFactor,sy,start,end:index,width:mw*sx*widthFactor,height:mh*sy,ch:letters[i],dx:(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,
        dy:(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2});
    }
    ctx.restore();
    return glyphs;
  },
  pointer(ctx,item,x,y) {
    let best=Infinity,offset=0;
    for(const g of this.layout(ctx,item)) {
      const distance=Math.hypot(x-g.x,y-g.y);
      if(distance>=best) continue;
      best=distance;
      offset=(x-g.x)*Math.cos(g.angle)+(y-g.y)*Math.sin(g.angle)>0?g.end:g.start;
    }
    return offset;
  },
  selection(ctx,item,scale,ed) {
    const glyphs=this.layout(ctx,item);
    const {selectionStart:start,selectionEnd:end}=ed;
    ctx.save();
    ctx.translate(item.textOffsetX||0,item.textOffsetY||0);
    const caret=glyphs.find(v=>v.end>start)||glyphs.at(-1);
    for(const g of glyphs) {
      if(start===end ? g!==caret : g.end<=start||g.start>=end) continue;
      ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);
      if(start===end) {
        ctx.fillStyle='#775aff';
        ctx.fillRect((start>=g.end?1:-1)*g.width/2,-g.height/2,2/scale,g.height);
      } else {
        ctx.fillStyle='#775aff55';ctx.fillRect(-g.width/2,-g.height/2,g.width,g.height);
      }
      ctx.restore();
    }
    ctx.restore();
  },
  paint(ctx,item) {
    const {style:st,w,h}=item;
    const glyphs=this.layout(ctx,item);
    ctx.save();
    ctx.translate(item.textOffsetX||0,item.textOffsetY||0);
    ctx.font=TextEngine.font(item,100);
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.lineJoin='round';
    ctx.fillStyle=st.fillColor||'#000';
    if(st.useGradient) ctx.fillStyle=SoundFX.gradient(ctx,w,h,st.fillColor||'#000000',
      st.gradColor2||'#ff0055',st.gradientAngle,st.fillMid);
    ctx.shadowColor=st.glowColor||'#00e5ff';ctx.shadowBlur=st.glowBlur||0;
    ctx.strokeStyle=st.strokeColor2?SoundFX.gradient(ctx,w,h,st.strokeColor||'#ffffff',
      st.strokeColor2,st.strokeAngle,st.strokeMid):st.strokeColor||'#fff';
    for(const stroke of st.strokeWidth>0?[true,false]:[false]) for(const g of glyphs) {
      ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);ctx.scale(g.sx,g.sy);
      if(stroke) {
        ctx.lineWidth=st.strokeRelative?st.strokeWidth:st.strokeWidth/Math.max(.001,Math.sqrt(g.sx*g.sy));
        ctx.strokeText(g.ch,g.dx,g.dy);
      } else ctx.fillText(g.ch,g.dx,g.dy);
      ctx.restore();
    }
    ctx.restore();
  }
};
