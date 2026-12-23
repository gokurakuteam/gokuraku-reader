// A named sound style can share its font with other styles. Keep their options distinct.
Object.assign(SoundShape,{
  soundPresets() {
    return AppState.presets.filter(p=>(p.autoTypes||[p.autoType]).includes('sound'));
  },
  fontMenu(select,family,preset,onSelect) {
    select.replaceChildren();
    const sounds=this.soundPresets();
    const choices=[];
    function group(name,list) {
      if(!list.length) return;
      const section=document.createElement('optgroup');
      section.label=name;
      for(const entry of list) {
        const font=typeof entry==='string'?entry:entry.font||'Arial';
        const style=typeof entry==='string'?null:entry;
        const opt=new Option(style?style.name+' · '+font:font,String(choices.length));
        opt.style.fontFamily='"'+font+'"';
        section.append(opt);
        choices.push({font,style});
      }
      select.append(section);
    }
    group('Стилі для звуків',sounds);
    group('Усі шрифти',[...new Set([family,...AppState.fonts].filter(Boolean))]);
    select.selectedIndex=choices.findIndex(c=>preset?c.style===preset:!c.style && c.font===family);
    select.onchange=()=>{
      const {font,style}=choices[select.selectedIndex];
      this.preferred=style;
      onSelect(font,style);
    };
  },
  presetStyle(p) {
    return {fontFamily:p.font||'Arial',fillColor:p.fill||'#000000',bold:!!p.bold,italic:!!p.italic,
      underline:!!p.underline,strike:!!p.strike,uppercase:p.uppercase??AppState.capsLockOnInsert,
      useGradient:!!p.useGrad,gradColor2:p.grad2||'#ffffff',gradientAngle:p.gradientAngle??90,
      strokeWidth:p.strokeWidth||0,strokeRelative:!!p.strokeRelative,strokeColor:p.strokeColor||'#ffffff',
      textBlur:p.textBlur||0,glowBlur:p.glowBlur||0,glowColor:p.glowColor||'#00e5ff'};
  },
  motionKeys:['variation','chaos','seed','spacing','lift','turn','stretch','rows','repeat'],
  motion(shape) {
    if(!shape) return {};
    const settings=Object.fromEntries(this.motionKeys.filter(k=>shape[k]!==undefined).map(k=>[k,shape[k]]));
    if(shape.mode && shape.mode!=='fill') {delete settings.rows;delete settings.repeat;}
    return settings;
  },
  shuffle(shape,chaos) {
    shape.seed=1+Math.floor(Math.random()*4294967294);
    if(!!shape.chaos!==chaos || !shape.variation) shape.variation=chaos?78:35;
    shape.chaos=chaos;
  },
  controls(shape,mode,slider) {
    if(mode==='fill' && shape.repeat!==false) slider('Ряди','rows',8,1,40,'');
    slider('Розкид','variation',mode==='fill'?26:0,0,100,'%');
    slider('Проміжки','spacing',mode==='straight'?0:mode==='curve'?10:4,-20,45,'%');
    if(shape.chaos) {
      slider('Зсув','lift',65,0,100,'%');
      slider('Поворот','turn',28,0,60,'°');
      slider('Розмір','stretch',55,0,100,'%');
    }
  },
  resolveDraftStyle(draft) {
    const sounds=this.soundPresets();
    if(draft.preset && !sounds.includes(draft.preset)) {
      draft.preset=null;
      draft.fontChosen=false;
    }
    if(this.target || SoundFX.pending || draft.fontChosen) return;
    draft.preset=sounds[0] || null;
    draft.font=draft.preset ? draft.preset.font || 'Arial' : AppState.currentFont;
  },
  configureBar() {
    const bar=document.getElementById('sound-bar');
    const target=this.target;
    const draft=this.draft ||= {
      motion:this.motion(target?.soundShape||SoundFX.pending?.motion),
      font:target?.style.fontFamily||SoundFX.pending?.style.fontFamily||AppState.currentFont
    };
    this.syncText();
    const select=bar.querySelector('select');
    this.resolveDraftStyle(draft);
    this.fontMenu(select,draft.font,draft.preset,(font,preset)=>{
      draft.font=font;draft.preset=preset;draft.fontChosen=true;
      this.previewMotion();
    });
    const shape=draft.motion;
    const highlight=()=>{
      const amount=shape.variation??(this.mode==='fill'?26:0);
      const active=amount?(shape.chaos?'chaos':'gentle'):'none';
      for(const b of bar.querySelectorAll('[data-motion]'))
        b.setAttribute('aria-pressed',String(b.dataset.motion===active));
    };
    highlight();
    for(const b of bar.querySelectorAll('[data-motion]')) {
      const mode=b.dataset.motion;
      b.onclick=()=>{
        if(mode==='none') Object.assign(shape,{variation:0,chaos:false});
        else this.shuffle(shape,mode==='chaos');
        this.configureBar();
      };
    }
    const fields=bar.querySelector('.sound-fields');
    fields.replaceChildren();
    this.controls(shape,this.mode,(title,key,value,min,max,unit)=>{
      const label=document.createElement('label');
      label.textContent=title;
      const input=document.createElement('input');
      input.type='range';input.min=min;input.max=max;input.value=shape[key]??value;
      const output=document.createElement('output');
      output.value=input.value+unit;
      input.oninput=()=>{
        shape[key]=+input.value;
        output.value=input.value+unit;
        highlight();this.previewMotion();
      };
      label.append(input,output);fields.append(label);
    });
    this.previewMotion();
  },
  applyDraft(item) {
    const draft=this.draft;
    if(!draft) return;
    if(draft.preset) Object.assign(item.style,this.presetStyle(draft.preset));
    if(draft.fontChosen) item.style.fontFamily=draft.font;
    if(Object.keys(draft.motion).length) {
      const shape=item.soundShape ||= this.straight();
      Object.assign(shape,draft.motion);
      if(shape.mode!=='fill') {delete shape.rows;delete shape.repeat;}
    }
  },
  previewMotion() {
    const canvas=document.querySelector('#sound-bar canvas');
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const item={w:212,h:84,lines:['ГРЮК!'],style:{fontFamily:this.draft.font,bold:true,...SoundFX.pending?.style,fontSize:58},
      soundShape:this.straight()};
    const sample=this.draft.text?.trim();
    if(sample) {
      item.lines=[sample];
      item.style.fontSize=Math.min(58,310/Math.max(1,Array.from(sample).length));
    }
    this.applyDraft(item);
    if(this.mode==='fill' && this.draft.motion.variation===undefined) item.soundShape.variation=26;
    if(this.draft.motion.spacing===undefined) item.soundShape.spacing=this.mode==='curve'?10:this.mode==='fill'?4:0;
    ctx.save();ctx.translate(canvas.width/2,canvas.height/2);
    ctx.fillStyle='#14131a';
    const color=item.style.fillColor||'#14131a';
    canvas.style.background=parseInt(color.slice(1,3),16)>190?'#302e38':'#efedf3';
    this.paint(ctx,item);
    ctx.restore();
  }
});

