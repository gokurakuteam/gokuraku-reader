import {chapterTools,desktop} from './reading.js';
import { saveChapter } from './offline.js';
import { getHistory, isChapterRead, removeChapterFromHistory, addChapterToHistory, addAllChaptersToHistory, removeAllChaptersFromHistory, getBookmarks, getMangaCategory, addBookmark, removeBookmark } from '../storage-manager.js';
import { downloadChapterAsPdf } from './pdf-generator.js';
import { downloadChapterAsEpub, downloadMultipleChaptersAsEpub } from './epub-generator.js';
import { addCategory, deleteCategory, updateCategory } from '../storage-manager.js';
import { getMangaById } from '../data-manager.js';


function menuHeader(icon, title) {
    return `<div class="library-heading">
        <span><i data-lucide="${icon}"></i></span>
        <h3>${title}</h3>
        <button class="library-icon" aria-label="Закрити" data-close><i data-lucide="x"></i></button>
    </div>`;
}

function prepareOverlay(overlay) {
    if (!desktop.matches) return;
    const origin=document.activeElement;
    const observer=new MutationObserver(()=>{
        if(overlay.isConnected)return;
        observer.disconnect();
        if(origin?.isConnected)origin.focus({preventScroll:true});
    });
    observer.observe(document.body,{childList:true});
    if(!overlay.matches('.custom-dialog-overlay'))return;
    overlay.firstElementChild.setAttribute('role','dialog');
    overlay.firstElementChild.setAttribute('aria-modal','true');
    const cancel=overlay.querySelector('#dialog-cancel')||overlay.querySelector('#dialog-ok');
    overlay.onkeydown=e=>{
        if(e.key==='Escape')cancel.click();
        if(e.key!=='Tab')return;
        const controls=overlay.querySelectorAll('input,button');
        const first=controls[0],last=controls[controls.length-1];
        if(e.target===(e.shiftKey?first:last)){
            e.preventDefault();
            (e.shiftKey?last:first).focus();
        }
    };
    cancel.focus();
}

function mountMenu(overlay, categories = []) {
    const panel = overlay.firstElementChild;
    panel.classList.add('library-menu');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', panel.querySelector('h3').textContent);
    panel.querySelectorAll('.library-category').forEach((row, i) => {
        const { name, color } = categories[i];
        row.dataset.categoryName = name;
        row.querySelector('strong').textContent = name;
        row.querySelector('.library-dot').style.backgroundColor = color;
    });
    panel.querySelector('[data-close]').onclick = () => window.gokuMotion.dismissOverlay(overlay);
    overlay.addEventListener('keydown', e => {
        if (e.key === 'Escape') window.gokuMotion.dismissOverlay(overlay);
        if (e.key !== 'Tab') return;
        const controls = [...panel.querySelectorAll('button:enabled,input:enabled')].filter(el => el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (e.target === (e.shiftKey ? first : last)) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
        }
    });
    document.body.appendChild(overlay);
    prepareOverlay(overlay);
    window.lucide?.createIcons({ root: overlay });
    panel.querySelector('[data-close]').focus();
}

let chapterSortOrder = 'desc'; // 'asc' or 'desc'

// === НОВИЙ КОД ДЛЯ МОДАЛЬНОГО ВІКНА ЗАКЛАДОК ===

const activeDownloads = new Map();
let globalDownloadManager = null;

function getGlobalDownloadManager() {
    if (!globalDownloadManager) {
        globalDownloadManager = document.createElement('div');
        globalDownloadManager.id = 'global-download-manager';
        globalDownloadManager.className = 'hidden';
        globalDownloadManager.innerHTML = `
            <div class="gdm-header">
                <h4>Завантаження</h4>
                <button class="icon-button" id="gdm-toggle"><i data-lucide="chevron-down"></i></button>
            </div>
            <div class="gdm-list" id="gdm-list"></div>
        `;
        document.body.appendChild(globalDownloadManager);
        
        globalDownloadManager.querySelector('#gdm-toggle').addEventListener('click', () => {
            globalDownloadManager.classList.toggle('collapsed');
        });
        
        if (window.lucide) {
            lucide.createIcons({ root: globalDownloadManager });
        }
    }
    return globalDownloadManager;
}

function updateGlobalDownloadManager() {
    const manager = getGlobalDownloadManager();
    const list = manager.querySelector('#gdm-list');
    
    if (activeDownloads.size === 0) {
        manager.classList.add('hidden');
        return;
    }
    
    manager.classList.remove('hidden');
    list.innerHTML = '';
    
    activeDownloads.forEach((task, id) => {
        const item = document.createElement('div');
        item.className = 'gdm-item';
        item.innerHTML = `
            <div class="gdm-item-info">
                <span class="gdm-item-title">${task.title}</span>
                <span class="gdm-item-status"></span>
            </div>
            <div class="gdm-item-progress">
                <div class="gdm-item-bar" style="width: ${task.percent}%"></div>
            </div>
            <button class="icon-button gdm-item-cancel" title="Скасувати" data-id="${id}">
                <i data-lucide="x"></i>
            </button>
        `;
        
        item.querySelector('.gdm-item-status').textContent = task.status;
        item.querySelector('.gdm-item-cancel').addEventListener('click', () => {
            if(task.controller) task.controller.abort();
            activeDownloads.delete(id);
            updateGlobalDownloadManager();
        });
        
        list.appendChild(item);
    });
    
    if (window.lucide) {
        lucide.createIcons({ root: list });
    }
}

export function updateBookmarkButton(mangaId) {
    const bookmarkBtn = document.querySelector('#bookmark-btn');
    if (!bookmarkBtn) return;

    const category = getMangaCategory(mangaId);
    const btnText = bookmarkBtn.querySelector('.text');
    
    // Скидаємо стилі перед застосуванням нових
    bookmarkBtn.style.backgroundColor = '';
    bookmarkBtn.style.borderColor = '';
    bookmarkBtn.style.color = '';
    bookmarkBtn.classList.remove('active');

    if (category) {
        bookmarkBtn.classList.add('active');
        btnText.textContent = category.name;
        // Застосовуємо колір категорії
        bookmarkBtn.style.backgroundColor = category.color;
        bookmarkBtn.style.borderColor = category.color;
        bookmarkBtn.style.color = 'var(--background-dark)'; // Для кращого контрасту
    } else {
        btnText.textContent = 'Зберегти';
    }
}

