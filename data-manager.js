import { publications, mergePublications } from './js/publications.js';

let mangaData = [];

let loadPromise = null;

export function loadMangaData() {
    if (!loadPromise) {
        loadPromise = (async () => {
            try {
                const additions = await publications();
                mangaData = [];
                mergePublications(mangaData, additions);
                mangaData.forEach(m => {
                    m._updateTime = m.latestUpdate ? new Date(m.latestUpdate).getTime() : 0;
                });
                console.log('Manga list loaded successfully!');
            } catch (error) {
                console.error("Could not load manga list:", error);
                throw error;
            }
        })().catch(error => { loadPromise = null; throw error; });
    }
    return loadPromise;
}

const detailRequests = new Map();

export async function fetchMangaDetails(id) {
    await loadMangaData(); // Ensure manga list is loaded before resolving IDs
    const manga = getMangaById(id);
    if (!manga) return;
    if (!detailRequests.has(manga.id)) {
        detailRequests.set(manga.id, Promise.resolve().then(() => loadDetails(manga)));
    }
    return detailRequests.get(manga.id);
}

async function loadDetails(manga) {
    try {
        const details = await publications(manga.id);
        const books = [];
        mergePublications(books, details, true);
        const book = books.find(item => item.id === manga.id);
        if (!book) throw Error('Тайтл недоступний.');
        Object.assign(manga, book, { _updateTime: Date.parse(book.latestUpdate) || 0 });
    } catch (error) {
        detailRequests.delete(manga.id);
        console.error('Could not fetch manga details:', error);
        throw error;
    }
}

export function getAllManga() {
    return mangaData;
}

export function getMangaById(id) {
    if (typeof id === 'string' && isNaN(id)) {
        return mangaData.find(manga => manga.slug === id);
    }
    return mangaData.find(manga => manga.id === parseInt(id));
}

export function getLatestUpdates(limit = 5) {
    const withChapters = mangaData.filter(manga => manga.chapters && manga.chapters.length > 0);
    const sorted = [...withChapters].sort((a, b) => (b._updateTime || 0) - (a._updateTime || 0));
    return sorted.slice(0, limit);
}

export function getChapterById(id) {
    for (const manga of mangaData) {
        const chapter = manga.chapters.find(ch => ch.id === id);
        if (chapter) {
            return chapter;
        }
    }
    return null;
}
