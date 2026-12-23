import { matchesTitle } from './editions.js';
function getStatusClass(status) {
    switch (status) {
        case 'Виходить': return 'status-ongoing';
        case 'Завершено': return 'status-completed';
        case 'Закинуто': return 'status-frozen';
        default: return '';
    }
}

export class AppHeader extends HTMLElement {
    constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
            <style>
                :host {
                    display: block;
                    padding: 1rem;
                    background: linear-gradient(to bottom, var(--background-dark) 60%, transparent);
                    position: sticky;
                    top: 0;
                    z-index: 10000;
                    pointer-events: none;
                }
                :host(.hidden) {
                    display: none !important;
                }
                .header {
                    pointer-events: auto;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background-color: var(--card-background);
                    padding: 0.5rem 1.5rem;
                    border-radius: 100px;
                    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
                    margin: 0 auto;
                    max-width: 1200px;
                }
                @media(min-width:769px) and (hover:hover) and (pointer:fine){
                    .header{max-width:clamp(1200px,84vw,1560px)}
                    :focus-visible{outline:3px solid var(--accent-color);outline-offset:3px}
                }
                .logo {
                    display: inline-flex;
                    align-items: center;
                    text-decoration: none;
                    color: var(--accent-color);
                    padding: 0.2rem 0.4rem;
                    cursor: pointer;
                    user-select: none;
                    font-family: 'Montserrat', sans-serif;
                    font-size: 1.8rem;
                    font-weight: 800;
                    line-height: 1;
                    transition: var(--component-transition, transform 0.25s cubic-bezier(0.2, 0, 0, 1), filter 0.25s ease);
                }
                .logo:hover {
                    filter: drop-shadow(0 2px 10px var(--glow-color));
                }
                .logo:hover .flower-spin {
                    animation-duration: 6s;
                }
                .logo:hover .logo-flower {
                    opacity: 0.38;
                    filter: drop-shadow(0 0 6px var(--glow-color));
                }
                .logo-mark {
                    position: relative;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    line-height: 1;
                }
                .logo-flower {
                    position: absolute;
                    left: calc(50% + 0.5px);
                    top: calc(50% + 1.5px);
                    width: 38px;
                    height: 38px;
                    transform: translate(-50%, -50%);
                    pointer-events: none;
                    fill: currentColor;
                    opacity: 0.22;
                    transition: var(--component-transition, opacity 0.3s ease, filter 0.3s ease);
                }
                .flower-spin {
                    transform-origin: 0 0;
                    animation: var(--component-animation, var(--flower-animation, flower-idle 14s linear infinite));
                }
                .logo-g {
                    position: relative;
                    z-index: 2;
                    color: var(--accent-color);
                    line-height: 1;
                    display: inline-block;
                }
                .logo-text {
                    color: var(--accent-color);
                    line-height: 1;
                    letter-spacing: -0.02em;
                    display: inline-block;
                    margin-inline-start: 0.4rem;
                }
                @keyframes flower-idle {
                    0% {
                        transform: rotate(0deg) scale(1);
                    }
                    50% {
                        transform: rotate(180deg) scale(1.06);
                    }
                    100% {
                        transform: rotate(360deg) scale(1);
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .flower-spin {
                        animation: none !important;
                    }
                }
                nav {
                    display: flex;
                }
                nav > a {
                    color: var(--text-light);
                    text-decoration: none;
                    margin-inline-start: 0.5rem;
                    padding: 0.5rem 1rem;
                    border-radius: 100px;
                    display: flex;
                    align-items: center;
                    font-weight: 600;
                    transition: var(--component-transition, background-color 0.3s ease, color 0.3s ease);
                }
                nav > a.active, nav > a:hover {
                    background-color: var(--hover-state);
                }
                nav > a.active {
                    color: var(--accent-color);
                    background-color: var(--glow-color);
                }
                .icon {
                    display: none;
                    width: 28px;
                    height: 28px;
                    fill: currentColor;
                }
                .text {
                    display: inline;
                }

                @media (max-width: 768px) {
                    :host {
                        position: fixed;
                        top: auto;
                        bottom: 0;
                        left: 0;
                        right: 0;
                        padding: 0;
                        z-index: 10000;
                        background: none;
                        pointer-events: auto;
                        transition: var(--component-transition, transform 0.3s ease);
                    }
                     :host(.hidden) {
                        transform: translateY(100%);
                    }
                    .header {
                        justify-content: center;
                        border-radius: 32px 32px 0 0;
                        padding: 8px clamp(6px, 3vw, 16px) calc(8px + env(safe-area-inset-bottom));
                        box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.1);
                    }
                    .logo {
                        display: none;
                    }
                    nav {
                        width: 100%;
                        justify-content: space-around;
                    }
                    nav > a {
                        flex-direction: column;
                        margin-inline-start: 0;
                        flex: 1;
                        min-width: 0;
                        padding: 8px 2px;
                        color: var(--secondary-text);
                        border-radius: 16px;
                    }
                    nav > a.active {
                        color: var(--accent-color);
                        background-color: var(--glow-color);
                    }
                    .icon {
                        display: inline;
                        margin-bottom: 4px;
                    }
                    .text {
                        font-size: 0.75rem;
                    }
                    .header-search-wrap {
                        display: none;
                    }
                }