export function showBookmarkModal(mangaId, onUpdateCallback) {
    const existingModal = document.querySelector('.bookmark-modal-overlay');
    if (existingModal) existingModal.remove();

    const bookmarks = getBookmarks();
    const currentCategory = getMangaCategory(mangaId);
    
    // ЗАХИСНЕ ВИПРАВЛЕННЯ: Створюємо змінну categories і гарантуємо, що це завжди масив.
    const categories = (bookmarks && Array.isArray(bookmarks.categories)) ? bookmarks.categories : [];

    const overlay = document.createElement('div');
    overlay.className = 'bookmark-modal-overlay';
    overlay.innerHTML = `
        <div class="bookmark-modal">
            ${menuHeader('bookmark-plus', 'Зберегти в категорію')}
            <div class="library-stack">
                ${categories.map(category => `
                    <button class="library-category" aria-pressed="${category.name === currentCategory?.name}">
                        <span class="library-dot"></span><strong></strong>
                        <i data-lucide="${category.name === currentCategory?.name ? 'check' : 'chevron-right'}"></i>
                    </button>
                `).join('') || '<p>Створи категорію в кабінеті.</p>'}
            </div>
            ${currentCategory ? '<button class="remove-bookmark-btn">Видалити із закладок</button>' : ''}
        </div>
    `;
    mountMenu(overlay, categories);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            window.gokuMotion.dismissOverlay(overlay);
        }
    });

    overlay.querySelector('.bookmark-modal').addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.target.closest('button');
        if (!target) return;
        if (target.classList.contains('library-category')) {
            const categoryName = target.dataset.categoryName;
            addBookmark(mangaId, categoryName);
            window.gokuMotion.dismissOverlay(overlay);
            onUpdateCallback();
            window.gokuMotion.reveal(document.querySelector('#bookmark-btn'));
        }
        
        if (target.classList.contains('remove-bookmark-btn')) {
            removeBookmark(mangaId);
            window.gokuMotion.dismissOverlay(overlay);
            onUpdateCallback();
            window.gokuMotion.reveal(document.querySelector('#bookmark-btn'));
        }
    });
}

// === ІСНУЮЧИЙ КОД ЗАЛИШАЄТЬСЯ НИЖЧЕ ===

export function getStatusClass(status) {
    switch (status) {
        case 'Виходить': return 'status-ongoing';
        case 'Завершено': return 'status-completed';
        case 'Закинуто': return 'status-frozen';
        default: return '';
    }
}

export function setupTabs(onTabChange, tabLinks = document.querySelectorAll('.tab-link')) {

    tabLinks.forEach(link => {
        link.addEventListener('click', () => {
            const tab = link.dataset.tab;
            document.querySelectorAll('.tab-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.getElementById(tab)?.classList.add('active');
            if (typeof onTabChange === 'function') {
                onTabChange(tab);
            }
        });
    });
}

export function timeAgo(date) {
    const past = new Date(date);
    const now = new Date();
    let seconds = Math.floor((now - past) / 1000);
    
    if (seconds < 0) seconds = 0;
    
    let interval = seconds / 31536000;
    if (interval >= 1) return Math.floor(interval) + " р. тому";
    interval = seconds / 2592000;
    if (interval >= 1) return Math.floor(interval) + " міс. тому";
    interval = seconds / 86400;
    if (interval >= 1) return Math.floor(interval) + " д. тому";
    interval = seconds / 3600;
    if (interval >= 1) return Math.floor(interval) + " год. тому";
    interval = seconds / 60;
    if (interval >= 1) return Math.floor(interval) + " хв. тому";
    return "Щойно";
}


export function renderChapterList(manga, sortOrder) {
    const chapterList = document.querySelector('.chapter-list ul');
    if (!chapterList || !manga.chapters || manga.chapters.length === 0) return;

    const sortedChapters = [...manga.chapters].sort((a, b) => {
        const chapterA = a.chapter;
        const chapterB = b.chapter;
        return sortOrder === 'asc' ? chapterA - chapterB : chapterB - chapterA;
    });

    chapterList.innerHTML = sortedChapters.map(ch => {
        const isRead = isChapterRead(manga.id, ch.id);
        const chapterUrl = ch.externalUrl ? ch.externalUrl : `#reader?mangaId=${manga.slug || manga.id}&chapterId=${ch.chapter}&entry=${ch.id}`;
        const absoluteUrl = ch.externalUrl || new URL(chapterUrl, window.location.href).href;
        const targetAttr = ch.externalUrl ? 'target="_blank" rel="noopener noreferrer"' : '';
        const externalIcon = ch.externalUrl
            ? '<span class="external-chapter-label"><i data-lucide="external-link" aria-hidden="true"></i>На іншому сайті</span>'
            : '';
        
        let dateStr = ch.date || '';
        if (dateStr.length === 10) dateStr += 'T00:00:00';
        const displayDate = dateStr ? new Date(dateStr).toLocaleDateString('uk-UA') : '';

        const chapterTeams = (ch.teams && ch.teams.length > 0) ? ch.teams : (manga.teams || []);
        const teamsHtml = chapterTeams.length > 0 ? `
            <span class="chapter-teams">
                ${chapterTeams.map(t => `<a href="${t.url}" target="_blank" rel="noopener noreferrer" class="chapter-team-badge" title="Команда співпраці: ${t.name}" onclick="event.stopPropagation();"><i data-lucide="users" style="width: 12px; height: 12px; margin-right: 3px; vertical-align: middle;"></i>${t.name}</a>`).join('')}
            </span>
        ` : '';

        return `
            <li class="${isRead ? 'read-chapter' : ''}">
                <button class="icon-button eye-icon ${isRead ? 'read' : ''}" data-manga-id="${manga.id}" data-chapter-id="${ch.id}"
                        title="Позначити як прочитане" aria-pressed="${isRead}">
                    <i data-lucide="eye"></i>
                </button>
                <div class="chapter-content">
                    <div class="chapter-info-col">
                        <a href="${chapterUrl}" ${targetAttr} class="chapter-link">Том ${ch.volume}, Розділ ${ch.chapter}${ch.title ? `: ${ch.title}` : ''}${externalIcon}</a>
                        ${teamsHtml}
                    </div>
                    <span class="chapter-date">${displayDate}</span>
                    <button class="chapter-more" aria-label="Дії з розділом ${ch.chapter}" aria-haspopup="dialog"></button>
                </div>
                <span class="chapter-meta">
                    <button class="icon-button copy-chapter-btn" title="Скопіювати посилання" data-chapter-url="${absoluteUrl}">
                        <i data-lucide="copy"></i>
                    </button>
                    <button class="icon-button download-chapter-btn" title="Завантажити розділ" data-manga-id="${manga.id}" data-chapter-id="${ch.id}">
                        <i data-lucide="download"></i>
                    </button>
                </span>
            </li>
        `;
    }).join('');

    chapterTools(chapterList,manga,sortedChapters);
    if (window.lucide) {
        lucide.createIcons({ root: chapterList });
    }
}

export function updateReadButton(manga) {
    const readButton = document.querySelector('.read-button');
    if (!readButton || !manga.chapters || manga.chapters.length === 0) return;

    const sortedChapters = [...manga.chapters].sort((a,b) => a.chapter - b.chapter);
    const readIds = new Set(getHistory().filter(item => item.mangaId === manga.id).map(item => item.chapterId));
    let firstUnreadChapter = sortedChapters.find(ch => !readIds.has(ch.id));
    const started = sortedChapters.some(ch => readIds.has(ch.id));
    readButton.textContent = !started ? 'Читати' : firstUnreadChapter ? 'Продовжити' : 'Перечитати';

    if (!firstUnreadChapter) {
        firstUnreadChapter = sortedChapters[0]; 
    }

    if (firstUnreadChapter.externalUrl) {
        readButton.href = firstUnreadChapter.externalUrl;
        readButton.textContent += ' на іншому сайті ↗';
        readButton.target = '_blank';
        readButton.rel = 'noopener noreferrer';
    } else {
        readButton.href = `#reader?mangaId=${manga.slug || manga.id}&chapterId=${firstUnreadChapter.chapter}`;
        readButton.removeAttribute('target');
        readButton.removeAttribute('rel');
    }
}

function hintSwipe(list, history) {
    const row = history ? list.firstElementChild : list.querySelector('li:not(.read-chapter)') || list.firstElementChild;
    if (!row || window.gokuMotion.matches || !matchMedia('(max-width: 768px)').matches) return;
    const key = history ? 'historySwipeHintViews' : 'chapterSwipeHintViews';
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
        observer.disconnect();
        if (!row.isConnected || row.dataset.reveal || row.classList.contains('dragging')) return;
        try {
            const views = Number(localStorage.getItem(key) || 0);
            if (views >= 3) return;
            localStorage.setItem(key, String(views + 1));
        } catch { return; }
        row.classList.add('swipe-hint');
        row.addEventListener('animationend', () => row.classList.remove('swipe-hint'), { once: true });
    }, { threshold: 0.6 });
    observer.observe(row);
    list.addEventListener('pointerdown', () => {
        observer.disconnect();
        row.classList.remove('swipe-hint');
    }, { once: true });
}

