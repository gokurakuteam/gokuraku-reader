const fmt = (n) => n.toLocaleString('uk-UA');
const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
const trend = (n, old) =>
    old
        ? Intl.NumberFormat('uk-UA', {
              style: 'percent',
              signDisplay: 'exceptZero',
          }).format((n - old) / old)
        : n
          ? 'нові'
          : '—';
const dayName = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const shortDate = (iso) =>
    new Date(iso).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    });
function add(parent, tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
}
function search(parent, label) {
    const field = add(parent, 'input');
    field.type = 'search';
    field.placeholder = label;
    field.setAttribute('aria-label', label);
    return field;
}
function table(parent, headers, rows) {
    parent.replaceChildren();
    if (!rows.length) return add(parent, 'small', 'Немає записів');
    const grid = add(parent, 'table');
    const head = add(add(grid, 'thead'), 'tr');
    headers.forEach((h) => add(head, 'th', h));
    const body = add(grid, 'tbody');
    for (const cells of rows) {
        const row = add(body, 'tr');
        cells.forEach((value, i) => (add(row, 'td', value).dataset.label = headers[i]));
    }
}
// Keep each chart a single tab stop, with arrow navigation inside.
function navigateChart(chart, columns) {
    const cells = [...chart.querySelectorAll('button')];
    cells.forEach((cell, i) => {
        cell.tabIndex = i ? -1 : 0;
        cell.onkeydown = (event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
            if (!step || !cells[i + step]) return;
            event.preventDefault();
            cell.tabIndex = -1;
            cells[i + step].tabIndex = 0;
            cells[i + step].focus();
        };
    });
}
function bars(parent, items) {
    const readout = add(parent, 'small');
    const chart = add(parent, 'div', null, 'stat-bars');
    const max = Math.max(...items.map((i) => i.n));
    const peak = items.find((i) => i.n === max);
    readout.textContent = max ? 'Пік · ' + peak.label + ' — ' + fmt(max) : 'За цей період записів немає';
    items.forEach(({ label, n, axis }) => {
        const bar = add(chart, 'button');
        bar.type = 'button';
        bar.title = label + ' — ' + fmt(n);
        bar.setAttribute('aria-label', bar.title);
        bar.onfocus = bar.onclick = bar.onmouseenter = () => (readout.textContent = bar.title);
        add(bar, 'i').style.height = (max ? (n / max) * 100 : 0) + '%';
        if (n && n === max) bar.className = 'peak';
        if (axis) add(bar, 'span', axis);
    });
    navigateChart(chart, 1);
}
function activity(block, data, chapters) {
    const end = Date.parse(data.today);
    const daily = Array.from({ length: 30 }, (_, i) => {
        const day = new Date(end - (29 - i) * 86400000).toISOString().slice(0, 10);
        return {
            label: shortDate(day),
            n: sum(
                data.hours.filter((h) => h.day === day),
                'n',
            ),
            axis: [1, 8, 15, 22, 28].includes(i) ? day.slice(-2) : '',
        };
    });
    const graphs = add(block, 'div', null, 'stat-pair');
    const days = add(graphs, 'section');
    add(days, 'h3', 'Відкриття за 30 днів');
    bars(days, daily);
    const months = add(graphs, 'section');
    add(months, 'h3', 'Релізи за 12 місяців');
    bars(
        months,
        Array.from({ length: 12 }, (_, i) => {
            const date = new Date(end);
            date.setUTCDate(1);
            date.setUTCMonth(date.getUTCMonth() - 11 + i);
            const key = date.toISOString().slice(0, 7);
            return {
                label: date.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
                n: chapters.filter((c) => c.date?.startsWith(key)).length,
                axis: key.slice(-2),
            };
        }),
    );
    const heat = add(block, 'section');
    add(heat, 'h3', 'Коли читають · 30 днів');
    const counts = Array(168).fill(0);
    for (const h of data.hours) counts[((new Date(h.day).getUTCDay() + 6) % 7) * 24 + h.hour] += h.n;
    const max = Math.max(...counts);
    const info = add(heat, 'small');
    const grid = add(heat, 'div', null, 'stat-heat');
    add(grid, 'span');
    for (let i = 0; i < 24; i++) add(grid, 'span', i % 3 ? '' : i);
    counts.forEach((n, i) => {
        const day = dayName[Math.floor(i / 24)];
        if (!(i % 24)) add(grid, 'span', day);
        const cell = add(grid, 'button');
        cell.type = 'button';
        cell.title = day + ' · ' + (i % 24) + ':00 — ' + fmt(n);
        cell.setAttribute('aria-label', cell.title);
        cell.style.setProperty('--level', (max ? 8 + (92 * n) / max : 8) + '%');
        cell.onclick = cell.onfocus = cell.onmouseenter = () => (info.textContent = cell.title);
        if (i === counts.indexOf(max))
            info.textContent = max ? 'Пік за Києвом · ' + cell.title : 'Відкриттів поки немає';
    });
    navigateChart(grid, 24);
    add(heat, 'small', 'Чим насиченіший колір, тим більше відкриттів. Час за Києвом.');
}
function chapterCards(parent, chapters, mode) {
    if (!chapters.length) return add(parent, 'small', 'Немає записів');
    const ranked = mode === 'best';
    const metric = ranked ? 'reactions' : 'readers';
    const peak = Math.max(1, ...chapters.map((c) => c[metric]));
    const list = add(parent, 'div', null, 'stat-releases');
    chapters.forEach((c, i) => {
        const card = add(list, 'div', null, 'stat-release');
        if (ranked) add(card, 'b', i + 1, 'stat-rank');
        else if (c.cover && mode !== 'details') {
            const img = add(card, 'img');
            img.alt = '';
            img.loading = 'lazy';
            img.src = c.cover;
        }
        const body = add(card, 'div');
        add(body, 'strong', mode === 'details' ? c.label : c.title);
        if (mode !== 'details') add(body, 'small', c.label + (c.date ? ' · ' + shortDate(c.date) : ''));
        const track = add(body, 'div', null, 'stat-track');
        add(track, 'i').style.width = (100 * c[metric]) / peak + '%';
        const values = add(body, 'div', null, 'stat-values');
        for (const [label, value] of [
            ['Читачі', c.readers],
            ['Реакції', c.reactions],
            ['Коментарі', c.comments],
        ]) {
            const item = add(values, 'span');
            add(item, 'b', fmt(value));
            add(item, 'small', label);
        }
        if (mode === 'details') add(body, 'small', 'За 7 днів · ' + fmt(c.week || 0));
    });
}
function audience(root, data) {
    const panel = add(root, 'article', null, 'stat-audience');
    add(panel, 'h3', 'Хто читає');
    const share = data.audience ? data.guests / data.audience : 0;
    const ring = add(panel, 'div', null, 'stat-ring');
    ring.style.setProperty('--share', share * 100 + '%');
    add(ring, 'b', data.audience ? Math.round(share * 100) + '%' : '—');
    const labels = add(panel, 'div');
    add(labels, 'strong', 'Гості · ' + fmt(data.guests));
    add(labels, 'small', 'Акаунти · ' + fmt(data.audience - data.guests));
    add(
        panel,
        'small',
        'Гість — окремий браузер. Після входу або очищення даних браузера той самий читач може враховуватися повторно.',
    );
}
function catalogue(books, data) {
    const index = (rows) => new Map((rows || []).map((r) => [r.manga + ':' + r.chapter, r]));
    const reads = index(data.reads),
        feedback = index(data.feedback);
    const social = new Map(data.titles.map((t) => [String(t.manga), t]));
    return books.map((book) => {
        const chapters = (book.chapters || []).map((c) => {
            const key = book.id + ':' + c.id;
            return {
                title: book.title,
                cover: book.coverImage,
                label: 'Т. ' + c.volume + ' · Розд. ' + c.chapter,
                date: /^\d{4}-\d\d-\d\d/.test(c.date) ? c.date.slice(0, 10) : null,
                readers: 0,
                retained: 0,
                reactions: 0,
                comments: 0,
                ...reads.get(key),
                ...feedback.get(key),
            };
        });
        const first = chapters[0]?.readers,
            last = chapters.at(-1)?.retained;
        return {
            book,
            chapters,
            first,
            last,
            ratio: first && chapters.length > 1 ? Math.round((last / first) * 100) : -1,
            total: sum(chapters, 'readers'),
            week: sum(chapters, 'week'),
            previous: sum(chapters, 'previous'),
            comments: 0,
            likes: 0,
            reactions: 0,
            ratings: 0,
            ...social.get(String(book.id)),
        };
    });
}
function sortMenu(parent, options, onChange) {
    const box = add(parent, 'div', null, 'stat-sort');
    const trigger = add(box, 'button');
    trigger.type = 'button';
    trigger.setAttribute('aria-expanded', 'false');
    const menu = add(box, 'div', null, 'stat-options');
    menu.hidden = true;
    menu.id = 'stat-sort-options';
    trigger.setAttribute('aria-controls', menu.id);
    let selected = Object.keys(options)[0];
    const buttons = Object.entries(options).map(([key, label]) => {
        const option = add(menu, 'button', label);
        option.type = 'button';
        option.value = key;
        option.onclick = () => {
            selected = key;
            update();
            close();
            trigger.focus({ preventScroll: true });
            onChange();
        };
        return option;
    });
    function update() {
        trigger.textContent = options[selected];
        trigger.setAttribute('aria-label', 'Сортування тайтлів · ' + options[selected]);
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === selected));
    }
    function close() {
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', outside, true);
    }
    function outside(event) {
        if (!box.contains(event.target)) close();
    }
    function open() {
        menu.classList.toggle('above', trigger.getBoundingClientRect().bottom + 340 > window.innerHeight &&
            trigger.getBoundingClientRect().top > window.innerHeight / 2);
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        document.addEventListener('pointerdown', outside, true);
        buttons.find(button => button.value === selected).focus();
    }
    trigger.onclick = () => menu.hidden ? open() : close();
    box.onfocusout = event => {
        if (event.relatedTarget && !box.contains(event.relatedTarget)) close();
    };
    box.onkeydown = event => {
        if (event.key === 'Escape' && !menu.hidden) {
            event.preventDefault();
            close();
            trigger.focus();
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            if (menu.hidden) return open();
            const next = buttons.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
            const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : next;
            buttons[(index + buttons.length) % buttons.length].focus();
        }
    };
    update();
    return () => selected;
}

