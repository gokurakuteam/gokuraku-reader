Object.assign(CanvasStrip, {
  renderStyledText(ctx,item,inline=false) {
    const previewScale=inline ? Math.min(1,Math.sqrt(240000/(6.76*item.w*item.h))) : undefined;
    if(item.mask) this.paintMasked(ctx,item,previewScale,ctx===this.ctx);
    else this.paintEffect(ctx,item,previewScale,ctx===this.ctx);
  },

  paintEffect(ctx,item,previewScale,live=false) {
    const fx=item.effects;
    ctx.save();
    const blur = item.style?.textBlur;
    if (blur > 0) {
      // Canvas filters use device pixels, including when drawing a warped bitmap.
      const {a,b} = ctx.getTransform();
      ctx.filter = `blur(${Math.min(50,blur) * Math.hypot(a,b)}px)`;
    }
    if (!fx) {
      this.paintText(ctx,item);
      ctx.restore();
      return;
    }
    const {w,h} = item;
    if (fx.contour && item.contour) {
      const {rows,step} = item.contour;
      ctx.beginPath();
      rows.forEach(([l],i) => ctx.lineTo(l-w/2,i*step-h/2));
      for (let i=rows.length-1;i>=0;i--) ctx.lineTo(rows[i][1]-w/2,i*step-h/2);
      ctx.closePath();
      ctx.clip();
    }
    if (fx.left || fx.right || fx.top || fx.bottom) {
      const x = fx.left ? w*(fx.left/100-.5) : -2*w;
      const y = fx.top ? h*(fx.top/100-.5) : -2*h;
      ctx.beginPath();
      ctx.rect(x,y,Math.max(0,(fx.right ? w*(.5-fx.right/100) : 2*w)-x),
        Math.max(0,(fx.bottom ? h*(.5-fx.bottom/100) : 2*h)-y));
      ctx.clip();
    }
    if (fx.skewY) ctx.transform(1,Math.tan(fx.skewY*Math.PI/180),0,1,0,0);
    if (fx.skew) ctx.transform(1,0,Math.tan(fx.skew*Math.PI/180),1,0,0);
    if (!fx.stack?.length && (!fx.warp || fx.warp === 'none' || !fx.bend) && !fx.perspectiveX && !fx.perspectiveY) this.paintText(ctx,item);
    else this.paintWarp(ctx,item,fx,previewScale,live);
    ctx.restore();
  },

  // Only the live viewport may use a draft. Export always paints synchronously.
  renderSoundJob() {
    if(this.soundBusy || this.soundWorkerFailed) return;
    const queue=this.soundJobs;
    while(queue.size) {
      const [item,job]=queue.entries().next().value;
      queue.delete(item);
      if(this.warpCache?.get(item)!==job || !AppState.items.includes(item)) continue;
      const fail=()=>{
        this.soundWorkerFailed=true;
        this.soundWorker?.terminate();
        this.soundBusy=false;
        queue.clear();
        this.warpCache=this.maskCache=null;
        this.requestRender();
      };
      try {
        const worker=this.soundWorker ||= new Worker('js/soundWorker.js');
        this.soundBusy=true;
        worker.onerror=fail;
        worker.onmessage=({data:bitmap})=>{
          this.soundBusy=false;
          if(this.warpCache?.get(item)===job) {
            job.canvas=bitmap;
            job.scale=job.fullScale;
            this.maskCache?.delete(item);
            this.requestRender();
          } else bitmap.close();
          this.renderSoundJob();
        };
        const {w,h,style,lines,effects:fx}=item;
        const scale=job.fullScale;
        const canvas=new OffscreenCanvas(Math.ceil(w*2.6*scale),Math.ceil(h*2.6*scale));
        const paint=canvas.getContext('2d');
        paint.translate(canvas.width/2,canvas.height/2);
        paint.scale(scale,scale);
        this.paintText(paint,item);
        const source=canvas.transferToImageBitmap();
        const repeatRows=item.soundShape?.repeat?(item.soundShape.rows||8):0;
        worker.postMessage({source,scale,fx,item:{w,h,style,lines,repeatRows}},[source]);
      } catch { fail(); }
      return;
    }
  },

  paintWarp(ctx,item,fx,previewScale,live) {
    // Deform the fully styled bitmap so outlines and gradients follow the letters.
    const {w,h} = item;
    const cache = this.warpCache ||= new WeakMap();
    const editing=live && this.effectEditing===item;
    const stack=fx.stack || [];
    const pixels=w*h*6.76;
    const fullScale=Math.min(2,4096/(w*2.6),4096/(h*2.6),Math.sqrt(4e6/pixels));
    const budget=120000/Math.max(1,stack.length/2);
    const asyncRender=live && !previewScale && !editing && !this.soundWorkerFailed &&
      typeof Worker!=='undefined' && typeof OffscreenCanvas!=='undefined' && fullScale*fullScale*pixels>budget;
    const scale=Math.min(fullScale,previewScale??2,editing||asyncRender ? Math.sqrt(budget/pixels) : 2);
    // Clipping and skew happen on the destination, outside the raster cache.
    const base=JSON.stringify([w,h,item.lines,item.style,item.textFormats,item.textOffsetX,
      item.textOffsetY,item.effectivePadding,item.soundShape,asyncRender,fx.warp,fx.axis,fx.bend,fx.perspectiveX,fx.perspectiveY,scale]);
    const key=base+JSON.stringify(stack);
    let result=cache.get(item);
    if(result?.key!==key || result.contour!==item.contour) {
      // Keep just the input to the layer being scrubbed, not a bitmap per step.
      const index=editing ? SoundFX.index : 0;
      const prefix=editing ? base+JSON.stringify(stack.slice(0,index)) : null;
      const saved=this.editPrefix;
      let canvas;
      if(editing && saved?.item===item && saved.key===prefix && saved.contour===item.contour) {
        canvas=saved.canvas;
      } else {
        canvas=document.createElement('canvas');
        canvas.width=Math.ceil(w*2.6*scale);
        canvas.height=Math.ceil(h*2.6*scale);
        const paint=canvas.getContext('2d',{willReadFrequently:true});
        paint.translate(canvas.width/2,canvas.height/2);
        paint.scale(scale,scale);
        this.paintText(paint,item);
        if ((fx.warp && fx.warp !== 'none' && fx.bend) || fx.perspectiveX || fx.perspectiveY)
          canvas=this.warpLayer(canvas,w,h,scale,fx);
        for(const layer of stack.slice(0,index)) {
          if(!layer.off && layer.bend) canvas=this.soundLayer(canvas,item,scale,layer);
        }
        if(editing) this.editPrefix={item,key:prefix,canvas,contour:item.contour};
        else if(saved?.item===item) this.editPrefix=null;
      }
      for(const layer of stack.slice(index)) {
        if(!layer.off && layer.bend) canvas=this.soundLayer(canvas,item,scale,layer);
      }
      result = {key,canvas,scale,fullScale,contour:item.contour};
      cache.set(item,result);
      if(asyncRender) {
        this.soundJobs ||= new Map();
        this.soundJobs.set(item,result);
        this.renderSoundJob();
      }
    }
    const width = result.canvas.width/result.scale, height = result.canvas.height/result.scale;
    ctx.drawImage(result.canvas,-width/2,-height/2,width,height);
  },

  soundLayer(source,item,scale,fx) {
    const {w,h} = item;
    const rows=item.repeatRows || (item.soundShape?.repeat?(item.soundShape.rows||8):0);
    if (!SoundFX.types[fx.warp]?.paint) {
      const warp=rows && fx.warp==='tremor'?{...fx,bend:fx.bend/rows}:fx;
      return this.warpLayer(source,w,h,scale,warp);
    }
    const canvas = source.cloneNode ? source.cloneNode() : new OffscreenCanvas(source.width,source.height);
    const ctx = canvas.getContext('2d');
    const em = (rows?h/rows:item.style.fontSize || 42)*scale;
    const distance = em*fx.bend/100;
    const {width:W,height:H} = canvas;
    const tint=(from,to)=>SoundFX.gradient(ctx,w*scale,rows?h*scale:em*item.lines.length,
      from,to,fx.angle,fx.mid,W/2,H/2);
    if (fx.warp === 'gradient') {
      ctx.drawImage(source,0,0);
      ctx.globalCompositeOperation='source-atop';
      ctx.globalAlpha=fx.bend/100;
      ctx.fillStyle=fx.color2?tint(fx.color,fx.color2):tint(fx.color+'00',fx.color);
      ctx.fillRect(0,0,W,H);
    } else if (fx.warp === 'blur') {
      ctx.filter='blur('+Math.min(100,distance*.25)+'px)';
      ctx.drawImage(source,0,0);
    } else if (fx.warp==='glow' && fx.color2) {
      // Tint the blurred alpha only. Keep the existing face and outlines intact.
      ctx.filter='blur('+Math.min(100,distance*.325)+'px)';
      ctx.drawImage(source,0,0);
      ctx.drawImage(source,0,0);
      ctx.filter='none';
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle=tint(fx.color,fx.color2);
      ctx.fillRect(0,0,W,H);
      ctx.globalCompositeOperation='source-over';
      ctx.drawImage(source,0,0);
    } else if (fx.warp === 'glow') {
      ctx.shadowBlur=Math.min(200,distance*.65);
      ctx.shadowColor=fx.color;
      ctx.drawImage(source,0,0);
      ctx.drawImage(source,0,0);
    } else if (fx.warp === 'dots') {
      ctx.drawImage(source,0,0);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = fx.color;
      const pitch = Math.max(3,em*.16);
      ctx.beginPath();
      for (let j=0;j*pitch<H+pitch;j++) {
        for (let x=(j%2)*pitch/2;x<W+pitch;x+=pitch) {
          ctx.moveTo(x+pitch*fx.bend/200,j*pitch);
          ctx.arc(x,j*pitch,pitch*fx.bend/200,0,2*Math.PI);
        }
      }
      ctx.fill();
    } else if (fx.warp === 'motion') {
      const n = Math.min(24,Math.ceil(Math.abs(distance)));
      for(let i=-n;i<=n;i++) {
        ctx.globalAlpha = .45/(1+Math.abs(i));
        ctx.drawImage(source,0,distance*i/n);
      }
      ctx.globalAlpha = .8;
      ctx.drawImage(source,0,0);
    } else {
      if (fx.warp === 'outline') {
        const radius = distance/4;
        const steps = Math.min(64,Math.max(12,Math.ceil(4*radius)));
        for(let i=0;i<steps;i++) {
          const angle = i*2*Math.PI/steps;
          ctx.drawImage(source,radius*Math.cos(angle),radius*Math.sin(angle));
        }
      } else ctx.drawImage(source,-distance,distance);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = fx.color2?tint(fx.color,fx.color2):fx.color;
      ctx.fillRect(0,0,W,H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(source,0,0);
    }
    return canvas;
  },

  warpLayer(source,w,h,scale,fx) {
      const canvas = source.cloneNode ? source.cloneNode() : new OffscreenCanvas(source.width,source.height);
      const out = canvas.getContext('2d');
      const amount = (fx.bend||0)/100;
      // Inverse mapping avoids gaps between strips on steep curves.
      const W = source.width, H = source.height;
      const src = source.getContext("2d").getImageData(0,0,W,H).data;
      const target = out.createImageData(W,H);
      const vertical = fx.axis === 'y';
      const halfW = w*scale/2, halfH = h*scale/2;
      const px = (fx.perspectiveX || 0)*.005, py = (fx.perspectiveY || 0)*.005;
      for (let j=0;j<H;j++) for (let i=0;i<W;i++) {
        const u = (i+.5-W/2)/halfW, v = (j+.5-H/2)/halfH;
        let x = vertical ? v : u, y = vertical ? u : v;
        const t = Math.max(-1,Math.min(1,x)), curve = 1-t*t;
        let shift = 0, stretch = 1;
        switch (fx.warp) {
          case 'tremor': {
            const phase=x*(vertical?h:w)/Math.max(1,vertical?w:h);
            shift=.13*Math.sin(phase*5)+.055*Math.sin(phase*13)+.03*Math.sin(phase*43);
            x+=amount*.013*Math.sin(y*17);
            break;
          }
          case 'taper': stretch += amount*t*.78; break;
          case 'arc': shift = -curve*.44; stretch += amount*curve*.22; x *= 1+amount*y*.21; break;
          case 'arch': shift = -curve*.42; break;
          case 'bulge': stretch += amount*curve*.85; break;
          case 'flag': shift = Math.sin(t*Math.PI)*.32; break;
          case 'rise': shift = -Math.sin(t*Math.PI/2)*.4; break;
          case 'wave': shift = Math.sin(t*Math.PI*2)*.24; break;
          case 'upper': stretch += amount*curve*.5; shift = -curve*.25; break;
          case 'lower': stretch += amount*curve*.5; shift = curve*.25; break;
          case 'shellTop': case 'shellBottom': {
            const direction = fx.warp === 'shellTop' ? -1 : 1;
            x /= Math.max(.45,1+direction*amount*y*.35);
            shift = direction*curve*.26;
            break;
          }
          case 'fish': stretch += amount*(.35*Math.cos(t*4)-.33*t); break;
          case 'squeeze': stretch -= amount*curve*.8; break;
          case 'eye': case 'lens': {
            const radius = x*x+y*y;
            const factor = Math.exp(-amount*(fx.warp==='eye' ? .85 : .45)*Math.max(0,1-radius*.55));
            x *= factor; y *= factor;
            break;
          }
          case 'twist': {
            const angle = amount*1.5*Math.max(0,1-(x*x+y*y)*.45);
            const c = Math.cos(angle), s = Math.sin(angle);
            [x,y] = [x*c-y*s,x*s+y*c];
            break;
          }
        }
        y = (y-2*shift*amount)/stretch;
        const sx = W/2-.5 + halfW*(vertical ? y : x)/Math.max(.4,1+px*v);
        const sy = H/2-.5 + halfH*(vertical ? x : y)/Math.max(.4,1+py*u);
        if (sx<0 || sy<0 || sx>=W-1 || sy>=H-1) continue;
        const a = Math.floor(sx), b = Math.floor(sy);
        const dx = sx-a, dy = sy-b;
        const dest = 4*(j*W+i);
        // Interpolate premultiplied colours to avoid dark seams on white strokes.
        let alpha = 0, red = 0, green = 0, blue = 0;
        for (let k=0;k<4;k++) {
          const index = 4*((b+(k>>1))*W+a+(k&1));
          const weight = src[index+3]*(k&1 ? dx : 1-dx)*(k&2 ? dy : 1-dy);
          alpha += weight;
          red += src[index]*weight; green += src[index+1]*weight; blue += src[index+2]*weight;
        }
        if (alpha) {
          target.data[dest] = red/alpha; target.data[dest+1] = green/alpha;
          target.data[dest+2] = blue/alpha; target.data[dest+3] = alpha;
        }
      }
      out.putImageData(target,0,0);
      return canvas;
  }
});