function showSwipeMenu(row, history) {
    const menu = document.createElement('dialog');
    menu.className = 'chapter-menu';
    menu.setAttribute('aria-label', history ? 'Історія читання' : 'Дії з розділом');
    const read = row.classList.contains('read-chapter');
    const actions = history ? [['.history-btn-remove', 'Видалити тайтл з історії']] : [
        ['.eye-icon', read ? 'Позначити як непрочитане' : 'Позначити як прочитане'],
        ['.download-chapter-btn', 'Завантажити розділ'],
        ['.copy-chapter-btn', 'Скопіювати посилання']
    ];
    for (const [selector, label] of actions) {
        const action = row.querySelector(selector);
        const button = document.createElement('button');
        const icon = action.querySelector('svg');
        if (icon) button.append(icon.cloneNode(true));
        button.append(label);
        button.onclick = () => {
            menu.close();
            action.click();
        };
        menu.append(button);
    }
    menu.onclick = e => {
        if (e.target === menu) menu.close();
    };
    menu.onclose = () => window.gokuMotion.removeClosedDialog(menu);
    row.closest('.chapter-list, .history-list').append(menu);
    menu.showModal();
}

export function enableListSwipes(list, { history = false } = {}) {
    if (list.dataset.swipes) return;
    list.dataset.swipes = 'enabled';
    hintSwipe(list, history);
    const rowSelector = history ? '.history-row' : 'li';
    const content = history ? '.history-card' : '.chapter-content';
    const primary = history ? '.history-btn-remove' : '.eye-icon';
    const reveal = history ? 'delete' : 'read';
    const direction = history ? -1 : 1;
    const commitFraction = 0.6;
    const mobile = matchMedia('(max-width: 768px)');
    let drag;
    let suppressClick = false;

    function closeMenu() {
        list.querySelector('[data-reveal]')?.removeAttribute('data-reveal');
    }

    list.addEventListener('contextmenu', e => {
        if (mobile.matches && e.target.closest(content) && !e.target.closest('.chapter-team-badge')) {
            e.preventDefault();
        }
    });
    list.addEventListener('pointerdown', e => {
        suppressClick = false;
        const row = e.target.closest(rowSelector);
        if (!mobile.matches || !row || row.classList.contains('removing') || !e.isPrimary || e.button !== 0) return;
        if (!row.dataset.reveal) closeMenu();
        const start = row.dataset.reveal === reveal ? 60 : row.dataset.reveal ? -116 : 0;
        drag = { row, id: e.pointerId, x: e.clientX, y: e.clientY, start, width: row.offsetWidth };
        if (e.target.closest(content) && !e.target.closest('.chapter-team-badge')) {
            drag.timer = setTimeout(() => {
                drag = null;
                if (!row.isConnected) return;
                suppressClick = true;
                closeMenu();
                showSwipeMenu(row, history);
            }, 500);
        }
    });

    list.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const dx = direction * (e.clientX - drag.x);
        const dy = e.clientY - drag.y;
        if (!drag.active) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
            clearTimeout(drag.timer);
            if (Math.abs(dy) >= Math.abs(dx)) {
                drag = null;
                return;
            }
            drag.active = true;
            drag.row.setPointerCapture(e.pointerId);
            drag.row.classList.add('dragging');
        }
        // Keep the action threshold tied to finger travel as resistance increases.
        const travel = drag.start + dx;
        const limit = travel < 0 ? 116 : 60;
        const excess = Math.max(0, Math.abs(travel) - limit);
        const shift = history && travel < 0 ? 0
            : Math.sign(travel) * (Math.abs(travel) - excess + excess / (1 + excess / drag.width));
        drag.row.classList.toggle('swipe-ready', travel >= drag.width * commitFraction);
        drag.row.style.setProperty('--shift', direction * shift + 'px');
    });

    function finish(e) {
        if (drag?.id !== e.pointerId) return;
        const { row, x, start, active, width } = drag;
        clearTimeout(drag.timer);
        drag = null;
        if (!active) return;
        row.classList.remove('dragging', 'swipe-ready');
        row.style.removeProperty('--shift');
        if (e.type !== 'pointerup') return;
        suppressClick = true;
        const dx = direction * (e.clientX - x);
        if (Math.abs(dx) < 24) return;
        closeMenu();
        if (start + dx >= width * commitFraction) {
            row.querySelector(primary).click();
            suppressClick = true;
            return;
        }
        if (dx > 0 && start >= 0) row.dataset.reveal = reveal;
        if (!history && dx < 0 && start <= 0) row.dataset.reveal = 'actions';
    }
    list.addEventListener('pointerup', finish);
    list.addEventListener('pointercancel', finish);
    list.addEventListener('click', e => {
        if ((suppressClick && e.detail) || (mobile.matches && e.target.closest('[data-reveal] ' + content))) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (!suppressClick) closeMenu();
        }
        suppressClick = false;
    }, true);
    list.addEventListener('focusin', e => {
        if (!mobile.matches || !e.target.matches(':focus-visible')) return;
        closeMenu();
        const button = e.target.closest('button');
        if (button?.matches('.chapter-more')) return;
        if (button?.closest(rowSelector)) button.closest(rowSelector).dataset.reveal = button.matches(primary) ? reveal : 'actions';
    });
    list.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            list.querySelector(history ? '[data-reveal] .history-btn-resume' : '[data-reveal] .chapter-link')?.focus();
            closeMenu();
        }
    });
}

