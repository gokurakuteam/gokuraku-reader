(() => {
  function openDialog(title, build) {
    return new Promise(resolve => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      const dialog = document.createElement('div');
      dialog.className = 'modal app-dialog';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      const heading = document.createElement('h2');
      heading.textContent = title;
      dialog.append(heading);
      const previous = document.activeElement;
      const close = value => { document.removeEventListener('keydown', onKey); window.gokuMotion.dismissOverlay(backdrop); previous?.focus(); resolve(value); };
      const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); close(null); } };
      document.addEventListener('keydown', onKey);
      backdrop.append(dialog); document.body.append(backdrop);
      build(dialog, close);
      dialog.querySelector('input, select, button')?.focus();
    });
  }
  function buttons(dialog, close, confirmText, getValue) {
    const row = document.createElement('div'); row.className = 'dialog-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'm3-btn'; cancel.textContent = 'Скасувати'; cancel.onclick = () => close(null);
    const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'm3-btn m3-btn-primary'; ok.textContent = confirmText;
    row.append(cancel, ok); dialog.append(row);
    if (dialog.tagName !== 'FORM') ok.onclick = () => close(getValue());
  }
  window.AppDialogs = {
    confirm(message) { return openDialog('Підтвердження', (dialog, close) => { const p = document.createElement('p'); p.textContent = message; dialog.append(p); buttons(dialog, close, 'Підтвердити', () => true); }); },
    alert(message) { return openDialog('Повідомлення', (dialog, close) => { const p = document.createElement('p'); p.textContent = message; const ok = document.createElement('button'); ok.className = 'm3-btn m3-btn-primary'; ok.textContent = 'Зрозуміло'; ok.onclick = () => close(true); dialog.append(p, ok); }); },
    text(title, value = '') { return openDialog(title, (dialog, close) => { const form = document.createElement('form'); const input = document.createElement('input'); input.className = 'dialog-text-input'; input.required = true; input.maxLength = 100; input.value = value; form.append(input); buttons(form, close, 'Зберегти'); form.onsubmit = e => { e.preventDefault(); if (input.value.trim()) close(input.value.trim()); }; dialog.append(form); }); },
    editStyle(preset, { creating = false } = {}) {
      return openDialog(creating ? 'Створення стилю' : 'Редагування стилю', (dialog, close) => {
        dialog.classList.add('style-dialog');
        const form = document.createElement('form'); form.className = 'style-editor';
        const icon = name => {
          const el = document.createElement('i');
          el.dataset.lucide = name;
          el.setAttribute('aria-hidden', 'true');
          return el;
        };
        const heading = dialog.querySelector('h2');
        dialog.setAttribute('aria-label', heading.textContent);
        heading.prepend(icon('case-sensitive'));
        const chipIcons = {
          bold: 'bold', uppercase: 'case-sensitive', italic: 'italic', underline: 'underline', strike: 'strikethrough',
          bubble: 'message-circle', panel: 'square', bg: 'cloud', thought: 'sparkles', sound: 'zap'
        };
        const group = (title, className = 'style-section') => {
          const section = document.createElement('fieldset');
          section.className = className;
          const legend = document.createElement('legend');
          legend.textContent = title;
          section.append(legend);
          form.append(section);
          return section;
        };
        let section = form;
        const fields = {};
        const add = (label, key, type, value, attrs = {}) => {
          const wrapper = document.createElement('label'); wrapper.className = 'style-field';
          const caption = document.createElement('span'); caption.textContent = label;
          const input = document.createElement('input'); input.type = type; input.name = key;
          if (type === 'checkbox') input.checked = !!value; else input.value = value;
          Object.assign(input, attrs); if (type === 'checkbox') {
            wrapper.classList.add('style-check');
            if (chipIcons[key]) wrapper.append(input, icon(chipIcons[key]), caption);
            else wrapper.append(input, caption);
          } else if (type === 'color') {
            const swatch = document.createElement('span');
            swatch.className = 'style-swatch';
            const syncColor = () => {
              swatch.dataset.hex = input.value.toUpperCase();
              swatch.style.setProperty('--swatch-color', input.value);
            };
            input.addEventListener('input', syncColor);
            syncColor();
            swatch.append(input);
            wrapper.append(caption, swatch);
          } else wrapper.append(caption, input);
          section.append(wrapper);
          fields[key] = input;
        };
        add('Назва', 'name', 'text', preset.name || '', {required:true, maxLength:100});
        const picker = document.createElement('div');
        picker.className = 'style-field font-picker-wrapper';
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'font-picker-trigger';
        const sample = document.createElement('span');
        trigger.append(sample, icon('chevron-down'));
        const menu = document.createElement('div');
        menu.className = 'font-picker-Menu';
        picker.append('Гарнітура шрифту', trigger, menu);
        form.append(picker);
        fields.font = trigger;
        const showMenu = open => {
          menu.hidden = !open;
          trigger.setAttribute('aria-expanded', String(open));
          if (open) menu.querySelector('input').focus();
        };
        const chooseFont = name => {
          options.get(trigger.value)?.classList.remove('active');
          trigger.value = name;
          options.get(name)?.classList.add('active');
          sample.style.fontFamily = JSON.stringify(name);
          sample.textContent = name + ' — АбвгҐґ';
          showMenu(false);
        };
        const initial = preset.font || 'Arial';
        const options = CanvasStrip.buildFontMenu(menu, new Set([initial, ...AppState.fonts]), initial, name => {
          chooseFont(name);
          trigger.focus();
        });
        chooseFont(initial);
        trigger.onclick = () => showMenu(menu.hidden);
        dialog.addEventListener('pointerdown', e => {
          if (!picker.contains(e.target)) showMenu(false);
        });
        picker.onkeydown = e => {
          if (menu.hidden) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            showMenu(false);
            trigger.focus();
          } else if (e.key === 'Enter' && e.target.type === 'search') {
            e.preventDefault();
            menu.querySelector('.font-option:not([hidden])')?.click();
          }
        };
        section = group('Форматування', 'style-types');
        add('Жирний', 'bold', 'checkbox', preset.bold);
        add('Всі великі літери', 'uppercase', 'checkbox', preset.uppercase ?? AppState.capsLockOnInsert);
        add('Курсив', 'italic', 'checkbox', preset.italic);
        add('Підкреслення', 'underline', 'checkbox', preset.underline);
        add('Закреслення', 'strike', 'checkbox', preset.strike);
        section = group('Колір і відступи');
        add('Колір тексту', 'fill', 'color', preset.fill || '#000000');
        add('Градієнт', 'useGrad', 'checkbox', preset.useGrad);
        add('Кут градієнта, °','gradientAngle','number',preset.gradientAngle ?? 90,{min:-360,max:360});
        add('Другий колір', 'grad2', 'color', preset.grad2 || '#ffffff');
        const syncGradient = () => {
          fields.gradientAngle.disabled = fields.grad2.disabled = !fields.useGrad.checked;
        };
        syncGradient();
        fields.useGrad.addEventListener('change', syncGradient);
        add('Автоматичний відступ', 'autoPadding', 'checkbox', preset.autoPadding !== false);
        add('Відступ від країв, px', 'padding', 'number', preset.padding ?? 14, {min:0,max:150,step:1});
        const syncPadding = () => { fields.padding.disabled = fields.autoPadding.checked; };
        syncPadding();
        fields.autoPadding.addEventListener('change', syncPadding);
        section = group('Обводка й ефекти');
        add('Обводка, px', 'strokeWidth', 'number', preset.strokeWidth ?? 0, {min:0,max:150,step:0.1});
        add('Пропорційно до кегля (%)', 'strokeRelative', 'checkbox', preset.strokeRelative);
        const syncStroke = () => {
          fields.strokeWidth.previousElementSibling.textContent = fields.strokeRelative.checked ? 'Обводка, %' : 'Обводка, px';
        };
        syncStroke();
        fields.strokeRelative.addEventListener('change', syncStroke);
        add('Колір обводки', 'strokeColor', 'color', preset.strokeColor || '#ffffff');
        add('Розмиття, px', 'textBlur', 'number', preset.textBlur ?? 0, {min:0,max:50,step:0.5});
        add('Світіння, px', 'glowBlur', 'number', preset.glowBlur ?? 0, {min:0,max:150,step:0.1});
        add('Колір світіння', 'glowColor', 'color', preset.glowColor || '#00e5ff');
        const typeGroup = group('Автоматично для', 'style-types');
        const selectedTypes = Array.isArray(preset.autoTypes) ? preset.autoTypes : (preset.autoType && preset.autoType !== 'none' ? [preset.autoType] : []);
        [['bubble','Бабл'],['panel','Панель'],['bg','Фон'],['thought','Думки'],['sound','Звук']].forEach(([value, text]) => { const label = document.createElement('label'); const box = document.createElement('input'); box.type='checkbox'; box.value=value; box.checked=selectedTypes.includes(value); label.append(box, icon(chipIcons[value]), document.createTextNode(text)); typeGroup.append(label); });
        dialog.append(form); buttons(form, close, 'Зберегти');
        form.querySelector('.m3-btn-primary').prepend(icon('check'));
        window.lucide?.createIcons({ root: dialog });
        form.addEventListener('submit', event => { event.preventDefault(); if (!form.reportValidity() || !fields.name.value.trim()) { fields.name.focus(); return; } const result = {}; Object.entries(fields).forEach(([key, input]) => { result[key] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value.trim(); }); result.autoTypes = [...typeGroup.querySelectorAll('input:checked')].map(input => input.value); close(result); });
      });
    }
  };
})();

document.addEventListener('wheel', event => {
  const input = event.target.closest('input[type="number"]');
  if (!input || input.disabled || input.readOnly || !event.deltaY) return;
  event.preventDefault();
  const step = Number(input.step) || 1;
  let value = (Number(input.value) || 0) + (event.deltaY < 0 ? step : -step) * (event.shiftKey ? 10 : 1);
  if (input.min !== '') value = Math.max(Number(input.min), value);
  if (input.max !== '') value = Math.min(Number(input.max), value);
  input.value = Math.round(value * 10) / 10;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}, { passive: false });
document.addEventListener('change', event => {
  const input = event.target;
  if (input.matches('input[type="number"]') && input.value !== '') input.value = Math.round(Number(input.value) * 10) / 10;
}, true);
