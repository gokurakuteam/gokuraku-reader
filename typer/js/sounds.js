// The same layer definitions drive project validation, thumbnails and canvas controls.
const SoundFX = {
  types: {
    arc: {name:'Дуга'}, tremor: {name:'Тремтіння'}, arch: {name:'Арка'}, taper: {name:'Наростання'},
    wave: {name:'Хвиля'}, flag: {name:'Одна хвиля'}, rise: {name:'Підйом'},
    bulge: {name:'Опуклість'}, squeeze: {name:'Стиснення'}, twist: {name:'Вир'},
    upper: {name:'Верхній край'}, lower: {name:'Нижній край'},
    shellTop: {name:'Віяло вгору'}, shellBottom: {name:'Віяло вниз'},
    fish: {name:'Рибка'}, eye: {name:'Риб’яче око'}, lens: {name:'Лінза'},
    gradient: {name:'Градієнт',paint:true,color:'#fb5384',value:100},
    outline: {name:'Обведення',paint:true,color:'#111111',value:25},
    shadow: {name:'Тінь',paint:true,color:'#777777',value:15},
    dots: {name:'Растр',paint:true,color:'#111111',value:48},
    blur: {name:'Розмиття',paint:true,value:23},
    glow: {name:'Світіння',paint:true,color:'#00bfab',value:55},
    motion: {name:'Рух',paint:true,value:24}
  },
  valid(stack) {
    return Array.isArray(stack) && stack.length<=32 && stack.every(f=>{
      if(!f || typeof f.warp!=='string' || !Object.hasOwn(this.types,f.warp)) return false;
      const type=this.types[f.warp];
      return Number.isFinite(f.bend) && f.bend>=(type.paint?0:-100) && f.bend<=100 &&
        (!type.color || /^#[0-9a-f]{6}$/i.test(f.color)) &&
        (f.color2===undefined || ['glow','outline','gradient'].includes(f.warp) && /^#[0-9a-f]{6}$/i.test(f.color2)) &&
        (f.mid===undefined || Number.isFinite(f.mid) && f.mid>=5 && f.mid<=95) &&
        (f.angle===undefined || Number.isFinite(f.angle) && Math.abs(f.angle)<=360) &&
        (f.off===undefined || typeof f.off==='boolean') &&
        (f.axis===undefined || ['x','y'].includes(f.axis));
    });
  },
  // Put the halfway colour at the chosen position on the ramp.
  stops(from,to,mid=50) {
    const stops=[[0,from]];
    if(mid!==50 && [from,to].every(c=>/^#[0-9a-f]{6}$/i.test(c))) {
      const rgb=[1,3,5].map(i=>Math.round((parseInt(from.slice(i,i+2),16)+parseInt(to.slice(i,i+2),16))/2));
      stops.push([mid/100,'rgb('+rgb.join(',')+')']);
    }
    stops.push([1,to]);
    return stops;
  },
  gradient(ctx,w,h,from,to,angle=90,mid=50,x=0,y=0) {
    const a=angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
    const half=(Math.abs(dx)*w+Math.abs(dy)*h)/2;
    const gradient=ctx.createLinearGradient(x-dx*half,y-dy*half,x+dx*half,y+dy*half);
    for(const [offset,color] of this.stops(from,to,mid)) gradient.addColorStop(offset,color);
    return gradient;
  },
  layer(warp,bend,color) {
    const t=this.types[warp];
    return {warp,bend:bend??t.value??65,color:color??t.color};
  },
  presets() {
    const layer=this.layer.bind(this);
    const style=(name,fillColor,stack,extra={})=>({name,style:{fillColor,bold:true,italic:false,
      strokeWidth:0,glowBlur:0,textBlur:0,useGradient:false,underline:false,strike:false,...extra},stack});
    return [
      style('Простий','#111111',[]),
      style('Поруч','#aaaaaa',[layer('outline',34)],{italic:true}),
      style('Удар','#101010',[layer('arc',54),layer('outline',22,'#ffffff'),layer('outline',19)],{italic:true}),
      style('Сміх','#060606',[layer('outline',26,'#ed1414')],{italic:true}),
      style('Шурхіт','#ffffff',[layer('dots'),layer('outline',19),layer('tremor',29),layer('flag',48)]),
      style('Відлуння','#161621',[layer('taper',-64),layer('shadow',14,'#9393af')]),
      style('Спалах','#fbfaff',[layer('gradient',100,'#42d9c0'),layer('bulge',50),layer('motion',19),layer('glow',45)])
    ];
  },
  read(key) {
    try {
      const data=key==='saved' ? StyleLibrary.effects : JSON.parse(localStorage.getItem('typer.sfx.'+key));
      if(Array.isArray(data)) return data.filter(p=>p?.style && this.valid(p.stack));
    } catch {}
    return [];
  },
  write(key,data) {
    try {
      if(key==='saved') StyleLibrary.effects=structuredClone(data);
      else localStorage.setItem('typer.sfx.'+key,JSON.stringify(data));
      return true;
    }
    catch { CanvasStrip.activity('Не вдалося зберегти стилі в браузері',true); }
  },
  layers(item) {
    const f=item?.effects || {};
    const stack=f.stack || [];
    if (!Object.hasOwn(this.types,f.warp) || !f.bend) return stack;
    return [{warp:f.warp,bend:f.bend,axis:f.axis},...stack];
  },
  assign(item,stack) {
    const fx=item.effects ||= {};
    delete fx.warp; delete fx.bend; delete fx.axis;
    fx.stack=stack;
  },
  capture(item,name) {
    const {fontSize,...style}=item.style;
    const {skew=0,skewY=0}=item.effects||{};
    return {name,style,stack:this.layers(item),skew,skewY,motion:SoundShape.motion(item.soundShape)};
  },
  remember(item) {
    const p=this.capture(item,'');
    const recent=this.read('recent').filter(r=>JSON.stringify(r)!==JSON.stringify(p));
    this.write('recent',[p,...recent].slice(0,6));
  },
  apply(item,p) {
    Object.assign(item.style,{strokeColor2:undefined,strokeAngle:90,strokeMid:50,fillMid:50},p.style);
    if(p.motion && Object.keys(p.motion).length && (item.type==='text'||item.soundShape)) {
      const shape=item.soundShape ||= SoundShape.straight();
      Object.assign(shape,SoundShape.motion(p.motion));
      if(shape.mode!=='fill') {delete shape.rows;delete shape.repeat;}
    }
    this.assign(item,structuredClone(p.stack));
    Object.assign(item.effects,{skew:p.skew||0,skewY:p.skewY||0});
    AppState.autoFitItemText(item);
  },
  index:0,
  active(item) {
    return AppState.activeTool==='pointer' && item && item===AppState.getSelectedItem() && document.getElementById('tab-effects').classList.contains('active')
      ? this.layers(item)[this.index] : null;
  },
  thumbnails:new Map(),
  preview(button,p) {
    const family=p.style?.fontFamily || AppState.currentFont || 'Arial';
    const key=JSON.stringify([p,family]);
    const canvas=document.createElement('canvas');
    canvas.width=180; canvas.height=94;
    button.prepend(canvas);
    const cached=this.thumbnails.get(key);
    if(cached) {
      canvas.getContext('2d').drawImage(cached,0,0);
      return;
    }
    this.observer ||= new IntersectionObserver(entries=>{
      for(const entry of entries) {
        const target=entry.target;
        if(!entry.isIntersecting || !target.isConnected) continue;
        this.observer.unobserve(target);
        this.queue.push(target);
      }
      this.schedulePreview();
    });
    canvas.drawPreview=()=>this.drawPreview(canvas,p,key,family);
    this.observer.observe(canvas);
  },
  queue:[],
  schedulePreview() {
    if(this.frame || !this.queue.length) return;
    this.frame=requestAnimationFrame(()=>{
      this.frame=null;
      const start=performance.now();
      while(this.queue.length && performance.now()-start<5) {
        const canvas=this.queue.shift();
        if(canvas.isConnected) canvas.drawPreview();
        delete canvas.drawPreview;
      }
      this.schedulePreview();
    });
  },
  drawPreview(canvas,p,key,family) {
    const ctx=canvas.getContext('2d');
    ctx.translate(90,47);
    const item={w:135,h:56,lines:['БУМ'],rawText:'БУМ',style:{fontFamily:family,bold:true,...p.style,fontSize:48},
      effects:{stack:p.stack,skew:p.skew,skewY:p.skewY}};
    if(p.motion?.variation) {
      item.soundShape={...SoundShape.straight(),...SoundShape.motion(p.motion)};
      delete item.soundShape.repeat;
    }
    CanvasStrip.paintEffect(ctx,item,1);
    if(this.thumbnails.size>=80) this.thumbnails.delete(this.thumbnails.keys().next().value);
    this.thumbnails.set(key,canvas);
  },
  render(selected) {
    const panel=document.getElementById('sound-panel');
    const creating=AppState.activeTool==='text';
    const selectedSound=selected?.type==='text' || selected?.soundShape;
    const item=selected?.type==='png' || (creating && !selectedSound) ? null : selected;
    if(item!==this.item) { this.index=0; this.item=item; this.gallery=false; this.baseOpen=null; }
    const stack=this.layers(item);
    const oldName=panel.querySelector('.sound-save input');
    const draft=oldName?.dataset.id===item?.id ? oldName?.value : '';
    this.index=Math.max(0,Math.min(this.index,stack.length-1));
    this.observer?.disconnect();
    this.queue.length=0;
    panel.replaceChildren();
    const st=item?.style;
    document.getElementById('legacy-effects').hidden=!(st?.glowBlur || st?.textBlur);
    function node(parent,tag,cls,label='') {
      const el=document.createElement(tag);
      el.className=cls; el.textContent=label; parent.append(el); return el;
    }
    function button(parent,label,action,title=label) {
      const el=node(parent,'button','',label);
      el.type='button'; el.title=title; el.setAttribute('aria-label',title); el.onclick=action; return el;
    }
    const refresh=()=>{this.render(selected);CanvasStrip.requestRender();};
    const commit=(next,index)=>{
      if(next.length>32) return CanvasStrip.activity('Можна додати до 32 ефектів',true);
      AppState.saveSnapshot();
      this.index=index;this.baseOpen=null;
      this.assign(item,next);
      this.remember(item);
      CanvasStrip.markProjectChanged(); refresh();
    };
    if(SoundShape.editing!==item) SoundShape.editing=null;
    if(creating && SoundShape.target) {
      node(panel,'p','sound-hint','Намалюйте нову форму або натисніть Esc для скасування.');
      return;
    }
    if(item?.type==='text' || item?.soundShape) {
      const row=node(panel,'div','sound-tabs');
      if(item.type==='text') button(row,'Форма',()=>{
        SoundShape.target=item;
        SoundShape.mode=item.soundShape?.mode==='fill'?'fill':'curve';
        CanvasStrip.setTool('text');
      },'Змінити форму');
      button(row,'Дублювати',()=>CanvasStrip.handleContextAction('duplicate'),'Дублювати звук (Ctrl+D)');
      const change=fn=>{
        AppState.saveSnapshot();
        item.soundShape ||= SoundShape.straight();
        fn(item.soundShape);
        this.remember(item);CanvasStrip.markProjectChanged();refresh();
      };
      const editing=SoundShape.enabled(item);
      button(row,editing?'Готово':'Літери',()=>{
        if(creating) CanvasStrip.setTool('pointer');
        SoundShape.editing=editing?null:item;
        SoundShape.selected=-1;
        if(!item.soundShape) {
          AppState.saveSnapshot();
          item.soundShape=SoundShape.straight();
          CanvasStrip.markProjectChanged();
        }
        refresh();
      },editing?'Завершити редагування літер':'Редагувати літери').classList.toggle('chosen',editing);
      for(const [label,chaos] of [['Динаміка',false],['Хаос',true]]) {
        const action=button(row,label,()=>change(shape=>SoundShape.shuffle(shape,chaos)),
          chaos?'Хаос — нове розташування літер':'Випадково змістити, повернути та масштабувати літери');
        action.classList.toggle('chosen',!!item.soundShape?.variation && !!item.soundShape.chaos===chaos);
      }
      if(editing) {
        node(panel,'p','sound-hint','Потягніть літеру, круг для повороту або квадрат для розміру. Ефекти повернуться після «Готово».');
        button(panel,'Скинути правки літер',()=>change(shape=>{delete shape.edits;}));
      }
      if(item.soundShape?.mode==='fill') {
        const tabs=node(panel,'div','sound-tabs');
        for(const [repeat,label] of [[true,'Повтори'],[false,'Розтягнути']])
          button(tabs,label,()=>change(shape=>{shape.repeat=repeat;SoundShape.selected=-1;})).classList.toggle('chosen',!!item.soundShape.repeat===repeat);
      }
    }
    if(item?.contour?.rows.length>1) {
      button(panel,item.soundShape?'Звичайний текст':'Заповнити контур бабла',()=>{
        AppState.saveSnapshot();
        if(item.soundShape) delete item.soundShape;
        else item.soundShape=SoundShape.fromBubble(item);
        CanvasStrip.markProjectChanged();refresh();
      });
    }
    const saved=this.read('saved'), recent=this.read('recent');
    const tabs=node(panel,'div','sound-tabs');
    const groups={'Готові':this.presets(),'Недавні':recent,'Мої':saved};
    this.group ||= 'Готові';
    for(const name of Object.keys(groups))
      button(tabs,name,()=>{this.group=name;refresh();}).classList.toggle('chosen',name===this.group);
    const grid=node(panel,'div','sound-grid');
    groups[this.group].forEach((p,i)=>{
      const cell=node(grid,'div','sound-cell');
      const label=p.name||('№ '+(i+1));
      const b=button(cell,this.group==='Мої'?label:'',()=>{
        if(!item) {
          this.pending=p;
          if(SoundShape.draft) {
            if(p.style.fontFamily) {
              SoundShape.draft.font=p.style.fontFamily;
              SoundShape.draft.fontChosen=true;
            }
            SoundShape.draft.preset=null;
            if(p.motion) SoundShape.draft.motion=SoundShape.motion(p.motion);
          }
          CanvasStrip.setTool('text');
          return;
        }
        AppState.saveSnapshot();
        this.apply(item,p); this.index=0; this.remember(item);
        CanvasStrip.markProjectChanged(); CanvasStrip.syncUIFromSelection(); CanvasStrip.requestRender();
      });
      b.title=label; b.setAttribute('aria-label',label);
      b.classList.toggle('preview-only',this.group!=='Мої');
      b.classList.toggle('chosen',!item && JSON.stringify(p)===JSON.stringify(this.pending));
      this.preview(b,p);
      if(this.group==='Мої') button(cell,'×',()=>{saved.splice(i,1);this.write('saved',saved);refresh();},'Видалити стиль').className='sound-delete';
    });
    if(!grid.children.length) node(panel,'p','sound-hint',this.group==='Мої'?'Збережіть оформлення вибраного напису.':'Тут з’являться використані стилі.');
    if(!item) return;
    const options=node(panel,'details','sound-style-options');
    options.open=!!this.optionsOpen;
    node(options,'summary','','Шрифт і збереження стилю');
    options.ontoggle=()=>{ if(options.isConnected) this.optionsOpen=options.open; };
    const font=node(options,'select','sound-font');
    font.setAttribute('aria-label','Шрифт напису');
    const preferred=SoundShape.preferred;
    const match=preferred && SoundShape.soundPresets().includes(preferred) &&
      Object.entries(SoundShape.presetStyle(preferred)).every(([k,v])=>item.style[k]===v);
    SoundShape.fontMenu(font,item.style.fontFamily,match?preferred:null,(family,preset)=>{
      AppState.saveSnapshot();
      if(preset) Object.assign(item.style,SoundShape.presetStyle(preset));
      else item.style.fontFamily=family;
      AppState.autoFitItemText(item);
      this.remember(item);
      CanvasStrip.syncUIFromSelection(); CanvasStrip.markProjectChanged(); CanvasStrip.requestRender();
    });
    const save=node(options,'form','sound-save');
    const name=node(save,'input','');
    name.dataset.id=item.id; name.value=draft||'';
    name.placeholder='Назва стилю'; name.maxLength=48; name.required=true;
    node(save,'button','','Зберегти');
    save.onsubmit=e=>{
      e.preventDefault();
      if(!name.value.trim()) return;
      if(!this.write('saved',[this.capture(item,name.value.trim()),...saved])) return;
      name.value='';this.group='Мої';refresh();
    };
    const head=node(panel,'div','sound-head');
    node(head,'strong','','Ефекти · '+(stack.length+2));
    button(head,this.gallery?'Закрити':'+ Додати',()=>{this.gallery=!this.gallery;refresh();}).className='chosen';
    if(this.gallery) {
      const gallery=node(panel,'div','sound-grid sound-gallery');
      const recentTypes=recent.flatMap(p=>p.stack.map(f=>f.warp).reverse());
      const paint=Object.keys(this.types).filter(k=>this.types[k].paint);
      for(const key of new Set([...recentTypes,...paint,...Object.keys(this.types)])) {
        const t=this.types[key];
        const f=this.layer(key);
        if(key==='gradient') {
          f.color2=f.color;
          f.color=item.style.fillColor||'#111111';
          if(f.color===f.color2) f.color2='#44dedd';
        }
        if(['dots','outline'].includes(key)) {
          const base=key==='outline' ? stack.findLast(l=>l.warp==='outline'&&!l.off)?.color ||
            (item.style.strokeWidth?item.style.strokeColor:null) : null;
          const hex=base||item.style.fillColor||'#000000';
          const rgb=parseInt(hex.slice(1),16);
          if((rgb>>16)*.3+((rgb>>8)&255)*.59+(rgb&255)*.11<128) f.color='#ffffff';
        }
        const b=button(gallery,t.name,()=>{this.gallery=false;commit([...stack,f],stack.length);});
        this.preview(b,{style:{fillColor:f.color==='#ffffff'?'#111111':t.color && key!=='shadow'?'#ffffff':'#111111'},stack:key==='dots'?[f,this.layer('outline',10)]:[f]});
      }
    }
    const slider=(parent,label,value,min,max,write,unit='%')=>{
      const row=node(parent,'label','',label);
      const input=node(row,'input','');input.type='range';input.min=min;input.max=max;input.value=value;
      const out=node(row,'output','',value+unit);
      input.oninput=()=>{
        if(!CanvasStrip.effectEditing) AppState.saveSnapshot();
        CanvasStrip.effectEditing=item;
        write(+input.value);out.value=input.value+unit;
        CanvasStrip.markProjectChanged();CanvasStrip.requestRender();
      };
      input.onchange=()=>{CanvasStrip.effectEditing=false;this.remember(item);CanvasStrip.requestRender();};
    };
    if(item.soundShape) {
      const controls=node(panel,'div','sound-spacing');
      panel.insertBefore(controls,tabs);
      SoundShape.controls(item.soundShape,item.soundShape.mode,(label,key,value,min,max,unit)=>{
        slider(controls,label,item.soundShape[key]??value,min,max,v=>item.soundShape[key]=v,unit);
      });
    }
    const colorEditor=(card,source,toggle,write)=>{
      const paint={...source};
      let alternate=paint.color2||paint.alternate;
      const change=patch=>{
        if(!CanvasStrip.effectEditing) AppState.saveSnapshot();
        CanvasStrip.effectEditing=item;
        Object.assign(paint,patch);
        write(patch);
        CanvasStrip.markProjectChanged();CanvasStrip.requestRender();
      };
      const finish=()=>{
        CanvasStrip.effectEditing=false;
        this.remember(item);CanvasStrip.requestRender();
      };
      const body=node(card,'div','paint-body');
      const summary=card.querySelector('summary');
      let syncQuick=()=>{};
      if(summary) {
        const quick=node(summary,'span','text-color-controls');
        const setSolid=color=>{
          if(paint.color2) alternate=paint.color2;
          change({color,color2:undefined});
          draw();
        };
        const swatches=['#000000','#ffffff'].map((color,i)=>{
          const swatch=button(quick,'',e=>{
            e.preventDefault();
            setSolid(color);
            finish();
          },i?'Білий':'Чорний');
          swatch.style.background=color;
          swatch.style.color=i?'black':'white';
          return {swatch,color};
        });
        const custom=node(quick,'span','custom-color');
        const input=node(custom,'input','');
        input.type='color';
        input.setAttribute('aria-label','Вибрати інший колір');
        input.oninput=()=>setSolid(input.value);
        input.onchange=finish;
        syncQuick=()=>{
          input.value=paint.color;
          for(const {swatch,color} of swatches)
            swatch.setAttribute('aria-pressed',String(!paint.color2 && input.value===color));
        };
      }
      const draw=()=>{
        syncQuick();
        body.replaceChildren();
        const gradient=!!paint.color2;
        if(toggle) {
          const tabs=node(body,'div','sound-tabs');
          for(const [enabled,title] of [[false,'Один колір'],[true,'Градієнт']]) {
            button(tabs,title,()=>{
              if(enabled===gradient) return;
              if(!enabled) alternate=paint.color2;
              change({color2:enabled?(alternate||(paint.color==='#ff4081'?'#38dfeb':'#ff4081')):undefined});
              finish();draw();
            }).classList.toggle('chosen',enabled===gradient);
          }
        }
        const ramp=gradient?node(body,'div','paint-ramp'):null;
        const preview=()=>{
          if(!ramp) return;
          const stops=this.stops(paint.color,paint.color2,paint.mid).map(([v,c])=>c+' '+v*100+'%');
          ramp.style.background='linear-gradient(90deg,'+stops.join(',')+')';
          ramp.style.setProperty('--middle',(paint.mid??50)+'%');
        };
        preview();
        const colors=node(body,'div','paint-colors');
        const field=(key,title)=>{
          const group=node(colors,'div','paint-field');
          const picker=node(group,'input','');
          picker.type='color';picker.value=paint[key];picker.title=title;
          picker.setAttribute('aria-label',title);
          const hex=node(group,'input','');
          hex.type='text';hex.maxLength=7;hex.value=picker.value.toUpperCase();
          hex.setAttribute('aria-label',title+' HEX');
          picker.oninput=()=>{
            change({[key]:picker.value});syncQuick();hex.value=picker.value.toUpperCase();preview();
          };
          picker.onchange=finish;
          hex.onfocus=()=>hex.select();
          hex.onkeydown=e=>{if(e.key==='Enter') hex.blur();};
          hex.onchange=()=>{
            const value=hex.value.trim().replace(/^#/,'');
            if(/^[0-9a-f]{6}$/i.test(value)) {
              picker.value='#'+value;picker.oninput();finish();
            }
            hex.value=picker.value.toUpperCase();
          };
        };
        field('color',gradient?'Початковий колір':'Колір');
        if(!gradient) return;
        button(colors,'⇄',()=>{
          change({color:paint.color2,color2:paint.color,mid:100-(paint.mid??50)});
          finish();draw();
        },'Поміняти кольори місцями');
        field('color2','Кінцевий колір');
        slider(body,'Перехід',paint.mid??50,5,95,v=>{change({mid:v});preview();});
        slider(body,'Кут',paint.angle??90,-360,360,v=>change({angle:v}),'°');
      };
      draw();
    };
    const base=node(panel,'div','paint-base');
    for(const stroke of [false,true]) {
      const key=stroke?'stroke':'fill';
      const card=node(base,'details','paint-section');
      card.open=this.baseOpen===key;
      const summary=node(card,'summary','');
      const icon=node(summary,'span','paint-sample');
      node(summary,'span','',stroke?'Обведення':'Колір тексту');
      const info=node(summary,'span','paint-info');
      card.ontoggle=()=>{
        if(!card.isConnected) return;
        if(card.open) {
          this.baseOpen=key;
          for(const other of base.children) if(other!==card) other.open=false;
        } else if(this.baseOpen===key) this.baseOpen=null;
      };
      const paint=stroke?
        {color:st.strokeColor||'#ffffff',color2:st.strokeColor2,angle:st.strokeAngle,mid:st.strokeMid}:
        {color:st.fillColor||'#000000',alternate:st.gradColor2,color2:st.useGradient?(st.gradColor2||'#ff0055'):undefined,
          angle:st.gradientAngle,mid:st.fillMid};
      const sample=()=>{
        icon.style.background=paint.color2?'linear-gradient(90deg,'+paint.color+','+paint.color2+')':paint.color;
        info.textContent=stroke?(st.strokeWidth||0)+(st.strokeRelative?' %':' px'):
          paint.color2?'Градієнт':paint.color.toUpperCase();
      };
      sample();
      if(stroke) {
        const width=node(card,'div','paint-width');
        const redraw=()=>{
          width.replaceChildren();
          slider(width,'Товщина',st.strokeWidth||0,0,150,v=>{
            st.strokeWidth=v;
            if(item.type==='bubble') AppState.autoFitItemText(item);
            CanvasStrip.syncPaintInputs(st);sample();
          },st.strokeRelative?'%':' px');
          const relative=node(width,'label','', 'Відсоток від кегля');
          const box=node(relative,'input','');
          box.type='checkbox';box.checked=!!st.strokeRelative;
          box.onchange=()=>{
            AppState.saveSnapshot();st.strokeRelative=box.checked;
            if(item.type==='bubble') AppState.autoFitItemText(item);
            CanvasStrip.syncPaintInputs(st);sample();redraw();
            CanvasStrip.markProjectChanged();CanvasStrip.requestRender();
          };
        };
        redraw();
      }
      colorEditor(card,paint,true,patch=>{
        Object.assign(paint,patch);
        if(stroke) Object.assign(st,{strokeColor:paint.color,strokeColor2:paint.color2,
          strokeAngle:paint.angle,strokeMid:paint.mid});
        else Object.assign(st,{fillColor:paint.color,useGradient:!!paint.color2,
          gradColor2:paint.color2||st.gradColor2,gradientAngle:paint.angle,fillMid:paint.mid});
        CanvasStrip.syncPaintInputs(st);sample();
      });
    }

    stack.forEach((f,i)=>{
      const t=this.types[f.warp],active=i===this.index;
      const card=node(panel,'div','sound-layer'+(active?' current':''));
      const row=node(card,'div','sound-row');
      button(row,t.name,()=>{this.index=i;refresh();});
      const iconAction=(icon,action,title)=>{
        const control=button(row,'',action,title);
        control.className='layer-action';
        node(control,'i','').dataset.lucide=icon;
        return control;
      };
      // Keep the row under the pointer while comparing the effect on and off.
      const visibilityTitle=()=>f.off?'Увімкнути ефект':'Вимкнути ефект';
      const visibility=iconAction('eye',()=>{
        AppState.saveSnapshot();
        f.off=!f.off;
        this.assign(item,stack);
        visibility.classList.toggle('is-off',f.off);
        visibility.title=visibilityTitle();
        visibility.setAttribute('aria-label',visibility.title);
        CanvasStrip.requestRender();
        CanvasStrip.markProjectChanged();
      },visibilityTitle());
      visibility.classList.toggle('is-off',!!f.off);
      for(const d of [-1,1]) iconAction('chevron-down',()=>{
        const next=stack.slice();next.splice(i,1);next.splice(i+d,0,f);commit(next,i+d);
      },d<0?'Вище':'Нижче').disabled=!stack[i+d];
      iconAction('copy',()=>commit([...stack.slice(0,i+1),{...f},...stack.slice(i+1)],i+1),'Дублювати');
      iconAction('trash-2',()=>commit(stack.filter(v=>v!==f),i),'Видалити ефект');
      window.lucide?.createIcons({root:row});
      if(!active) return;
      const update=patch=>{Object.assign(f,patch);this.assign(item,stack);};
      slider(card,'Сила',f.bend,t.paint?0:-100,100,v=>update({bend:v}));
      if(t.color) {
        const old=f.warp==='gradient'&&!f.color2;
        const paint=old?{...f,color:item.style.fillColor||'#111111',color2:f.color}:f;
        colorEditor(card,paint,['outline','glow'].includes(f.warp),patch=>{
          if(old && !f.color2) update({color:paint.color,color2:paint.color2});
          update(patch);
        });
      } else if(!t.paint) button(card,f.axis==='y'?'↕ Вертикально':'↔ Горизонтально',()=>{
        commit(stack.map(v=>v===f?{...f,axis:f.axis==='y'?'x':'y'}:v),i);
      },'Змінити напрям');
    });
    if(stack.length) node(panel,'p','sound-hint','Зверху вниз · Потягніть ромб ↕ на рамці, щоб змінити силу вибраного ефекту.');
    const skew=node(panel,'details','');
    node(skew,'summary','','Нахил');
    for(const key of ['skew','skewY']) slider(skew,key==='skew'?'Нахил ↔':'Нахил ↕',item.effects?.[key]||0,-60,60,v=>(item.effects||={})[key]=v,'°');
    if(stack.length || item.effects?.skew || item.effects?.skewY || item.effects?.perspectiveX || item.effects?.perspectiveY) button(panel,'Очистити ефекти',()=>{
      AppState.saveSnapshot();
      const {top,bottom,left,right,contour}=item.effects||{};
      item.effects={top,bottom,left,right,contour};
      CanvasStrip.markProjectChanged();refresh();
    });
  }
};
