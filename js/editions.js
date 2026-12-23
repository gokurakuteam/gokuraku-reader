export const editions = Object.create(null);

export function matchesTitle(manga, query) {
    const edition = editions[manga.id];
    return [manga.title, edition?.name, edition?.original].some(name => name?.toLowerCase().includes(query.toLowerCase()));
}

export function showEdition(main, manga) {
    const entry = editions[manga.id];
    const section = document.createElement('div');
    section.className = 'edition';
    const score = document.createElement('div');
    score.className = 'reader-score';
    score.setAttribute('aria-live', 'polite');
    score.textContent = 'Завантаження оцінок…';
    const ratings = main.querySelector('.title-ratings');
    section.append(score, ratings);
    main.querySelector('.title-meta-info').after(section);
    if (!entry) return;
    const names = document.createElement('div');
    names.textContent = (entry.translated ? 'Переклад назви · ' : '') +
        [...new Set([entry.name, entry.original].filter(Boolean))].join(' / ');
    names.className = 'edition-names';
    const heading = main.querySelector('.title-heading');
    if (entry.name || entry.original) heading.after(names);
    const links = document.createElement('div');
    links.className = 'edition-links';
    function link(url, label) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = label + ' ↗';
        return a;
    }
    if (entry.mu != null) {
        const rating = entry.source ? link(entry.source, '') : document.createElement('span');
        const scale = document.createElement('small');
        scale.textContent = '/10';
        const source = document.createElement('span');
        source.textContent = entry.source ? 'MU ↗' : 'MU';
        rating.replaceChildren(source, String(entry.mu), scale);
        rating.className = 'rating-value';
        rating.title = 'MangaUpdates';
        rating.setAttribute('aria-label', 'MangaUpdates ' + entry.mu + ' з 10');
        ratings.append(rating);
    } else if (entry.source) links.append(link(entry.source, 'MangaUpdates'));
    const stores = {
        'otakurepublic.com': 'Otaku Republic · вживане', 'mangaplus.shueisha.co.jp': 'MANGA Plus',
        'page.kakao.com': 'KakaoPage', 'lezhin.com': 'Lezhin KR', 'lezhinus.com': 'Lezhin EN',
        'shonenjumpplus.com': 'Jump+ · журнал', 'comic.pixiv.net': 'Pixiv Comic',
        'linktr.ee': 'Видання англійською', 'm.weibo.cn': 'Weibo · автор', 'cmoa.jp': 'Comic Cmoa',
        'ridibooks.com': 'RIDI', 'kuaikanmanhua.com': 'Kuaikan', 'tapas.io': 'Tapas'
    };
    for (const url of entry.links) {
        const host = new URL(url).hostname.replace(/^www\./, '');
        links.append(link(url, stores[host] || host));
    }
    if (links.childElementCount) (names.parentNode ? names : heading).after(links);
}
