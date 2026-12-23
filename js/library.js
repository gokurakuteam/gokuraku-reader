import { initTheme } from './theme.js';
import { library } from './offline.js';
import { getHistory } from '../storage-manager.js';

initTheme();
const shelf = document.querySelector('#shelf');
const search = document.querySelector('input[type=search]');
const dialog = document.querySelector('dialog');
const count = document.querySelector('#count');
const error = document.querySelector('#error');
const chapter = document.querySelector('#chapter');
const collator = new Intl.Collator('uk', {numeric: true});
let entries = [];
let selected;

function render() {
    const query = search.value.trim().toLowerCase();
    const groups = new Map();
    const read = new Set(getHistory().map(item => item.mangaId + '/' + item.chapterId));
    shelf.replaceChildren();
    let matches = 0;
    for (const entry of entries) {
        const [label, mangaId, chapterId] = entry;
        if (!label.toLowerCase().includes(query)) continue;
        matches++;
        const title = label.replace(/ · (?:Том [^·]+ · )?Розділ [^·]+$/, '');
        const name = mangaId < 0 ? 'Читати' : label.slice(title.length + 3) || label;
        if (!groups.has(mangaId)) {
            const group = document.createElement('details');
            group.open = !!query || !groups.size;
            const summary = document.createElement('summary');
            summary.innerHTML = '<i data-lucide="bookmark"></i><strong></strong><small></small><i data-lucide="chevron-down"></i>';
            summary.querySelector('strong').textContent = title;
            group.append(summary);
            shelf.append(group);
            groups.set(mangaId, group);
        }
        const group = groups.get(mangaId);
        const row = chapter.content.firstElementChild.cloneNode(true);
        const link = row.querySelector('a');
        link.href = `index.html#reader?offline=1&mangaId=${mangaId}&chapterId=${chapterId}`;
        link.querySelector('span').textContent = name;
        link.setAttribute('aria-label', label);
        if (read.has(mangaId + '/' + chapterId)) {
            link.querySelector('i').dataset.lucide = 'check';
            link.setAttribute('aria-label', label + ', прочитано');
            link.className = 'read';
        }
        const remove = row.querySelector('button');
        remove.setAttribute('aria-label', 'Видалити ' + label);
        remove.onclick = () => {
            selected = { entry, row };
            dialog.querySelector('p').textContent = label;
            dialog.returnValue = '';
            dialog.showModal();
        };
        group.append(row);
        group.querySelector('small').textContent = group.childElementCount - 1;
    }
    count.textContent = query ? 'Знайдено розділів · ' + matches : 'На пристрої · ' + entries.length + ' розд.';
    document.querySelector('#empty').hidden = !!entries.length;
    document.querySelector('#search').hidden = !entries.length;
    if (entries.length && !matches) shelf.textContent = 'Нічого не знайдено. Спробуй іншу назву або номер.';
    window.lucide?.createIcons();
}

async function refresh() {
    try {
        entries = (await library('getAllKeys')).sort((a,b) => collator.compare(a[0], b[0]));
        if (!entries.length) search.value = '';
        const firstLoad = !shelf.childElementCount;
        render();
        if (firstLoad && entries.length) window.gokuMotion.reveal(shelf);
        updateSpace();
        error.hidden = true;
    } catch {
        count.textContent = '';
        error.hidden = false;
    }
}

dialog.onclose = async () => {
    if (dialog.returnValue !== 'delete') return;
    try {
        const { entry, row } = selected;
        await library('delete', entry);
        if (row.isConnected && !window.gokuMotion.matches && row.animate) {
            const frames = window.gokuMotion.light ? [{ opacity: 1 }, { opacity: 0 }] : [
                { opacity: 1, height: row.offsetHeight + 'px' },
                { opacity: 0, height: '0px', paddingBlock: '0px' }
            ];
            row.style.overflow = 'hidden';
            await row.animate(frames, { duration: 180, fill: 'forwards' }).finished.catch(() => {});
        }
        await refresh();
    } catch {
        error.hidden = false;
    }
};
search.oninput = render;
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();

const picker = document.querySelector('input[type=file]');
const add = document.querySelector('#add');
const feedback = document.querySelector('#feedback');
add.onclick = () => picker.click();
picker.onchange = async () => {
    const files = [...picker.files];
    picker.value = '';
    add.disabled = true;
    const results = [];
    try {
        const {importBook} = await import('./book-import.js');
        for (const file of files) {
            feedback.textContent = 'Імпортування · ' + file.name;
            try {
                await importBook(file);
                results.push('Додано · ' + file.name);
            } catch (error) {
                const message = error.name === 'QuotaExceededError' ? 'Недостатньо місця'
                    : error.name === 'Error' ? error.message : 'Не вдалося прочитати файл';
                results.push(file.name + ' · ' + message);
            }
        }
        feedback.textContent = results.join('\n');
        search.value = '';
        await refresh();
    } catch {
        feedback.textContent = 'Не вдалося завантажити модуль імпорту. Онови сторінку.';
    } finally {
        add.disabled = false;
    }
};

function formatSpace(bytes) {
    const gib = bytes >= 1024 ** 3;
    const value = bytes / 1024 ** (gib ? 3 : 2);
    return value.toLocaleString('uk', {maximumFractionDigits: 2}) + (gib ? ' ГіБ' : ' МіБ');
}

async function updateSpace() {
    const storage = document.querySelector('#storage');
    try {
        const {quota, usage} = await navigator.storage.estimate();
        if (!Number.isFinite(quota) || quota <= 0 || !Number.isFinite(usage)) return;
        const free = Math.max(0, quota - usage);
        const ratio = free / quota;
        const percent = ratio.toLocaleString('uk', {style: 'percent', maximumFractionDigits: 1});
        document.querySelector('#space').textContent = '≈ ' + formatSpace(free) + ' з ' + formatSpace(quota) + ' · ' + percent;
        storage.querySelector('progress').value = ratio;
        storage.classList.toggle('low', ratio < 0.1);
        storage.hidden = false;
    } catch {
        storage.hidden = true;
    }
}

window.addEventListener('focus', updateSpace);
