let database;
export async function library(action, key, value) {
    if (!database) {
        database = await new Promise((resolve, reject) => {
            const request = indexedDB.open('gokuraku-library', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('chapters');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
    return new Promise((resolve, reject) => {
        const tx = database.transaction('chapters', action.startsWith('get') ? 'readonly' : 'readwrite');
        const store = tx.objectStore('chapters');
        const request = action === 'put' ? store.put(value, key)
            : action === 'getAllKeys' ? store.getAllKeys() : store[action](key);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
    });
}

export async function saveChapter(manga, chapter, format, signal, progress) {
    const title = [manga.title, chapter.volume && 'Том ' + chapter.volume, 'Розділ ' + chapter.chapter].filter(Boolean).join(' · ');
    const pages = [];
    const files = {};
    if (format === 'offline') {
        if (!navigator.serviceWorker || !navigator.onLine) throw Error('Потрібне підключення');
        await navigator.serviceWorker.register('./sw.js');
        await navigator.serviceWorker.ready;
        const shell = await caches.match('./reader.html');
        if (!shell) throw Error('Оновіть сайт і повторіть');
    }
    if (!chapter.content && !chapter.pages?.length) throw Error('Немає сторінок');
    const urls = chapter.content ? [] : chapter.pages;
    for (const [i, url] of urls.entries()) {
        const response = await fetch(url, { signal });
        if (!response.ok) throw Error('Недоступна сторінка ' + (i + 1));
        const blob = await response.blob();
        const ext = /^image\/(jpeg|png|webp|gif|avif)$/i.exec(blob.type)?.[1];
        if (!ext || !blob.size) throw Error('Невідомий формат сторінки');
        if (format === 'cbz') {
            files[String(i + 1).padStart(5, '0') + '.' + ext] = new Uint8Array(await blob.arrayBuffer());
        } else pages.push(await compressPage(blob));
        progress(95 * (i + 1) / urls.length, 'Сторінки');
    }
    signal.throwIfAborted();
    if (format === 'offline') {
        await library('put', [title, manga.id, chapter.id], {
            pages, content: chapter.content, type: manga.type,
            metadata: { chapter: chapter.chapter, volume: chapter.volume, title: chapter.title, teams: chapter.teams || manga.teams }
        });
    } else {
        await import('./vendor/fflate.min.js');
        signal.throwIfAborted();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([window.fflate.zipSync(files, {level: 0})], {type:'application/vnd.comicbook+zip'}));
        link.download = title.replace(/[\\/:*?"<>|]/g, '_') + '.cbz';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }
    progress(100, 'Готово');
}

async function compressPage(blob) {
    const bitmap = await createImageBitmap(blob);
    try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1280 / bitmap.width);
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return blob;
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const compressed = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.78));
        return compressed && compressed.size < blob.size ? compressed : blob;
    } finally {
        bitmap.close();
    }
}

export async function savedManga(mangaId, chapterId) {
    const keys = (await library('getAllKeys')).filter(key => key[1] === mangaId);
    const key = keys.find(k => k[2] === chapterId);
    if (!key) throw Error('Розділ видалено');
    const saved = await library('get', key);
    const chapters = keys.map(([label, , id]) => ({
        id,
        volume: Number(label.match(/ · Том ([\d.]+)/)?.[1] || 1),
        chapter: Number(label.split(' · Розділ ').pop())
    })).sort((a,b) => a.volume - b.volume || a.chapter - b.chapter);
    const current = chapters.find(ch => ch.id === chapterId);
    Object.assign(current, saved.metadata, { content: saved.content, pages: saved.pages });
    return { id: mangaId, type: saved.type, chapters };
}
