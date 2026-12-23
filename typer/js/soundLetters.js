// Lay out complete repetitions, intersecting horizontal slices at the top,
// middle and bottom of each row. Disjoint spans stay separate in concave shapes.
Object.assign(SoundShape,{
  rowSpans(points,y) {
    const crossings=[];
    let a=points.at(-1);
    for(const b of points) {
      if((a[1]<=y)!==(b[1]<=y)) crossings.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      a=b;
    }
    crossings.sort((a,b)=>a-b);
    const spans=[];
    for(let i=1;i<crossings.length;i+=2) spans.push([crossings[i-1],crossings[i]]);
    return spans;
  },
  repeat(item,points,letters,metrics,total) {
    const shape=item.soundShape;
    const rows=shape.rows||8;
    const pitch=item.h/rows;
    const height=Math.max(1,...metrics.map(m=>m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
    const natural=pitch*.84*total/height;
    const glyphs=[];
    if(!letters.length || total<2) return glyphs;
    for(let row=0;row<rows;row++) {
      const y=(row+.5)*pitch-item.h/2;
      let spans=this.rowSpans(points,y);
      for(const sign of [-1,1]) {
        const edge=this.rowSpans(points,y+sign*pitch*.33);
        spans=spans.flatMap(([l,r])=>edge.map(([a,b])=>[Math.max(l,a),Math.min(r,b)]).filter(([a,b])=>b>a));
      }
      for(const [l,r] of spans) {
        const width=r-l;
        if(width<Math.min(natural*.32,item.w*.12)) continue;
        const count=Math.max(1,Math.min(48,Math.round(width/(natural*1.08))));
        const cell=width/count;
        const sx=cell*.84/total,sy=pitch*.81/height;
        for(let j=0;j<count;j++) {
          let offset=0,index=0;
          for(let k=0;k<letters.length;k++) {
            const m=metrics[k],ch=letters[k],start=index;
            index+=ch.length;
            const x=l+cell*(j+.5)+(offset+m.width/2-total/2)*sx;
            offset+=m.width;
            const mw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
            const mh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
            if(!mw||!mh) continue;
            const scaleX=sx*(1-(shape.spacing??4)/100);
            glyphs.push({x,y,ch,start,end:index,angle:0,sx:scaleX,sy,width:mw*scaleX,height:mh*sy,
              dx:(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,dy:(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2});
            if(glyphs.length>=4096) return glyphs;
          }
        }
      }
    }
    return glyphs;
  },
  layout(ctx,item) {
    const glyphs=this.baseLayout(ctx,item);
    const shape=item.soundShape;
    let seed=shape.seed||12345;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
    const variation=(shape.variation||0)/100;
    glyphs.forEach((g,i)=>{
      const edit=shape.edits?.[i];
      if(shape.chaos && variation) {
        // Combine a smooth baseline with independent accents. Work in each
        // glyph's local axes so the same gesture follows a drawn curve.
        const phase=(shape.seed||12345)%628/100;
        const beat=Math.sin(i*1.78+phase);
        const pulse=Math.sin(i*2.39+phase*.6);
        const strength=variation*(shape.repeat ? .68 : 1);
        const size=strength*(shape.stretch??55)/100;
        const sy=1+size*(.62*pulse+.52*random());
        const sx=1+size*(.32*random()-.15*pulse);
        const across=random()*g.width*.11*strength;
        const along=(.48*beat+.39*random())*g.height*strength*(shape.lift??65)/100;
        g.x+=across*Math.cos(g.angle)-along*Math.sin(g.angle);
        g.y+=across*Math.sin(g.angle)+along*Math.cos(g.angle);
        g.angle+=strength*(shape.turn??28)*Math.PI/180*(.7*random()+.66*Math.cos(i*1.78+phase));
        g.sx*=sx;g.width*=sx;
        g.sy*=Math.max(.3,sy);g.height*=Math.max(.3,sy);
      } else {
        const factor=1+random()*.22*variation;
        g.x+=random()*g.width*.15*variation;
        g.y+=random()*g.height*.24*variation;
        g.angle+=random()*.48*variation;
        g.sx*=factor;g.sy*=factor;g.width*=factor;g.height*=factor;
      }
      const factor=edit?.scale??1;
      g.x+=(edit?.x||0)*item.w;g.y+=(edit?.y||0)*item.h;
      g.angle+=edit?.angle||0;
      g.sx*=factor;g.sy*=factor;g.width*=factor;g.height*=factor;
    });
    return glyphs;
  },
  straight() {
    return {mode:'straight',points:[[-.5,0],[.5,0]],spacing:0};
  },
  enabled(item) {
    return this.editing===item && !!item?.soundShape && AppState.activeTool==='pointer' &&
      document.getElementById('tab-effects').classList.contains('active');
  },
  local(item,world) {
    const p=CanvasStrip.worldToItemLocal(world.x,world.y,CanvasStrip.getItemGlobalRect(item),item.angle||0);
    return {x:p.x-(item.textOffsetX||0),y:p.y-(item.textOffsetY||0)};
  },
  handles(ctx,item,zoom) {
    const glyphs=this.layout(ctx,item);
    this.visible={item,glyphs};
    ctx.save();ctx.translate(item.textOffsetX||0,item.textOffsetY||0);
    for(const [i,g] of glyphs.entries()) {
      const active=i===this.selected;
      ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);
      ctx.strokeStyle=active?'#7850ff':'#704ffa66';
      ctx.lineWidth=(active?2:1)/zoom;
      ctx.strokeRect(-g.width/2,-g.height/2,g.width,g.height);
      if(active) {
        const y=-g.height/2-22/zoom;
        ctx.beginPath();ctx.moveTo(0,-g.height/2);ctx.lineTo(0,y);ctx.stroke();
        ctx.fillStyle='#ffcb62';
        ctx.beginPath();ctx.arc(0,y,6/zoom,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#fff';
        ctx.fillRect(g.width/2-5/zoom,g.height/2-5/zoom,10/zoom,10/zoom);
        ctx.strokeRect(g.width/2-5/zoom,g.height/2-5/zoom,10/zoom,10/zoom);
      }
      ctx.restore();
    }
    ctx.restore();
  },
  hit(item,world) {
    const p=this.local(item,world);
    const glyphs=this.visible?.item===item?this.visible.glyphs:this.layout(CanvasStrip.ctx,item);
    const zoom=AppState.camera.scale;
    let best=null,dist=Infinity;
    for(const [index,g] of glyphs.entries()) {
      const dx=p.x-g.x,dy=p.y-g.y,c=Math.cos(g.angle),s=Math.sin(g.angle);
      const x=dx*c+dy*s,y=dy*c-dx*s;
      const hit={index,g,p};
      if(index===this.selected) {
        if(Math.hypot(x,y+g.height/2+22/zoom)<10/zoom) return {...hit,action:'rotate'};
        if(Math.hypot(x-g.width/2,y-g.height/2)<10/zoom) return {...hit,action:'scale'};
      }
      if(Math.abs(x)<=g.width/2+3/zoom && Math.abs(y)<=g.height/2+3/zoom && Math.hypot(x,y)<dist) {
        best={...hit,action:'move'};dist=Math.hypot(x,y);
      }
    }
    return best;
  },
  drag(st,world) {
    const {item,g,p,index,initial,action}=st;
    const q=this.local(item,world);
    const edit={...initial};
    if(action==='move') {
      edit.x=(initial.x||0)+(q.x-p.x)/item.w;
      edit.y=(initial.y||0)+(q.y-p.y)/item.h;
    } else if(action==='rotate') {
      edit.angle=(initial.angle||0)+Math.atan2(q.y-g.y,q.x-g.x)-Math.atan2(p.y-g.y,p.x-g.x);
    } else {
      const ratio=Math.hypot(q.x-g.x,q.y-g.y)/Math.max(.001,Math.hypot(p.x-g.x,p.y-g.y));
      edit.scale=Math.max(.15,Math.min(6,(initial.scale||1)*ratio));
    }
    (item.soundShape.edits||={})[index]=edit;
  }
});

Object.assign(SoundShape,{
  bar() {
    const bar=document.getElementById('sound-bar');
    bar.hidden=AppState.activeTool!=='text';
    const settings=document.getElementById('sound-settings');
    const panel=document.getElementById('sound-settings-panel');
    const expand=open=>{
      panel.hidden=!open;
      settings.setAttribute('aria-expanded',String(open));
    };
    if(bar.hidden) {expand(false);this.draft=null;return;}
    settings.onclick=()=>expand(panel.hidden);
    this.configureBar();
    const hints={straight:'Клікніть або протягніть уздовж напису.',curve:'Проведіть лінію від першої літери до останньої.',
      fill:'Обведіть форму й введіть слово для повторення.'};

    for(const b of bar.querySelectorAll('[data-shape]')) {
      b.title=hints[b.dataset.shape];
      b.setAttribute('aria-pressed',String(b.dataset.shape===this.mode));
      b.onclick=()=>{
        this.mode=b.dataset.shape;
        if(this.mode==='straight' && this.target) {
          this.resetStraight(this.target);
          CanvasStrip.setTool('pointer');
        } else this.bar();
      };
    }
    bar.querySelector('[data-close]').onclick=()=>CanvasStrip.setTool('pointer');
  },
  resetStraight(item) {
    AppState.saveSnapshot();
    delete item.soundShape;
    this.editing=null;
    const ctx=CanvasStrip.ctx;
    ctx.save();ctx.font=TextEngine.font(item,100);
    const width=Math.max(1,...item.lines.map(line=>ctx.measureText(item.style.uppercase?line.toUpperCase():line).width));
    ctx.restore();
    item.style.fontSize=Math.min(item.w*96/width,item.h*.9/Math.max(1,item.lines.length));
    CanvasStrip.markProjectChanged();CanvasStrip.syncUIFromSelection();CanvasStrip.requestRender();
  }
});
