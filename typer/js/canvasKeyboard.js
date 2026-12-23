Object.assign(window.CanvasStrip, {
  bindScrubbableNumbers() {
    document.querySelectorAll('[data-scrub]').forEach(lbl => {
      lbl.addEventListener('mousedown', (e) => {
        const target = document.getElementById(lbl.dataset.scrub);
        if (!target) return;
        const step = Number(lbl.dataset.step) || 1;
        if (target.disabled) return;
        if (target.id === 'prop-fontsize' && AppState.getSelectedItem()) AppState.saveSnapshot();
        const startX = e.clientX;
        const startVal = Number(target.value) || 0;

        const onMove = (me) => {
          const delta = Math.round((me.clientX - startX) / 3) * step;
          const val = Number((startVal + delta).toFixed(2));
          const value = Math.min(Number(target.max || Infinity), Math.max(Number(target.min || -999), val));
          if (Number(target.value) === value) return;
          target.value = value;
          target.dispatchEvent(new Event('input'));
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    });
  },

  showContextMenu(x, y) {
    const menu = document.getElementById('context-menu');
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.hidden = false;
    menu.querySelector('[data-action=effects]').hidden = AppState.getSelectedItem()?.type === 'png';
    menu.style.left = Math.max(0,Math.min(x,innerWidth-menu.offsetWidth-6)) + 'px';
    menu.style.top = Math.max(0,Math.min(y,innerHeight-menu.offsetHeight-6)) + 'px';
  },

  hideContextMenu() {
    document.getElementById('context-menu').hidden = true;
  },

  handleContextAction(action) {
    const item = AppState.getSelectedItem();
    if (!item) return;
    if (action === 'effects') return this.editEffects(item);
    AppState.saveSnapshot();

    if (action === 'autofit') {
      AppState.resetItemTextLayout(item);
    } else if (action === 'center') {
      item.textOffsetX = 0;
      item.textOffsetY = 0;
    } else if (action === 'split-h') {
      const h = item.h / 2;
      item.h = h;
      delete item.contour;
      item.detected = false;
      const clone = JSON.parse(JSON.stringify(item));
      clone.id = AppState.uid();
      clone.y = item.y + h;
      AppState.items.push(clone);
      AppState.autoFitItemText(item);
      AppState.autoFitItemText(clone);
    } else if (action === 'split-v') {
      const w = item.w / 2;
      item.w = w;
      delete item.contour;
      item.detected = false;
      const clone = JSON.parse(JSON.stringify(item));
      clone.id = AppState.uid();
      clone.x = item.x + w;
      AppState.items.push(clone);
      AppState.autoFitItemText(item);
      AppState.autoFitItemText(clone);
    } else if (action === 'link-cluster') {
      if (item.type !== 'bubble') return;
      const prev = AppState.items.slice(0, AppState.items.indexOf(item)).findLast(entry => entry.type === 'bubble');
      if (prev) AppState.linkBubbles(item, [prev]);
    } else if (action === 'unlink-cluster') {
      const sibling = item.clusterId && AppState.items.find(entry => entry !== item && entry.clusterId === item.clusterId);
      item.clusterId = null;
      AppState.autoFitItemText(item);
      if (sibling) AppState.autoFitItemText(sibling);
    } else if (action === 'duplicate') {
      const clone = JSON.parse(JSON.stringify({ ...item, pngImg: undefined }));
      clone.id = AppState.uid();
      delete clone.soundSource;
      clone.x += 25;
      clone.y += 25;
      if (item.pngImg) clone.pngImg = item.pngImg;
      AppState.items.push(clone);
      AppState.selectedId = clone.id;
    } else if (action === 'delete') {
      AppState.items = AppState.items.filter(i => i.id !== item.id);
      if(item.soundSource) this.updateTranslationSelection(false);
      AppState.selectedId = null;
    }
    this.syncUIFromSelection();
    this.markProjectChanged();
    this.requestRender();
  },

  handleTextShortcut(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || AppState.showingOriginal) return false;
    if (e.target?.matches?.('input, textarea, select, [contenteditable]') &&
        ![this.inlineEditor, document.getElementById('prop-text')].includes(e.target)) return false;
    const action = e.shiftKey
      ? { KeyX: 'strike', KeyK: 'caps' }[e.code]
      : { KeyB: 'bold', KeyI: 'italic', KeyU: 'underline' }[e.code];
    const item = AppState.getSelectedItem();
    if (!action || !item || item.type === 'png') return false;
    e.preventDefault();
    if (e.repeat) return true;
    const button = document.getElementById('toggle-' + action);
    button.click();
    return true;
  },

  bindKeyboardEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || document.querySelector('.app-dialog')) return;
      if (this.recordingHotkeyKey) {
        e.preventDefault();
        if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight'].includes(e.code)) return;
        const hk = AppState.hotkeys[this.recordingHotkeyKey];
        hk.code = e.code;
        hk.shift = e.shiftKey;
        hk.ctrl = e.ctrlKey || e.metaKey;
        hk.label = `${hk.ctrl ? 'Ctrl+' : ''}${hk.shift ? 'Shift+' : ''}${e.code.replace('Key', '')}`;
        localStorage.setItem('typer_hotkeys', JSON.stringify(AppState.hotkeys));
        this.recordingHotkeyKey = null;
        this.openHotkeyModal();
        this.updateHotkeyLabels();
        return;
      }

      if (this.handleTextShortcut(e)) return;

      const inInput = ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName);
      const matchHk = (hk) => e.code === hk.code && !!e.shiftKey === !!hk.shift && !!(e.ctrlKey || e.metaKey) === !!hk.ctrl;

      if (!inInput && matchHk(AppState.hotkeys.insertNext)) {
        e.preventDefault();
        this.insertCurrentTranslationLine();
        return;
      }

      if(e.code==='Escape' && SoundShape.enabled(AppState.getSelectedItem()) && !this.dragState) {
        SoundShape.editing=null;this.syncEffects();this.requestRender();return;
      }
      if(e.code==='Escape' && AppState.activeTool==='text') {
        if(this.dragState?.mode==='sound') this.dragState=null;
        this.setTool('pointer');
        this.requestRender();
        return;
      }
      if (e.code==='Escape' && ['mask','brush'].includes(AppState.activeTool) && !this.dragState) {
        this.setTool('pointer');
        return;
      }
      if (inInput) return;

      const delta = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
      const item = AppState.getSelectedItem();
      if (delta && item && !this.dragState && !AppState.showingOriginal && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) AppState.saveSnapshot();
        const step = e.shiftKey ? 10 : 1;
        item.x += delta[0] * step;
        item.y += delta[1] * step;
        this.markProjectChanged();
        this.requestRender();
        return;
      }

      if (e.code === 'Escape' && this.dragState?.mode === 'brush') {
        this.cancelBrushStroke();
        return;
      }
      if (e.code === 'Space') {
        this.spacePressed = true;
        this.updateBrushCursor?.();
      }

      if (/^Digit[1-9]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const num = Number(e.code.slice(-1)) - 1;
        if (AppState.presets[num]) {
          e.preventDefault();
          this.applyPresetObject(AppState.presets[num], true);
        }
        return;
      }

      if (e.code === 'KeyB' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) { e.preventDefault(); this.setTool('brush'); }
      else if (matchHk(AppState.hotkeys.toolPointer)) this.setTool('pointer');
      else if (matchHk(AppState.hotkeys.toolBubble)) this.setTool('bubble');
      else if (matchHk(AppState.hotkeys.toolText)) this.setTool('text');
      else if (matchHk(AppState.hotkeys.toolEyedropper)) this.setTool('eyedropper');
      else if (matchHk(AppState.hotkeys.peekOrig)) {
        AppState.holdOriginal = true;
        this.updateOriginalView();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        AppState.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        AppState.redo();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') {
        e.preventDefault();
        this.handleContextAction('duplicate');
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        this.handleContextAction('delete');
      }
    });

    window.addEventListener('blur', () => {
      this.spacePressed = false;
      if (AppState.holdOriginal) {
        AppState.holdOriginal = false;
        this.updateOriginalView();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.spacePressed = false;
        this.updateBrushCursor?.();
      }
      if (e.code === AppState.hotkeys.peekOrig.code && AppState.holdOriginal) {
        AppState.holdOriginal = false;
        this.updateOriginalView();
      }
    });
  },

  openHotkeyModal() {
    const modal = document.getElementById('hotkey-modal');
    const list = document.getElementById('hotkey-list');
    list.innerHTML = '';
    Object.entries(AppState.hotkeys).forEach(([key, hk]) => {
      const row = document.createElement('div');
      row.className = 'hotkey-row';
      const isRec = this.recordingHotkeyKey === key;
      row.innerHTML = `
        <span>${hk.title}</span>
        <button class="m3-btn m3-btn-sm ${isRec ? 'active' : ''}">${isRec ? 'Натисніть клавішу...' : hk.label}</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        this.recordingHotkeyKey = key;
        this.openHotkeyModal();
      });
      list.appendChild(row);
    });
    modal.hidden = false;
  },

  updateHotkeyLabels() {
    document.getElementById('lbl-insert-hotkey').textContent = AppState.hotkeys.insertNext.label;
  }
});