// A translation row is consumed only when its new item is committed. Linking
// by identity keeps identical sounds distinct across undo and project reloads.
Object.assign(SoundShape,{
  chooseText(entry) {
    if(!this.draft) return;
    this.draft.selected=AppState.translations[AppState.activeTransIndex];
    this.draft.source=entry;
    this.draft.text=entry?.text||'';
    this.draft.custom=false;
    this.syncText();
    this.previewMotion();
  },
  syncText() {
    const draft=this.draft;
    const field=document.getElementById('sound-text');
    field.parentElement.hidden=!!this.target;
    if(!draft || this.target) return;
    const button=document.getElementById('sound-auto');
    const active=AppState.translations[AppState.activeTransIndex];
    const auto=this.autoText??true;
    const selected=active && AppState.isInsertableTranslation(active) && active.text.trim()?active:null;
    if(!draft.custom && (draft.selected!==selected || !draft.source)) {
      draft.source=auto?selected:null;
    }
    draft.selected=selected;
    if(!draft.custom) draft.text=draft.source?.text||'';
    field.value=draft.text||'';
    field.placeholder=auto?'Виберіть рядок праворуч або введіть текст':'Введіть звук або напишіть на полотні';
    field.title=draft.source?'З перекладу · Сторінка '+(draft.source.page||1):'Текст звуку';
    button.setAttribute('aria-pressed',String(auto));
    button.onclick=()=>{
      this.autoText=!auto;
      this.chooseText(this.autoText?selected:null);
    };
    field.oninput=()=>{
      draft.custom=true;
      draft.text=field.value;
      draft.source=null;
      this.previewMotion();
    };
    field.onkeydown=e=>{
      if(e.key==='Enter') {e.preventDefault();field.blur();}
    };
  },
  placeText(item,fit) {
    const text=this.draft?.text?.trim();
    if(!text) return null;
    item.rawText=text;
    item.lines=text.split('\n');
    this.fitText(item,text,fit);
    const entry=this.draft.source;
    if(entry) {
      item.soundSource=entry.soundKey ||= AppState.uid();
      // Follow the placed row, even when the dialogue cursor is elsewhere.
      const index=AppState.translations.indexOf(entry);
      const following=AppState.findNextInsertableIndex(index);
      if(AppState.activeTransIndex===index) AppState.activeTransIndex=following;
      CanvasStrip.updateTranslationSelection();
    }
    SoundFX.remember(item);
    return true;
  },
  fitText(item,text,fit) {
    if(item.soundShape && item.soundShape.mode!=='straight') return;
    const ctx=CanvasStrip.ctx;
    ctx.save();
    ctx.font=TextEngine.font(item,100);
    const lines=(item.style.uppercase?text.toUpperCase():text).split('\n');
    const width=Math.max(1,...lines.map(line=>ctx.measureText(line).width));
    ctx.restore();
    if(fit) item.style.fontSize=Math.min(item.w*96/width,item.h*.9/lines.length);
    else {
      const w=Math.max(40,width*item.style.fontSize/96);
      const h=Math.max(24,item.style.fontSize*lines.length*(item.style.lineHeight||1.2));
      item.x+=(item.w-w)/2;item.y+=(item.h-h)/2;
      item.w=w;item.h=h;
    }
  }
});
