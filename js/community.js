import { communityLogin, communitySession } from './cloud.js';

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function button(label, action, selected) {
    const node = element('button', label);
    node.type = 'button';
    node.onclick = action;
    if (selected !== undefined) node.setAttribute('aria-pressed', String(selected));
    return node;
}

const stickers = {
    heart: ['Подобається', '#ed426c',
        'M24 43C21 43 4 29 4 17A11.5 11.5 0 0 1 24 9.5A11.5 11.5 0 0 1 44 17C44 29 27 43 24 43Z',
        '<path fill="#ff91a9" d="M24 9.5C16 1 4 7 4 17C4 22 7 27 11 31C10 20 17 18 24 9.5Z"/>'],
    fire: ['Вогонь', '#f56628',
        'M23 3C25 1 38 14 33 23Q38 21 39 15C49 30 39 44 24 44C10 44 3 31 9 19Q10 17 11 19L15 24C13 13 24 11 23 3Z',
        '<path fill="#ffcd55" d="M24 44C14 44 13 34 19 29Q20 33 23 33Q22 28 27 22C28 28 34 31 32 38Q30 44 24 44Z"/>'],
    laugh: ['Смішно', '#df8b08',
        'M6 22Q5 18 9 19Q24 23 39 19Q43 18 42 22C40 35 33 42 24 42S8 35 6 22Z',
        '<path fill="#ffca48" d="M12 34Q24 25 36 34Q31 42 24 42T12 34Z"/><path fill="none" stroke="#df8b08" stroke-width="4" stroke-linecap="round" d="M24 5v7M10 8l5 5M38 8l-5 5"/>'],
    cry: ['До сліз', '#3785de',
        'M22 5Q24 2 26 5C31 12 39 21 39 29A15 15 0 0 1 9 29C9 21 17 12 22 5Z',
        '<path fill="#81d4ff" d="M22 5C17 12 9 21 9 29Q9 37 16 42C12 28 29 22 26 5Q24 2 22 5Z"/><path class="drops" fill="#e1f6ff" d="M30 33Q34 29 33 25Q38 33 30 37Q26 37 30 33Z"/>'],
    wow: ['Ого', '#9060df',
        'M18 10Q20 4 22 10C25 20 27 22 37 25Q42 27 37 29C27 32 25 34 22 43Q20 48 18 43C15 34 13 32 4 29Q-1 27 4 25C13 22 15 20 18 10Z',
        '<path fill="#c19aff" d="M35 3Q36 0 37 3Q38 9 44 10Q47 11 44 12Q38 13 37 19Q36 22 35 19Q34 13 28 12Q25 11 28 10Q34 9 35 3Z"/><path fill="#e3cfff" d="M20 20Q21 26 27 27Q21 28 20 34Q19 28 13 27Q19 26 20 20Z"/>']
};

