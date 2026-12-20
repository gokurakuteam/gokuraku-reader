Object.assign(CanvasStrip, {
  activity(message, done = false) {
    const status = document.getElementById('activity');
    clearTimeout(this.activityTimer);
    status.hidden = false;
    status.textContent = message;
    if (done) this.activityTimer = setTimeout(() => status.hidden = true, 3200);
  },

  queueImport(task) {
    this.scanImport = Promise.resolve(this.scanImport).then(async () => {
      this.activity('Завантаження…');
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve,0)));
      const revision = this.projectRevision;
      await task();
      this.activity(revision === this.projectRevision ? 'Без змін' : AppState.pages.length ? 'Завантажено · сторінок ' + AppState.pages.length : 'Новий розділ створено',true);
    }).catch(error => {
      this.activity('Імпорт перервано',true);
      return AppDialogs.alert('Не вдалося завантажити. ' + error.message);
    });
  },

  bindImports() {
    document.addEventListener('dragover', e => {
      if (e.dataTransfer.types.includes('Files')) e.preventDefault();
    });
    document.addEventListener('drop', e => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      const files = [...e.dataTransfer.files];
      const projects = files.filter(f => /\.(typer|json)$/i.test(f.name));
      if (projects.length && files.length !== 1) return AppDialogs.alert('Перетягніть один проєкт окремо від сканів.');
      const input = document.getElementById(projects.length ? 'input-load-project' : 'input-clean-files');
      input.files = e.dataTransfer.files;
      input.dispatchEvent(new Event('change'));
    });
    const key = location.hash.match(/^#clean=([a-f0-9-]{36})$/)?.[1];
    if (key) this.queueImport(async () => {
      const data = await editorAsset(key);
      if (!data) throw new Error('Передані сторінки вже відкрито або видалено.');
      await this.loadProject(data,false,true);
      await editorAsset(key,null);
      history.replaceState(null,'',location.pathname+location.search);
    });
  },

  async pairOriginals(pages, files, errors) {
    const sources = [];
    for (const file of files) {
      this.activity(`Оригінали · ${sources.length+1} / ${files.length}`);
      try {
        const bitmap = await createImageBitmap(file);
        sources.push({file,width:bitmap.width,height:bitmap.height});
        bitmap.close();
      } catch { errors.push('Не вдалося прочитати ' + file.name); }
    }
    const pairs = [];
    const stem = name => name.normalize('NFKC').toLowerCase().replace(/\.[^.]+$/,'')
      .replace(/clean|original|клін|оригінал/g,'').replace(/[^\p{L}\d]/gu,'').replace(/\d+/g,n=>String(Number(n)));
    // Try contiguous, pixel-exact groups first. Even the first scan of a spread
    // can have the same filename as its combined clean.
    const group = (p, start, horizontal) => {
      const axis = horizontal ? 'width' : 'height', cross = horizontal ? 'height' : 'width';
      let remaining = p[axis], i = start;
      while (remaining > 0 && sources[i]?.[cross] === p[cross]) remaining -= sources[i++][axis];
      return remaining === 0 ? sources.slice(start,i) : null;
    };
    let cursor = 0;
    const groups = pages.map(page => {
      const parts = group(page,cursor,false) || group(page,cursor,true);
      cursor += parts?.length || 0;
      return parts;
    });
    if (groups.every(Boolean) && cursor === sources.length && files.length > pages.length) {
      for (const [i,parts] of groups.entries()) {
        const p = pages[i];
        pairs.push([p, parts.length === 1 ? parts[0].file : await this.joinOriginals(p,parts)]);
      }
      return pairs;
    }
    const available = new Set(pages);
    const pending = new Set(sources);
    const match = (p,s) => { pairs.push([p,s.file]); available.delete(p); pending.delete(s); };
    for (const s of sources) {
      const p = [...available].find(p => stem(p.name) === stem(s.file.name));
      if (p) match(p,s);
    }
    // Compare small luminance maps for renamed pages, including partial imports.
    const sample = document.createElement('canvas');
    sample.width = sample.height = 24;
    const context = sample.getContext('2d',{willReadFrequently:true});
    const fingerprint = async blob => {
      const bitmap = await createImageBitmap(blob);
      context.clearRect(0,0,24,24);
      context.drawImage(bitmap,0,0,24,24);
      bitmap.close();
      const pixels = context.getImageData(0,0,24,24).data;
      return Uint8Array.from({length:576},(_,i)=>(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])/4);
    };
    const prints = new Map();
    for (const s of pending) {
      const same = [...available].filter(p => p.width === s.width && p.height === s.height);
      if (!same.length) continue;
      const orig = await fingerprint(s.file);
      const scores = [];
      for (const p of same) {
        if (!prints.has(p)) prints.set(p,await fingerprint(p.cleanBlob));
        const values = prints.get(p);
        const score = orig.reduce((sum,v,i)=>sum + Math.abs(v-values[i]),0)/orig.length;
        scores.push({p,score});
      }
      scores.sort((a,b)=>a.score-b.score);
      const best = scores[0];
      if (best.score < 32 && (!scores[1] || scores[1].score > best.score*1.25+2)) {
        match(best.p,s);
        continue;
      }
      const number = stem(s.file.name).match(/\d+$/)?.[0];
      const candidates = same.filter(p => number && stem(p.name).match(/\d+$/)?.[0] === number);
      if (candidates.length === 1) match(candidates[0],s);
    }
    if (available.size === pending.size) {
      const remaining = [...available];
      [...pending].forEach((s,i) => match(remaining[i],s));
    }
    if (pending.size) errors.push('Без відповідного кліну — ' + [...pending].map(s=>s.file.name).join(', '));
    return pairs;
  },

  async joinOriginals(page,parts) {
    const canvas = document.createElement('canvas');
    canvas.width = page.width;
    canvas.height = page.height;
    const ctx = canvas.getContext('2d');
    const horizontal = parts[0].height === page.height;
    const draw = async order => {
      let x=0,y=0;
      for (const part of order) {
        const image = await createImageBitmap(part.file);
        ctx.drawImage(image,x,y);
        image.close();
        if (horizontal) x+=part.width;
        else y+=part.height;
      }
    };
    await draw(parts);
    if (horizontal) {
      // Manga spreads can run right to left. Compare both against the clean.
      const small = document.createElement('canvas');
      small.width = small.height = 48;
      const sample = small.getContext('2d',{willReadFrequently:true});
      const pixels = source => {
        sample.drawImage(source,0,0,48,48);
        return sample.getImageData(0,0,48,48).data;
      };
      const clean = await createImageBitmap(page.cleanBlob);
      const reference = pixels(clean);
      clean.close();
      const distance = () => pixels(canvas).reduce((sum,v,i)=>sum+Math.abs(v-reference[i]),0);
      const forward = distance();
      await draw([...parts].reverse());
      if (forward <= distance()) await draw(parts);
    }
    return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) :
      reject(new Error('Не вдалося склеїти ' + page.name))));
  }
});
