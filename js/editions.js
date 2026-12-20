export const editions = Object.create(null);

export function matchesTitle(manga, query) {
    const edition = editions[manga.id];
    return [manga.title, edition?.name, edition?.original].some(name => name?.toLowerCase().includes(query.toLowerCase()));
}

export function readerLabel(data) {
    return data.ratings ? '★ ' + data.rating + '/5 · Gokuraku (' + data.ratings + ')' : 'Gokuraku · Без оцінок';
}

export function showEdition(main, manga) {
    const entry = editions[manga.id];
    const section = document.createElement('div');
    section.className = 'edition';
    const score = document.createElement('div');
    score.className = 'reader-score';
    score.setAttribute('aria-live', 'polite');
    score.textContent = 'Завантаження оцінок…';
    section.append(score);
    main.querySelector('.title-info h1').after(section);
    if (!entry) return;
    const names = document.createElement('div');
    names.textContent = (entry.translated ? 'Переклад назви · ' : '') +
        [...new Set([entry.name, entry.original].filter(Boolean))].join(' / ');
    section.prepend(names);
    function link(url, label) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = label + ' ↗';
        section.append(a);
    }
    if (entry.source) link(entry.source, entry.mu != null ? '★ ' + entry.mu + '/10 · MangaUpdates' : 'MangaUpdates');
    if (!entry.source && entry.mu != null) {
        const rating = document.createElement('span');
        rating.textContent = '★ ' + entry.mu + '/10 · MangaUpdates';
        section.append(rating);
    }
    const stores = {
        'otakurepublic.com': 'Otaku Republic · вживане', 'mangaplus.shueisha.co.jp': 'MANGA Plus',
        'page.kakao.com': 'KakaoPage', 'lezhin.com': 'Lezhin KR', 'lezhinus.com': 'Lezhin EN',
        'shonenjumpplus.com': 'Jump+ · журнал', 'comic.pixiv.net': 'Pixiv Comic',
        'linktr.ee': 'Видання англійською', 'm.weibo.cn': 'Weibo · автор', 'cmoa.jp': 'Comic Cmoa',
        'ridibooks.com': 'RIDI', 'kuaikanmanhua.com': 'Kuaikan', 'tapas.io': 'Tapas'
    };
    for (const url of entry.links) {
        const host = new URL(url).hostname.replace(/^www\./, '');
        link(url, stores[host] || host);
    }
}
