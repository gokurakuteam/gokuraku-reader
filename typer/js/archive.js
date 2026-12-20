async function drawExportImage(ctx, source, rect, label) {
  const image = new Image();
  const blobUrl = source instanceof Blob ? URL.createObjectURL(source) : null;
  try {
    if (!source) throw new Error('Файл зображення відсутній');
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Браузер не зміг відкрити зображення'));
      image.src = blobUrl ?? source;
    });
    ctx.drawImage(image, ...rect);
  } catch (error) {
    throw new Error(`${label}. ${error.message}`, { cause: error });
  } finally {
    image.onload = image.onerror = null;
    image.removeAttribute('src');
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

Object.assign(CanvasStrip, {
  exportPageLayers(pages, items) {
    const stripWidth = pages.reduce((max, page) => Math.max(max, page.width), 0);
    let y = 0;
    const positioned = pages.map(page => {
      const result = { ...page, xOffset: (stripWidth - page.width) / 2, yOffset: y };
      y += page.height;
      return result;
    });
    const byId = new Map(positioned.map(page => [page.id, page]));
    const layers = new Map(positioned.map(page => [page.id, []]));
    const ctx = document.createElement('canvas').getContext('2d');
    for (const item of items) {
      const anchor = byId.get(item.pageId);
      if (!anchor || (!item.lines?.length && item.type !== 'png')) continue;
      const cx = anchor.xOffset + item.x + item.w / 2;
      const cy = anchor.yOffset + item.y + item.h / 2;
      const angle = (item.angle || 0) * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const radius = item.effects ? 1.4*item.w + 4*item.h : item.type === 'png'
        ? (Math.abs(sin) * item.w + Math.abs(cos) * item.h) / 2
        : Math.max(...TextEngine.placements(ctx, item).map(row => {
          const size = item.style.fontSize || 42;
          const x = row.x + (item.textOffsetX || 0);
          const y = row.y + (item.textOffsetY || 0);
          return Math.abs(x * sin + y * cos) + Math.abs(sin) * (ctx.measureText(row.text).width + row.width) +
            Math.abs(cos) * Math.max(row.ascent, row.descent, size * .5 + 2) +
            TextEngine.inkMargin(item, size) + 2;
        }));
      for (const page of positioned) {
        if (cy + radius <= page.yOffset || cy - radius >= page.yOffset + page.height) continue;
        layers.get(page.id).push({ ...item, x: cx - item.w / 2 - page.xOffset, y: cy - item.h / 2 - page.yOffset });
      }
    }
    return layers;
  },

  async renderPageWebp(page, items) {
    // WebP's dimension limit is 16383. Refuse oversized allocations before decoding.
    if(!Number.isInteger(page.width) || !Number.isInteger(page.height) ||
       page.width<1 || page.height<1 || page.width>16383 || page.height>16383 ||
       page.width*page.height>32*1024*1024) {
      throw new Error('Сторінка «'+page.name+'» завелика для безпечного WebP-експорту (максимум 32 Мп і 16383 px на сторону). Зменште її розмір.');
    }
    const canvas=document.createElement('canvas');
    canvas.width=page.width; canvas.height=page.height;
    try {
      const ctx=canvas.getContext('2d');
      if(!ctx) throw new Error('Недостатньо пам’яті для полотна');
      await drawExportImage(ctx, page.cleanBlob ?? page.cleanDataUrl,
        [0, 0, page.width, page.height], `Клін сторінки «${page.name}»`);
      for(const item of items) {
        ctx.save();
        try {
          ctx.translate(item.x+item.w/2,item.y+item.h/2);
          ctx.rotate((item.angle||0)*Math.PI/180);
          if(item.type==='png' && item.pngDataUrl) {
            await drawExportImage(ctx, item.pngDataUrl, [-item.w / 2, -item.h / 2, item.w, item.h],
              `Шар зображення на сторінці «${page.name}» (x: ${Math.round(item.x)}, y: ${Math.round(item.y)})`);
          }
          if(item.lines?.length) this.renderStyledText(ctx,item);
        } finally { ctx.restore(); }
      }
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(
        b=>b?resolve(b):reject(new Error('Не вдалося закодувати WebP')),'image/webp',0.95));
      if(blob.type!=='image/webp') throw new Error('Цей браузер не підтримує експорт WebP');
      return blob;
    } finally {
      canvas.width=canvas.height=1;
    }
  }
});
window.addEventListener('DOMContentLoaded',()=>{
  const button=document.getElementById('btn-export-archive');
  button.addEventListener('click',async()=>{
    if(CanvasStrip.exporting) return;
    CanvasStrip.exporting=true; button.disabled=true;
    let sink;
    try {
      if(!AppState.pages.length) throw new Error('Спочатку додайте сторінки');
      const projectName = document.getElementById('project-name').value.trim();
      if (!projectName && !await AppDialogs.confirm('Проєкт не має назви. Завантажити архів як pages.zip?')) return;
      const archiveName = (projectName.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\.+$/, '') || 'pages') + '.zip';
      if(CanvasStrip.editingItem) CanvasStrip.closeInlineEditor();
      // Freeze page order, coordinates, lines and styles across asynchronous encoding.
      const data=CanvasStrip.projectData();
      const pages=data.pages, items=JSON.parse(JSON.stringify(data.items));
      if(window.showSaveFilePicker) {
        const handle=await showSaveFilePicker({suggestedName:archiveName,types:[{description:'ZIP зі сторінками WebP',accept:{'application/zip':['.zip']}}]});
        sink=await handle.createWritable();
      }
      await document.fonts.ready;
      CanvasStrip.releasePageImages();
      const parts=[]; let total=0;
      const zip=new EditorFiles.Zip(async bytes=>{
        if(sink) return sink.write(bytes);
        total+=bytes.byteLength;
        if(total>128*1024*1024) throw new Error('Архів перевищує 128 МБ. Для запису великого ZIP одразу на диск використайте Chrome або Edge через localhost/HTTPS.');
        parts.push(bytes);
      });
      const layers = CanvasStrip.exportPageLayers(pages, items);
      for(let n=0;n<pages.length;n++) {
        button.textContent='WebP: '+(n+1)+' / '+pages.length;
        const blob=await CanvasStrip.renderPageWebp(pages[n],layers.get(pages[n].id));
        await zip.add(EditorFiles.pageName(n, 'webp'),blob);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      await zip.close();
      if(sink) { await sink.close(); sink=null; }
      else CanvasStrip.downloadBlob(new Blob(parts,{type:'application/zip'}),archiveName);
    } catch(error) {
      if(sink) await sink.abort().catch(()=>{});
      if(error.name!=='AbortError') await AppDialogs.alert('Експорт не завершено: '+error.message);
    } finally {
      CanvasStrip.exporting=false; button.disabled=false;
      CanvasStrip.invalidateScanLayer();
      button.innerHTML='<i data-lucide="file-output"></i> Експортувати';
      if (window.lucide) lucide.createIcons();
      CanvasStrip.requestRender();
    }
  });
});