function drawReactions(panel, data, act) {
    for (const [key, [label, color, shape, detail]] of Object.entries(stickers)) {
        const heart = key === 'heart';
        if (!heart && !data.reactions) continue;
        const { chosen = false, total = 0 } = heart
            ? { chosen: data.liked, total: data.likes } : data.reactions[key] || {};
        let chip = panel.querySelector('[data-kind="' + key + '"]');
        if (!chip) {
            chip = button('', null);
            chip.dataset.kind = key;
            chip.title = label;
            chip.style.setProperty('--ink', color);
            // Only local artwork is interpolated here.
            chip.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
                <g class="sticker-art"><path fill="${color}" d="${shape}"/>
                ${detail}</g></svg><span></span>`;
            chip.addEventListener('animationend', event => {
                if (event.target === chip.firstElementChild) chip.classList.remove('burst');
            });
            panel.append(chip);
        }
        chip.lastElementChild.textContent = total;
        chip.setAttribute('aria-label', label + ' · ' + total);
        chip.setAttribute('aria-pressed', String(chosen));
        chip.onclick = () => {
            if (panel.getAttribute('aria-busy') === 'true') return;
            if (!chosen && !window.gokuMotion.matches) {
                chip.classList.add('burst');
            }
            act({ operation: heart ? 'like' : 'react',
                ...(heart ? {} : { content: key }), points: chosen ? 0 : 1 });
        };
    }
}

window.addEventListener('reader-auth', () => {
    document.querySelectorAll('.reader-feed').forEach(root => root.dispatchEvent(new Event('refresh-feed')));
});

export function mountFeed(root, topic) {
    if (!root?.isConnected || root.dataset.topic === topic) return;
    root.dataset.topic = topic;
    root.classList.add('gh-panel', 'reader-feed');
    const poll = topic === 'poll';
    const title = /^t:\d+$/.test(topic);
    const score = title ? root.closest('.title-page')?.querySelector('.reader-score') : null;
    const header = element('div', null, 'feed-row');
    const controls = element('div', null, 'feed-row');
    const list = element('div');
    const pages = element('div', null, 'feed-row');
    const status = element('p', 'Завантаження…');
    status.setAttribute('role', 'status');
    const editor = element('div', null, 'feed-editor');
    const input = element('textarea');
    input.maxLength = poll ? 180 : 3000;
    input.rows = poll ? 1 : 3;
    input.placeholder = poll ? 'Назва тайтлу й автор' : 'Напиши коментар…';
    input.setAttribute('aria-label', input.placeholder);
    const context = element('p');
    const submit = button('', () => {
        if (!input.value.trim()) return input.focus();
        load({ operation: editing ? 'edit' : 'post', content: input.value.trim(), post_id: target });
    });
    const cancel = button('Скасувати', () => compose());
    const actions = element('div', null, 'feed-row');
    actions.append(cancel, submit);
    let offset = 0, target = null, editing = false, busy = false, draft = '';
    const refresh = button('↻ Оновити', () => load());
    refresh.className = 'feed-refresh';
    const footer = element('div', null, 'feed-row feed-footer');
    footer.append(refresh, pages);
    const chapter = !poll && !title;
    root.replaceChildren(header, editor, status, list, footer);
    if (chapter) {
        controls.className = 'chapter-reactions';
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Реакції на розділ');
        controls.append(element('h3', 'Як тобі розділ?'));
        controls.hidden = true;
        root.before(controls);
    } else header.after(controls);
    root.addEventListener('refresh-feed', () => {
        input.value = draft = '';
        compose();
        load();
    });

    function compose(item, edit = false) {
        if (editing) input.value = draft;
        if (edit) {
            draft = input.value;
            input.value = item.body;
        }
        target = item?.id || null;
        editing = edit;
        context.hidden = cancel.hidden = !item;
        context.textContent = edit ? 'Редагування коментаря' : item ? 'Відповідь для ' + item.username : '';
        submit.textContent = edit ? 'Зберегти' : poll ? 'Запропонувати тайтл' : item ? 'Відповісти' : 'Надіслати';
        if (item) input.focus();
    }
    compose();

    async function login(rate = false) {
        let hash = location.hash || '#home';
        if (title) hash = '#title?id=' + topic.slice(2) + (rate === true ? '' : '&tab=comments');
        try { await communityLogin(hash); }
        catch { (rate === true ? score : status).append(' Не вдалося відкрити вхід через GitHub.'); }
    }

    function draw(data, user) {
        const act = args => user ? load(args) : login();
        const like = (selected, count, id) => button((poll ? '▲ ' : '♥ ') + count,
            () => act({ operation: 'like', points: selected ? 0 : 1, post_id: id || null }), selected);
        header.replaceChildren(element('h3', poll ? 'Що перекласти далі?' : 'Коментарі · ' + data.count));
        if (poll) {
            controls.replaceChildren();
            controls.append(element('p', 'Голосуй за цікаві пропозиції або додай свій тайтл.'));
        } else if (!title) {
            drawReactions(controls, data, act);
            controls.hidden = false;
        }
        if (score) {
            const stars = element('div', null, 'feed-stars');
            stars.setAttribute('role','group');
            stars.setAttribute('aria-label','Твоя оцінка');
            for (let n = 1; n <= 5; n++) {
                const star = button(n <= data.score ? '★' : '☆',
                    () => user ? load({ operation: 'rate', points: n }) : login(true), n === data.score);
                star.setAttribute('aria-label', n + ' з 5');
                star.title = user ? 'Оцінити на ' + n + ' з 5' : 'Увійти через GitHub, щоб оцінити';
                stars.append(star);
            }
            if (data.score) {
                const clear = button('×', () => act({ operation: 'rate', points: 0 }));
                clear.className = 'clear-score';
                clear.title = 'Зняти оцінку';
                clear.setAttribute('aria-label', clear.title);
                stars.append(clear);
            }
            const average = score.closest('.title-info').querySelector('.title-ratings strong');
            average.hidden = false;
            average.textContent = data.ratings ? data.rating : '—';
            if (data.ratings) average.append(element('small', '/5'));
            average.title = data.ratings ? 'Середня оцінка читачів' : 'Без оцінок';
            average.setAttribute('aria-label', average.title + ' ' + average.textContent);
            average.prepend(element('span', 'Читачі'));
            score.replaceChildren(stars);
        }
        if (!user) editor.replaceChildren(button('Увійти через GitHub', login));
        else if (!editor.contains(input)) editor.replaceChildren(context, input, actions);
        list.replaceChildren();
        if (!data.count) list.append(element('p', poll ? 'Пропозицій ще немає.' : 'Поки що немає коментарів.'));
        for (const item of data.items) {
            const article = element('article');
            const meta = element('div', null, 'feed-row');
            if (item.avatar?.startsWith('https://avatars.githubusercontent.com/')) {
                const avatar = new Image();
                avatar.src = item.avatar;
                avatar.alt = '';
                avatar.loading = 'lazy';
                meta.append(avatar);
            }
            const date = new Date(item.created_at).toLocaleString('uk-UA', {dateStyle:'medium',timeStyle:'short'});
            meta.append(element('strong', item.username), element('small', date + (item.edited ? ' · змінено' : '')));
            article.append(meta);
            if (item.quote) article.append(element('blockquote', item.quote));
            article.append(element('div', item.body, 'feed-body'));
            const tools = element('div', null, 'feed-row');
            const reaction = like(item.chosen, item.total, item.id);
            reaction.setAttribute('aria-label', (poll ? 'Голосів' : 'Вподобань') + ' · ' + item.total);
            if (!title) tools.append(reaction);
            if (!poll) tools.append(button('Відповісти', () => user ? compose(item) : login()));
            if (item.mine) {
                if (!poll) tools.append(button('Редагувати', () => compose(item, true)));
                tools.append(button('Видалити', () => {
                    if (confirm(poll ? 'Видалити пропозицію разом із голосами?' : 'Видалити коментар?')) {
                        act({ operation: 'delete', post_id: item.id });
                    }
                }));
            }
            article.append(tools);
            list.append(article);
        }
        pages.replaceChildren();
        if (offset) pages.append(button('Назад', () => { offset -= 25; load(); }));
        if (offset + 25 < data.count) pages.append(button('Далі', () => { offset += 25; load(); }));
    }

    async function load(change) {
        if (busy) return;
        busy = true;
        if (chapter) controls.setAttribute('aria-busy', 'true');
        score?.querySelectorAll('button').forEach(el => el.disabled = true);
        root.setAttribute('aria-busy', 'true');
        root.querySelectorAll('button,textarea').forEach(el => el.disabled = true);
        let saved = false;
        try {
            const { client, user } = await communitySession();
            if (!client) throw Error();
            if (change) {
                const { error } = await client.rpc('reader_action', { topic_key: topic, ...change });
                if (error) throw error;
                saved = true;
                if (change.operation === 'post' || change.operation === 'edit') {
                    input.value = '';
                    compose();
                    if (change.operation === 'post') offset = 0;
                }
                if (change.operation === 'delete' && target === change.post_id) compose();
            }
            const { data, error } = await client.rpc('reader_feed', { topic_key: topic, page_offset: offset });
            if (error) throw error;
            if (!root.isConnected) return;
            draw(data, user);
            status.textContent = saved && !(chapter && !change?.post_id && ['like', 'react'].includes(change?.operation)) ? 'Збережено' : '';
        } catch (error) {
            let text = saved ? 'Збережено. Онови список.' : 'Не вдалося завантажити дані спільноти.';
            if (error.code === '23505') text = 'Такий тайтл уже запропоновано.';
            if (error.message === 'slow down') text = 'Забагато дописів. Спробуй за хвилину.';
            if (error.code === 'PGRST202') text = 'Розділ спільноти ще не підключено.';
            if (score && (!score.querySelector('.feed-stars') || change?.operation === 'rate')) {
                score.replaceChildren(saved ? 'Збережено' : 'Оцінки недоступні', button('Оновити', () => load()));
            }
            status.replaceChildren(text + ' ', button('Оновити', () => load()));
        } finally {
            busy = false;
            if (chapter) controls.removeAttribute('aria-busy');
            score?.querySelectorAll('button').forEach(el => el.disabled = false);
            root.removeAttribute('aria-busy');
            root.querySelectorAll('button,textarea').forEach(el => el.disabled = false);
        }
    }
    load();
}