export function handleChapterListClicks(manga, onReadChange) {
    const chapterListUl = document.querySelector('.chapter-list ul');
    if (chapterListUl) {
        enableListSwipes(chapterListUl);
        chapterListUl.addEventListener('click', (e) => {
            const target = e.target;
            if (target.closest('.chapter-more')) {
                showSwipeMenu(target.closest('li'), false);
                return;
            }
            const eyeIcon = target.closest('.eye-icon');
            const downloadBtn = target.closest('.download-chapter-btn');

            if (eyeIcon) {
                e.preventDefault();
                e.stopPropagation();
                const mangaId = parseInt(eyeIcon.dataset.mangaId);
                const chapterId = parseInt(eyeIcon.dataset.chapterId);
                const chapterItem = eyeIcon.closest('li');
                
                if (eyeIcon.classList.contains('read')) {
                    removeChapterFromHistory(mangaId, chapterId);
                    eyeIcon.classList.remove('read');
                    chapterItem.classList.remove('read-chapter');
                } else {
                    const targetChapter = manga?.chapters?.find(c => c.id === chapterId);
                    addChapterToHistory(mangaId, chapterId, targetChapter?.chapter, targetChapter?.volume, false);
                    eyeIcon.classList.add('read');
                    chapterItem.classList.add('read-chapter');
                }
                eyeIcon.setAttribute('aria-pressed', eyeIcon.classList.contains('read'));
                window.gokuMotion.reveal(eyeIcon);
                chapterItem.removeAttribute('data-reveal');
                updateReadButton(manga);
                onReadChange?.();
            }

            const copyBtn = target.closest('.copy-chapter-btn');
            if (copyBtn) {
                e.preventDefault();
                e.stopPropagation();
                const url = copyBtn.dataset.chapterUrl || copyBtn.getAttribute('data-chapter-url');
                if (url) {
                    navigator.clipboard.writeText(url).then(() => {
                        copyBtn.classList.add('copied');
                        copyBtn.setAttribute('title', 'Посилання скопійовано!');
                        copyBtn.innerHTML = '<i data-lucide="check" style="width: 22px; height: 22px; color: var(--accent-color);"></i>';
                        if (window.lucide) {
                            lucide.createIcons({ root: copyBtn });
                        }
                        setTimeout(() => {
                            copyBtn.classList.remove('copied');
                            copyBtn.setAttribute('title', 'Скопіювати посилання');
                            copyBtn.innerHTML = '<i data-lucide="copy" style="width: 22px; height: 22px;"></i>';
                            if (window.lucide) {
                                lucide.createIcons({ root: copyBtn });
                            }
                        }, 2000);
                    }).catch(err => {
                        console.error('Failed to copy: ', err);
                    });
                }
            }

            if (downloadBtn) {
                e.preventDefault();
                e.stopPropagation();
                const mangaId = parseInt(downloadBtn.dataset.mangaId);
                const chapterId = parseInt(downloadBtn.dataset.chapterId);
                showDownloadOptionsModal(mangaId, chapterId);
            }
        });
    }

    const sortButton = document.querySelector('#sort-chapters-btn');
    if (sortButton) {
        sortButton.addEventListener('click', () => {
            chapterSortOrder = chapterSortOrder === 'desc' ? 'asc' : 'desc';
            sortButton.classList.toggle('asc', chapterSortOrder === 'asc');
            renderChapterList(manga, chapterSortOrder);
        });
    }
    
    // Додаємо обробник для нової кнопки
    const batchDownloadBtn = document.querySelector('#batch-download-btn');
    if(batchDownloadBtn) {
        batchDownloadBtn.addEventListener('click', () => {
            showBatchDownloadModal(manga);
        });
    }

    const readAllButton = document.querySelector('#read-all-btn');
    if(readAllButton) {
        readAllButton.addEventListener('click', () => {
            const allChaptersRead = manga.chapters.every(ch => isChapterRead(manga.id, ch.id));

            if (allChaptersRead) {
                removeAllChaptersFromHistory(manga.id);
            } else {
                addAllChaptersToHistory(manga.id);
            }
            
            renderChapterList(manga, chapterSortOrder);
            updateReadButton(manga);
            onReadChange?.();
        });
    }
}


// ДОДАЙТЕ ЦІ ДВІ НОВІ ФУНКЦІЇ ПІСЛЯ handleChapterListClicks

