import { getMangaById, getChapterById } from '../data-manager.js';
const GiscusConfig = {
    repo: 'gokurakuteam/gokuraku-reader',
    repoId: 'R_kgDOQLqvmQ', 
    lang: 'uk',
    categories: {
        title: {
            name: 'Коментарі до тайтлів',
            id: 'DIC_kwDOQLqvmc4Cx0zW'
        },
        reader: {
            name: 'Коментарі до розділів',
            id: 'DIC_kwDOQLqvmc4Cx0yg'
        }
    }
};

let cachedBaseCss;
const root = document.documentElement;

function themeUrl() {
    const mode = root.dataset.theme === 'light' ? 'light' : 'dark';
    if (!cachedBaseCss) return mode;

    // CSS variables do not cross the Giscus iframe boundary.
    const style = getComputedStyle(root);
    const tokens = ['accent-color', 'on-accent-color', 'card-background', 'background-dark',
        'text-light', 'secondary-text', 'border-color', 'alert-text', 'site-font'];
    const values = tokens.map(name => '--' + name + ':' + style.getPropertyValue('--' + name));
    const css = cachedBaseCss + ':root{color-scheme:' + mode + ';' + values.join(';') + '}';
    return 'data:text/css;base64,' + btoa(Array.from(new TextEncoder().encode(css),
        byte => String.fromCharCode(byte)).join(''));
}

let lastTheme;
function syncTheme() {
    const frame = document.querySelector('#giscus-container iframe.giscus-frame');
    if (!frame?.contentWindow || activeMessageListener) return;
    const theme = themeUrl();
    if (theme === lastTheme) return;
    frame.contentWindow.postMessage({ giscus: { setConfig: { theme } } }, 'https://giscus.app');
    lastTheme = theme;
}

new MutationObserver(syncTheme).observe(root, {
    attributes: true, attributeFilter: ['data-theme', 'style']
});

let activeMessageListener = null;
let skeletonTimeoutId = null;

export async function loadGiscusForPage(pageType, mangaId, chapterId = null) {
    const container = document.getElementById('giscus-container');
    if (!container) return;

    const manga = getMangaById(mangaId);
    if (!manga) return;

    let term;
    let categoryConfig;

    if (pageType === 'title') {
        categoryConfig = GiscusConfig.categories.title;
        term = `[Обговорення] ${manga.title}`;
    } else if (pageType === 'reader' && chapterId) {
        categoryConfig = GiscusConfig.categories.reader;
        const chapter = getChapterById(chapterId);
        if (!chapter) {
            term = `[Невідомий розділ] ${manga.title}`;
        } else {
            term = `[Розділ ${chapter.chapter}] ${manga.title}`;
        }
    } else {
        return;
    }

    // Якщо віджет для цього тайтлу/розділу вже завантажений, не перезавантажуємо
    if (container.dataset.loadedTerm === term && container.querySelector('iframe.giscus-frame')) {
        return;
    }
    container.dataset.loadedTerm = term;

    // Очищаємо попередній слухач та таймаут, щоб уникнути витоків пам'яті
    if (activeMessageListener) {
        window.removeEventListener('message', activeMessageListener);
        activeMessageListener = null;
    }
    if (skeletonTimeoutId) {
        clearTimeout(skeletonTimeoutId);
        skeletonTimeoutId = null;
    }

    container.innerHTML = `
        <div id="giscus-skeleton" style="padding: 20px; border-radius: 28px; background: var(--card-background); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 15px;">
            <div style="height: 30px; background: var(--background-dark); border-radius: 8px; width: 30%; animation: skeleton-loading 1.5s infinite;"></div>
            <div style="height: 80px; background: var(--background-dark); border-radius: 10px; width: 100%; animation: skeleton-loading 1.5s infinite;"></div>
            <div style="display: flex; gap: 15px; margin-top: 10px;">
                <div style="height: 45px; background: var(--background-dark); border-radius: 50%; width: 45px; animation: skeleton-loading 1.5s infinite;"></div>
                <div style="height: 45px; background: var(--background-dark); border-radius: 10px; flex: 1; animation: skeleton-loading 1.5s infinite;"></div>
            </div>
        </div>
    `;

    let isLoaded = false;
    const handleGiscusLoad = (event) => {
        if (event.origin !== 'https://giscus.app') return;
        if (!event.data?.giscus || event.source !== container.querySelector('iframe.giscus-frame')?.contentWindow) return;
        
        isLoaded = true;
        if (skeletonTimeoutId) {
            clearTimeout(skeletonTimeoutId);
            skeletonTimeoutId = null;
        }
        const skeleton = document.getElementById('giscus-skeleton');
        if (skeleton) skeleton.remove();
        window.removeEventListener('message', handleGiscusLoad);
        if (activeMessageListener === handleGiscusLoad) {
            activeMessageListener = null;
            syncTheme();
        }
    };
    activeMessageListener = handleGiscusLoad;
    window.addEventListener('message', handleGiscusLoad);

    // Захисний таймаут: якщо Giscus завис чи заблокований, прибираємо пульсуючий скелетон
    skeletonTimeoutId = setTimeout(() => {
        if (!isLoaded) {
            const skeleton = document.getElementById('giscus-skeleton');
            if (skeleton) {
                skeleton.innerHTML = `
                    <div style="text-align: center; padding: 20px; color: var(--secondary-text);">
                        <p style="margin-bottom: 8px;">Коментарі завантажуються повільніше, ніж зазвичай (можливо, діють обмеження сторонніх сервісів або блокувальників).</p>
                        <button type="button" class="button" style="padding: 6px 14px; font-size: 0.85rem;" id="retry-giscus-btn">Спробувати знову</button>
                    </div>
                `;
                skeleton.querySelector('#retry-giscus-btn')?.addEventListener('click', () => {
                    container.dataset.loadedTerm = '';
                    loadGiscusForPage(pageType, mangaId, chapterId);
                });
            }
        }
    }, 7000);

    if (!cachedBaseCss) {
        try {
            const url = new URL('../css/giscus-theme.css?v=m3e-5', import.meta.url);
            const response = await fetch(url, { cache: 'no-cache' });
            const css = await response.text();
            if (!response.ok || !css.includes('var(--on-accent-color)')) {
                throw new Error('Missing or outdated Giscus stylesheet');
            }
            cachedBaseCss = css.replace(/\s+/g, ' ').trim();
        } catch (error) {
            console.warn('Using built-in Giscus theme', error);
        }
    }
    if (!container.isConnected || activeMessageListener !== handleGiscusLoad) return;
    lastTheme = themeUrl();

    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';

    script.setAttribute('data-repo', GiscusConfig.repo);
    script.setAttribute('data-repo-id', GiscusConfig.repoId);
    script.setAttribute('data-lang', GiscusConfig.lang);
    script.setAttribute('data-theme', lastTheme);
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'top');
    script.setAttribute('data-loading', 'lazy');
    script.setAttribute('data-mapping', 'specific');

    script.setAttribute('data-term', term);
    script.setAttribute('data-category', categoryConfig.name);
    script.setAttribute('data-category-id', categoryConfig.id);

    container.appendChild(script);
}