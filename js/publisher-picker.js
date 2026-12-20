import { matchesTitle } from './editions.js';
import { getAutoCover } from '../storage-manager.js';

function button(label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.onclick = action;
    return node;
}

export function setupPicker(form, books) {
    const fields = form.elements;
    const search = fields.lookup;
    const grid = form.querySelector('.pub-grid');
    const chosen = form.querySelector('.pub-chosen');
    function card(book, active) {
        const node = button('', () => {
            if (active) {
                search.parentElement.hidden = grid.hidden = false;
                chosen.hidden = true;
                search.value = '';
                filter();
                search.focus();
            } else {
                fields.manga.value = book.id;
                fields.manga.onchange();
            }
        });
        const img = new Image();
        img.loading = 'lazy';
        img.alt = '';
        img.src = getAutoCover(book) || book.coverImage;
        const name = document.createElement('strong');
        name.textContent = book.title;
        const info = document.createElement('small');
        info.textContent = active ? 'Змінити тайтл' : book.type + ' · ' + (book.totalChapters ?? book.chapters.length) + ' розд.';
        node.append(img, name, info);
        return node;
    }
    function filter() {
        const found = books.filter(book => matchesTitle(book, search.value.trim()));
        grid.replaceChildren(...found.map(book => card(book, false)));
        if (!found.length) grid.textContent = 'Тайтлів не знайдено';
    }
    search.oninput = filter;
    search.onkeydown = e => {
        if (e.key === 'Enter') { e.preventDefault(); grid.querySelector('button')?.click(); }
    };
    const choices = ['kind','status','format','existing'].map(key => {
        const select = fields.namedItem(key);
        const group = document.createElement('div');
        group.className = 'pub-chips';
        if (key === 'kind' || key === 'status') group.classList.add('pub-segments');
        group.setAttribute('role','group');
        group.setAttribute('aria-label',select.parentElement.firstChild.textContent);
        select.hidden = true;
        select.parentElement.after(group);
        return () => {
            group.hidden = select.parentElement.hidden;
            group.replaceChildren();
            for (const option of select.options) {
                if (option.hidden || !option.value) continue;
                const chip = button(option.text, () => {
                    select.value = option.value;
                    select.dispatchEvent(new Event('change'));
                    for (const sibling of group.children) sibling.setAttribute('aria-pressed', sibling.textContent === select.selectedOptions[0]?.text);
                });
                chip.setAttribute('aria-pressed',option.selected);
                group.append(chip);
            }
        };
    });
    const genres = form.querySelector('.pub-genres');
    const all = new Set(books.flatMap(b => b.genres || []));
    function genreList() {
        const selected = new Set(fields.genres.value.split(',').map(g => g.trim()).filter(Boolean));
        const names = [...new Set([...selected,...all])].sort((a,b) => a.localeCompare(b,'uk'));
        genres.replaceChildren(...names.map(name => {
            const chip = button(name, () => {
                if (selected.has(name)) selected.delete(name);
                else selected.add(name);
                fields.genres.value = [...selected].join(', ');
                chip.setAttribute('aria-pressed',selected.has(name));
            });
            chip.setAttribute('aria-pressed',selected.has(name));
            return chip;
        }));
    }
    function addGenre() {
        const name = fields.newGenre.value.trim();
        if (!name || /[,<>"]/.test(name)) return;
        all.add(name);
        fields.genres.value += ', ' + name;
        fields.newGenre.value = '';
        genreList();
        genres.querySelectorAll('button').forEach(b => {
            if (b.textContent === name) b.scrollIntoView({block:'nearest'});
        });
    }
    form.querySelector('[data-genre]').onclick = addGenre;
    fields.newGenre.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addGenre(); } };
    return book => {
        chosen.hidden = !book;
        search.parentElement.hidden = grid.hidden = !!book;
        if (book) chosen.replaceChildren(card(book,true));
        else filter();
        choices.forEach(render => render());
        genreList();
    };
}