                /* Header Search Bar (Desktop) */
                @media (min-width: 769px) {
                    nav { flex: 1; min-width: 0; align-items: center; }
                    nav > a { min-height: 44px; box-sizing: border-box; }
                }
                @media (min-width: 769px) and (max-width: 980px) {
                    nav > a { padding-inline: 0.55rem; margin-inline-start: 0; }
                }
                .header-search-wrap {
                    position: relative;
                    flex: 1 1 auto;
                    min-width: 0;
                    max-width: 520px;
                    margin-inline: auto clamp(8px, 2vw, 28px);
                    padding-inline-start: 12px;
                }
                .header-search {
                    display: flex;
                    align-items: center;
                    min-height: 36px;
                    padding: 0 5px 0 17px;
                    gap: 12px;
                    border-radius: 100px;
                    background: color-mix(in srgb, var(--accent-color) 9%, var(--card-background));
                    color: var(--secondary-text);
                    cursor: text;
                    transition: var(--component-transition, background-color 180ms ease, box-shadow 180ms ease);
                }
                .header-search:hover {
                    background: color-mix(in srgb, var(--accent-color) 14%, var(--card-background));
                }
                .header-search:focus-within {
                    box-shadow: inset 0 0 0 2px var(--accent-color);
                    color: var(--accent-color);
                }
                .header-search input {
                    flex: 1;
                    min-width: 0;
                    padding: 0;
                    border: none;
                    background: transparent;
                    color: var(--text-light);
                    caret-color: var(--accent-color);
                    font-size: 1rem;
                    font-weight: 500;
                    line-height: 1.5;
                    font-family: inherit;
                    outline: none;
                }
                .header-search input::placeholder { color: var(--secondary-text); }
                .search-icon-svg { width: 22px; height: 22px; flex-shrink: 0; }
                .search-clear-btn {
                    display: none;
                    align-items: center;
                    justify-content: center;
                    flex: 0 0 32px;
                    height: 32px;
                    border: none;
                    border-radius: 50%;
                    background: transparent;
                    color: var(--secondary-text);
                    cursor: pointer;
                }
                .search-clear-btn svg { width: 20px; height: 20px; }
                .search-clear-btn:hover { background: var(--hover-state); color: var(--text-light); }
                .search-clear-btn:active { background: var(--glow-color); }

