import { THEME_KEY, THEME_MODE_KEY } from './js/theme.js';
export { getSavedThemeId, getThemeMode } from './js/theme.js';
import { getMangaById } from './data-manager.js';

const BOOKMARKS_KEY = 'mangaBookmarks';
const HISTORY_KEY = 'mangaHistory';
const CLICKER_KEY = 'gokuClickerData';
const SELECTED_COVER_KEY = 'gokuSelectedCover';

let cachedBookmarks = null;
let cachedHistory = null;

// --- Bookmarks ---
function createDefaultBookmarks() {
    return {
        "categories": [
            { name: "Читаю", color: "#00ff99", mangaIds: [] },
            { name: "В планах", color: "#007bff", mangaIds: [] },
            { name: "Прочитано", color: "#6c757d", mangaIds: [] }
        ]
    };
}

export function getBookmarks() {
    if (cachedBookmarks) return cachedBookmarks;
    const rawData = localStorage.getItem(BOOKMARKS_KEY);
    if (!rawData) {
        const defaultBookmarks = createDefaultBookmarks();
        saveBookmarks(defaultBookmarks);
        return defaultBookmarks;
    }
    try {
        const parsed = JSON.parse(rawData);
        if (parsed && Array.isArray(parsed.categories)) {
            cachedBookmarks = parsed;
            return parsed;
        }
        // Migration logic
        const newStructure = createDefaultBookmarks();
        if (Array.isArray(parsed)) {
            newStructure.categories[0].mangaIds = parsed;
        } else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            Object.keys(parsed).forEach(categoryName => {
                if (categoryName === 'categories') return;
                if (Array.isArray(parsed[categoryName])) {
                    const existingCat = newStructure.categories.find(c => c.name === categoryName);
                    if (existingCat) {
                        existingCat.mangaIds = parsed[categoryName];
                    } else {
                        newStructure.categories.push({
                            name: categoryName, color: '#888888', mangaIds: parsed[categoryName]
                        });
                    }
                }
            });
        }
        saveBookmarks(newStructure);
        return newStructure;
    } catch (e) {
        return createDefaultBookmarks();
    }
}

function saveBookmarks(bookmarks) {
    cachedBookmarks = bookmarks;
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
}

export function isBookmarked(mangaId) {
    const bookmarks = getBookmarks();
    return bookmarks.categories.some(cat => cat.mangaIds.includes(mangaId));
}

export function getMangaCategory(mangaId) {
    const bookmarks = getBookmarks();
    return bookmarks.categories.find(cat => cat.mangaIds.includes(mangaId)) || null;
}

export function addBookmark(mangaId, categoryName) {
    let bookmarks = getBookmarks();
    bookmarks.categories.forEach(cat => {
        cat.mangaIds = cat.mangaIds.filter(id => id !== mangaId);
    });
    const targetCategory = bookmarks.categories.find(cat => cat.name === categoryName);
    if (targetCategory && !targetCategory.mangaIds.includes(mangaId)) {
        targetCategory.mangaIds.push(mangaId);
        (bookmarks.addedAt ??= {})[mangaId] ??= Date.now();
    }
    saveBookmarks(bookmarks);
}

export function removeBookmark(mangaId) {
    delete getBookmarks().addedAt?.[mangaId];
    let bookmarks = getBookmarks();
    bookmarks.categories.forEach(cat => {
        cat.mangaIds = cat.mangaIds.filter(id => id !== mangaId);
    });
    saveBookmarks(bookmarks);
}

// --- Category Management ---
export function addCategory(name, color) {
    const bookmarks = getBookmarks();
    if (!bookmarks.categories.some(cat => cat.name === name)) {
        bookmarks.categories.push({ name, color, mangaIds: [] });
        saveBookmarks(bookmarks);
        return true;
    }
    return false;
}

export function updateCategory(oldName, newName, newColor) {
    const bookmarks = getBookmarks();
    if (oldName !== newName && bookmarks.categories.some(cat => cat.name === newName)) return false;
    const categoryToUpdate = bookmarks.categories.find(cat => cat.name === oldName);
    if (categoryToUpdate) {
        categoryToUpdate.name = newName;
        categoryToUpdate.color = newColor;
        saveBookmarks(bookmarks);
        return true;
    }
    return false;
}

export function deleteCategory(categoryName) {
    let bookmarks = getBookmarks();
    const initialLength = bookmarks.categories.length;
    bookmarks.categories = bookmarks.categories.filter(cat => cat.name !== categoryName);
    if (bookmarks.categories.length < initialLength) {
        saveBookmarks(bookmarks);
        return true;
    }
    return false;
}

