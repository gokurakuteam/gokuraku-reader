Object.assign(CanvasStrip,{
  syncEffects() {
    const item=AppState.getSelectedItem();
    const fx={warp:'none',bend:45,skew:0,skewY:0,...item?.effects};
    for(const field of document.querySelectorAll('#effects [name]')) {
      field.disabled=!item || item.type==='png';
      field.value=fx[field.name];
      if(field.type==='range') field.nextElementSibling.value=field.value+(field.name==='bend'?'%':'°');
    }
    if(AppState.activeTool==='mask' && (!item || item.type==='png')) this.setTool('pointer');
  },
  showBrushBar(tool) {
    const mask=tool==='mask';
    const bar=document.getElementById('brush-bar');
    bar.hidden=!mask && tool!=='brush';
    for(const id of ['brush-mode','brush-color']) document.getElementById(id).hidden=mask;
    document.getElementById('mask-mode').hidden=!mask;
    document.getElementById('ai-info').hidden=mask || document.getElementById('brush-mode').value!=='ai';
  },
  editEffects(item,mode='hide') {
    if(!item || item.type==='png') return this.activity('Виберіть текст або бабл',true);
    document.getElementById('mask-mode').value=mode;
    this.setTool('mask');
  },
  bindMasks() {
    const $=id=>document.getElementById(id);
    const selected=()=>AppState.getSelectedItem();
    const change=fn=>{
      const item=selected();
      if(!item || item.type==='png') return;
      AppState.saveSnapshot();
      fn(item);
      this.syncEffects();this.markProjectChanged();this.requestRender();
    };
    $('mask-mode').onchange=()=>this.updateBrushCursor?.();
    $('mask-paint').onclick=()=>this.editEffects(selected());
    $('mask-wand').onclick=()=>this.editEffects(selected(),'wand');
    $('mask-clear').onclick=()=>change(item=>{
      delete item.mask;
      if(item.effects) for(const key of ['top','bottom','left','right','contour']) delete item.effects[key];
    });
    $('brush-done').onclick=()=>this.setTool('pointer');
    $('reset-effects').onclick=()=>change(item=>{
      const {top,bottom,left,right,contour}=item.effects||{};
      item.effects={top,bottom,left,right,contour};
    });
    $('effects').oninput=e=>{
      const field=e.target,item=selected();
      if(!item || !field.name) return;
      if(!this.effectEditing) AppState.saveSnapshot();
      this.effectEditing=item;
      item.effects={bend:45,...item.effects,[field.name]:field.type==='range'?Number(field.value):field.value};
      this.syncEffects();this.requestRender();this.markProjectChanged();
    };
    $('effects').onchange=()=>{this.effectEditing=false;this.requestRender();};
    $('reverse-gradient').onclick=()=>{
      AppState.saveSnapshot();
      const a=$('prop-fill-color'),b=$('prop-grad-color2');
      [a.value,b.value]=[b.value,a.value];
      AppState.useGradient=true;this.applyUIStyleToSelected(true);
    };
    $('gradient-angle').onfocus=()=>AppState.saveSnapshot();
    $('gradient-angle').oninput=()=>{AppState.useGradient=true;this.applyUIStyleToSelected();};
    const world=e=>{
      const r=this.canvas.getBoundingClientRect();
      return this.screenToWorld(e.clientX-r.left,e.clientY-r.top);
    };
    const local=(item,p)=>{
      const q=this.worldToItemLocal(p.x,p.y,this.getItemGlobalRect(item),item.angle||0);
      return [q.x/item.w,q.y/item.h];
    };
    this.canvas.addEventListener('pointerdown',async e=>{
      if(AppState.activeTool!=='mask'||this.spacePressed||AppState.showingOriginal||e.button!==0||!e.isPrimary) return;
      const item=selected(),p=world(e);
      if(!item) return;
      e.preventDefault();
      const mode=$('mask-mode').value;
      if(mode==='wand') {
        const page=AppState.getPageAtPoint(p.x,p.y);
        if(!page) return;
        try {
          const box=await this.analyze(page,p.x-page.xOffset,p.y-page.yOffset);
          if(item!==selected() || AppState.activeTool!=='mask') return;
          if(!box) return this.activity('Не знайдено контуру',true);
          const edge=side=>box.contour.rows.map((r,i)=>local(item,{
            x:page.xOffset+box.x+r[side],y:page.yOffset+box.y+i*box.contour.step
          }));
          change(it=>it.mask={polygon:[...edge(0),...edge(1).reverse()],strokes:[]});
          this.setTool('pointer');
        } catch(error) {this.activity(error.message,true);}
        return;
      }
      AppState.saveSnapshot();
      const stroke={restore:mode==='restore',size:this.getBrushSize()/item.w,points:[local(item,p)]};
      item.mask ||= {strokes:[]};
      item.mask.strokes.push(stroke);
      this.maskDrag={stroke,item,id:e.pointerId};
      this.canvas.setPointerCapture(e.pointerId);
      this.markProjectChanged();this.requestRender();
    });
    this.canvas.addEventListener('pointermove',e=>{
      const drag=this.maskDrag;
      if(drag?.id!==e.pointerId) return;
      drag.stroke.points.push(local(drag.item,world(e)));
      this.requestRender();
    });
    this.canvas.addEventListener('lostpointercapture',e=>{
      if(this.maskDrag?.id===e.pointerId) {this.maskDrag=null;this.markProjectChanged();}
    });
    this.syncEffects();
    for(const card of document.querySelectorAll('#tab-text > .m3-card,#tab-effects > div.m3-card')) {
      const title=card.querySelector('.card-title,.typography-label');
      const group=document.createElement('details');
      group.open=true;
      const summary=document.createElement('summary');
      summary.textContent=title?.firstChild?.textContent.trim() || 'Параметри';
      title?.remove();
      card.before(group);group.append(summary,card);
    }
  },

  paintMasked(ctx,item) {
    const {w,h,mask}=item;
    const s=Math.min(2,4096/(3*w),4096/(3*h),Math.sqrt(4e6/(9*w*h)));
    const cache=this.maskCache ||= new WeakMap();
    const key=JSON.stringify([w,h,item.lines,item.style,item.textFormats,item.effects,
      item.textOffsetX,item.textOffsetY,this.effectEditing===item,mask.strokes.length,mask.strokes.at(-1)?.points.length]);
    const prior=cache.get(item);
    const draw=surface=>ctx.drawImage(surface,-surface.width/(2*s),-surface.height/(2*s),surface.width/s,surface.height/s);
    if(prior?.key===key && prior.mask===mask && prior.contour===item.contour) return draw(prior.surface);
    const surface=prior?.surface || document.createElement('canvas');
    surface.width=Math.ceil(3*w*s);surface.height=Math.ceil(3*h*s);
    const c=surface.getContext('2d');
    c.translate(surface.width/2,surface.height/2);c.scale(s,s);
    this.paintEffect(c,item);
    const stencil=this.maskStencil ||= document.createElement('canvas');
    stencil.width=surface.width;stencil.height=surface.height;
    const m=stencil.getContext('2d');
    m.setTransform(c.getTransform());
    if(mask.polygon) {
      m.beginPath();
      for(const [x,y] of mask.polygon) m.lineTo(x*w,y*h);
      m.fill();
    } else m.fillRect(-2*w,-2*h,4*w,4*h);
    m.lineCap=m.lineJoin='round';
    for(const stroke of mask.strokes) {
      m.globalCompositeOperation=stroke.restore?'source-over':'destination-out';
      m.lineWidth=stroke.size*w;
      m.beginPath();
      for(const [x,y] of stroke.points) m.lineTo(x*w,y*h);
      const [x,y]=stroke.points.at(-1);
      m.lineTo(x*w+.001,y*h);m.stroke();
    }
    c.resetTransform();c.globalCompositeOperation='destination-in';c.drawImage(stencil,0,0);
    cache.set(item,{surface,key,mask,contour:item.contour});
    draw(surface);
  }
});