                /* Suggestions Popover */
                .search-suggestions-popover {
                    position: absolute;
                    top: calc(100% + 6px);
                    left: 12px;
                    right: 0;
                    background: var(--card-background);
                    border: 1px solid var(--border-color);
                    border-radius: 24px;
                    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
                    padding: 0.5rem;
                    display: none;
                    z-index: 1001;
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                }
                .search-suggestions-popover {
                    max-height: min(65vh, 420px);
                    overflow-y: auto;
                    overscroll-behavior: contain;
                }
                .search-suggestions-popover.active {
                    display: block;
                    animation: var(--component-animation, sugFade 0.2s cubic-bezier(0.05, 0.7, 0.1, 1));
                }
                @keyframes sugFade {
                    from { opacity: 0; transform: translateY(-6px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .sug-header {
                    font-size: 0.72rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                    color: var(--secondary-text);
                    padding: 0.3rem 0.5rem;
                }
                .sug-item {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 0.45rem 0.5rem;
                    border-radius: 16px;
                    text-decoration: none;
                    color: var(--text-light);
                    transition: var(--component-transition, background-color 0.2s);
                }
                .sug-item:hover, .sug-item[aria-selected="true"] {
                    background: var(--hover-state);
                }
                .sug-thumb {
                    width: 36px;
                    height: 50px;
                    border-radius: 6px;
                    object-fit: cover;
                    flex-shrink: 0;
                }
                .sug-info { flex: 1; overflow: hidden; text-align: left; }
                .sug-title {
                    display: block;
                    font-size: 0.85rem;
                    font-weight: 600;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .sug-item:hover .sug-title, .sug-item[aria-selected="true"] .sug-title {
                    color: var(--accent-color);
                }
                .sug-meta {
                    margin-top: 3px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    font-weight: 500;
                    display: block;
                    font-size: 0.72rem;
                    color: var(--secondary-text);
                }
            </style>
            <header class="header">
                <a href="#" class="logo" data-page="home" title="Gokuraku — На головну" aria-label="Gokuraku">
                    <span class="logo-mark">
                        <svg class="logo-flower" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
                            <g class="flower-spin">
                                <path d="M 0.00 -44.00 C 4.59 -44.00, 8.59 -35.41, 13.78 -33.26 C 18.96 -31.11, 27.87 -34.36, 31.11 -31.11 C 34.36 -27.87, 31.11 -18.96, 33.26 -13.78 C 35.41 -8.59, 44.00 -4.59, 44.00 0.00 C 44.00 4.59, 35.41 8.59, 33.26 13.78 C 31.11 18.96, 34.36 27.87, 31.11 31.11 C 27.87 34.36, 18.96 31.11, 13.78 33.26 C 8.59 35.41, 4.59 44.00, 0.00 44.00 C -4.59 44.00, -8.59 35.41, -13.78 33.26 C -18.96 31.11, -27.87 34.36, -31.11 31.11 C -34.36 27.87, -31.11 18.96, -33.26 13.78 C -35.41 8.59, -44.00 4.59, -44.00 0.00 C -44.00 -4.59, -35.41 -8.59, -33.26 -13.78 C -31.11 -18.96, -34.36 -27.87, -31.11 -31.11 C -27.87 -34.36, -18.96 -31.11, -13.78 -33.26 C -8.59 -35.41, -4.59 -44.00, 0.00 -44.00 Z" />
                            </g>
                        </svg>
                        <span class="logo-g">G</span>
                    </span><span class="logo-text">okuraku</span>
                </a>

                <nav>
                    <!-- Десктопний пошук -->
                    <div class="header-search-wrap">
                        <div class="header-search" id="header-search-bar">
                            <svg class="search-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                            <input type="text" placeholder="Пошук за назвою або жанром…" aria-label="Пошук за назвою або жанром" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="header-search-popover" id="header-search-input" autocomplete="off">
                            <button class="search-clear-btn" id="header-search-clear" aria-label="Очистити">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div class="search-suggestions-popover" id="header-search-popover" role="listbox" aria-label="Підказки пошуку"></div>
                    </div>
                     <a href="#" data-page="home" class="active">
                        <i data-lucide="home" class="icon"></i>
                        <span class="text">Головна</span>
                    </a>
                    <a href="#catalog" data-page="catalog">
                        <i data-lucide="library" class="icon"></i>
                        <span class="text">Каталог</span>
                    </a>
                    <a href="#cabinet" data-page="cabinet">
                         <i data-lucide="user" class="icon"></i>
                        <span class="text">Кабінет</span>
                    </a>
                </nav>
            </header>
        `;
        shadow.appendChild(wrapper);
        
        // Пошукова логіка в шапці
        const searchInput = shadow.getElementById('header-search-input');
        const searchClear = shadow.getElementById('header-search-clear');
        const searchPopover = shadow.getElementById('header-search-popover');
        const searchBar = shadow.getElementById('header-search-bar');
        searchBar.addEventListener('click', e => {
            if (!searchClear.contains(e.target) && e.target !== searchInput) searchInput.focus();
        });
        const loadSearchData = async () => {
            const { loadMangaData, getAllManga } = await import('../data-manager.js');
            try { await loadMangaData(); } catch { return []; }
            return getAllManga();
        };

        let requestId = 0;
        const closeSearch = () => {
            requestId++;
            searchPopover.classList.remove('active');
            searchInput.setAttribute('aria-expanded', 'false');
            searchInput.removeAttribute('aria-activedescendant');
        };

        const updateSearch = async () => {
            const id = ++requestId;
            searchPopover.querySelector('[aria-selected="true"]')?.removeAttribute('aria-selected');
            searchInput.removeAttribute('aria-activedescendant');
            const query = searchInput.value.trim().toLowerCase();
            searchClear.style.display = searchInput.value ? 'inline-flex' : 'none';
            const list = await loadSearchData();
            if (id !== requestId) return;

            const matches = query ? list.filter(m => matchesTitle(m, query)
                || m.genres?.some(g => g.toLowerCase().includes(query))) : list;
            const heading = document.createElement('div');
            heading.className = 'sug-header';
            heading.textContent = !matches.length ? 'Нічого не знайдено'
                : query ? `Результати · ${matches.length}` : 'Рекомендації';
            searchPopover.replaceChildren(heading);
            matches.slice(0, query ? 5 : 4).forEach((m, index) => {
                const link = document.createElement('a');
                link.href = m.pageUrl;
                link.id = 'suggestion-' + index;
                link.className = 'sug-item';
                link.tabIndex = -1;
                link.setAttribute('role', 'option');
                link.innerHTML = `
                    <img alt="" class="sug-thumb">
                    <div class="sug-info">
                        <span class="sug-title"></span>
                        <span class="sug-meta"></span>
                    </div>`;
                link.querySelector('img').src = m.coverImage;
                link.querySelector('.sug-title').textContent = m.title;
                link.querySelector('.sug-meta').textContent =
                    [m.type, m.genres?.slice(0, 2).join(', ')].filter(Boolean).join(' • ');
                searchPopover.append(link);
            });
            searchInput.removeAttribute('aria-activedescendant');
            searchInput.setAttribute('aria-expanded', 'true');
            searchPopover.classList.add('active');
            searchPopover.scrollTop = 0;
        };

        searchInput.addEventListener('focus', updateSearch);
        searchInput.addEventListener('click', () => {
            if (!searchPopover.classList.contains('active')) updateSearch();
        });
        searchInput.addEventListener('input', updateSearch);
        searchPopover.addEventListener('click', closeSearch);
        searchInput.addEventListener('keydown', (e) => {
            if (e.isComposing) return;
            const open = searchPopover.classList.contains('active');
            const selected = open && searchPopover.querySelector('[aria-selected="true"]');
            if (e.key === 'Escape' || e.key === 'Tab') {
                closeSearch();
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!open) return updateSearch();
                const items = [...searchPopover.querySelectorAll('.sug-item')];
                if (!items.length) return;
                const down = e.key === 'ArrowDown';
                const current = selected ? items.indexOf(selected) : down ? -1 : 0;
                const next = items[(current + (down ? 1 : -1) + items.length) % items.length];
                selected?.removeAttribute('aria-selected');
                next.setAttribute('aria-selected', 'true');
                searchInput.setAttribute('aria-activedescendant', next.id);
                next.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (selected) return selected.click();
                const val = searchInput.value.trim();
                closeSearch();
                window.location.hash = val ? `#catalog?search=${encodeURIComponent(val)}` : '#catalog';
            }
        });

        searchClear.addEventListener('click', () => {
            searchInput.value = '';
            if (shadow.activeElement === searchInput) updateSearch();
            else searchInput.focus();
        });

        const handleOutsideClick = (e) => {
            const path = e.composedPath ? e.composedPath() : [];
            const isInside = path.includes(this) && (path.includes(searchBar) || path.includes(searchPopover));
            if (!isInside) {
                closeSearch();
            }
        };

        window.addEventListener('pointerdown', handleOutsideClick);
        window.addEventListener('click', handleOutsideClick);

        // Wait for Lucide to load before creating icons
        if (window.lucide) {
            lucide.createIcons({ root: shadow });
        } else {
            window.addEventListener('load', () => {
                if (window.lucide) lucide.createIcons({ root: shadow });
            });
        }
    }
}

