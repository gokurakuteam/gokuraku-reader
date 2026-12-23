import { getAllManga, getMangaById } from '../data-manager.js';
import { THEMES, applyAccent, applyThemeMode } from './theme.js';
import {
    getClickerData,
    saveClickerData,
    saveThemeId,
    saveThemeMode,
    getThemeMode,
} from '../storage-manager.js';
function initThemeSwitcher() {
    const currentMode = getThemeMode();
    const radio = document.querySelector(`input[name="theme-mode"][value="${currentMode}"]`);
    if (radio) radio.checked = true;
    applyThemeMode(currentMode);

    const radios = document.querySelectorAll('input[name="theme-mode"]');
    radios.forEach((r) => {
        r.addEventListener('change', (e) => {
            const newMode = e.target.value;
            applyThemeMode(newMode);
            saveThemeMode(newMode);
        });
    });
}

const collections = {
    themes: [THEMES.map((t) => ({ ...t, price: t.price * 5 })), 'unlockedThemes', 'activeThemeId'],
};
const compact = new Intl.NumberFormat('uk', { notation: 'compact', maximumFractionDigits: 2 });
const largeUnits = ['', 'тис.', 'млн', 'млрд', 'трлн', 'квадрлн', 'квінтлн', 'секстлн'];
function fmt(n) {
    const magnitude = Math.abs(n);
    if (magnitude < 1e6) return n.toLocaleString('uk');
    if (magnitude < 1e15) return compact.format(n);
    const group = Math.floor(Math.log10(magnitude) / 3);
    return largeUnits[group]
        ? (n / 1000 ** group).toLocaleString('uk', { maximumFractionDigits: 2 }) + ' ' + largeUnits[group]
        : n.toExponential(3);
}
const tools = ['Ручка', 'Ручний прес', 'Принтер', 'Суперпринтер'];
const units = ['симв.', 'сл.', 'стор.', 'том.'];
const grades = ['Звичайне', 'Рідкісне', 'Легендарне'];
const factors = [1, 3, 10];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cast = [
    'Кіт сенсея',
    'Дух борщу',
    'Пан Завуч',
    'Лорд Капець',
    'Мій клон',
    'Дід із ліфта',
    'Король жаб',
    'Князь Пюре',
    'Бос мафії',
    'Кур’єр часу',
    'Демон знижок',
    'Бог дедлайнів',
    'Привид ЖЕКу',
    'Граф Кефір',
    'Тато боса',
    'Сусід з Марса',
    'Маг маршруток',
    'Краб у краватці',
];
const vocabulary = [
    [
        'вкрав',
        'воскресив',
        'зачарував',
        'продав',
        'програв у карти',
        'з’їв',
        'сховав у сейф',
        'обміняв на сир',
    ],
    [
        'мій диплом',
        'останній вареник',
        'пульт від часу',
        'портал у ванну',
        'мій обід',
        'святий батон',
        'місяць',
        'мій сон',
        'трон із сала',
        'запасний Київ',
        'план Б',
        'чужий сюжет',
        'пароль від раю',
        'мій вихідний',
    ],
];
const replies = [
    '— А чек є?',
    '— То був реквізит!',
    '— Мамо, я в титрах!',
    '— Дубль сорок два.',
    '— А хто тепер мер?',
    '— В борг?!',
    '— А я вже в фаті!',
    '— Тихо, суп спить.',
    '— Це моє придане!',
    '— Викличте бабцю!',
    '— Де тут вихід?',
    '— Без мене?!',
    '— А можна два?',
    '— Це канон?!',
    '— Скинь геолокацію.',
    '— Знову в кредит?',
];
function chapter() {
    const hero = pick(cast),
        object = pick(vocabulary[1]);
    const other = pick(cast.filter((h) => h !== hero));
    const lines = replies.slice();
    const reply = () => lines.splice(Math.floor(Math.random() * lines.length), 1)[0];
    return [
        hero + ' ' + pick(vocabulary[0]) + ' ' + object + '. ' + reply(),
        '— Свідки є? — ' +
            pick([
                'Лише голуб. Він вимагає адвоката.',
                'Є відео. Але там весілля жаб.',
                'Холодець. Тремтить і мовчить.',
                'Три суші. Одна вже заговорила.',
            ]),
        other +
            ' ' +
            pick([
                'впав зі стелі.',
                'виліз із чаю.',
                'зняв маску. Під нею ще дві.',
                'прибув верхи на сирнику.',
            ]) +
            ' ' +
            reply(),
        '— Поверніть ' +
            object +
            '! — ' +
            pick([
                'У нас обід.',
                'Заповніть форму «Ой».',
                'А талончик?',
                'Він уже депутат.',
                'Спершу переможіть бухгалтера.',
            ]),
        hero +
            ' ' +
            pick([
                'дістав меч із хліба.',
                'оголосив себе котом.',
                'заплакав майонезом.',
                'згадав, що він меблі.',
            ]) +
            ' ' +
            reply(),
        '— ' +
            pick(['Моя фінальна форма', 'Моя суперсила', 'Мій останній козир', 'Секрет нашого клану']) +
            ' — ' +
            pick([
                'теплий компот!',
                'довідка з басейну!',
                'подвійне еспресо!',
                'ключ від туалету!',
                'знижка на кріп!',
            ]) +
            ' ' +
            reply(),
        other +
            ' ' +
            pick([
                'натиснув «Скасувати».',
                'здав усіх у ломбард.',
                'вимкнув гравітацію.',
                'одружився з оповідачем.',
            ]) +
            ' ' +
            reply(),
        'І тут ' +
            object +
            ' ' +
            pick([
                'подав на розлучення.',
                'відкрив кав’ярню.',
                'попросив окремий том.',
                'виявився автором.',
                'пішов у декрет.',
            ]) +
            ' ' +
            reply(),
    ];
}
let state, timer;
const level = (k) => state.levels[k] || 0;
const perk = (k) => state.perks[k] || 0;
const speed = () => 650 - 50 * level('speed');
const size = () => 1 + level('batch');
const wage = () => Math.round(1.5 ** level('rate') * (1 + perk('royalty')));
const chance = () => level('gold') * 0.05;
const bonus = () => 3 + level('bonus');
const luck = () => 10 + level('luck') * 4;
const auto = () => level('staff') * 2 ** level('training') * (1 + perk('team'));
const tool = () => level('tool');
const upgrades = [
    ['speed', 'Швидкість', 12, 1.65, 11, () => speed() + ' мс'],
    ['batch', 'Обсяг за клік', 20, 1.8, 12, () => size() + ' ' + units[tool()]],
    ['rate', 'Гонорар', 15, 1.85, 35, () => fmt(wage()) + ' ✦ за символ до бонусів'],
    ['tool', 'Інструмент', 250, 80, 3, () => tools[tool() + 1] || tools[3]],
    [
        'staff',
        'Найняти складача',
        45,
        1.45,
        30,
        () => level('staff') + ' у команді · ' + fmt(auto()) + ' симв./с',
    ],
    ['training', '↳ Навчання команди', 150, 3, 18, () => '×2 до швидкості', 'staff'],
    ['gold', 'Золоті слова', 80, 2, 10, () => Math.round(chance() * 100) + '% · ×' + bonus()],
    ['bonus', '↳ Золоте чорнило', 350, 2.4, 12, () => '×' + bonus() + ' → ×' + (bonus() + 1), 'gold'],
    ['luck', 'Рідкісні видання', 120, 2, 10, () => luck() + '% · з них п’ята частина легендарні'],
];
const permanent = [
    ['royalty', 'Авторські права', 1, 2, 15, () => '×' + (1 + perk('royalty')) + ' до оплати'],
    ['team', 'Гільдія складачів', 1, 2, 15, () => '×' + (1 + perk('team')) + ' до швидкості команди'],
    ['advance', 'Аванс', 1, 2, 10, () => fmt(perk('advance') * 500) + ' ✦ на старті'],
];
// Multipliers in tenths, with the same 90% mean payout before rounding.
const pockets = [60, 0, 5, 0, 12, 0, 1, 0, 20, 0, 10, 0];
const angle = (i) => (-i * 360) / pockets.length;
function readGame() {
    state = { edition: 1, perks: {}, stars: 0, ...getClickerData() };
    // Named properties on legacy arrays disappear when JSON is saved.
    for (const [key, items] of [
        ['perks', permanent],
        ['levels', upgrades],
    ]) {
        const saved = state[key];
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) state[key] = {};
        for (const [id, , , , max] of items) {
            if (saved?.[id] != null)
                state[key][id] = Math.min(max, Math.max(0, Math.floor(Number(saved[id]) || 0)));
        }
    }
    state.stars = Math.max(0, Math.floor(Number(state.stars) || 0));
    if (!state.book) {
        const old = state.levels || {};
        Object.assign(state, {
            levels: {
                batch: Math.min(12, old.pen || 0),
                staff: Math.min(
                    30,
                    ['type', 'press', 'bind', 'print'].reduce((n, k) => n + (old[k] || 0), 0),
                ),
            },
            stars: Math.max(state.stars, state.edition - 1),
            earned: 0,
            books: 0,
        });
        newBook();
    }
}
const titles = () => (getAllManga().length ? getAllManga() : [{ id: 0, title: 'Легенда про борщ' }]);
const tariff = (m) => 1 + ((Number(m?.id) || 0) % 3);
function newBook() {
    const roll = Math.random() * 100;
    state.book = {
        id: pick(titles().filter((m) => m.id !== state.book?.id))?.id ?? titles()[0].id,
        grade: roll < luck() / 5 ? 2 : roll < luck() ? 1 : 0,
        pages: chapter(),
        index: 0,
        pos: 0,
        gold: [],
    };
}
const title = () => getMangaById(state.book.id) || titles()[0];
const price = () => wage() * tariff(title()) * factors[state.book.grade];
function write(count, mode = 0) {
    let income = 0,
        golden = false;
    // Estimate complete volumes for industrial production speeds.
    if (count > 20000) {
        const list = titles();
        const mean = list.reduce((n, m) => n + tariff(m), 0) / list.length;
        const bulk = Math.floor((count - 10000) / 440) * 440;
        income = Math.round(
            bulk * wage() * mean * (1 + (3.4 * luck()) / 100) * (1 + chance() * (bonus() - 1)),
        );
        state.books += bulk / 440;
        count -= bulk;
    }
    while (count > 0) {
        const b = state.book,
            line = b.pages[b.index],
            start = b.pos;
        let end = line.indexOf(' ', start);
        end = end < 0 ? line.length : end + 1;
        if (!mode) end = Math.min(end, start + count);
        if (!start || line[start - 1] === ' ') {
            if (Math.random() < chance())
                b.gold.push([start, line.indexOf(' ', start) < 0 ? line.length : line.indexOf(' ', start)]);
        }
        const gold = b.gold.at(-1)?.[1] > start;
        golden ||= gold;
        income +=
            price() * (end - start + (gold ? (Math.min(end, b.gold.at(-1)[1]) - start) * (bonus() - 1) : 0));
        if (!mode) count -= end - start;
        if (mode === 1) count--;
        b.pos = end;
        if (end === line.length) {
            b.pos = 0;
            b.gold = [];
            b.index++;
            if (mode === 2) count--;
            if (b.index === 8) {
                state.books++;
                newBook();
                if (mode === 3) count--;
            }
        }
    }
    state.coins += income;
    state.earned += income;
    return { income, golden };
}
const target = 100000;
const prestige = () => Math.floor(Math.sqrt(state.earned / target));
export function initClicker() {
    const root = document.querySelector('#studio .ink-game');
    if (!root || root.dataset.ready) return;
    root.dataset.ready = 'true';
    clearInterval(timer);
    initThemeSwitcher();
    const $ = (s) => root.querySelector(s),
        tap = $('.ink-tap'),
        stock = $('#ink-stock');
    const motion = window.gokuMotion;
    let pageText,
        panel = 'press',
        ready = 0,
        messageTimer,
        lastPage,
        lastBook;
    const animate = (el, frames, duration) => {
        if (!motion.matches) el.animate(frames, { duration, easing: 'ease-out' });
    };
    function note(message) {
        $('#ink-note').textContent = message;
        clearTimeout(messageTimer);
        messageTimer = setTimeout(() => ($('#ink-note').textContent = ''), 5500);
    }
    tap.innerHTML =
        '<span class="binding"><span class="verso"><img alt="" draggable="false"><span class="previous"></span></span><span class="leaf"><strong></strong><span class="script"></span><i></i></span></span>';
    const cover = $('.binding img');
    function stage() {
        const b = state.book,
            m = title(),
            line = b.pages[b.index];
        const changed = lastBook !== state.books || cover.dataset.id !== String(m.id);
        const key = state.books + '-' + b.index;
        if (changed) {
            cover.dataset.id = m.id;
            for (const img of [cover, $('.book-info img')]) {
                img.hidden = !m.coverImage;
                img.onerror = () => (img.hidden = true);
                if (m.coverImage) img.src = m.coverImage;
            }
            $('#book-title').textContent = m.title;
            animate(
                $('.binding'),
                [
                    { opacity: 0, transform: 'translateY(12px) scale(.93)' },
                    { opacity: 1, transform: 'none' },
                ],
                420,
            );
            animate(
                $('.verso'),
                [
                    { transform: 'perspective(900px) rotateY(175deg)' },
                    { transform: 'perspective(900px) rotateY(0deg)' },
                ],
                650,
            );
            lastBook = state.books;
        } else if (lastPage !== key && !motion.matches) {
            const sheet = $('.leaf').cloneNode(true);
            sheet.classList.add('printed');
            sheet.setAttribute('aria-hidden', 'true');
            sheet.querySelector('.script').textContent = pageText;
            tap.append(sheet);
            sheet.animate(
                [
                    { transform: 'perspective(900px) rotateY(0deg)', filter: 'brightness(1)' },
                    { transform: 'perspective(900px) rotateY(-12deg)', offset: 0.22 },
                    {
                        transform: 'perspective(900px) rotateY(-88deg)',
                        filter: 'brightness(.76)',
                        offset: 0.58,
                    },
                    { transform: 'perspective(900px) rotateY(-179deg)', filter: 'brightness(1)' },
                ],
                { duration: 540, easing: 'ease-in-out' },
            ).onfinish = () => sheet.remove();
        }
        pageText = line;
        lastPage = key;
        $('.verso').classList.toggle('open', b.index > 0);
        $('.previous').textContent = b.pages[b.index - 1] || '';
        $('.leaf strong').textContent = 'ТОМ ' + (state.books + 1);
        $('.leaf i').textContent = '— ' + (b.index + 1) + ' / 8 —';
        const script = $('.script');
        script.replaceChildren();
        for (let i = 0; i < b.pos; i++) {
            const span = document.createElement('span');
            span.textContent = line[i];
            if (b.gold.some(([a, z]) => i >= a && i < z)) span.className = 'gilded';
            script.append(span);
        }
        if (script.lastChild) animate(script.lastChild, [{ opacity: 0 }, { opacity: 1 }], 100);
        $('#edition').textContent = grades[b.grade] + ' · ×' + factors[b.grade];
        $('#combo').textContent = fmt(price()) + ' ✦/симв.';
        const perSecond = Math.round(auto() * price() * (1 + chance() * (bonus() - 1)));
        $('#income').textContent = tools[tool()] + (perSecond ? ' · ≈ ' + fmt(perSecond) + ' ✦/с' : '');
        $('#income').title = size() + ' ' + units[tool()] + ' / ' + speed() + ' мс · ' + fmt(auto()) + ' симв./с';
        $('#quest-count').textContent = b.pos + ' / ' + line.length;
        $('#quest-progress').max = line.length;
        $('#quest-progress').value = b.pos;
        $('#clicker-score').textContent = fmt(state.coins);
        stock
            .querySelectorAll('[data-cost]')
            .forEach((btn) =>
                btn.classList.toggle(
                    'poor',
                    Number(btn.dataset.cost) > (panel === 'legacy' ? state.stars : state.coins),
                ),
            );
        if (panel === 'legacy') {
            const next = target * (prestige() + 1) ** 2;
            const bar = $('#legacy-bar');
            bar.value = state.earned / next;
            bar.title = 'До наступного кристала — ' + fmt(next - state.earned) + ' ✦';
            bar.setAttribute('aria-valuetext', bar.title);
            $('#restart').disabled = !prestige();
            $('#restart').textContent = prestige()
                ? 'Переродитися · +' + fmt(prestige()) + ' ◆'
                : 'Переродження від 100 000 ✦';
        }
    }
    const list = () => (panel === 'legacy' ? permanent : upgrades);
    const rank = (id) => (panel === 'legacy' ? perk(id) : level(id));
    const cost = ([id, , base, growth]) => Math.ceil(base * growth ** rank(id));
    const payout = (bet, pocket) => Number((BigInt(bet) * BigInt(pocket)) / 10n);
    function updateBet() {
        const bet = $('#bet').valueAsNumber;
        const valid = Number.isInteger(bet) && bet > 0 && Number.isFinite(state.coins + bet * 5);
        $('#spin').disabled = !valid;
        $('#spin').textContent = valid
            ? 'Крутити за ' + fmt(bet) + ' ✦'
            : 'Введіть цілу ставку від 1 ✦';
    }
    function shop() {
        root.querySelectorAll('[data-panel]').forEach((b) =>
            b.setAttribute('aria-pressed', b.dataset.panel === panel),
        );
        if (panel === 'lottery') {
            const colors = {
                0: 'var(--control-surface)',
                1: '#cbd5eb',
                5: '#b8e3da',
                10: '#a0d4fa',
                12: 'var(--accent-color)',
                20: '#efabbc',
                60: '#ffd078',
            };
            const sectors = pockets
                .map((p, i) => colors[p] + ' ' + i * 30 + 'deg ' + (i + 1) * 30 + 'deg')
                .join(',');
            stock.innerHTML = `<section class="roulette">
                <div class="wheel-frame" aria-hidden="true">
                  <div class="wheel" style="background:conic-gradient(from -15deg,${sectors});transform:rotate(${angle(state.pocket ?? 0)}deg)">
                    ${pockets.map((p, i) => `<span class="prize-${p}" style="transform:rotate(${-angle(i)}deg)">×${fmt(p / 10)}</span>`).join('')}
                  </div><b>✦</b>
                </div>
                <output aria-live="polite"></output>
                <fieldset class="bet-controls"><legend>Ставка в монетах</legend>
                    <button type="button" data-factor="0.5" aria-label="Зменшити вдвічі">½</button>
                    <input type="number" inputmode="numeric" id="bet" min="1" step="1" aria-label="Ставка" value="50">
                    <button type="button" data-factor="2" aria-label="Подвоїти">×2</button>
                    <button type="button" id="bet-all" aria-label="Поставити весь баланс">Усе</button>
                </fieldset>
                <button id="spin" type="button"></button>
            </section>`;
            $('#bet').value = state.lastBet ?? 50;
            $('#bet').addEventListener('input', updateBet);
            updateBet();
            $('output').textContent = state.rotationResult || 'Виплата до ×6';
            return;
        }
        if (panel === 'themes') {
            const [items, owned, selected] = collections.themes;
            stock.innerHTML =
                '<div class="ink-grid">' +
                items
                    .map((item) => {
                        const active = state[selected] === item.id;
                        const price = state[owned].includes(item.id) ? 0 : item.price;
                        let preview;
                        {
                            const cover = getMangaById(item.mangaId)?.coverImage || 'icons/icon-192.png';
                            preview = `<span class="ink-cover" style="--day:${item.colors.primaryLight};--night:${item.colors.primary}">
                    <img loading="lazy" src="${encodeURI(cover)}" alt=""><i></i></span>`;
                        }
                        return `<button data-buy="${item.id}" data-cost="${price}" aria-pressed="${active}" ${active ? 'disabled' : ''}>
                ${preview}<span>${item.name}</span><b>${active ? '✓ Вибрано' : price ? '✦ ' + fmt(price) : 'Вибрати'}</b></button>`;
                    })
                    .join('') +
                '</div>';
        } else {
            const legacy = panel === 'legacy';
            stock.innerHTML =
                (legacy
                    ? `<div class="ink-next legacy-box"><small>ТИРАЖ №${state.edition} · КРИСТАЛИ</small><strong>${fmt(state.stars)} ◆</strong>
<progress id="legacy-bar" max="1" aria-label="До наступного кристала"></progress>
<button id="restart"></button></div><h3>Постійні покращення</h3><div id="purchase-result" role="status"></div>`
                    : '') +
                list()
                    .map((item) => {
                        const [id, name, , , max, desc, parent] = item;
                        const full = rank(id) >= max,
                            locked = parent && !level(parent);
                        return `<button class="ink-machine" data-buy="${id}" data-cost="${cost(item)}" ${full || locked ? 'disabled' : ''}><span>${name} · ${rank(id)}<small>${desc()}</small></span><b>${full ? 'Макс.' : locked ? 'Закрито' : fmt(cost(item)) + (legacy ? ' ◆' : ' ✦')}</b></button>`;
                    })
                    .join('');
        }
    }
    function buy(id) {
        if (panel === 'themes') {
            const item = collections.themes[0].find((t) => t.id === id);
            if (!state.unlockedThemes.includes(id)) {
                if (state.coins < item.price) return note('Бракує ' + fmt(item.price - state.coins) + ' ✦');
                state.coins -= item.price;
                state.unlockedThemes.push(id);
            }
            state.activeThemeId = id;
            applyTheme(item);
            saveClickerData(state);
        } else {
            const item = list().find((t) => t[0] === id);
            if (rank(id) >= item[4] || (item[6] && !level(item[6]))) return;
            const legacy = panel === 'legacy',
                wallet = legacy ? 'stars' : 'coins',
                price = cost(item);
            const next = rank(id) + 1;
            if (state[wallet] < price) {
                const message = 'Бракує ' + fmt(price - state[wallet]) + (legacy ? ' ◆' : ' ✦');
                if (legacy) $('#purchase-result').textContent = message;
                else note(message);
                return;
            }
            state[wallet] -= price;
            state[legacy ? 'perks' : 'levels'][id] = next;
            saveClickerData(state);
            shop();
            if (legacy)
                $('#purchase-result').textContent =
                    item[1] + ' · рівень ' + next + ' (−' + fmt(price) + ' ◆)';
        }
        if (panel === 'themes') shop();
        stock.querySelector(`[data-buy="${id}"]`)?.focus({ preventScroll: true });
    }
    root.addEventListener('click', (event) => {
        const btn = event.target.closest('button');
        if (!btn || btn.disabled) return;
        readGame();
        if (btn === tap) {
            if (performance.now() < ready) return;
            ready = performance.now() + speed();
            if (!motion.matches) $('.ink-delay').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], speed());
            const result = write(size(), tool());
            const rect = tap.getBoundingClientRect();
            spawnCoin(
                event.detail ? event.clientX : rect.left + rect.width / 2,
                event.detail ? event.clientY : rect.top + rect.height / 2,
                result.income,
            );
            if (result.golden) note('Золоте слово · ×' + bonus());
        } else if (btn.dataset.panel) {
            if (panel === btn.dataset.panel) return;
            panel = btn.dataset.panel;
            shop();
            if (!motion.matches) {
                stock.animate(motion.light ? [{ opacity: .5 }, { opacity: 1 }] : [
                    { opacity: 0, transform: 'translateY(6px)' },
                    { opacity: 1, transform: 'translateY(0)' },
                ], { duration: 200, easing: 'ease-out' });
            }
        } else if (btn.dataset.buy) {
            buy(btn.dataset.buy);
            stage();
            return;
        } else if (btn.id === 'bet-all') {
            $('#bet').value = Math.floor(state.coins);
            updateBet();
            $('output').textContent = state.coins >= 1 ? 'Вибрано весь баланс' : 'На балансі немає монет';
            return;
        } else if (btn.dataset.factor) {
            const input = $('#bet');
            input.value = Math.max(1, Math.floor((input.valueAsNumber || 1) * Number(btn.dataset.factor)));
            updateBet();
            return;
        } else if (btn.id === 'spin') {
            const output = $('output'),
                wheel = $('.wheel'),
                controls = $('.bet-controls');
            updateBet();
            if (btn.disabled) return;
            const bet = $('#bet').valueAsNumber;
            if (state.coins < bet) {
                output.textContent = 'Бракує ' + fmt(bet - state.coins) + ' ✦';
                return;
            }
            state.lastBet = bet;
            const from = angle(state.pocket ?? 0);
            state.pocket = Math.floor(Math.random() * pockets.length);
            const win = payout(bet, pockets[state.pocket]),
                to = angle(state.pocket);
            state.coins = state.coins - bet + win;
            const result = (state.rotationResult =
                (pockets[state.pocket] === 60 ? 'Джекпот! ' : 'Виплата ') +
                fmt(win) +
                ' ✦ · ' +
                (win > bet ? '+' : '') +
                fmt(win - bet) +
                ' ✦ за оберт');
            wheel.style.transform = 'rotate(' + to + 'deg)';
            if (motion.matches) output.textContent = result;
            else {
                controls.disabled = btn.disabled = true;
                output.textContent = 'Колесо обертається…';
                const spin = wheel.animate(
                    [
                        { transform: 'rotate(' + from + 'deg)' },
                        { transform: 'rotate(' + (to + 1800) + 'deg)' },
                    ],
                    { duration: 2700, easing: 'cubic-bezier(.15,.65,.16,1)' },
                );
                spin.onfinish = spin.oncancel = () => {
                    controls.disabled = btn.disabled = false;
                    output.textContent = result;
                };
            }
        } else if (btn.id === 'restart' && prestige()) {
            if (!confirm('Скинути баланс, томи й друкарню за ' + fmt(prestige()) + ' ◆?')) return;
            state.stars += prestige();
            Object.assign(state, {
                levels: {},
                earned: 0,
                coins: perk('advance') * 500,
                books: 0,
                edition: state.edition + 1,
            });
            newBook();
            shop();
        }
        saveClickerData(state);
        stage();
    });
    readGame();
    saveClickerData(state);
    shop();
    stage();
    timer = setInterval(() => {
        if (!root.isConnected) return clearInterval(timer);
        if (document.hidden || !root.getClientRects().length) return;
        const prev = state;
        readGame();
        if (
            JSON.stringify([prev.levels, prev.perks, prev.activeThemeId, prev.edition, prev.stars]) !==
            JSON.stringify([state.levels, state.perks, state.activeThemeId, state.edition, state.stars])
        )
            shop();
        if (auto()) {
            write(auto());
            saveClickerData(state);
        }
        if (auto() || JSON.stringify(prev) !== JSON.stringify(state)) stage();
    }, 1000);
}
function spawnCoin(x, y, amount) {
    const coin = document.createElement('div');
    coin.className = 'clicker-coin';
    coin.textContent = '+' + fmt(amount);
    coin.style.left = `${x}px`;
    coin.style.top = `${y}px`;
    document.body.appendChild(coin);
    setTimeout(() => coin.remove(), 1000);
}
export function applyTheme(themeObj) {
    if (!themeObj) return;
    applyAccent(themeObj);
    saveThemeId(themeObj.id);
}