function titleList(parent, titles, available) {
    add(parent, 'h3', 'Тайтли й утримання · ' + titles.length);
    if (available)
        add(
            parent,
            'small',
            'Утримання — частка читачів першого розділу, які відкрили й останній. Стовпчики показують аудиторію кожного розділу. Розгорніть тайтл для деталей.',
        );
    const tools = add(parent, 'div', null, 'stat-tools');
    const query = search(tools, 'Знайти тайтл');
    const options = {
        ...(available ? { total: 'За відкриттями', week: 'За 7 днів', ratio: 'За утриманням' } : {}),
        comments: 'За коментарями',
        reactions: 'За реакціями',
        likes: 'За вподобаннями',
        ratings: 'За кількістю оцінок',
    };
    const sortKey = sortMenu(tools, options, draw);
    const list = add(parent, 'div');
    const limit = 5;
    const toggle = add(parent, 'button', null, 'stat-show-all');
    toggle.type = 'button';
    toggle.onclick = () => {
        const expand = toggle.getAttribute('aria-expanded') !== 'true';
        draw(expand);
        if (!expand) toggle.scrollIntoView({ block: 'nearest' });
    };
    function draw(expanded = false) {
        list.replaceChildren();
        const matches = titles
            .filter((t) => t.book.title.toLowerCase().includes(query.value.trim().toLowerCase()))
            .sort((a, b) => b[sortKey()] - a[sortKey()]);
        if (!matches.length) add(list, 'small', 'Тайтлів не знайдено');
        toggle.hidden = matches.length <= limit;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Згорнути' : 'Показати всі (' + matches.length + ')';
        for (const t of expanded ? matches : matches.slice(0, limit)) {
            const entry = add(list, 'details');
            const head = add(entry, 'summary');
            if (t.book.coverImage) {
                const img = add(head, 'img');
                img.loading = 'lazy';
                img.alt = '';
                img.src = t.book.coverImage;
            }
            const body = add(head, 'div');
            add(body, 'strong', t.book.title);
            if (available)
                add(
                    body,
                    'small',
                    fmt(t.total) +
                        ' відкриттів · ' +
                        fmt(t.week) +
                        ' за 7 днів (' +
                        trend(t.week, t.previous) +
                        ')',
                );
            add(
                body,
                'small',
                t.chapters.length +
                    ' розд. · Коментарі ' +
                    t.comments +
                    ' · Реакції ' +
                    t.reactions +
                    ' · Уподобання ' +
                    t.likes +
                    ' · Оцінки ' +
                    t.ratings,
            );
            if (available && t.total) {
                const spark = add(body, 'div', null, 'stat-spark');
                const max = Math.max(...t.chapters.map((c) => c.readers));
                for (const c of t.chapters) {
                    const bar = add(spark, 'i');
                    bar.style.height = (c.readers / max) * 100 + '%';
                    bar.title = c.label + ' — ' + c.readers;
                }
            }
            const rate = add(head, 'b', t.ratio < 0 ? '›' : t.ratio + '%');
            if (t.ratio >= 0) add(rate, 'small', t.first + ' → ' + t.last);
            const wrap = add(entry, 'div', null, 'stat-scroll');
            entry.ontoggle = () => {
                if (entry.open && !wrap.childElementCount) chapterCards(wrap, t.chapters, 'details');
            };
            if (!available) wrap.textContent = 'Оновіть publishing.sql для деталізації.';
            if (!available) entry.ontoggle = null;
        }
    }
    query.oninput = () => draw();
    draw();
}
export function renderStats(root, data, books, refresh) {
    root.replaceChildren();
    const available = !!data.today;
    const titles = catalogue(books, data);
    const chapters = titles.flatMap((t) => t.chapters);
    const top = add(root, 'header');
    add(top, 'h2', 'Статистика редакції');
    const button = add(top, 'button', 'Оновити');
    button.type = 'button';
    button.onclick = refresh;
    const metrics = add(root, 'article', null, 'stat-metrics');
    const week = sum(titles, 'week');
    const cards = [
        ...(available
            ? [
                  [week, 'Відкриття за 7 днів', trend(week, sum(titles, 'previous'))],
                  [data.audience, 'Читачі'],
                  [sum(titles, 'total'), 'Відкриття в історії'],
              ]
            : []),
        [titles.length, 'Тайтли'],
        [chapters.length, 'Розділи'],
        [sum(data.titles, 'comments'), 'Коментарі'],
        [sum(data.titles, 'reactions'), 'Реакції'],
        [sum(data.titles, 'likes'), 'Уподобання'],
        [sum(data.titles, 'ratings'), 'Оцінки'],
    ];
    for (const [value, name, change] of cards) {
        const item = add(metrics, 'div');
        add(item, 'strong', fmt(value));
        if (change) add(item, 'b', change);
        add(item, 'small', name);
    }
    if (available) {
        add(
            root,
            'small',
            'Активність на ' +
                shortDate(data.today) +
                ' · до 500 записів на акаунт. Враховано останнє відкриття розділу, без ручних позначок. Зміна за 7 днів — порівняно з попередніми сімома.',
        );
        if (data.guests != null) audience(root, data);
        else add(root, 'small', 'Для обліку гостей оновіть publishing.sql.');
        activity(add(root, 'article'), data, chapters);
        const recent = add(root, 'article');
        add(recent, 'h3', 'Свіжі релізи');
        add(recent, 'small', 'Довжина смуги показує кількість читачів відносно найпопулярнішого релізу.');
        chapterCards(
            recent,
            chapters
                .filter((c) => c.date)
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 10),
            'recent',
        );
        const best = titles
            .map((t) => t.chapters.reduce((a, c) => (c.reactions > (a?.reactions || 0) ? c : a), null))
            .filter(Boolean)
            .sort((a, b) => b.reactions - a.reactions)
            .slice(0, 5);
        if (best.length) {
            const leaders = add(root, 'article');
            add(leaders, 'h3', 'Найбільше реакцій · по розділу з тайтлу');
            chapterCards(leaders, best, 'best');
        }
    } else add(root, 'small', 'Для графіків та статистики читання оновіть publishing.sql у Supabase.');
    const drops = titles
        .flatMap((t) =>
            t.chapters.slice(1).map((c, i) => {
                const before = t.chapters[i].readers;
                return { c, before, loss: before - c.readers };
            }),
        )
        .filter((d) => d.before >= 10 && d.loss / d.before >= 0.25)
        .sort((a, b) => b.loss - a.loss);
    if (drops.length) {
        const note = add(root, 'article');
        add(note, 'h3', 'Де зменшилась аудиторія');
        add(
            note,
            'small',
            'На 25% або більше порівняно з попереднім розділом із щонайменше 10 читачами. Свіжі релізи ще можуть набрати аудиторію.',
        );
        for (const { c, before, loss } of drops.slice(0, 3))
            add(
                note,
                'div',
                c.title +
                    ' · ' +
                    c.label +
                    ' · ' +
                    before +
                    ' → ' +
                    c.readers +
                    ' (−' +
                    Math.round((loss / before) * 100) +
                    '%)',
            );
    }
    titleList(add(root, 'article'), titles, available);
    add(root, 'small', 'Уподобання включають вподобання коментарів. Видалені коментарі не враховано.');
    const accounts = add(root, 'article');
    add(accounts, 'h3', 'Зареєстровані користувачі · ' + data.users.length);
    const field = search(accounts, 'Пошук за GitHub-логіном');
    const users = add(accounts, 'div', null, 'stat-scroll');
    field.oninput = () =>
        table(
            users,
            ['GitHub', 'Реєстрація', 'Роль'],
            data.users
                .filter((u) =>
                    (u.login || '').toLowerCase().includes(field.value.trim().toLowerCase().replace(/^@/, '')),
                )
                .map((u) => [
                    u.login ? '@' + u.login : 'Без логіна',
                    new Date(u.joined).toLocaleDateString('uk-UA'),
                    u.admin ? 'Адміністратор' : 'Читач',
                ]),
        );
    field.oninput();
}