const MANGA_CARD_CSS = `
    :host {
        display: block;
    }
    .card {
        position: relative;
        background-color: var(--card-background);
        border-radius: 24px;
        overflow: hidden;
        text-decoration: none;
        color: var(--text-light);
        display: flex;
        flex-direction: column;
        height: 100%;
        box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        transition: var(--component-transition, transform 0.4s var(--md-sys-motion-easing-emphasized), box-shadow 0.4s var(--md-sys-motion-easing-emphasized));
    }
    .card:hover {
        transform: translateY(-8px) scale(1.02);
        box-shadow: 0 16px 32px rgba(0, 0, 0, 0.2), 0 0 20px var(--glow-color);
    }
    .card-image-container {
        width: 100%;
        aspect-ratio: 2 / 3;
        position: relative;
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
        overflow: hidden;
        background-color: rgba(255, 255, 255, 0.05);
    }
    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: var(--component-transition, opacity 240ms ease-out, transform 0.5s var(--md-sys-motion-easing-emphasized));
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
    }
    .card-image-container.pending {
        background: var(--placeholder-fill);
    }
    .pending img { opacity: 0; }
    .card:hover img {
        transform: scale(1.08);
    }
    .card-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: linear-gradient(to top, var(--overlay-color-start) 25%, var(--overlay-color-end) 70%);
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
        transition: var(--component-transition, background 0.3s ease);
    }
    .card-info {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        padding: 1rem;
        text-align: left;
    }
    h3 {
        margin: 0 0 0.25rem 0;
        font: var(--type-card);
        letter-spacing: var(--tracking-card);
        text-shadow: 0 2px 5px rgba(0,0,0,0.1);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        color: var(--text-on-overlay); 
    }
    .last-chapter {
        font-size: 0.9rem;
        color: var(--text-secondary-on-overlay); 
        margin: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .card-meta {
        position: absolute;
        top: 0.5rem;
        left: 0.5rem;
        right: 0.5rem;
        display: flex;
        justify-content: space-between;
        gap: 0.25rem;
    }
    .meta-tag {
        background: rgba(25, 23, 31, 0.88);
        backdrop-filter: blur(6px);
        color: #fff;
        padding: 0.25rem 0.5rem;
        border-radius: 100px;
        font-size: 0.7rem;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .status-tag {
        flex-shrink: 0;
        max-width: 62%;
        box-sizing: border-box;
    }
    .status-tag::before {
        content: "";
        display: inline-block;
        width: 0.5em;
        height: 0.5em;
        margin-right: 0.35em;
        vertical-align: 0.1em;
        border-radius: 50%;
        background: var(--status-dot, currentColor);
    }
    .status-ongoing { --status-dot: #73eca4; background: #103c2cef; }
    .status-completed { --status-dot: #99caff; background: #15355aef; }
    .status-frozen { --status-dot: #d3cedb; }
`;