async function startBatchDownload(mangaId, chapters, quality) {
    const taskId = 'batch_' + mangaId + '_' + Date.now();
    const controller = new AbortController();
    const task = { title: `Пакет (${chapters.length})`, status: 'Підготовка...', percent: 0, controller };
    activeDownloads.set(taskId, task);
    updateGlobalDownloadManager();

    const allNovel = chapters.every(ch => !!ch.content);

    if (allNovel && chapters.length > 1 && quality !== 'offline') {
        try {
            const onProgress = (percent, status) => {
                task.percent = percent;
                task.status = `${status} ${Math.round(percent)}%`;
                updateGlobalDownloadManager();
            };
            await downloadMultipleChaptersAsEpub(mangaId, chapters, { onProgress, signal: controller.signal });
            activeDownloads.delete(taskId);
            updateGlobalDownloadManager();
        } catch (error) {
            if (error.message !== 'Aborted') {
                task.status = 'Помилка';
                updateGlobalDownloadManager();
                setTimeout(() => { activeDownloads.delete(taskId); updateGlobalDownloadManager(); }, 3000);
            }
        }
        return;
    }

    for (let i = 0; i < chapters.length; i++) {
        if (controller.signal.aborted) break;
        const chapter = chapters[i];
        task.title = `Розділ ${chapter.chapter} (${i+1}/${chapters.length})`;
        updateGlobalDownloadManager();

        try {
            const onProgress = (percent, status) => {
                task.percent = percent;
                task.status = `${status} ${Math.round(percent)}%`;
                updateGlobalDownloadManager();
            };

            const isNovel = !!chapter.content;
            if (quality === 'offline' || (quality === 'cbz' && !isNovel)) {
                await saveChapter(getMangaById(mangaId), chapter, quality, controller.signal, onProgress);
                await new Promise(resolve => setTimeout(resolve, 600));
            } else if (isNovel) {
                await downloadChapterAsEpub(mangaId, chapter.id, { onProgress, signal: controller.signal });
            } else {
                await downloadChapterAsPdf(mangaId, chapter.id, { quality, onProgress, signal: controller.signal });
            }
        } catch (error) {
            if (error.message === 'Aborted') break;
            if (controller.signal.aborted) break;
            task.status = error.name === 'QuotaExceededError' ? 'Бракує місця' : 'Помилка · ' + error.message;
            updateGlobalDownloadManager();
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
    
    if (!controller.signal.aborted) {
        activeDownloads.delete(taskId);
        updateGlobalDownloadManager();
    }
}


function showBatchDownloadModal(manga, single) {
    const existingModal = document.querySelector('.batch-download-modal-overlay');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.className = 'batch-download-modal-overlay';
    overlay.innerHTML = `
        <div class="batch-download-modal">
            <!-- View 1: Batch Selection -->
            <div id="batch-selection-view" class="view">
                ${menuHeader('download', 'Завантажити розділи')}
                <div class="library-batches" role="group" aria-label="Останні розділи">
                    ${[5, 10, 15].map(n => `<button data-batch="${n}" aria-label="Останні ${n} розділів">Останні<b>${n}</b></button>`).join('')}
                </div>
                <button data-batch="unread"><i data-lucide="book-open"></i>Усі непрочитані</button>
            </div>

            <!-- View 2: Quality Selection -->
            <div id="quality-selection-view" class="view hidden">
            </div>
        </div>
    `;
    mountMenu(overlay);

    let chaptersToDownload = [];
    
    const batchSelectionView = overlay.querySelector('#batch-selection-view');
    const qualitySelectionView = overlay.querySelector('#quality-selection-view');

    overlay.addEventListener('click', e => {
        if (e.target === overlay) window.gokuMotion.dismissOverlay(overlay);
    });

    batchSelectionView.addEventListener('click', e => {
        const batchType = e.target.closest('[data-batch]')?.dataset.batch;
        if (!batchType) return;
        
        const sortedChapters = [...manga.chapters].sort((a, b) => b.chapter - a.chapter);
        
        if (batchType === 'unread') {
            chaptersToDownload = [...manga.chapters]
                .filter(ch => !isChapterRead(manga.id, ch.id))
                .sort((a,b) => a.chapter - b.chapter); // Завантажувати непрочитані по порядку
        } else {
            const count = parseInt(batchType, 10);
            chaptersToDownload = sortedChapters.slice(0, count).reverse(); // reverse, щоб завантажувати від старішого до новішого
        }

        if (chaptersToDownload.length === 0) {
            alert('Немає розділів для завантаження за цим критерієм.');
            window.gokuMotion.dismissOverlay(overlay);
            return;
        }

        showFormats();
    });

    function showFormats() {
        batchSelectionView.classList.add('hidden');
        qualitySelectionView.innerHTML = formatMenu(chaptersToDownload, single);
        qualitySelectionView.classList.remove('hidden');
        window.lucide?.createIcons({root: overlay});
        qualitySelectionView.querySelector('button').focus();
    }
    if (single) {
        chaptersToDownload = [single];
        showFormats();
    }
    qualitySelectionView.addEventListener('click', e => {
        if (e.target.closest('[data-back]')) {
            if (single) return window.gokuMotion.dismissOverlay(overlay);
            qualitySelectionView.classList.add('hidden');
            batchSelectionView.classList.remove('hidden');
            return;
        }
        const qualityOption = e.target.closest('[data-quality]');
        if (!qualityOption) return;
        const quality = qualityOption.dataset.quality;

        window.gokuMotion.dismissOverlay(overlay);
        
        startBatchDownload(manga.id, chaptersToDownload, quality);
    });
}

// === КАСТОМНІ МОДАЛЬНІ ВІКНА (ПІДТВЕРДЖЕННЯ / ВВІД) ===
export function showCustomAlert(message) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'custom-dialog-overlay';
        overlay.innerHTML = `
            <div class="custom-dialog">
                <p>${message}</p>
                <div class="custom-dialog-actions">
                    <button class="button primary" id="dialog-ok">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    prepareOverlay(overlay);
        const close = () => { window.gokuMotion.dismissOverlay(overlay); resolve(); };
        overlay.querySelector('#dialog-ok').addEventListener('click', close);
    });
}

export function showCustomConfirm(message, { destructive = false } = {}) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'custom-dialog-overlay';
        overlay.innerHTML = `
            <div class="custom-dialog">
                <p>${message}</p>
                <div class="custom-dialog-actions">
                    <button class="button secondary" id="dialog-cancel">Скасувати</button>
                    <button class="button primary" id="dialog-ok">OK</button>
                </div>
            </div>
        `;
        if (destructive) {
            const confirm = overlay.querySelector('#dialog-ok');
            confirm.classList.add('destructive');
            confirm.textContent = 'Видалити';
        }
        document.body.appendChild(overlay);
    prepareOverlay(overlay);
        overlay.querySelector('#dialog-cancel').addEventListener('click', () => { window.gokuMotion.dismissOverlay(overlay); resolve(false); });
        overlay.querySelector('#dialog-ok').addEventListener('click', () => { window.gokuMotion.dismissOverlay(overlay); resolve(true); });
    });
}

export function showCustomPrompt(message, defaultValue = '') {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'custom-dialog-overlay';
        overlay.innerHTML = `
            <div class="custom-dialog">
                <p>${message}</p>
                <input type="text" id="dialog-input" value="${defaultValue}">
                <div class="custom-dialog-actions">
                    <button class="button secondary" id="dialog-cancel">Скасувати</button>
                    <button class="button primary" id="dialog-ok">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    prepareOverlay(overlay);
        const input = overlay.querySelector('#dialog-input');
        input.focus();
        
        overlay.querySelector('#dialog-cancel').addEventListener('click', () => { window.gokuMotion.dismissOverlay(overlay); resolve(null); });
        overlay.querySelector('#dialog-ok').addEventListener('click', () => { window.gokuMotion.dismissOverlay(overlay); resolve(input.value); });
    });
}

