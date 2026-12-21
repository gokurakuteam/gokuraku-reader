(() => {
  const panel=document.createElement('div');
  panel.popover='auto';
  panel.className='editor-colors';
  panel.innerHTML=`<canvas width="244" height="144" aria-label="Насиченість і яскравість"></canvas>
    <input type="range" min="0" max="359" aria-label="Тон">
    <div><i></i><input aria-label="HEX" maxlength="7" spellcheck="false"><button type="button">Готово</button></div>
    <section></section>`;
  const canvas=panel.querySelector('canvas'), ctx=canvas.getContext('2d');
  const [hue,hex]=panel.querySelectorAll('input');
  let restore, field, sat, value, changed;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function paint() {
    ctx.fillStyle='hsl('+hue.value+' 100% 50%)';ctx.fillRect(0,0,244,144);
    for(const [x,y,color] of [[244,0,'255,255,255'],[0,144,'0,0,0']]) {
      const grad=ctx.createLinearGradient(0,0,x,y);
      grad.addColorStop(0,'rgba('+color+','+(x?1:0)+')');
      grad.addColorStop(1,'rgba('+color+','+(x?0:1)+')');
      ctx.fillStyle=grad;ctx.fillRect(0,0,244,144);
    }
    ctx.beginPath();ctx.arc(sat*244,(1-value)*144,5,0,Math.PI*2);
    ctx.strokeStyle='#111';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
    panel.querySelector('i').style.background=hex.value=field.value;
  }
  function apply(color) {
    if(field.value!==color) {
      field.value=color;changed=true;
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    paint();
  }
  function read(color) {
    const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
    value=Math.max(r,g,b);
    const d=value-Math.min(r,g,b);
    sat=value?d/value:0;
    if(d) hue.value=(360+60*(value===r?(g-b)/d:value===g?2+(b-r)/d:4+(r-g)/d))%360;
    apply(color);
  }
  function update() {
    const channel=n=>{
      const k=(n+Number(hue.value)/60)%6;
      return Math.round(255*value*(1-sat*clamp(Math.min(k,4-k)))).toString(16).padStart(2,'0');
    };
    apply('#'+[5,3,1].map(channel).join(''));
  }
  hue.oninput=update;
  hex.oninput=()=>{if(/^#?[a-f0-9]{6}$/i.test(hex.value)) read('#'+hex.value.slice(-6).toLowerCase());};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);canvas.onpointermove(e);};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    const r=canvas.getBoundingClientRect();
    sat=clamp((e.clientX-r.left)/r.width);value=clamp(1-(e.clientY-r.top)/r.height);update();
  };
  panel.querySelector('button').onclick=()=>panel.hidePopover();
  panel.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();panel.hidePopover();}};
  for(const color of ['#000000','#ffffff','#808080','#ef4444','#ff981f','#ffde59','#52bc88','#55aaff','#ac76ff','#ee72ad']) {
    const b=document.createElement('button');b.type='button';b.title=color;b.style.background=color;
    b.onclick=()=>read(color);panel.querySelector('section').append(b);
  }
  panel.onbeforetoggle=e=>{
    if(e.newState==='closed') {
      restore?.();
      restore=null;
    }
    if(e.newState==='closed' && changed) {changed=false;field.dispatchEvent(new Event('change',{bubbles:true}));}
  };
  document.addEventListener('pointerdown',e=>{
    if(!restore || e.button!==0 || !panel.matches(':popover-open')) return;
    const color=window.editorPicker.sample(e);
    if(!color) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    read(color);
    panel.hidePopover();
  },true);
  document.addEventListener('click',e=>{
    if(!e.target.matches('input[type=color]'))return;
    e.preventDefault();
    if(panel.matches(':popover-open')) panel.hidePopover();
    field=e.target;
    const anchor=field.getBoundingClientRect();
    const picker=window.editorPicker;
    if(picker && !field.closest('dialog')) {
      field=picker.target?.(field) || field;
      restore=picker.start();
    }
    (field.closest('[popover],dialog')||document.body).append(panel);
    read(field.value);panel.showPopover();
    const rect=anchor;
    panel.style.left=Math.max(4,Math.min(innerWidth-panel.offsetWidth-6,rect.left))+'px';
    panel.style.top=Math.max(4,Math.min(innerHeight-panel.offsetHeight-6,rect.bottom+6))+'px';
  },true);
})();
