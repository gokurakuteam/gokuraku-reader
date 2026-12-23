import { getHistory, getBookmarks, addBookmark, removeBookmark } from '../storage-manager.js';

export const desktop = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine)');
function element(parent, tag, text = '', cls = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
}
function button(parent, text, action) {
    const btn = element(parent, 'button', text);
    btn.type = 'button';
    btn.onclick = action;
    return btn;
}
function setIcon(btn, label, path) {
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
function popup(label) {
    const dialog = element(document.fullscreenElement || document.body, 'dialog', '', 'reading-dialog');
    dialog.setAttribute('aria-label', label);
    const heading = element(dialog, 'div', '', 'reading-heading');
    element(heading, 'strong', label);
    setIcon(button(heading, '', () => dialog.close()), 'Закрити', 'M6 6l12 12M18 6L6 18');
    dialog.onclose = () => dialog.remove();
    dialog.onclick = (e) => {
        const box = dialog.getBoundingClientRect();
        if (
            e.target === dialog &&
            (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
        )
            dialog.close();
    };
    dialog.showModal();
    return dialog;
}
window.addEventListener('hashchange', () =>
    document.querySelectorAll('.reading-dialog').forEach((d) => d.close()),
);

export function chapterTools(list, manga, chapters) {
    let bar = list.previousElementSibling;
    if (!bar?.classList.contains('chapter-tools')) {
        bar = document.createElement('form');
        bar.className = 'reading-tools chapter-tools';
        bar.innerHTML =
            '<input inputmode="decimal" placeholder="№ розділу" aria-label="Номер розділу" required><button>Перейти</button><label><input type="checkbox"> Тільки непрочитані</label><small role="status"></small>';
        list.before(bar);
        const [number, filter] = bar.querySelectorAll('input');
        const status = bar.querySelector('small');
        bar.refresh = () => {
            let count = 0;
            for (const row of list.children) {
                row.hidden = filter.checked && row.classList.contains('read-chapter');
                if (!row.hidden) count++;
            }
            status.textContent = count ? '' : 'Усі розділи прочитано';
        };
        filter.onchange = bar.refresh;
        bar.onsubmit = (e) => {
            e.preventDefault();
            const row = [...list.children].find(
                (r) => Number(r.dataset.number) === Number(number.value.replace(',', '.')),
            );
            if (!row) {
                status.textContent = 'Розділ не знайдено';
                return;
            }
            if (row.hidden) filter.checked = false;
            bar.refresh();
            row.querySelector('.chapter-link').focus({ preventScroll: true });
            row.scrollIntoView({ block: 'center' });
        };
        new MutationObserver(bar.refresh).observe(list, {
            attributes: true,
            attributeFilter: ['class'],
            subtree: true,
        });
    }
    const history = getHistory().filter((h) => h.mangaId === manga.id);
    const last =
        history.find((h) => h.opened !== false)?.chapterId ??
        history.find((h) => h.lastOpened != null)?.lastOpened;
    chapters.forEach((ch, i) => {
        const row = list.children[i];
        row.dataset.number = ch.chapter;
        if (last === ch.id) {
            row.classList.add('reading-current');
            element(row.querySelector('.chapter-info-col'), 'small', 'Останнє читання');
        }
    });
    bar.refresh();
}

export function previewCover(img) {
    const urls = [
        ...new Set([img.src, ...Array.from(document.querySelectorAll('.covers-grid img'), (i) => i.src)]),
    ];
    const dialog = popup('Обкладинки');
    dialog.classList.add('cover-preview');
    const picture = element(dialog, 'img');
    picture.alt = img.alt;
    const controls = element(dialog, 'div', '', 'reading-tools');
    let index = 0;
    function show(step) {
        index = (index + step + urls.length) % urls.length;
        picture.src = urls[index];
    }
    show(0);
    if (urls.length > 1) {
        button(controls, '← Назад', () => show(-1));
        button(controls, 'Далі →', () => show(1));
        dialog.onkeydown = (e) => {
            if (['ArrowLeft', 'ArrowRight'].includes(e.key)) show(e.key === 'ArrowLeft' ? -1 : 1);
        };
    }
    button(controls, 'Завантажити', async () => {
        const url = picture.src;
        try {
            const response = await fetch(url);
            if (!response.ok) throw Error();
            const blob = await response.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'cover.' + (blob.type.split('/')[1] || 'jpg');
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        } catch {
            if (!controls.querySelector('a')) element(controls, 'a', 'Відкрити й зберегти вручну');
            Object.assign(controls.querySelector('a'), { href: url, target: '_blank', rel: 'noopener' });
        }
    });
}

export function readerTools(content, manga, chapter, link) {
    const page = content.closest('.reader-page');
    const header = page.querySelector('.reader-header');
    const list = button(header, '', () => {
        const dialog = popup('Розділи');
        for (const ch of manga.chapters) {
            const a = element(dialog, 'a', 'Розділ ' + ch.chapter + (ch.title ? ' · ' + ch.title : ''));
            a.href = ch.externalUrl || link(ch);
            if (ch === chapter) a.setAttribute('aria-current', 'page');
            a.onclick = () => dialog.close();
        }
        dialog.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    });
    setIcon(list, 'Список розділів', 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5');
    list.className = 'reader-header-circle chapter-list-btn';
    header.insertBefore(list, header.querySelector('#reader-settings-btn'));
    const meter = element(header, 'div', '', 'reading-meter');
    const percent = element(meter, 'span');
    percent.setAttribute('aria-hidden', 'true');
    const dock = element(page, 'div', '', 'reading-dock');
    const progress = element(dock, 'progress', '', 'reading-progress');
    const mobilePercent = element(dock, 'span');
    mobilePercent.setAttribute('aria-hidden', 'true');
    const track = element(meter, 'div', '', 'reading-track');
    progress.setAttribute('aria-label', 'Прогрес читання');
    progress.max = 1;
    function update() {
        const rect = content.getBoundingClientRect();
        const width = content.matches('.mode-horizontal-ltr,.mode-horizontal-rtl')
            ? content.scrollWidth - content.clientWidth
            : 0;
        const fraction =
            width > 2
                ? Math.abs(content.scrollLeft) / width
                : (innerHeight - rect.top) / Math.max(1, rect.height);
        progress.value = Math.min(1, Math.max(0, fraction));
        const label = Math.floor(progress.value * 100) + '%';
        if (percent.textContent !== label) {
            percent.textContent = label;
            mobilePercent.textContent = label;
            track.style.setProperty('--read', label);
        }
    }
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    const resize = new ResizeObserver(update);
    resize.observe(content);
    update();
    window.addEventListener('scroll', update, options);
    content.addEventListener('scroll', () => {
        header.classList.remove('progress-open');
        update();
    }, options);
    window.addEventListener('resize', update, options);
    window.addEventListener(
        'hashchange',
        () => {
            resize.disconnect();
            controller.abort();
        },
        { once: true },
    );
    const rail = element(page, 'div', '', 'reading-rail');
    const move = (dir) => {
        const target = page.querySelector('.' + dir + '-chapter-btn');
        if (target.style.display !== 'none') target.click();
    };
    for (const [dir, label, path] of [
        ['prev', 'Попередній розділ', 'M20 12H4m7-7-7 7 7 7'],
        ['next', 'Наступний розділ', 'M4 12h16m-7-7 7 7-7 7'],
    ]) {
        if (page.querySelector('.' + dir + '-chapter-btn').style.display !== 'none')
            setIcon(button(rail, '', () => move(dir)), label, path);
    }
    const help = () => {
        const dialog = popup('Гарячі клавіші');
        dialog.classList.add('shortcut-dialog');
        function group(title) {
            element(dialog, 'h3', title);
            return element(dialog, 'dl');
        }
        function shortcut(section, action, keys, separator = ' / ') {
            const row = element(section, 'div');
            element(row, 'dt', action);
            const combo = element(row, 'dd');
            keys.forEach((key, index) => {
                if (index) combo.append(separator);
                element(combo, 'kbd', key);
            });
        }
        const navigation = group('Навігація');
        shortcut(navigation, 'Попередній розділ', ['←']);
        shortcut(navigation, 'Наступний розділ', ['→']);
        shortcut(navigation, 'Гортати вперед', ['Space']);
        shortcut(navigation, 'Гортати назад', ['Shift', 'Space'], ' + ');
        shortcut(navigation, 'На початок / у кінець', ['Home', 'End']);
        const view = group('Вигляд і керування');
        if (!chapter.content) shortcut(view, 'Звузити / розширити', ['−', '+']);
        shortcut(view, 'Повний екран', ['F']);
        shortcut(view, 'Сховати / показати панелі', ['H']);
        shortcut(view, 'Налаштування', ['S']);
        shortcut(view, 'Відкрити довідку', ['?']);
        shortcut(view, 'Закрити вікно', ['Esc']);
    };
    setIcon(button(rail, '', help), 'Клавіші', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2');
    const hide = () => {
        if (page.classList.toggle('reading-quiet')) {
            const hint = element(page, 'div', 'Повернути панелі — H або Esc', 'quiet-hint');
            setTimeout(() => hint.remove(), 2500);
        }
    };
    setIcon(button(rail, '', hide), 'Сховати панелі (H)', 'M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6');
    document.addEventListener(
        'keydown',
        (e) => {
            if (
                !desktop.matches ||
                e.defaultPrevented ||
                e.ctrlKey ||
                e.altKey ||
                e.metaKey ||
                e.repeat ||
                e.target.closest('input,textarea,select,[contenteditable],dialog') ||
                document.querySelector(
                    'dialog[open],.modal-overlay.open,.custom-dialog-overlay,.library-menu',
                )
            )
                return;
            const key = { KeyH: 'h', KeyF: 'f', KeyS: 's' }[e.code] || e.key.toLowerCase();
            if (
                content.matches('.mode-horizontal-ltr,.mode-horizontal-rtl') &&
                [' ', 'home', 'end'].includes(key) &&
                !e.target.closest('button,a')
            ) {
                e.preventDefault();
                const sign = content.matches('.mode-horizontal-rtl') ? -1 : 1;
                if (key === ' ')
                    content.scrollBy({ left: sign * content.clientWidth * (e.shiftKey ? -1 : 1) });
                else content.scrollLeft = key === 'home' ? 0 : sign * content.scrollWidth;
            }
            if (key === 'escape') page.classList.remove('reading-quiet');
            if (key === 'h') hide();
            if (key === '?') help();
            if (key === 'f')
                document.fullscreenElement
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen?.();
            if (key === 's') page.querySelector('#reader-settings-btn').click();
            if (key === 'arrowleft' || key === 'arrowright') {
                e.preventDefault();
                move(key === 'arrowleft' ? 'prev' : 'next');
            }
            if (['+', '=', '-'].includes(key) && !chapter.content) {
                const width = page.querySelector('#setting-reader-width');
                key === '-' ? width.stepDown() : width.stepUp();
                width.dispatchEvent(new Event('input', { bubbles: true }));
                width.dispatchEvent(new Event('change', { bubbles: true }));
            }
        },
        options,
    );
}

document.addEventListener('pointerdown', (event) => {
    for (const menu of document.querySelectorAll('.collection-sort[open]')) {
        if (!menu.contains(event.target)) menu.open = false;
    }
});

export function collection(container, refresh, confirm) {
    const saved = !!refresh;
    let bar = container.previousElementSibling;
    if (!bar?.classList.contains('collection-tools')) {
        bar = document.createElement('div');
        bar.className = 'reading-tools collection-tools';
        bar.innerHTML =
            '<input type="search" placeholder="Пошук за назвою" aria-label="Пошук за назвою"><details class="collection-sort"><summary></summary><div role="group" aria-label="Сортування"></div></details><small role="status"></small>';
        const menu = bar.querySelector('details');
        const trigger = menu.querySelector('summary');
        const choices = menu.querySelector('div');
        menu.onfocusout = (event) => {
            if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
        };
        menu.onkeydown = (event) => {
            if (event.key === 'Escape' && menu.open) {
                event.preventDefault();
                menu.open = false;
                trigger.focus();
            }
        };
        const labels = { recent: 'Останнє читання', name: 'За назвою', added: 'Дата додавання' };
        function selectSort(key) {
            trigger.textContent = labels[key];
            trigger.setAttribute('aria-label', 'Сортування: ' + labels[key]);
            for (const option of choices.children) {
                option.setAttribute('aria-pressed', String(option.value === key));
            }
        }
        for (const [key, label] of Object.entries(labels)) {
            button(choices, label, () => {
                selectSort(key);
                menu.open = false;
                trigger.focus();
                menu.dispatchEvent(new Event('change'));
            }).value = key;
        }
        selectSort(saved ? 'added' : 'recent');
        container.before(bar);
    }
    const search = bar.querySelector('input'),
        sort = bar.querySelector('.collection-sort');
    const data = getBookmarks();
    const recent = new Map(),
        first = new Map();
    for (const entry of getHistory()) {
        const date = Date.parse(entry.timestamp);
        if (!recent.has(entry.mangaId)) recent.set(entry.mangaId, date);
        first.set(
            entry.mangaId,
            Math.min(first.get(entry.mangaId) ?? Infinity, Date.parse(entry.firstAdded || entry.timestamp)),
        );
    }
    const rows = [...container.querySelectorAll(saved ? 'manga-card' : '.history-row')].map((node, i) => {
        const id = Number(saved ? node.dataset.id : node.querySelector('.history-card').dataset.mangaId);
        const name = saved ? node.getAttribute('name') : node.querySelector('h3').textContent.trim();
        return {
            node,
            id,
            name,
            recent: recent.get(id) || 0,
            added: saved ? data.addedAt?.[id] || i : first.get(id) || 0,
        };
    });
    function update() {
        const key = sort.querySelector('[aria-pressed="true"]').value;
        const query = search.value.trim().toLowerCase();
        rows.sort((a, b) => (key === 'name' ? a.name.localeCompare(b.name, 'uk') : b[key] - a[key]));
        let count = 0;
        for (const row of rows) {
            row.node.hidden = !row.name.toLowerCase().includes(query);
            if (!row.node.hidden) count++;
            row.node.parentNode.append(row.node);
        }
        bar.querySelector('small').textContent = query ? 'Знайдено: ' + count : '';
        if (saved) container.classList.toggle('search-all', !!query);
    }
    search.oninput = sort.onchange = update;
    update();
    if (!saved) return;
    bar.querySelector('.bulk')?.remove();
    const bulk = element(bar, 'div', '', 'reading-tools bulk');
    const selected = new Set();
    const choose = button(bulk, 'Вибрати', () => {
        const active = container.classList.toggle('choosing');
        choose.textContent = active ? 'Скасувати' : 'Вибрати';
        actions.hidden = !active;
        selected.clear();
        for (const { node } of rows) node.classList.remove('picked');
        count.textContent = '0';
    });
    container.classList.remove('choosing');
    const actions = element(bulk, 'div', '', 'reading-tools');
    actions.hidden = true;
    const count = element(actions, 'strong', '0');
    const target = element(actions, 'select');
    target.setAttribute('aria-label', 'Категорія призначення');
    for (const cat of data.categories) target.add(new Option(cat.name, cat.name));
    button(actions, 'Перенести', () => {
        if (!selected.size) return;
        for (const id of selected) addBookmark(id, target.value);
        refresh();
    });
    button(actions, 'Видалити', async () => {
        if (
            !selected.size ||
            !(await confirm('Видалити вибрані закладки (' + selected.size + ')?', { destructive: true }))
        )
            return;
        for (const id of selected) removeBookmark(id);
        refresh();
    });
    let moving;
    for (const { node, id } of rows) {
        node.addEventListener(
            'click',
            (e) => {
                if (!container.classList.contains('choosing')) return;
                e.preventDefault();
                e.stopImmediatePropagation();
                if (node.classList.toggle('picked')) selected.add(id);
                else selected.delete(id);
                count.textContent = selected.size;
            },
            true,
        );
        if (desktop.matches) {
            node.draggable = true;
            node.ondragstart = (e) => {
                if (container.classList.contains('choosing')) {
                    e.preventDefault();
                    return;
                }
                moving = id;
                e.dataTransfer.setData('text/plain', String(id));
            };
            node.ondragend = () => (moving = undefined);
        }
    }
    for (const tab of document.querySelectorAll('.category-tab')) {
        tab.ondragover = (e) => {
            if (moving != null) e.preventDefault();
        };
        tab.ondrop = (e) => {
            if (moving == null) return;
            e.preventDefault();
            addBookmark(moving, tab.dataset.category);
            refresh();
        };
    }
}

document.addEventListener('keydown', (e) => {
    if (
        !desktop.matches ||
        e.defaultPrevented ||
        e.altKey ||
        e.target.closest('input,textarea,select,[contenteditable]') ||
        e.composedPath()[0].matches?.('input,textarea') ||
        document.querySelector('dialog[open],.modal-overlay.open,.custom-dialog-overlay,.library-menu')
    )
        return;
    if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        const input = document.querySelector('app-header')?.shadowRoot?.querySelector('#header-search-input');
        if (input?.getClientRects().length && !document.querySelector('.reader-page')) {
            e.preventDefault();
            input.focus();
        }
    }
});
