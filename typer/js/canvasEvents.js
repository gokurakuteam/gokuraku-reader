Object.assign(window.CanvasStrip, {
  // --- ПЛАВАЮЧИЙ РЕДАКТОР ТЕКСТУ ЗА ПОДВІЙНИМ КЛІКОМ НА ПОЛОТНІ ---
  openInlineEditor(item) {
    if (!item || item.type === 'png') return;
    if(this.soundDraft?.item!==item) AppState.saveSnapshot();
    this.editingItem = item;
    this.inlineInitialValue = item.lines?.length ? item.lines.join('\n') : item.rawText || '';
    const g = this.getItemGlobalRect(item);
    const angle = (item.angle || 0) * Math.PI / 180;
    const offsetX = item.textOffsetX || 0;
    const offsetY = item.textOffsetY || 0;
    const scrCenter = this.worldToScreen(
      g.cx + offsetX * Math.cos(angle) - offsetY * Math.sin(angle),
      g.cy + offsetX * Math.sin(angle) + offsetY * Math.cos(angle)
    );
    const scale = AppState.camera.scale;
    const w = Math.max(40, item.w * scale);
    const h = Math.max(30, item.h * scale);
    const ed = this.inlineEditor;
    ed.hidden = false;
    ed.wrap = 'off';
    ed.style.width = `${w}px`;
    ed.style.height = `${h}px`;
    ed.style.left = `${scrCenter.x - w / 2}px`;
    ed.style.top = `${scrCenter.y - h / 2}px`;
    ed.style.transform = `rotate(${item.angle || 0}deg)`;
    ed.value = this.inlineInitialValue;
    this.inlinePreviousValue = ed.value;
    this.inlineFormats = undefined;
    ed.focus();
    ed.setSelectionRange(ed.value.length, ed.value.length);
    this.requestRender();
  },

  closeInlineEditor(cancel = false) {
    if (!this.editingItem) return;
    const changed = this.inlineEditor.value !== this.inlineInitialValue;
    if (changed && !cancel) Object.assign(this.editingItem, this.inlineTextChanges());
    if(this.soundDraft?.item===this.editingItem) {
      const item=this.editingItem;
      if(cancel || !item.rawText.trim()) {
        AppState.items=AppState.items.filter(v=>v!==item);
        AppState.selectedId=null;
      } else {
        SoundFX.remember(item);
      }
      this.soundDraft=null;
    }
    this.inlineMouseAnchor = null;
    this.editingItem = null;
    this.inlineEditor.hidden = true;
    if (changed) this.markProjectChanged();
    this.syncUIFromSelection();
    this.requestRender();
  },

  setInlineSelection(offset) {
    const anchor = this.inlineMouseAnchor;
    this.inlineEditor.setSelectionRange(Math.min(anchor, offset), Math.max(anchor, offset),
      offset < anchor ? 'backward' : 'forward');
    this.requestRender();
  },

  inlinePointerOffset(e) {
    const item = { ...this.editingItem, ...this.inlineTextChanges() };
    const rect = this.canvas.getBoundingClientRect();
    const point = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const local = this.worldToItemLocal(point.x, point.y, this.getItemGlobalRect(item), item.angle || 0);
    const x = local.x - (item.textOffsetX || 0);
    const y = local.y - (item.textOffsetY || 0);
    const lines = this.inlineEditor.value.split('\n');
    const ctx = this.ctx;
    if(item.soundShape) return SoundShape.pointer(ctx,item,x,y);
    const rows = TextEngine.placements(ctx, item, lines, item.style.fontSize || 42);
    const index = rows.reduce((best, row, i) => Math.abs(row.y - y) < Math.abs(rows[best].y - y) ? i : best, 0);
    const line = lines[index];
    const row = rows[index];
    const left = TextEngine.lineStart(ctx, item, row, item.style.fontSize || 42);
    const offsets = row.runs && TextEngine.lineOffsets(item.rawText, lines)[index];
    const start = lines.slice(0, index).reduce((offset, text) => offset + text.length + 1, 0);
    let column = 0;
    let previousX = left;
    for (const character of line) {
      const next = column + character.length;
      const nextX = left + TextEngine.lineAdvance(ctx, item, line.slice(0, next), item.style.fontSize || 42, offsets);
      if (x < (previousX + nextX) / 2) break;
      column = next;
      previousX = nextX;
    }
    return start + column;
  },

  linkAdjacentBubbles(item) {
    const page = AppState.getPageById(item.pageId);
    const siblings = AppState.items.filter(other => {
      if (other === item || other.type !== 'bubble') return false;
      const otherPage = AppState.getPageById(other.pageId);
      const dx = item.x + (page?.xOffset || 0) + item.w / 2 - other.x - (otherPage?.xOffset || 0) - other.w / 2;
      const dy = item.y + (page?.yOffset || 0) + item.h / 2 - other.y - (otherPage?.yOffset || 0) - other.h / 2;
      if (item.detected && other.detected && item.pageId === other.pageId) {
        return Math.hypot(dx, dy) < (Math.max(item.w, item.h) + Math.max(other.w, other.h)) * .6;
      }
      return Math.hypot(2 * dx / (item.w + other.w), 2 * dy / (item.h + other.h)) <= 1;
    });
    AppState.linkBubbles(item, siblings);
  },

  async detectBubbleAt(world) {
    const page = AppState.getPageAtPoint(world.x, world.y);
    if (!page) return;
    const request = this.latestDetection = {};
    let found;
    try { found = await this.analyze(page,world.x-(page.xOffset||0),world.y-page.yOffset); }
    catch(error) {return this.activity(error.message,true);}
    if (this.latestDetection!==request || !AppState.pages.includes(page)) return;
    if (found) {
      const existing = AppState.items.find(item => {
        if (!item.detected) return false;
        const anchor = AppState.getPageById(item.pageId);
        return Math.abs(item.x + (anchor.xOffset || 0) - found.x - (page.xOffset || 0)) <= 2 &&
          Math.abs(item.y + anchor.yOffset - found.y - page.yOffset) <= 2 &&
          Math.abs(item.w - found.w) <= 2 && Math.abs(item.h - found.h) <= 2;
      });
      if (existing) AppState.selectedId = existing.id;
      else {
        AppState.saveSnapshot();
        const item = Object.assign(this.createDefaultItem('bubble', page.id, found.x, found.y, found.w, found.h), found);
        AppState.items.push(item);
        AppState.selectedId = item.id;
        this.linkAdjacentBubbles(item);
        this.markProjectChanged?.();
      }
      this.setTool('pointer');
      this.syncUIFromSelection();
    }
    this.requestRender();
  },

  // --- ПОДІЇ ПОЛОТНА ---
  bindCanvasEvents() {
    this.bindBrushEvents();
    if (this.viewport) {
      const brushCursor = document.createElement('div');
      brushCursor.className = 'brush-cursor';
      brushCursor.hidden = true;
      this.viewport.appendChild(brushCursor);
      const updateBrushCursor = (e) => {
        if (!e.isPrimary || e.pointerType === 'touch') return;
        this.brushCursorPoint = { x: e.clientX, y: e.clientY };
        this.updateBrushCursor();
      };
      this.updateBrushCursor = () => {
        const point = this.brushCursorPoint;
        if (!point || (AppState.activeTool==='mask' && document.getElementById('mask-mode').value==='wand') || !['brush','mask'].includes(AppState.activeTool) || AppState.showingOriginal || this.spacePressed) {
          brushCursor.hidden = true;
          return;
        }
        const rect = this.viewport.getBoundingClientRect();
        const x = point.x - rect.left;
        const y = point.y - rect.top;
        const world = this.screenToWorld(x, y);
        const page = AppState.getPageAtPoint(world.x, world.y);
        const stroke = this.dragState?.mode === 'brush' ? this.dragState : null;
        brushCursor.hidden = x < 0 || y < 0 || x >= rect.width || y >= rect.height ||
          !page?.cleanImg?.naturalWidth || (stroke && stroke.page !== page);
        if (brushCursor.hidden) return;
        const size = (stroke?.size ?? this.getBrushSize()) * AppState.camera.scale;
        brushCursor.style.width = brushCursor.style.height = `${size}px`;
        brushCursor.style.left = `${point.x - rect.left}px`;
        brushCursor.style.top = `${point.y - rect.top}px`;
      };
      this.canvas.addEventListener('pointermove', updateBrushCursor);
      this.canvas.addEventListener('pointerleave', () => { this.brushCursorPoint = null; this.updateBrushCursor(); });
      document.getElementById('brush-size').addEventListener('input', () => this.updateBrushCursor());
    }

    this.canvas.addEventListener('dblclick', (e) => {
      if(SoundShape.enabled(AppState.getSelectedItem())) return;
      if (AppState.showingOriginal || ['brush','mask'].includes(AppState.activeTool) || e.altKey) return;
      const rect = this.canvas.getBoundingClientRect();
      const world = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = this.hitTest(world.x, world.y, false);
      if (hit?.item) {
        AppState.selectedId = hit.item.id;
        this.syncUIFromSelection();
        this.openInlineEditor(hit.item);
      } else if (['pointer', 'bubble'].includes(AppState.activeTool)) {
        this.detectBubbleAt(world);
      }
    });

    let textEdit;
    this.inlineEditor.addEventListener('beforeinput', e => { textEdit = TextEngine.editAnchor(this.inlineEditor, e); });
    this.inlineEditor.addEventListener('input', () => {
      if (!this.editingItem) return;
      const value = this.inlineEditor.value;
      if (this.inlinePreviousValue === this.inlineInitialValue) {
        const item = this.editingItem;
        this.inlineFormats = TextEngine.projectFormats(item, this.inlineInitialValue.split('\n'));
      }
      this.inlineFormats = TextEngine.editFormats(this.inlineFormats, this.inlinePreviousValue, value, textEdit);
      textEdit = null;
      this.inlinePreviousValue = value;
      this.requestRender();
      if(this.soundDraft && (!this.editingItem.soundShape || this.editingItem.soundShape.mode==='straight') && value) {
        const item=this.editingItem;
        SoundShape.fitText(item,value,this.soundDraft.fit);
        if(!this.soundDraft.fit) {
          const {w,h}=item;
          const ed=this.inlineEditor,scale=AppState.camera.scale;
          const {cx,cy}=this.getItemGlobalRect(item);
          const center=this.worldToScreen(cx,cy);
          Object.assign(ed.style,{width:w*scale+'px',height:h*scale+'px',
            left:center.x-w*scale/2+'px',top:center.y-h*scale/2+'px'});
        }
      }
      document.getElementById('prop-text').value = this.inlineEditor.value;
      this.markProjectChanged();
    });

    this.inlineEditor.addEventListener('mousedown', e => {
      if (!this.editingItem || e.button !== 0) return;
      e.preventDefault();
      const offset = this.inlinePointerOffset(e);
      const ed = this.inlineEditor;
      this.inlineMouseAnchor = e.shiftKey
        ? (ed.selectionDirection === 'backward' ? ed.selectionEnd : ed.selectionStart)
        : offset;
      ed.focus();
      this.setInlineSelection(offset);
    });

    for (const event of ['select', 'keyup', 'pointerup']) {
      this.inlineEditor.addEventListener(event, () => this.requestRender());
    }
    this.inlineEditor.addEventListener('keydown', (e) => {
      if (this.handleTextShortcut?.(e)) return;
      e.stopPropagation(); // Щоб хоткеї інструментів не спрацьовували під час набору
      if (e.key === 'Escape') {
        e.preventDefault();
        this.closeInlineEditor(true);
      }
    });

    // Commit before a panel action without replacing the button under the pointer.
    document.getElementById('sound-panel').addEventListener('mousedown',e=>{
      if(this.editingItem && this.inlineEditor.value.trim()) {
        this.keepSoundPanel=true;
        this.closeInlineEditor();
        this.keepSoundPanel=false;
      }
    });
    this.inlineEditor.addEventListener('blur', () => {
      this.closeInlineEditor();
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.dragState?.mode === 'brush') return;
      if (this.editingItem) this.closeInlineEditor();
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      // Wheel deltas may be reported in pixels, lines, or pages.
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;

      if (this.wheelMotion?.reset) {
        cancelAnimationFrame(this.wheelMotion.frame);
        this.wheelMotion = null;
      }
      const smooth = !window.gokuMotion.matches;
      if (smooth) {
        const motion = this.wheelMotion || (this.wheelMotion = { x: 0, y: 0, zoom: 0, frame: 0 });
        if (e.ctrlKey || e.metaKey) {
          motion.zoom += -dy * 0.002;
          motion.mx = mx;
          motion.my = my;
        } else {
          motion.x -= e.shiftKey && !dx ? dy : dx;
          motion.y -= e.shiftKey && !dx ? 0 : dy;
        }
        if (!motion.frame) {
          let lastTime = 0;
          const tick = (time) => {
            const fraction = 1 - Math.exp(-Math.min(lastTime ? time - lastTime : 16, 50) / 55);
            lastTime = time;
            const x = motion.x * fraction;
            const y = motion.y * fraction;
            const zoom = motion.zoom * fraction;
            motion.x -= x;
            motion.y -= y;
            motion.zoom -= zoom;
            const camera = AppState.camera;
            camera.x += x;
            camera.y += y;
            if (zoom) {
              const scale = Math.min(5, Math.max(0.1, camera.scale * Math.exp(zoom)));
              camera.x = motion.mx - (motion.mx - camera.x) * scale / camera.scale;
              camera.y = motion.my - (motion.my - camera.y) * scale / camera.scale;
              camera.scale = scale;
              document.getElementById('zoom-label').textContent = `${Math.round(scale * 100)}%`;
            }
            this.requestRender();
            if (Math.abs(motion.x) + Math.abs(motion.y) > 0.05 || Math.abs(motion.zoom) > 0.0001) {
              motion.frame = requestAnimationFrame(tick);
            } else {
              motion.x = motion.y = motion.zoom = motion.frame = 0;
            }
          };
          motion.frame = requestAnimationFrame(tick);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = Math.exp(-dy * 0.004);
        const newScale = Math.min(5, Math.max(0.1, AppState.camera.scale * zoomFactor));
        AppState.camera.x = mx - ((mx - AppState.camera.x) / AppState.camera.scale) * newScale;
        AppState.camera.y = my - ((my - AppState.camera.y) / AppState.camera.scale) * newScale;
        AppState.camera.scale = newScale;
        document.getElementById('zoom-label').textContent = `${Math.round(newScale * 100)}%`;
      } else {
        AppState.camera.x -= e.shiftKey && !dx ? dy : dx;
        AppState.camera.y -= e.shiftKey && !dx ? 0 : dy;
      }
      this.requestRender();
    }, { passive: false });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.dragState?.mode === 'brush') return;
      if (this.wheelMotion?.frame) {
        cancelAnimationFrame(this.wheelMotion.frame);
        this.wheelMotion = null;
      }
      this.hideContextMenu();
      if (this.editingItem) this.closeInlineEditor();
      if (e.button === 2) return;

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.screenToWorld(sx, sy);

      if (e.button === 1 || this.spacePressed || AppState.showingOriginal) {
        this.dragState = { mode: 'pan', startSX: sx, startSY: sy, camX: AppState.camera.x, camY: AppState.camera.y };
        return;
      }

      const tool = AppState.activeTool;

      if (tool === 'brush' || tool === 'mask') return;

      if (tool === 'eyedropper') {
        this.pickColorFromCanvas(sx, sy);
        return;
      }


      if (e.altKey && (tool === 'pointer' || tool === 'bubble')) {
        this.dragState = { mode: 'detect', startSX: sx, startSY: sy, clickWorld: world };
        return;
      }

      if (tool === 'bubble') {
        const page = AppState.getPageAtPoint(world.x, world.y);
        if (!page) return;
        this.dragState = { mode: 'draw', page, startWX: world.x, startWY: world.y, startSX: sx, startSY: sy };
        return;
      }

      if (tool === 'text') {
        const page=AppState.getPageAtPoint(world.x,world.y);
        if(page && (!SoundShape.target || SoundShape.target.pageId===page.id))
          this.dragState={mode:'sound',shape:SoundShape.mode,page,start:world,end:world,points:[world]};
        return;
      }

      const selected=AppState.getSelectedItem();
      if(SoundShape.enabled(selected)) {
        const part=SoundShape.hit(selected,world);
        SoundShape.selected=part?.index??-1;
        if(part) {
          AppState.saveSnapshot();
          this.dragState={mode:'letter',item:selected,...part,initial:selected.soundShape.edits?.[part.index]||{}};
        }
        this.requestRender();
        return;
      }
      // Режим 'pointer' (Вказівник)
      const hit = this.hitTest(world.x, world.y, false);
      if (hit) {
        AppState.selectedId = hit.item.id;
        this.syncUIFromSelection();
        AppState.saveSnapshot();
        const g = this.getItemGlobalRect(hit.item);

        if(hit.handle==='strength') {
          const stack=SoundFX.layers(hit.item);
          SoundFX.assign(hit.item,stack);
          const layer=stack[SoundFX.index];
          this.dragState={mode:'strength',item:hit.item,layer,startSY:sy,initial:layer.bend};
          this.effectEditing=hit.item;
        } else if (e.ctrlKey && hit.item.type !== 'png') {
          this.dragState = {mode:'skew', item:hit.item, startSX:sx, startSY:sy, initial:{...hit.item.effects}};
        } else if (hit.handle === 'rotate') {
          this.dragState = { mode: 'rotate', item: hit.item, cx: g.cx, cy: g.cy,
            initialAngle:hit.item.angle||0,startAngle:Math.atan2(world.y-g.cy,world.x-g.cx) };
        } else if (hit.handle === 'body') {
          this.dragState = {
            mode: 'move',
            item: hit.item,
            startWX: world.x,
            startWY: world.y,
            origX: hit.item.x,
            origY: hit.item.y
          };
        } else {
          this.dragState = {
            mode: 'resize',
            handle: hit.handle,
            item: hit.item,
            startWX: world.x,
            startWY: world.y,
            liveSize:hit.item.type==='text'||!!hit.item.soundShape,
            startSize:hit.item.style?.fontSize||42,
            origContour: hit.item.contour,
            origRect: { x: hit.item.x, y: hit.item.y, w: hit.item.w, h: hit.item.h }
          };
        }
      } else {
        AppState.selectedId = null;
        this.syncUIFromSelection();
        this.dragState = { mode: 'pan', startSX: sx, startSY: sy, camX: AppState.camera.x, camY: AppState.camera.y };
      }
      this.requestRender();
    });

    this.canvas.addEventListener('mousemove',e=>{
      if(this.dragState) return;
      const item=AppState.getSelectedItem();
      const p=this.screenToWorld(e.offsetX,e.offsetY);
      let cursor='';
      if(item && AppState.activeTool==='pointer' && !this.spacePressed) {
        const handle=SoundShape.enabled(item)?SoundShape.hit(item,p)?.action:this.hitTest(p.x,p.y)?.handle;
        if(handle==='rotate') cursor='url(rotate.svg) 13 13, grab';
        else if(handle==='move') cursor='move';
        else if(handle==='scale') cursor='nwse-resize';
        else if(handle && /^[nsew]{1,2}$/.test(handle)) cursor=handle+'-resize';
      }
      this.canvas.style.cursor=cursor;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.editingItem && this.inlineMouseAnchor != null) {
        this.setInlineSelection(this.inlinePointerOffset(e));
        return;
      }
      if (!this.dragState || this.dragState.mode === 'brush') return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.screenToWorld(sx, sy);
      const st = this.dragState;

      if(st.mode==='letter') {
        SoundShape.drag(st,world);
      } else if(st.mode==='sound') {
        st.end=world;
        const last=st.points.at(-1);
        if(Math.hypot(world.x-last.x,world.y-last.y)*AppState.camera.scale>=2) st.points.push(world);
        if(st.points.length>=1024) st.points=SoundShape.sample(st.points);
      } else if(st.mode==='strength') {
        const min=SoundFX.types[st.layer.warp].paint?0:-100;
        st.layer.bend=Math.max(min,Math.min(100,Math.round(st.initial+st.startSY-sy)));
        const range=document.querySelector('.sound-layer.current input[type=range]');
        if(range) {range.value=st.layer.bend;range.nextElementSibling.value=range.value+'%';}
      } else if (st.mode === 'skew') {
        const dx=sx-st.startSX,dy=sy-st.startSY;
        if(!st.axis && Math.hypot(dx,dy)<3) return;
        st.axis ||= Math.abs(dx)>=Math.abs(dy)?'skew':'skewY';
        const delta=st.axis==='skew'?dx:dy;
        const angle=(st.initial[st.axis]||0)+Math.round(delta/3);
        st.item.effects={...st.initial,[st.axis]:Math.max(-60,Math.min(60,angle))};
        this.syncEffects();
      } else if (st.mode === 'pan') {
        AppState.camera.x = st.camX + (sx - st.startSX);
        AppState.camera.y = st.camY + (sy - st.startSY);
      } else if (st.mode === 'draw') {
        if (!st.item) {
          if (Math.hypot(sx - st.startSX, sy - st.startSY) < 5) return;
          AppState.saveSnapshot();
          st.item = this.createDefaultItem('bubble', st.page.id, 0, 0, 24, 24);
          AppState.items.push(st.item);
          AppState.selectedId = st.item.id;
          this.syncUIFromSelection();
        }
        st.item.x = Math.min(st.startWX, world.x) - (st.page.xOffset || 0);
        st.item.y = Math.min(st.startWY, world.y) - st.page.yOffset;
        st.item.w = Math.max(24, Math.abs(world.x - st.startWX));
        st.item.h = Math.max(24, Math.abs(world.y - st.startWY));
      } else if (st.mode === 'move') {
        let nx = st.origX + (world.x - st.startWX);
        let ny = st.origY + (world.y - st.startWY);
        this.snapGuideX = null;

        if (AppState.centerSnap) {
          const itemCenterX = nx + st.item.w / 2;
          const page = AppState.getPageById(st.item.pageId);
          const snapTargets = [];
          if (page) snapTargets.push(page.width / 2);

          for (const other of AppState.items) {
            if (other.id !== st.item.id && other.pageId === st.item.pageId && other.type === 'bubble') {
              snapTargets.push(other.x + other.w / 2);
            }
          }

          for (const targetX of snapTargets) {
            if (Math.abs(itemCenterX - targetX) < 12) {
              nx = targetX - st.item.w / 2;
              this.snapGuideX = targetX + (page?.xOffset || 0);
              break;
            }
          }
        }
        st.item.x = nx;
        st.item.y = ny;
      } else if (st.mode === 'rotate') {
        const angleRad = Math.atan2(world.y - st.cy, world.x - st.cx);
        let deg = Math.round(st.initialAngle+(angleRad-st.startAngle)*180/Math.PI);
        deg=((deg+540)%360+360)%360-180;
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        st.item.angle = deg;
        document.getElementById('prop-angle').value = deg;
      } else if (st.mode === 'resize') {
        const angle=st.liveSize?(st.item.angle||0)*Math.PI/180:0;
        const c=Math.cos(angle),s=Math.sin(angle);
        const dx=(world.x-st.startWX)*c+(world.y-st.startWY)*s;
        const dy=(world.y-st.startWY)*c-(world.x-st.startWX)*s;
        const r = { ...st.origRect };
        if (st.handle.includes('e')) r.w = Math.max(20, r.w + dx);
        if (st.handle.includes('s')) r.h = Math.max(20, r.h + dy);
        if (st.handle.includes('w')) {
          const nw = Math.max(20, r.w - dx);
          r.x += r.w - nw;
          r.w = nw;
        }
        if (st.handle.includes('n')) {
          const nh = Math.max(20, r.h - dy);
          r.y += r.h - nh;
          r.h = nh;
        }
        if (e.shiftKey && st.handle.length === 2) {
          const { w, h, x, y } = st.origRect;
          const scaleX = r.w / w;
          const scaleY = r.h / h;
          const scale = Math.max(20 / w, 20 / h,
            Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY);
          r.w = w * scale;
          r.h = h * scale;
          if (st.handle.includes('w')) r.x = x + w - r.w;
          if (st.handle.includes('n')) r.y = y + h - r.h;
        }
        if(st.liveSize) {
          const mx=r.x-st.origRect.x+(r.w-st.origRect.w)/2;
          const my=r.y-st.origRect.y+(r.h-st.origRect.h)/2;
          r.x+=mx*(c-1)-my*s;
          r.y+=my*(c-1)+mx*s;
          const item=st.item;
          if(!item.soundShape && item.lines?.length===1) item.soundShape=SoundShape.straight(item);
          const ratio=item.soundShape?r.h/st.origRect.h:Math.min(r.w/st.origRect.w,r.h/st.origRect.h);
          item.style.fontSize=Math.max(.25,st.startSize*ratio);
          if(item.fixedFontSize) item.fixedFontSize=item.style.fontSize;
          this.effectEditing=item;
        }
        st.item.x = r.x;
        st.item.y = r.y;
        st.item.w = r.w;
        st.item.h = r.h;
        if (st.origContour) {
          const scaleX = r.w / st.origRect.w;
          st.item.contour = {
            step: st.origContour.step * r.h / st.origRect.h,
            rows: st.origContour.rows.map(([left, right]) => [left * scaleX, right * scaleX])
          };
        }
      }
      this.requestRender();
    });

    window.addEventListener('mouseup', (e) => {
      this.inlineMouseAnchor = null;
      const st = this.dragState;
      if (!st || st.mode === 'brush') return;
      if(st.mode==='strength') {
        this.effectEditing=false;
        SoundFX.remember(st.item);
        this.markProjectChanged();
      }
      if(st.mode==='sound') {
        const {page,start,end}=st;
        const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy);
        const dragged=length*AppState.camera.scale>5;
        const w=dragged?Math.max(28,length):180,h=dragged?Math.max(20,w*.4):70;
        const item=this.createDefaultItem('text',page.id,start.x+(dragged?dx/2:0)-(page.xOffset||0)-w/2,
          start.y+(dragged?dy/2:0)-page.yOffset-h/2,w,h);
        Object.assign(item,{manualTextLayout:true,padding:0,autoPadding:false,angle:dragged?Math.atan2(dy,dx)*180/Math.PI:0});
        if(st.shape!=='straight') {
          if(!SoundShape.fit(item,st)) {
            this.dragState=null;
            this.activity('Протягніть довшу лінію або обведіть форму',true);
            this.requestRender();
            return;
          }
          if(SoundShape.target) {
            AppState.saveSnapshot();
            const target=SoundShape.target;
            for(const k of ['x','y','w','h','angle','soundShape','textOffsetX','textOffsetY']) target[k]=item[k];
            target.style.fontSize=item.style.fontSize;
            SoundShape.applyDraft(target);
            this.dragState=null;
            this.setTool('pointer');
            this.syncUIFromSelection();this.markProjectChanged();this.requestRender();
            return;
          }
        }
        AppState.saveSnapshot(!!SoundShape.draft?.source);
        const preset=SoundFX.pending || SoundFX.presets()[0];
        SoundFX.apply(item,preset);
        SoundShape.applyDraft(item);
        if(dragged && (!item.soundShape || item.soundShape.mode==='straight')) item.style.fontSize=h*.7;
        AppState.items.push(item);
        const placed=SoundShape.placeText(item,dragged);
        if(!placed) this.soundDraft={item,fit:dragged};
        AppState.selectedId=item.id;
        this.setTool('pointer');
        this.syncUIFromSelection();
        this.markProjectChanged();
        if(!placed) this.openInlineEditor(item);
      }
      if (st.mode === 'detect') {
        const rect = this.canvas.getBoundingClientRect();
        const moved = Math.hypot(e.clientX - rect.left - st.startSX, e.clientY - rect.top - st.startSY);
        const world = st.clickWorld;
        if (moved < 5) this.detectBubbleAt(world);
      }
      if (st.mode === 'draw' && st.item) {
        this.linkAdjacentBubbles(st.item);
        this.setTool('pointer');
        this.syncUIFromSelection();
      }
      if(st.mode==='letter') this.markProjectChanged();
      if(st.mode==='resize' && st.liveSize) this.effectEditing=false;
      if (st?.mode === 'resize' && (st.item.w !== st.origRect.w || st.item.h !== st.origRect.h)) {
        if (!st.liveSize && st.item.manualTextLayout && !st.item.fixedFontSize) {
          const scale = Math.min(st.item.w / st.origRect.w, st.item.h / st.origRect.h);
          st.item.style.fontSize = Math.max(0.25, (st.item.style.fontSize || 42) * scale);
        }
        if(!st.liveSize) AppState.autoFitItemText(st.item);
        this.syncUIFromSelection();
      }
      if (['move', 'rotate', 'resize','skew'].includes(st.mode) || (st.mode === 'draw' && st.item)) {
        this.markProjectChanged?.();
      }

      this.dragState = null;
      this.snapGuideX = null;
      this.requestRender();
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const world = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = this.hitTest(world.x, world.y, false);
      if (hit?.item) {
        AppState.selectedId = hit.item.id;
        this.syncUIFromSelection();
        this.requestRender();
        this.showContextMenu(e.clientX, e.clientY);
      }
    });
  },


});
