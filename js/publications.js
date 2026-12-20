import { editions } from './editions.js';
import { projectUrl, publishableKey } from './supabase-config.js';

export const mediaHost = 'https://gokuraku.gokurakuteam.workers.dev';
const image = key => mediaHost + '/' + key;
const dateOrder = (a,b) => a.volume - b.volume || a.chapter - b.chapter || a.id - b.id;

export async function publications(titleId = null) {
    if (!projectUrl || !publishableKey) throw Error('Supabase не налаштовано.');
    const url = new URL(projectUrl + '/rest/v1/rpc/reader_publications');
    if (titleId !== null) url.searchParams.set('title_id', titleId);
    // Only public catalogue responses belong in this cache, never account data.
    let cache;
    try {
        cache = await globalThis.caches?.open('gokuraku-publications-v1');
    } catch { /* Storage may be disabled by the browser. */ }
    function validate(data) {
        if (![data?.catalogue, data?.titles, data?.chapters].every(Array.isArray) ||
            !data.catalogue.every(book => Array.isArray(book.chapters))) {
            throw Error('Некоректний каталог');
        }
        return data;
    }
    try {
        const response = await fetch(url, { headers: { apikey: publishableKey }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
        if (!response.ok) throw Error('HTTP ' + response.status);
        const data = validate(await response.json());
        if (cache) await cache.put(url.href, new Response(JSON.stringify(data))).catch(() => {});
        return data;
    } catch (error) {
        const saved = await cache?.match(url.href).catch(() => null);
        if (!saved) throw error;
        console.warn('Використано кеш каталогу', error);
        return validate(await saved.json());
    }
}

export function mergePublications(catalogue, data, detailed = false) {
    if (!data) return;
    for (const row of data.catalogue || []) {
        if (row.edition) editions[row.id] = row.edition;
        const book = { ...row, imported: true, totalChapters: row.chapters.length,
            lastChapter: row.chapters.at(-1)?.chapter };
        if (row.cover) book.coverImage = image(row.cover);
        if (detailed) for (const chapter of book.chapters) {
            if ('story' in chapter) {
                chapter.pages = chapter.pages.map(image);
                if (chapter.story) chapter.content = storyMarkup(chapter.story);
            }
        }
        const existing = catalogue.find(m => m.id === row.id);
        if (existing) Object.assign(existing, book);
        else catalogue.push(book);
    }
    for (const t of data.titles) {
        if (t.edition) editions[t.id] = t.edition;
        if (catalogue.some(m => m.id === t.id)) continue;
        const slug = 'web-' + t.id;
        catalogue.push({
            id: t.id, slug, pageUrl: '#title?id=' + slug, title: t.title, description: t.description,
            type: t.kind, status: t.status, genres: t.genres, coverImage: image(t.cover),
            backgroundImage: image(t.cover), latestUpdate: t.published, chapters: [], totalChapters: 0,
            volumeCovers: t.volumeCovers || {}, extraCovers: t.extraCovers || [], teams: t.teams || []
        });
    }
    const touched = new Set();
    for (const row of data.chapters) {
        const m = catalogue.find(m => m.id === row.manga);
        if (!m) continue;
        const chapter = { id: row.id, chapter: row.chapter, title: row.title, volume: row.volume, date: row.date, teams: row.teams, externalUrl: row.externalUrl };
        if (detailed) {
            chapter.pages = row.pages.map(image);
            if (row.story) { chapter.story = row.story; chapter.content = storyMarkup(row.story); }
        }
        const index = m.chapters.findIndex(c => c.id === row.id);
        if (index >= 0) m.chapters[index] = chapter;
        else m.chapters.push(chapter);
        if (!m.latestUpdate || Date.parse(row.published) > Date.parse(m.latestUpdate)) m.latestUpdate = row.published;
        touched.add(m);
    }
    for (const m of touched) {
        m.chapters.sort(dateOrder);
        m.lastChapter = m.chapters.at(-1).chapter;
        m.totalChapters = m.chapters.length;
        m._updateTime = Date.parse(m.latestUpdate);
    }
}

function storyMarkup(text) {
    return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replace(/\r?\n/g,'<br>');
}