// === ПОВНІСТЮ ОНОВЛЕНА ФУНКЦІЯ КЕРУВАННЯ КАТЕГОРІЯМИ ===
export function showCategoryManagerModal(onUpdateCallback) {
    const existingModal = document.querySelector('.category-manager-overlay');
    if (existingModal) existingModal.remove();

    const bookmarks = getBookmarks();
    
    const overlay = document.createElement('div');
    overlay.className = 'category-manager-overlay';

    const palette = ['#009b78', '#57b947', '#e7aa16', '#f47632', '#e64b63', '#c24aa7', '#885ae6', '#3478ec', '#169dbb', '#788392'];
    overlay.innerHTML = `
        <div class="category-manager-modal">
            ${menuHeader('folders', 'Категорії')}
            <form class="library-form">
                <div class="library-fields">
                    <input type="text" required aria-label="Назва категорії" placeholder="Нова категорія">
                    <button type="reset" class="library-icon" aria-label="Скасувати зміни" hidden><i data-lucide="undo-2"></i></button>
                    <button type="submit" class="library-icon" aria-label="Додати категорію"><i data-lucide="plus"></i></button>
                </div>
                <div class="library-palette">
                    ${palette.map(color => `<button type="button" data-color="${color}" style="--swatch:${color}" aria-label="Колір ${color}"></button>`).join('')}
                </div>
                <div class="library-custom">
                    <button type="button" aria-expanded="false">Свій колір<i data-lucide="chevron-down"></i></button>
                    <input type="text" aria-label="HEX-код кольору" required pattern="#?[a-fA-F0-9]{6}" value="${palette[0]}" maxlength="7">
                </div>
                <div class="library-picker" hidden>
                    <div class="library-spectrum" tabindex="0" role="group" aria-label="Насиченість і яскравість. Змінюй стрілками"></div>
                    <input type="range" min="0" max="360" aria-label="Відтінок">
                </div>
            </form>
            <ul class="library-stack">${bookmarks.categories.map(() => `
                <li class="library-category">
                    <span class="library-dot"></span><strong></strong>
                    <button class="library-icon edit-cat-btn" aria-label="Редагувати"><i data-lucide="pencil"></i></button>
                    <button class="library-icon delete-cat-btn" aria-label="Видалити"><i data-lucide="trash-2"></i></button>
                </li>`).join('')}
            </ul>
        </div>
    `;
    mountMenu(overlay, bookmarks.categories);
    const list = overlay.querySelector('ul');
    const form = overlay.querySelector('form');
    const [nameInput, hex, hue] = form.querySelectorAll('input');
    const toggle = form.querySelector('.library-custom button');
    const picker = form.querySelector('.library-picker');
    const spectrum = picker.querySelector('.library-spectrum');
    const submit = form.querySelector('[type=submit]');
    const cancel = form.querySelector('[type=reset]');
    let editing = null;
    let selectedColor, saturation, brightness;
    hue.value = 0;

    toggle.onclick = () => {
        picker.hidden = !picker.hidden;
        toggle.setAttribute('aria-expanded', String(!picker.hidden));
        if (!picker.hidden) picker.scrollIntoView({ block: 'nearest' });
    };

    function displayColor(value, sync = true) {
        selectedColor = value.toLowerCase();
        if (sync) hex.value = selectedColor.toUpperCase();
        toggle.style.setProperty('--swatch', selectedColor);
        spectrum.style.backgroundColor = `hsl(${hue.value} 100% 50%)`;
        spectrum.style.setProperty('--x', saturation * 100 + '%');
        spectrum.style.setProperty('--y', (1 - brightness) * 100 + '%');
        form.querySelectorAll('[data-color]').forEach(btn =>
            btn.setAttribute('aria-pressed', btn.dataset.color === selectedColor));
    }

    function selectColor(value, sync = true) {
        if (!/^#[a-f0-9]{6}$/i.test(value)) value = palette[0];
        const [r, g, b] = value.slice(1).match(/../g).map(channel => parseInt(channel, 16));
        const max = Math.max(r, g, b);
        const delta = max - Math.min(r, g, b);
        brightness = max / 255;
        saturation = max ? delta / max : 0;
        if (delta) {
            const sector = max === r ? (g - b) / delta :
                max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
            hue.value = Math.round((sector * 60 + 360) % 360);
        }
        displayColor(value, sync);
    }

    function updateFromPicker() {
        const channels = [5, 3, 1].map(offset => {
            const k = (offset + hue.valueAsNumber / 60) % 6;
            const intensity = brightness * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1)));
            return Math.round(intensity * 255).toString(16).padStart(2, '0');
        });
        displayColor('#' + channels.join(''));
    }

    const clamp = n => Math.max(0, Math.min(1, n));
    function pickPoint(event) {
        const rect = spectrum.getBoundingClientRect();
        saturation = clamp((event.clientX - rect.left) / rect.width);
        brightness = clamp(1 - (event.clientY - rect.top) / rect.height);
        updateFromPicker();
    }
    spectrum.onpointerdown = event => {
        spectrum.setPointerCapture(event.pointerId);
        pickPoint(event);
    };
    spectrum.onpointermove = event => {
        if (spectrum.hasPointerCapture(event.pointerId)) pickPoint(event);
    };
    spectrum.onkeydown = event => {
        const step = event.shiftKey ? 0.1 : 0.01;
        switch (event.key) {
            case 'ArrowLeft': saturation = clamp(saturation - step); break;
            case 'ArrowRight': saturation = clamp(saturation + step); break;
            case 'ArrowUp': brightness = clamp(brightness + step); break;
            case 'ArrowDown': brightness = clamp(brightness - step); break;
            default: return;
        }
        event.preventDefault();
        updateFromPicker();
    };
    hue.oninput = updateFromPicker;
    form.querySelectorAll('[data-color]').forEach(btn => btn.onclick = () => selectColor(btn.dataset.color));
    hex.oninput = () => {
        if (hex.validity.valid) selectColor('#' + hex.value.replace('#', ''), false);
    };
    nameInput.oninput = () => nameInput.setCustomValidity('');
    function edit(category) {
        delete form.dataset.dirty;
        editing = category;
        nameInput.value = category?.name ?? '';
        nameInput.setCustomValidity('');
        selectColor(category?.color ?? palette[0]);
        cancel.hidden = !category;
        submit.setAttribute('aria-label', category ? 'Зберегти зміни' : 'Додати категорію');
        submit.innerHTML = `<i data-lucide="${category ? 'check' : 'plus'}"></i>`;
        window.lucide?.createIcons({ root: submit });
        for (const row of list.children) row.classList.toggle('editing', row.dataset.categoryName === category?.name);
        nameInput.focus();
    }
    selectColor(palette[0]);
    if(desktop.matches){
        overlay.addEventListener('input',()=>form.dataset.dirty='true');
        form.addEventListener('click',e=>{if(e.target.closest('[data-color]'))form.dataset.dirty='true'});
        for(const type of ['click','keydown']){
            overlay.addEventListener(type,e=>{
                const closing=type==='keydown'?e.key==='Escape':e.target===overlay||e.target.closest('[data-close]');
                if(closing && form.dataset.dirty && !window.confirm('Закрити без збереження змін?')){
                    e.preventDefault();
                    e.stopImmediatePropagation();
                }
            },true);
        }
    }
    form.onreset = e => { e.preventDefault(); edit(null); };
    overlay.addEventListener('click', e => {
        if (e.target === overlay) window.gokuMotion.dismissOverlay(overlay);
    });
    form.onsubmit = e => {
        e.preventDefault();
        const name = nameInput.value.trim();
        if (!name || bookmarks.categories.some(c => c !== editing && c.name === name)) {
            nameInput.setCustomValidity(name ? 'Така категорія вже існує' : 'Введи назву');
            nameInput.reportValidity();
            return;
        }
        if (editing) updateCategory(editing.name, name, selectedColor);
        else addCategory(name, selectedColor);
        onUpdateCallback();
        window.gokuMotion.dismissOverlay(overlay);
    };

    list.addEventListener('click', async e => {
        const editBtn = e.target.closest('.edit-cat-btn');
        const deleteBtn = e.target.closest('.delete-cat-btn');
        if (editBtn) edit(bookmarks.categories.find(c => c.name === editBtn.closest('li').dataset.categoryName));

        if (deleteBtn) {
            const li = deleteBtn.closest('li');
            const nameToDelete = li.dataset.categoryName;
            
            let shouldDelete = false;
            if (bookmarks.categories.find(c => c.name === nameToDelete).mangaIds.length > 0) {
                 shouldDelete = await showCustomConfirm(`Категорія "${nameToDelete}" не порожня. Точно хочеш її видалити? Всі закладки з неї буде втрачено.`);
            } else {
                 shouldDelete = await showCustomConfirm(`Точно хочеш видалити категорію "${nameToDelete}"?`);
            }
            
            if (!shouldDelete) return;
            
            deleteCategory(nameToDelete);
            onUpdateCallback();
            window.gokuMotion.dismissOverlay(overlay);
        }
    });
}