let mangaCardSheet = null;
function getMangaCardSheet() {
    if (!mangaCardSheet && typeof CSSStyleSheet !== 'undefined') {
        try {
            mangaCardSheet = new CSSStyleSheet();
            mangaCardSheet.replaceSync(MANGA_CARD_CSS);
        } catch (e) {
            mangaCardSheet = null;
        }
    }
    return mangaCardSheet;
}

export class MangaCard extends HTMLElement {
    constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        const sheet = getMangaCardSheet();
        if (sheet && shadow.adoptedStyleSheets !== undefined) {
            shadow.adoptedStyleSheets = [sheet];
        }
    }

    connectedCallback() {
        const name = this.getAttribute('name');
        const image = this.getAttribute('image');
        const url = this.getAttribute('url');
        const type = this.getAttribute('type');
        const lastChapter = this.getAttribute('last-chapter');
        const status = this.getAttribute('status');
        const statusClass = getStatusClass(status);

        if (this.shadowRoot.innerHTML !== '') return;

        const hasAdoptedSheets = this.shadowRoot.adoptedStyleSheets && this.shadowRoot.adoptedStyleSheets.length > 0;
        const styleTag = hasAdoptedSheets ? '' : `<style>${MANGA_CARD_CSS}</style>`;

        this.shadowRoot.innerHTML = `
            ${styleTag}
            <a href="${url}" class="card">
                <div class="card-image-container">
                    <img src="${image}" alt="${name}" loading="lazy" decoding="async">
                    <div class="card-overlay"></div>
                    <div class="card-meta">
                         ${type ? `<span class="meta-tag">${type}</span>` : ''}
                         ${status ? `<span class="meta-tag status-tag ${statusClass}">${status}</span>` : ''}
                    </div>
                    <div class="card-info">
                        <h3>${name}</h3>
                         ${lastChapter ? `<p class="last-chapter">${lastChapter}</p>` : ''}
                    </div>
                </div>
            </a>
        `;
        const cover = this.getCoverImage();
        if (!cover.complete) {
            const frame = cover.parentElement;
            frame.classList.add('pending');
            const reveal = () => frame.classList.remove('pending');
            cover.addEventListener('load', reveal, { once: true });
            cover.addEventListener('error', reveal, { once: true });
        }
    }

    getCoverImage() {
        return this.shadowRoot?.querySelector('img');
    }

    getCardElement() {
        return this.shadowRoot?.querySelector('.card');
    }
}