// --- History ---
function saveHistory(history) {
    cachedHistory = history;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export function getHistory() {
    if (cachedHistory) return cachedHistory;
    const history = localStorage.getItem(HISTORY_KEY);
    cachedHistory = history ? JSON.parse(history) : [];
    return cachedHistory;
}

export function addChapterToHistory(mangaId, chapterId, chapterNumber = null, volumeNumber = null, opened = true) {
    let history = getHistory();
    const firstAdded = history.find(item=>item.mangaId===mangaId && item.firstAdded)?.firstAdded
        || history.filter(item=>item.mangaId===mangaId).at(-1)?.timestamp || new Date().toISOString();
    const wasRead = history.some(item => item.mangaId === mangaId && item.chapterId === chapterId);
    
    history = history.filter(item => !(item.mangaId === mangaId && item.chapterId === chapterId));
    const historyEntry = { mangaId, chapterId, opened, firstAdded, timestamp: new Date().toISOString() };
    if (chapterNumber !== null && chapterNumber !== undefined) {
        historyEntry.chapterNumber = chapterNumber;
    }
    if (volumeNumber !== null && volumeNumber !== undefined) {
        historyEntry.volumeNumber = volumeNumber;
    }
    history.unshift(historyEntry);
    if (history.length > 500) history.pop();
    saveHistory(history);

    if (!wasRead) {
        const clickerData = getClickerData();
        clickerData.coins += 50; // Бонус за новий прочитаний розділ
        saveClickerData(clickerData);
    }
}

export function addAllChaptersToHistory(mangaId) {
    const manga = getMangaById(mangaId);
    if (!manga || !manga.chapters || manga.chapters.length === 0) return;
    let history = getHistory();
    
    // Count how many are newly read
    let newChaptersCount = 0;
    manga.chapters.forEach(ch => {
        if (!history.some(item => item.mangaId === mangaId && item.chapterId === ch.id)) {
            newChaptersCount++;
        }
    });

    const previous = history.filter(item=>item.mangaId===mangaId);
    history = history.filter(item => item.mangaId !== mangaId);
    const now = new Date().toISOString();
    const chaptersToAdd = manga.chapters.map(ch => ({
        mangaId: mangaId,
        chapterId: ch.id,
        chapterNumber: ch.chapter,
        volumeNumber: ch.volume,
        opened: false,
        lastOpened: previous.find(h=>h.opened!==false)?.chapterId ?? previous[0]?.lastOpened,
        firstAdded: previous[0]?.firstAdded || previous.at(-1)?.timestamp || now,
        timestamp: now
    }));
    // Keep the furthest chapters when the history limit applies.
    chaptersToAdd.sort((a, b) => Number(b.volumeNumber) - Number(a.volumeNumber)
        || Number(b.chapterNumber) - Number(a.chapterNumber));
    const updatedHistory = [...chaptersToAdd, ...history];
    if (updatedHistory.length > 500) updatedHistory.length = 500;
    saveHistory(updatedHistory);

    if (newChaptersCount > 0) {
        const clickerData = getClickerData();
        clickerData.coins += 50 * newChaptersCount;
        saveClickerData(clickerData);
    }
}

export function removeChapterFromHistory(mangaId, chapterId) {
    let history = getHistory();
    history = history.filter(item => !(item.mangaId === mangaId && item.chapterId === chapterId));
    saveHistory(history);
}

export function removeAllChaptersFromHistory(mangaId) {
    let history = getHistory();
    history = history.filter(item => item.mangaId !== mangaId);
    saveHistory(history);
}

export function clearAllHistory() {
    saveHistory([]);
}

export function isChapterRead(mangaId, chapterId) {
    const history = getHistory();
    return history.some(item => item.mangaId === mangaId && item.chapterId === chapterId);
}

export function getLatestChapterForManga(mangaId) {
    const history = getHistory();
    return history.find(item => item.mangaId === mangaId);
}

// --- Clicker & Theme ---

export function getClickerData() {
    const data = localStorage.getItem(CLICKER_KEY);
    const defaultData = {
        coins: 0,
        clickCount: 0,
        unlockedCharacters: ['yugun', 'kyungbin', 'jang', 'mirye'], // ID відкритого персонажа
        unlockedSkins: ['yugun_default', 'kyungbin_default', 'jang_default', 'mirye_default'], // ID відкритого скіна
        activeSkinId: 'yugun_default',
        activeCharacterId: 'yugun',
        unlockedThemes: ['theme_gokuraku', 'theme_old_style'],
        activeThemeId: 'theme_gokuraku'
    };
    
    if (!data) return defaultData;
    
    try {
        const parsed = JSON.parse(data);
        return { ...defaultData, ...parsed };
    } catch (e) {
        return defaultData;
    }
}

export function saveClickerData(data) {
    localStorage.setItem(CLICKER_KEY, JSON.stringify(data));
}

export function saveThemeId(themeId) {
    localStorage.setItem(THEME_KEY, themeId);
    const clickerData = getClickerData();
    clickerData.activeThemeId = themeId;
    saveClickerData(clickerData);
}

export function saveThemeMode(mode) {
    localStorage.setItem(THEME_MODE_KEY, mode);
}

// --- Reader Settings ---
const READER_SETTINGS_KEY = 'gokuReaderSettings';

const defaultReaderSettings = {
    mangaReadingMode: 'vertical', // 'vertical', 'horizontal-rtl', 'horizontal-ltr'
    imageFit: 'width', // 'width', 'height', 'original'
    preloadImages: 3, // 0, 1, 3, 5
    brightness: 100, // 50 to 100
    tapToScroll: true, // boolean
    novelFontSize: 1.1, // in rem
    novelLineHeight: 1.6, // multiplier
    novelFontFamily: 'sans-serif', // 'sans-serif', 'serif'
    novelTheme: 'dark' // 'dark', 'light', 'sepia'
};

export function getReaderSettings() {
    const data = localStorage.getItem(READER_SETTINGS_KEY);
    if (!data) return defaultReaderSettings;
    try {
        const parsed = JSON.parse(data);
        return { ...defaultReaderSettings, ...parsed };
    } catch (e) {
        return defaultReaderSettings;
    }
}

export function saveReaderSettings(settings) {
    localStorage.setItem(READER_SETTINGS_KEY, JSON.stringify(settings));
}

// --- Selected Cover ---
export function getSelectedCover(mangaId) {
    const data = localStorage.getItem(SELECTED_COVER_KEY);
    if (!data) return 'auto';
    try {
        const parsed = JSON.parse(data);
        return parsed[mangaId] || 'auto';
    } catch (e) {
        return 'auto';
    }
}

export function saveSelectedCover(mangaId, coverUrl) {
    let data = localStorage.getItem(SELECTED_COVER_KEY);
    let parsed = {};
    if (data) {
        try {
            parsed = JSON.parse(data);
        } catch (e) {}
    }
    parsed[mangaId] = coverUrl;
    localStorage.setItem(SELECTED_COVER_KEY, JSON.stringify(parsed));
}

export function getAutoCover(manga) {
    if (!manga) return '';
    const fullManga = getMangaById(manga.id) || manga;
    const chapters = fullManga.chapters || manga.chapters || [];
    const volumeCovers = fullManga.volumeCovers || manga.volumeCovers || {};
    const extraCovers = fullManga.extraCovers || manga.extraCovers || [];

    let targetVol = null;
    const history = getHistory();
    const mangaHistory = history.filter(item => String(item.mangaId) === String(manga.id) || (manga.slug && item.mangaId === manga.slug));

    for (const h of mangaHistory) {
        const ch = chapters.find(c => String(c.id) === String(h.chapterId))
            || chapters.find(c => String(c.chapter) === String(h.chapterId));
        const volume = ch?.volume ?? h.volumeNumber;
        if (volume != null && Number.isFinite(Number(volume))) {
            targetVol = targetVol === null ? Number(volume) : Math.max(targetVol, Number(volume));
        }
    }

    if (targetVol === null && chapters.length > 0) {
        let minVol = Infinity;
        for (const ch of chapters) {
            if (ch.volume !== undefined && ch.volume !== null) {
                const v = parseFloat(ch.volume);
                if (!isNaN(v) && v > 0 && v < minVol) {
                    minVol = v;
                }
            }
        }
        if (minVol !== Infinity) {
            targetVol = minVol;
        }
    }

    if (volumeCovers) {
        if (targetVol !== null && volumeCovers[String(targetVol)]) {
            return volumeCovers[String(targetVol)];
        }
        if (volumeCovers['1']) {
            return volumeCovers['1'];
        }
        const volKeys = Object.keys(volumeCovers).sort((a, b) => parseFloat(a) - parseFloat(b));
        if (volKeys.length > 0 && volumeCovers[volKeys[0]]) {
            return volumeCovers[volKeys[0]];
        }
    }

    if (extraCovers && extraCovers.length > 0) {
        return extraCovers[0];
    }

    return manga.coverImage || '';
}

export function getEffectiveCover(manga) {
    if (!manga) return '';
    const selected = getSelectedCover(manga.id);
    if (selected && selected !== 'auto') {
        return selected;
    }
    return getAutoCover(manga);
}
function invalidateLibraryCache() {
    cachedBookmarks = null;
    cachedHistory = null;
}
window.addEventListener('reader-synced', invalidateLibraryCache);
window.addEventListener('storage', event => {
    if ([BOOKMARKS_KEY, HISTORY_KEY, null].includes(event.key)) invalidateLibraryCache();
});
