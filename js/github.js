import DOMPurify from './vendor/purify.es.mjs';
import { marked } from './vendor/marked.mjs';
import { mountFeed } from './community.js';
import { cloudControls } from './cloud.js';

const repo = 'gokurakuteam/gokuraku-reader';
const web = 'https://github.com/' + repo;
const api = 'https://api.github.com/repos/' + repo;

function link(text, url) {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
}

function draft(label, title, body) {
    return link(label, web + '/issues/new?' + new URLSearchParams({ title, body }));
}

function panel(title) {
    const section = document.createElement('section');
    section.className = 'gh-panel';
    const heading = document.createElement('h3');
    heading.textContent = title;
    section.append(heading);
    return section;
}

function showNews(news, entries) {
    news.innerHTML = `
        <div class="release-card" role="region" aria-label="Останні новини" aria-roledescription="карусель">
            <div class="release-copy" aria-live="polite" aria-atomic="true"></div>
            <div class="release-actions">
                <button type="button">Читати далі</button>
                <button type="button">Усі новини</button>
            </div>
            <div class="release-nav">
                <button type="button" aria-label="Попередня новина">‹</button>
                <div></div>
                <button type="button" aria-label="Наступна новина">›</button>
            </div>
        </div>
        <dialog class="release-sheet" aria-label="Усі новини">
            <header><strong>Новини Gokuraku</strong><button type="button" aria-label="Закрити">×</button></header>
            <div></div>
        </dialog>`;
    const card = news.firstElementChild;
    const sheet = news.lastElementChild;
    const list = sheet.lastElementChild;
    const copy = card.querySelector('.release-copy');
    const nav = card.lastElementChild;
    const [read, all, prev, next] = card.querySelectorAll('button');
    const slides = entries.slice(0, 5);
    let current = 0;
    for (const entry of entries) list.append(entry.details);

    function openSheet(selected) {
        for (const entry of entries) entry.details.open = entry === selected;
        sheet.showModal();
        list.scrollTop = 0;
        if (selected) {
            selected.details.firstElementChild.focus({ preventScroll: true });
            list.scrollTop = selected.details.offsetTop - list.firstElementChild.offsetTop;
        }
    }
    read.onclick = () => openSheet(slides[current]);
    all.onclick = () => openSheet();
    sheet.querySelector('button').onclick = () => sheet.close();
    sheet.onclick = event => {
        if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close();
    };

    const dots = slides.map((entry, index) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Новина ' + (index + 1) + ' з ' + slides.length);
        dot.onclick = () => select(index);
        nav.querySelector('div').append(dot);
        return dot;
    });
    function select(index) {
        current = (index + slides.length) % slides.length;
        const { heading, preview, thumbnail } = slides[current];
        card.querySelector('.release-thumbnail')?.remove();
        if (thumbnail) card.prepend(thumbnail);
        copy.replaceChildren(heading.cloneNode(true), preview);
        dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === current)));
    }
    select(0);
    if (slides.length === 1) {
        nav.hidden = all.hidden = true;
        return;
    }
    prev.onclick = () => select(current - 1);
    next.onclick = () => select(current + 1);
    card.onkeydown = event => {
        if (event.key === 'ArrowLeft') prev.click();
        if (event.key === 'ArrowRight') next.click();
    };
    let start;
    card.ontouchstart = event => { start = event.touches.length === 1 ? event.touches[0] : null; };
    card.ontouchend = event => {
        if (!start) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - start.clientY) * 1.5)) {
            select(current + (dx < 0 ? 1 : -1));
        }
        start = null;
    };
}