// Вставте цю нову функцію у файл ui.js
function showDownloadOptionsModal(mangaId, chapterId) {
    const manga = getMangaById(mangaId);
    const chapter = manga.chapters.find(c => c.id === chapterId);
    showBatchDownloadModal(manga, chapter);
}

function formatMenu(chapters, single) {
    const options = [['offline', 'database', 'Зберегти офлайн', chapters.every(ch => ch.content) ? 'Читати без інтернету' : 'Стиснуті сторінки · основна читалка']];
    if (chapters.some(ch => !ch.content)) {
        const suffix = chapters.some(ch => ch.content) ? ' + EPUB' : '';
        options.push(
            ['cbz', 'archive', 'CBZ' + suffix, 'Оригінальні сторінки для читалки'],
            ['compressed', 'download', 'PDF' + suffix, 'Стиснуті зображення · менший файл'],
            ['original', 'file-text', 'PDF' + suffix, 'Оригінальна якість']
        );
    } else options.push(['epub', 'book-open', 'EPUB', 'Електронна книга']);
    return `
        <h3>${single ? 'Розділ ' + Number(single.chapter) : 'Вибрано розділів · ' + chapters.length}</h3>
        ${options.map(([format, icon, name, hint]) => `
            <button class="format-choice" data-quality="${format}">
                <i data-lucide="${icon}"></i>
                <span>${name}<small>${hint}</small></span>
            </button>`).join('')}
        <a class="format-library" href="./offline.html"><i data-lucide="library"></i>Офлайн-бібліотека</a>
        <button class="button" data-back><i data-lucide="${single ? 'x' : 'arrow-left'}"></i>${single ? 'Скасувати' : 'Назад'}</button>`;
}

// === НАЛАШТУВАННЯ ЧИТАЛКИ ===
import { getReaderSettings, saveReaderSettings } from '../storage-manager.js';

export function initReaderSettings(readerContentWrapper, manga, isNovel) {
    const settingsBtn = document.getElementById('reader-settings-btn');
    const modal = document.getElementById('reader-settings-modal');
    const closeBtn = document.getElementById('close-settings-modal');

    if (!modal) return;

    settingsBtn?.addEventListener('click', () => modal.showModal());
    closeBtn?.addEventListener('click', () => modal.close());
    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.close();
    });

    // Tabs
    const tabsContainer = modal.querySelector('.settings-tabs');
    const tabContents = modal.querySelectorAll('.settings-tab-content');
    
    // Auto-select and hide tabs based on context
    if (tabsContainer) {
        tabsContainer.style.display = 'none'; // Завжди ховаємо вкладки
    }
    
    tabContents.forEach(c => c.classList.remove('active'));
    if (isNovel) {
        document.getElementById('novel-settings')?.classList.add('active');
        const modalTitle = modal.querySelector('h2');
        if(modalTitle) modalTitle.textContent = "Вигляд тексту";
    } else {
        document.getElementById('manga-settings')?.classList.add('active');
        const modalTitle = modal.querySelector('h2');
        if(modalTitle) modalTitle.textContent = "Налаштування читання";
    }

    let settings = getReaderSettings();
    if (!settings.mangaSpecificModes) settings.mangaSpecificModes = {};

    let currentMode = settings.mangaSpecificModes[manga.id];
    if (!currentMode) {
        // Smart defaults
        const type = manga.type ? manga.type.toLowerCase() : '';
        if (type.includes('манґа') || type.includes('manga')) {
            currentMode = 'horizontal-ltr'; // За проханням: зліва направо за замовчуванням
        } else {
            currentMode = 'vertical'; // Манхва, комікс, вебтун - вертикально
        }
    }
    settings.mangaReadingMode = currentMode;

    // DOM Elements
    const elMode = document.getElementById('setting-reading-mode');
    const elFit = document.getElementById('setting-image-fit');
    const elPreload = document.getElementById('setting-preload-images');
    const ranges = [
        ['brightness', 'brightness', 100],
        ['contrast', 'contrast', 100],
        ['reader-width', 'readerWidth', 960],
        ['page-gap', 'pageGap', 0],
        ['novel-font-size', 'novelFontSize', 1.1],
        ['novel-line', 'novelLineHeight', 1.6]
    ];
    const elTapScroll = document.getElementById('setting-tap-scroll');
    const elNovelFont = document.getElementById('setting-novel-font');
    const elNovelTheme = document.getElementById('setting-novel-theme');
    const elNovelFontVal = document.getElementById('novel-font-val');
    const elNovelLineVal = document.getElementById('novel-line-val');

    // Apply function
    const applySettings = (newSettings) => {
        saveReaderSettings(newSettings);
        settings = newSettings;
        
        const readerContent = readerContentWrapper.querySelector('.reader-content');
        if(!readerContent) return;

        // Brightness via CSS variable on the wrapper
        readerContentWrapper.style.setProperty('--reader-brightness', settings.brightness / 100);

        const readerPage = document.querySelector('.reader-page');

        if (isNovel) {
            const fontSize = settings.novelFontSize ?? 1.1;
            const spacing = settings.novelLineHeight ?? 1.6;
            readerPage.style.setProperty('--novel-size', fontSize + 'rem');
            readerPage.style.setProperty('--novel-spacing', spacing);
            readerPage.style.setProperty('--novel-font', settings.novelFontFamily === 'serif' ? 'Georgia, serif' : 'system-ui, sans-serif');
            elNovelFontVal.value = Math.round(fontSize * 100) + '%';
            elNovelLineVal.value = spacing.toLocaleString('uk-UA');

            if (readerPage) {
                readerPage.classList.add('is-novel');
                readerPage.classList.remove('novel-theme-light', 'novel-theme-dark', 'novel-theme-sepia');
                readerPage.classList.add(`novel-theme-${settings.novelTheme}`);
            }
        } else {
            if (readerPage) {
                readerPage.classList.remove('is-novel', 'novel-theme-light', 'novel-theme-dark', 'novel-theme-sepia');
            }
            
            readerContentWrapper.style.setProperty('--reader-contrast', (settings.contrast ?? 100) / 100);
            readerContentWrapper.style.setProperty('--page-gap', (settings.pageGap ?? 0) + 'px');
            readerPage?.style.setProperty('--reader-width', (settings.readerWidth ?? 960) + 'px');
            const vertical = settings.mangaReadingMode === 'vertical';
            modal.querySelector('.vertical-gap').hidden = !vertical;
            modal.querySelector('.horizontal-tap').hidden = vertical;

            // Remove previous mode classes
            readerContent.classList.remove('mode-vertical', 'mode-horizontal-ltr', 'mode-horizontal-rtl');
            readerContent.classList.add(`mode-${settings.mangaReadingMode}`);

            // Remove previous fit classes
            readerContent.classList.remove('fit-width', 'fit-height', 'fit-original');
            readerContent.classList.add(`fit-${settings.imageFit}`);
        }
    };

    const setupSegmentedControl = (el, currentValue, onChange) => {
        if (!el) return;
        const buttons = el.querySelectorAll('.segment-btn');
        const updateUI = (val) => {
            buttons.forEach(btn => {
                const selected = btn.dataset.value === String(val);
                btn.classList.toggle('active', selected);
                btn.setAttribute('aria-pressed', String(selected));
            });
        };
        updateUI(currentValue);
        el.addEventListener('click', (e) => {
            const btn = e.target.closest('.segment-btn');
            if (!btn) return;
            const val = btn.dataset.value;
            updateUI(val);
            onChange(val);
        });
    };

    // Load initial values and setup listeners
    setupSegmentedControl(elMode, currentMode, (val) => {
        settings.mangaSpecificModes[manga.id] = val;
        applySettings({...settings, mangaReadingMode: val});
    });
    setupSegmentedControl(elFit, settings.imageFit || 'width', (val) => applySettings({...settings, imageFit: val}));
    setupSegmentedControl(elPreload, settings.preloadImages ?? 3, (val) => applySettings({...settings, preloadImages: parseInt(val)}));
    setupSegmentedControl(elNovelFont, settings.novelFontFamily || 'sans-serif', (val) => applySettings({...settings, novelFontFamily: val}));
    setupSegmentedControl(elNovelTheme, settings.novelTheme || 'dark', (val) => applySettings({...settings, novelTheme: val}));

    for (const [id, key, fallback] of ranges) {
        const input = document.getElementById('setting-' + id);
        const value = document.getElementById(id + '-val');
        input.value = settings[key] ?? fallback;
        if (value) value.textContent = input.value;
        input.addEventListener('input', () => {
            if (value) value.textContent = input.value;
            applySettings({...settings, [key]: input.valueAsNumber});
        });
    }

    if(elTapScroll) {
        elTapScroll.checked = settings.tapToScroll ?? true;
        elTapScroll.addEventListener('change', (e) => applySettings({...settings, tapToScroll: e.target.checked}));
    }
    
    // Initial apply
    applySettings(settings);
    return settings;
}

