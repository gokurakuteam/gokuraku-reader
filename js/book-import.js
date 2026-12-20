import './vendor/fflate.min.js';
import DOMPurify from './vendor/purify.es.mjs';
import { library } from './offline.js';

const MiB = 1024 ** 2;
const image = /\.(jpe?g|png|gif|webp|avif)$/i;

async function extract(file, comic) {
    const files = new Map();
    let size = 0;
    let count = 0;
    const zip = new window.fflate.Unzip(entry => {
        if (++count > 3000) throw Error('Забагато файлів в архіві');
        const name = entry.name.replace(/^\.\//, '');
        if (name.startsWith('__MACOSX/') || !(comic ? image : /\.(xml|opf|x?html?|xht)$/i).test(name)) return;
        const chunks = [];
        entry.ondata = (error, data, final) => {
            if (error) throw Error('Пошкоджений або зашифрований архів');
            size += data.length;
            if (size > (comic ? 200 : 10) * MiB) throw Error('Перевищено ліміт розпакованих даних');
            chunks.push(data);
            if (final) {
                const ext = name.split('.').pop().toLowerCase();
                files.set(name, new Blob(chunks, {type: comic ? 'image/' + (ext === 'jpg' ? 'jpeg' : ext) : 'text/plain'}));
            }
        };
        entry.start();
    });
    zip.register(window.fflate.UnzipInflate);
    const stream = file.stream().getReader();
    try {
        while (true) {
            const {done, value} = await stream.read();
            zip.push(value || new Uint8Array(), done);
            if (done) break;
        }
    } finally {
        stream.releaseLock();
    }
    return files;
}

async function epubText(files) {
    const xml = async path => new DOMParser().parseFromString(await files.get(path).text(), 'application/xml');
    const container = await xml('META-INF/container.xml');
    const path = container.querySelector('rootfile').getAttribute('full-path');
    const book = await xml(path);
    const items = new Map([...book.querySelectorAll('manifest item')].map(item => [item.id, item.getAttribute('href')]));
    const parts = [];
    for (const ref of book.querySelectorAll('spine itemref')) {
        const href = items.get(ref.getAttribute('idref'));
        const name = decodeURIComponent(new URL(href, 'https://local.invalid/' + path).pathname.slice(1));
        const source = files.get(name);
        if (!source) throw Error('Не знайдено частину EPUB');
        const fragment = DOMPurify.sanitize(await source.text(), {
            RETURN_DOM_FRAGMENT: true,
            ALLOWED_TAGS: ['p','br','strong','em','b','i','u','h1','h2','h3','h4','h5','h6','blockquote','ul','ol','li','div','hr','sup','sub'],
            ALLOWED_ATTR: []
        });
        if (fragment.textContent.trim()) {
            const section = document.createElement('div');
            section.append(fragment);
            parts.push(section.innerHTML);
        }
        files.delete(name);
    }
    if (!parts.length) throw Error('В EPUB немає доступного тексту');
    return parts.join('<hr>');
}

export async function importBook(file) {
    if (!/\.(cbz|epub)$/i.test(file.name)) throw Error('Виберіть CBZ або EPUB');
    if (file.size > 100 * MiB) throw Error('Файл більший за 100 МіБ');
    const comic = /\.cbz$/i.test(file.name);
    const files = await extract(file, comic);
    const pages = [];
    let content;
    if (comic) {
        const order = new Intl.Collator('uk', {numeric: true});
        for (const name of [...files.keys()].sort(order.compare)) {
            const blob = files.get(name);
            const bitmap = await createImageBitmap(blob);
            bitmap.close();
            pages.push(blob);
        }
        if (!pages.length) throw Error('У CBZ немає зображень');
    } else {
        content = await epubText(files);
    }
    const id = -Date.now();
    const title = file.name;
    await library('put', [title + ' · Розділ 1', id, id], {
        pages, content, metadata: {title, volume: 1, chapter: 1}
    });
}
