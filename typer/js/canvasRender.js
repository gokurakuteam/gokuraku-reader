Object.assign(window.CanvasStrip, {
  screenToWorld(sx, sy) {
    const cam = AppState.camera;
    return {
      x: (sx - cam.x) / cam.scale,
      y: (sy - cam.y) / cam.scale
    };
  },

  worldToScreen(wx, wy) {
    const cam = AppState.camera;
    return {
      x: wx * cam.scale + cam.x,
      y: wy * cam.scale + cam.y
    };
  },

  getItemGlobalRect(item) {
    const page = AppState.getPageById(item.pageId);
    const yOff = page?.yOffset || 0;
    const x = item.x + (page?.xOffset || 0);
    return {
      x,
      y: item.y + yOff,
      w: item.w,
      h: item.h,
      cx: x + item.w / 2,
      cy: item.y + yOff + item.h / 2
    };
  },

  invalidateScanLayer() {
    this.scanLayerView = null;
  },

  renderScanLayer(vw, vh, cam, viewTop, viewBottom) {
    const view = this.scanLayerView;
    const original = AppState.showingOriginal;
    if (view && view.x === cam.x && view.y === cam.y && view.scale === cam.scale &&
        view.original === original) return;

    this.updatePageImages(viewTop, viewBottom);
    this.scanLayerView = { x: cam.x, y: cam.y, scale: cam.scale, original };
    const theme = getComputedStyle(this.scanCanvas);
    const badgeFill = theme.getPropertyValue('--panel').trim();
    const badgeBorder = theme.getPropertyValue('--outline').trim();
    const badgeText = theme.getPropertyValue('--ink').trim();
    const ctx = this.scanCtx;
    ctx.clearRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.scale(cam.scale, cam.scale);

    // 1. Малюємо сторінки та бічні плашки ЗА МЕЖАМИ сторінки біля її початку
    for (let i = 0; i < AppState.pages.length; i++) {
      const p = AppState.pages[i];
      if (p.yOffset + p.height < viewTop || p.yOffset > viewBottom) continue;

      const x = p.xOffset || 0;
      const imgToDraw = (AppState.showingOriginal && p.origImg?.complete && p.origImg.naturalWidth) ? p.origImg : p.cleanImg;
      if (imgToDraw?.complete && imgToDraw.naturalWidth) {
        ctx.drawImage(imgToDraw, x, p.yOffset, p.width, p.height);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, p.yOffset, p.width, p.height);
      }

      // Межа між сторінками
      ctx.strokeStyle = 'rgba(180, 197, 255, 0.35)';
      ctx.lineWidth = 1.2 / cam.scale;
      ctx.beginPath();
      ctx.moveTo(x, p.yOffset);
      ctx.lineTo(x + p.width, p.yOffset);
      ctx.stroke();

      // ПЛАШКА НАЗВИ СТОРІНКИ ЗЛІВА ЗА МЕЖАМИ СКАНУ (біля самого початку сторінки)
      ctx.save();
      const badgeFont = Math.round(12 / cam.scale);
      ctx.font = `600 ${badgeFont}px "Plus Jakarta Sans", sans-serif`;
      const labelText = `#${i + 1} · ${p.name}`;
      const textW = ctx.measureText(labelText).width;
      const padX = 10 / cam.scale;
      const badgeH = 26 / cam.scale;
      const badgeX = x - 14 / cam.scale - textW - padX * 2;
      const badgeY = p.yOffset + 6 / cam.scale;

      ctx.fillStyle = badgeFill;
      ctx.strokeStyle = badgeBorder;
      ctx.lineWidth = 1 / cam.scale;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, textW + padX * 2, badgeH, 8 / cam.scale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = badgeText;
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, badgeX + padX, badgeY + badgeH / 2);
      ctx.restore();
    }

    ctx.restore();
  },

  render() {
    const ctx = this.ctx;
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    const cam = AppState.camera;
    const viewTop = -cam.y / cam.scale - 600;
    const viewBottom = (vh - cam.y) / cam.scale + 600;
    this.renderScanLayer(vw, vh, cam, viewTop, viewBottom);

    ctx.clearRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.scale(cam.scale, cam.scale);

    let brushPreview = !AppState.showingOriginal && this.dragState?.mode === 'brush'
      ? this.dragState : null;
    // 2. Малюємо об'єкти
    for (const item of AppState.showingOriginal ? [] : AppState.items) {
      if (brushPreview && !item.brushStroke) {
        this.drawBrushPreview(ctx, brushPreview);
        brushPreview = null;
      }
      const g = this.getItemGlobalRect(item);
      const bleed = item.effects ? 1.4*item.w + 4*item.h : 0;
      if (g.y + g.h + bleed < viewTop || g.y - bleed > viewBottom) continue;

      ctx.save();
      ctx.translate(g.cx, g.cy);
      ctx.rotate(((item.angle || 0) * Math.PI) / 180);

      const isSelected = item.id === AppState.selectedId;

      if (item.type === 'png' && item.pngImg) {
        ctx.drawImage(item.pngImg, -item.w / 2, -item.h / 2, item.w, item.h);
      }

      if (item.type === 'bubble' && (!item.lines?.length || isSelected)) {
        ctx.strokeStyle = isSelected ? '#b4c5ff' : 'rgba(52, 211, 153, 0.75)';
        ctx.fillStyle = isSelected ? 'rgba(180, 197, 255, 0.1)' : 'rgba(52, 211, 153, 0.1)';
        ctx.lineWidth = 2 / cam.scale;
        ctx.beginPath();
        if (item.contour) {
          const {rows,step}=item.contour;
          rows.forEach((r,i)=>{const x=r[0]-item.w/2,y=i*step-item.h/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
          for(let i=rows.length-1;i>=0;i--)ctx.lineTo(rows[i][1]-item.w/2,i*step-item.h/2);
          ctx.closePath();
        } else ctx.ellipse(0, 0, Math.max(5, item.w / 2), Math.max(5, item.h / 2), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const editing = this.editingItem === item;
      const textItem = editing ? { ...item, ...this.inlineTextChanges() } : item;
      const letters=isSelected && !editing && SoundShape.enabled(item);
      if(letters) {
        this.paintText(ctx,item);
        SoundShape.handles(ctx,item,cam.scale);
      } else if (textItem.lines?.length) this.renderStyledText(ctx, textItem, editing);
      if (editing) this.renderInlineSelection(ctx, textItem, cam.scale);

      if (isSelected && !letters && this.editingItem?.id !== item.id) {
        this.renderSelectionHandles(ctx, item.w, item.h, cam.scale);
        const layer=SoundFX.active(item);
        if(layer && !layer.off) {
          ctx.save();
          ctx.translate(item.w/2,-item.h/2-26/cam.scale);
          ctx.rotate(Math.PI/4);
          ctx.fillStyle='#ffcb62';
          const r=6/cam.scale;
          ctx.fillRect(-r,-r,2*r,2*r); ctx.strokeRect(-r,-r,2*r,2*r);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    if(this.dragState?.mode==='sound') {
      const {start,end}=this.dragState;
      ctx.strokeStyle='#8055e6';ctx.lineWidth=3/cam.scale;
      ctx.beginPath();ctx.moveTo(start.x,start.y);
      if(this.dragState.shape==='straight') ctx.lineTo(end.x,end.y);
      else for(const p of this.dragState.points) ctx.lineTo(p.x,p.y);
      if(this.dragState.shape==='fill') {
        ctx.closePath();ctx.fillStyle='#8055e62a';ctx.fill();
      }
      ctx.stroke();
    }
    if (brushPreview) this.drawBrushPreview(ctx, brushPreview);

    // 3. Лінія магнітного снапу по центру
    if (!AppState.showingOriginal && this.snapGuideX !== null) {
      ctx.strokeStyle = '#b4c5ff';
      ctx.lineWidth = 1.5 / cam.scale;
      ctx.setLineDash([6 / cam.scale, 4 / cam.scale]);
      ctx.beginPath();
      ctx.moveTo(this.snapGuideX, viewTop);
      ctx.lineTo(this.snapGuideX, viewBottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  },

  paintText(ctx, item) {
    if(item.soundShape) return SoundShape.paint(ctx,item);
    const st = item.style || {};
    const fontSize = st.fontSize || 42;
    const lh = fontSize * Math.max(1.1, st.lineHeight || 1.2);
    ctx.font = TextEngine.font(item, fontSize);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const lines = item.lines;
    const cache = this.textPlacementCache ||= new WeakMap();
    const key = [fontSize, lh, st.fontFamily, st.bold, st.italic, st.uppercase, st.textAlign,
      st.strokeWidth, st.strokeRelative, st.glowBlur, item.w, item.h, item.effectivePadding].join('|');
    let layout = cache.get(item);
    if (layout?.key !== key || layout.lines !== lines || layout.formats !== item.textFormats || layout.contour !== item.contour) {
      layout = { key, lines, formats: item.textFormats, contour: item.contour, rows: TextEngine.placements(ctx, item, lines, fontSize) };
      cache.set(item, layout);
    }
    const placements = layout.rows;
    const totalH = lines.length * lh;
    const offsetX = item.textOffsetX || 0;

    if (st.glowBlur > 0) {
      ctx.shadowColor = st.glowColor || '#00e5ff';
      ctx.shadowBlur = st.glowBlur;
    } else {
      ctx.shadowBlur = 0;
    }

    const width=Math.max(...placements.map(p=>p.width));
    ctx.fillStyle=st.useGradient ? SoundFX.gradient(ctx,width,totalH,st.fillColor||'#000000',
      st.gradColor2||'#ff0055',st.gradientAngle,st.fillMid) : st.fillColor||'#000000';
    ctx.strokeStyle=st.strokeColor2 ? SoundFX.gradient(ctx,width,totalH,st.strokeColor||'#ffffff',
      st.strokeColor2,st.strokeAngle,st.strokeMid) : st.strokeColor||'#ffffff';

    for (let i = 0; i < lines.length; i++) {
      const line = placements[i].text;
      const y = placements[i].y + (item.textOffsetY || 0);
      const lineX = offsetX + placements[i].x;

      const runs = placements[i].runs;
      ctx.textAlign = runs ? 'left' : 'center';
      const segments = runs || [{ text: line, x: 0, font: TextEngine.font(item, fontSize),
        underline: st.underline, strike: st.strike }];
      if (st.strokeWidth > 0) {
        ctx.lineWidth = st.strokeRelative ? st.strokeWidth * fontSize / 100 : st.strokeWidth;
        for (const run of segments) {
          ctx.font = run.font;
          ctx.strokeText(run.text, lineX + run.x, y);
        }
      }
      for (const run of segments) {
        ctx.font = run.font;
        ctx.fillText(run.text, lineX + run.x, y);
        if (!run.underline && !run.strike) continue;
        const width = run.width ?? ctx.measureText(line).width;
        const left = runs ? lineX + run.x : lineX - width / 2;
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(2, fontSize * 0.07);
        ctx.beginPath();
        for (const offset of [run.underline ? fontSize * .42 : null, run.strike ? 0 : null]) {
          if (offset === null) continue;
          ctx.moveTo(left, y + offset);
          ctx.lineTo(left + width, y + offset);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.shadowBlur = 0;
  },

  renderInlineSelection(ctx, item, scale) {
    const ed = this.inlineEditor;
    if(item.soundShape && ed.value) return SoundShape.selection(ctx,item,scale,ed);
    const lines = ed.value.split('\n');
    const size = item.style.fontSize || 42;
    const rows = TextEngine.placements(ctx, item, lines, size);
    const positions = rows[0]?.runs && TextEngine.lineOffsets(item.rawText, lines);
    const start = ed.selectionStart;
    const end = ed.selectionEnd;
    let offset = 0;
    ctx.save();
    ctx.translate(item.textOffsetX || 0, item.textOffsetY || 0);
    for (const [index, row] of rows.entries()) {
      const line = lines[index];
      const last = offset + line.length;
      if (start <= last && end >= offset) {
        const left = TextEngine.lineStart(ctx, item, row, size);
        const advance = position => TextEngine.lineAdvance(ctx, item, line.slice(0, Math.max(0, position - offset)), size, positions?.[index]);
        const x = left + advance(start);
        const top = row.y - size * .6;
        if (start === end) {
          ctx.fillStyle = '#86a5ff';
          ctx.fillRect(x, top, 1.5 / scale, size * 1.2);
        } else {
          ctx.fillStyle = 'rgba(100, 144, 255, .32)';
          ctx.fillRect(x, top, Math.max(0, left + advance(end) - x) + (end > last ? size * .25 : 0), size * 1.2);
        }
      }
      offset = last + 1;
    }
    ctx.restore();
  },

  renderSelectionHandles(ctx, w, h, scale) {
    const hw = w / 2;
    const hh = h / 2;
    ctx.strokeStyle = '#b4c5ff';
    ctx.lineWidth = 1.6 / scale;
    ctx.strokeRect(-hw, -hh, w, h);

    const rotDist = 26 / scale;
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(0, -hh - rotDist);
    ctx.stroke();

    ctx.fillStyle = '#e2b7ff';
    ctx.beginPath();
    ctx.arc(0, -hh - rotDist, 6.5 / scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const s = 8 / scale;
    const pts = [
      [-hw, -hh], [0, -hh], [hw, -hh],
      [-hw, 0],             [hw, 0],
      [-hw, hh],  [0, hh],  [hw, hh]
    ];
    ctx.fillStyle = '#151821';
    for (const [px, py] of pts) {
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
      ctx.strokeRect(px - s / 2, py - s / 2, s, s);
    }
  },

  hitTest(wx, wy, ignoreExistingText = false) {
    const scale = AppState.camera.scale;
    const sel = AppState.getSelectedItem();

    if (sel && !ignoreExistingText) {
      const g = this.getItemGlobalRect(sel);
      const local = this.worldToItemLocal(wx, wy, g, sel.angle || 0);
      const hw = sel.w / 2;
      const hh = sel.h / 2;
      const rotDist = 26 / scale;
      const tol = 10 / scale;

      if (Math.hypot(local.x, local.y - (-hh - rotDist)) <= tol) {
        return { item: sel, handle: 'rotate' };
      }

      const layer=SoundFX.active(sel);
      if(layer && !layer.off && Math.hypot(local.x-hw,local.y+hh+rotDist)<=tol)
        return {item:sel,handle:'strength'};
      const handles = [
        ['nw', -hw, -hh], ['n', 0, -hh], ['ne', hw, -hh],
        ['w', -hw, 0],                   ['e', hw, 0],
        ['sw', -hw, hh],  ['s', 0, hh],  ['se', hw, hh]
      ];
      for (const [name, hx, hy] of handles) {
        if (Math.abs(local.x - hx) <= tol && Math.abs(local.y - hy) <= tol) {
          return { item: sel, handle: name };
        }
      }
      const outside=Math.max(Math.abs(local.x)-hw,Math.abs(local.y)-hh);
      if((sel.type==='text'||sel.soundShape) && outside>0 && outside<19/scale)
        return {item:sel,handle:'rotate'};
    }

    for (let i = AppState.items.length - 1; i >= 0; i--) {
      const it = AppState.items[i];
      if (it.brushStroke || (ignoreExistingText && it.type === 'text')) continue;

      const g = this.getItemGlobalRect(it);
      const local = this.worldToItemLocal(wx, wy, g, it.angle || 0);
      if (Math.abs(local.x) <= it.w / 2 && Math.abs(local.y) <= it.h / 2) {
        return { item: it, handle: 'body' };
      }
    }
    return null;
  },

  worldToItemLocal(wx, wy, gRect, angleDeg) {
    const dx = wx - gRect.cx;
    const dy = wy - gRect.cy;
    const rad = (-angleDeg * Math.PI) / 180;
    return {
      x: dx * Math.cos(rad) - dy * Math.sin(rad),
      y: dx * Math.sin(rad) + dy * Math.cos(rad)
    };
  },


});

new MutationObserver(() => {
  const editor = window.CanvasStrip;
  if (!editor.scanCtx) return;
  editor.invalidateScanLayer();
  editor.requestRender();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