export function initReaderHeaderBehavior(readerContentWrapper) {
    const header = document.querySelector('.reader-header');
    if (!header || !readerContentWrapper) return;

    const mobile = window.matchMedia('(max-width: 768px), (pointer: coarse) and (max-height: 480px)');
    let lastScrollY = window.scrollY;
    let isHeaderVisible = true;

    const handleScroll = () => {
        const currentScrollY = window.scrollY;
        // Keep chapter links reachable when the final page comes into view.
        if (mobile.matches) {
            if (currentScrollY !== lastScrollY) header.classList.remove('progress-open');
            header.classList.toggle('at-chapter-end', readerContentWrapper.getBoundingClientRect().bottom <= window.innerHeight);
        }
        
        if (currentScrollY < 50) {
            header.classList.add('is-top');
        } else {
            header.classList.remove('is-top');
        }

        // Don't hide at the very top
        if (currentScrollY < 50) {
            if (!isHeaderVisible) {
                header.classList.remove('hidden');
                isHeaderVisible = true;
            }
            lastScrollY = currentScrollY;
            return;
        }

        if (currentScrollY > lastScrollY && isHeaderVisible) {
            // Scrolling down - hide
            header.classList.add('hidden');
            isHeaderVisible = false;
        } else if (currentScrollY < lastScrollY - 10 && !isHeaderVisible) {
            // Scrolling up (with a threshold) - show
            header.classList.remove('hidden');
            isHeaderVisible = true;
        }
        lastScrollY = currentScrollY;
    };

    setReaderScrollHandler(handleScroll);

    // Click anywhere on the reader page to toggle
    const readerPage = document.querySelector('.reader-page');
    if (readerPage) {
        readerPage.addEventListener('click', (e) => {
            // Prevent toggling if clicked on a tap-zone, button, link, header, or modal
            if (e.target.closest('.tap-zone') || 
                e.target.closest('.button, button') ||
                e.target.closest('a') || 
                e.target.closest('.reader-header') || 
                e.target.closest('.modal')) {
                return;
            }

            // Check if we tapped the edges (which is used for scrolling in horizontal mode)
            const readerContentWrapper = document.querySelector('.reader-content-wrapper');
            if (readerContentWrapper && readerContentWrapper.contains(e.target)) {
                const currentSettings = getReaderSettings();
                const tapEnabled = currentSettings.tapToScroll ?? true;
                const mode = currentSettings.mangaReadingMode || 'horizontal-ltr';

                if (tapEnabled && mode.startsWith('horizontal')) {
                    const rect = readerContentWrapper.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    if (x < rect.width * 0.3 || x > rect.width * 0.7) {
                        return; // Click was on the edge, handled by tap-to-scroll
                    }
                }
            }
            
            if (mobile.matches) {
                const expanded = header.classList.toggle('progress-open');
                isHeaderVisible = expanded || window.scrollY < 50;
                header.classList.toggle('hidden', !isHeaderVisible);
                return;
            }

            // Don't toggle header if we're at the very top of the page
            if (window.scrollY < 50) return;
            
            isHeaderVisible = !isHeaderVisible;
            if (isHeaderVisible) {
                header.classList.remove('hidden');
            } else {
                header.classList.add('hidden');
            }
        });
    }
    
    // Initial check to set the correct top state
    handleScroll();
}

let readerScrollHandler = null;
export function setReaderScrollHandler(handler) {
    if (readerScrollHandler) {
        window.removeEventListener('scroll', readerScrollHandler);
    }
    readerScrollHandler = handler;
    if (handler) {
        window.addEventListener('scroll', handler, { passive: true });
    }
}
