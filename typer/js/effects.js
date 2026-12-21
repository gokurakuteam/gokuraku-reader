Object.assign(CanvasStrip, {
  renderStyledText(ctx,item) {
    if(item.mask) this.paintMasked(ctx,item);
    else this.paintEffect(ctx,item);
  },

  paintEffect(ctx,item) {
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
    if ((!fx.warp || fx.warp === 'none' || !fx.bend) && !fx.perspectiveX && !fx.perspectiveY) this.paintText(ctx,item);
    else this.paintWarp(ctx,item,fx);
    ctx.restore();
  },

  paintWarp(ctx,item,fx) {
    // Deform the fully styled bitmap so outlines and gradients follow the letters.
    const {w,h} = item;
    const cache = this.warpCache ||= new WeakMap();
    const key = JSON.stringify([w,h,item.lines,item.style,item.textFormats,item.textOffsetX,
      item.textOffsetY,item.effectivePadding,fx.warp,fx.bend,this.effectEditing===item,fx.axis,fx.perspectiveX,fx.perspectiveY]);
    let result = cache.get(item);
    if (result?.key !== key || result.contour !== item.contour) {
      const scale = Math.min(this.effectEditing===item ? .75 : 2,4096/(w*2.6),4096/(h*2.6),Math.sqrt(4e6/(w*h*6.76)));
      const source = document.createElement('canvas');
      source.width = Math.ceil(w*2.6*scale);
      source.height = Math.ceil(h*2.6*scale);
      const paint = source.getContext('2d');
      paint.translate(source.width/2,source.height/2);
      paint.scale(scale,scale);
      this.paintText(paint,item);
      const canvas = source.cloneNode();
      const out = canvas.getContext('2d');
      const amount = (fx.bend||0)/100;
      // Inverse mapping avoids gaps between strips on steep curves.
      const W = source.width, H = source.height;
      const src = paint.getImageData(0,0,W,H).data;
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
      result = {key,canvas,scale,contour:item.contour};
      cache.set(item,result);
    }
    const width = result.canvas.width/result.scale, height = result.canvas.height/result.scale;
    ctx.drawImage(result.canvas,-width/2,-height/2,width,height);
  }
});