export function community(main) {
    const section = panel('Новини Gokuraku');
    const news = document.createElement('div');
    news.className = 'release-list';
    news.textContent = 'Завантажуємо новини…';
    section.append(news);
    const poll = document.createElement('section');
    main.append(section, poll);
    mountFeed(poll, 'poll');
    fetch(api + '/releases?per_page=20').then(r => {
        if (!r.ok) throw Error();
        return r.json();
    }).then(items => {
        news.replaceChildren();
        const dateFormat = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'long' });
        const entries = [];
        for (const [index, item] of items.entries()) {
            const details = document.createElement('details');
            details.className = 'release-news';
            const title = document.createElement('summary');
            const heading = document.createElement('span');
            heading.className = 'release-heading';
            if (index === 0) {
                const label = document.createElement('span');
                label.className = 'release-latest';
                label.textContent = 'Остання новина';
                heading.append(label);
            }
            if (item.published_at) {
                const date = document.createElement('time');
                date.dateTime = item.published_at;
                date.textContent = dateFormat.format(new Date(item.published_at));
                heading.append(date);
            }
            const name = document.createElement('strong');
            name.textContent = item.name || item.tag_name;
            heading.append(name);
            title.append(heading);
            const body = document.createElement('div');
            body.className = 'release-body';
            body.innerHTML = DOMPurify.sanitize(marked.parse(item.body?.trim() || 'Опису до цієї новини немає.'), {
                ALLOWED_TAGS: ['p','h1','h2','h3','h4','strong','em','del','br','hr','ul','ol','li','pre','code','blockquote','a','img','input'],
                ALLOWED_ATTR: ['href','src','alt','type','checked','disabled']
            });
            for (const box of body.querySelectorAll('input')) {
                if (box.type !== 'checkbox') box.remove();
                else box.disabled = true;
            }
            for (const img of body.querySelectorAll('img')) {
                if (!img.src.startsWith('https://')) img.remove();
                else img.loading = 'lazy';
            }
            for (const a of body.querySelectorAll('a')) {
                const href = a.getAttribute('href') || '';
                if (/^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(href)) a.href = 'https://' + href;
                else if (!/^https?:\/\//i.test(href)) a.removeAttribute('href');
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            }
            const preview = document.createElement('span');
            preview.className = 'release-preview';
            preview.textContent = Array.from(body.children)
                .map(node => node.textContent.trim()).filter(Boolean).join(' · ');
            details.append(title, body, link('На GitHub ↗', web + '/releases/tag/' + encodeURIComponent(item.tag_name)));
            const [thumbnail, cover] = body.querySelectorAll('img');
            if (thumbnail) {
                thumbnail.className = 'release-thumbnail';
                thumbnail.onerror = () => { thumbnail.hidden = true; };
            }
            if (cover) {
                cover.className = 'release-cover';
                cover.alt = '';
                cover.onerror = () => cover.remove();
                title.prepend(cover);
            }
            thumbnail?.remove();
            for (const wrapper of body.querySelectorAll('a, p')) {
                if (!wrapper.textContent.trim() && !wrapper.querySelector('img, input')) wrapper.remove();
            }
            entries.push({ heading, preview, details, thumbnail });
        }
        if (entries.length) showNews(news, entries);
        else news.textContent = 'Новин поки немає.';
    }).catch(() => { news.textContent = 'Стрічка новин тимчасово недоступна.'; });
}

export function reportError(parent, manga, chapter) {
    if (!parent) return;
    const label = manga.title + (chapter ? ' · розділ ' + chapter.chapter : '');
    const prompt = chapter
        ? 'На якій сторінці помилка?\n\nНаведіть фразу або опишіть проблему із зображенням.\n\nВаш варіант виправлення (за бажанням)\n'
        : 'Що потрібно змінити на сторінці тайтлу (назву, опис, обкладинку чи список розділів)?\n\nОпишіть неточність і вкажіть правильні дані, якщо вони відомі.\n';
    const report = draft(chapter ? 'Повідомити про помилку в розділі ↗' : 'Повідомити про неточність у тайтлі ↗',
        '[Помилка] ' + label, label + '\n' + location.href + '\n\n' + prompt);
    report.className = 'gh-report';
    parent.append(report);
}

export function account(main) {
    const card = panel('Хмарна синхронізація');
    main.querySelector('.backup-card').after(card);
    const profile = document.createElement('section');
    profile.className = 'gh-panel profile-card';
    main.prepend(profile);
    cloudControls(card, profile);
}
