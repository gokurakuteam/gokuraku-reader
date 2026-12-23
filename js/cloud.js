import { projectUrl, publishableKey } from './supabase-config.js';
import { snapshot, restoreBackup, applySnapshot } from './backup.js';

const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl) && publishableKey.startsWith('sb_publishable_');
const marker = 'gokuraku.cloud.version';
const table = 'reader_state';
const callback = new URL('./', location.href).href;
let profileCard, client, user, card, remote, busy = false, ready = false;
let status = configured ? 'Перевіряємо сеанс…' : 'Хмарний вхід ще не налаштовано. Локальні копії доступні.';
const capture = () => ({ ...snapshot(), gokuSnowMode: localStorage.getItem('gokuSnowMode') });
const version = row => user.id + ':' + row.revision;
const linked = () => remote && localStorage.getItem(marker) === version(remote);
const timestamp = () => new Date(remote.updated_at).toLocaleString('uk-UA');

let starting;
export async function communitySession() {
    await starting;
    return { client, user };
}

export async function communityLogin(hash) {
    sessionStorage.setItem('reader.return', hash);
    const { error } = await client.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: callback } });
    if (error) throw error;
}

export function initCloud() {
    if (!configured) return;
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const denied = params.has('error');
    if (code || denied) {
        const target = sessionStorage.getItem('reader.return');
        sessionStorage.removeItem('reader.return');
        history.replaceState(null, '', callback + (/^#(home|title|reader)(\?|$)/.test(target) ? target : '#cabinet?tab=clicker'));
    }
    starting = start(code, denied).catch(() => {
        status = 'Не вдалося підключитися. Перевірте мережу та повтори вхід.';
        render();
    });
}

async function start(code, denied) {
    const { createClient } = await import('./vendor/supabase.mjs');
    client = createClient(projectUrl, publishableKey, {
        auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: 'gokuraku.auth' }
    });
    let failed = denied;
    if (code) failed = !!(await client.auth.exchangeCodeForSession(code)).error;
    const { data } = await client.auth.getSession();
    user = data.session?.user;
    client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && session?.user.id !== user?.id)) {
            user = session?.user;
            window.dispatchEvent(new Event("reader-auth"));
            ready = false;
            remote = null;
            if (user) setTimeout(() => user && run(refresh), 0);
            status = user ? 'Перевірте хмарну копію.' : 'Сеанс завершено. Дані на пристрої залишилися.';
            render();
        }
    });
    status = failed ? 'Вхід не завершено. Спробуй ще раз у цій вкладці.' : '';
    render();
    if (user) run(refresh);
    setInterval(() => {
        if (navigator.onLine && user && !document.hidden) run(refresh);
    }, 30000);
    document.addEventListener('visibilitychange', () => {
        if (!user || !navigator.onLine) return;
        if (!document.hidden) run(refresh);
        else if (linked() && Object.entries(capture()).some(([k,v]) => v !== remote.payload[k])) run(save);
    });
    window.addEventListener('online', () => { if (user) run(refresh); });
}

async function run(action) {
    if (busy) return;
    busy = true;
    const owner = user?.id;
    status = 'З’єднання з Supabase…';
    render();
    try {
        await action();
    } catch (error) {
        ready = false;
        status = error.code === '23505' || error.code === 'PGRST116'
            ? 'Копія змінилася. Перевірте її перед наступним записом.'
            : 'Не вдалося виконати дію. Перевірте мережу та налаштування Supabase. Локальні дані збережено.';
    } finally {
        if (owner !== user?.id) {
            ready = false;
            remote = null;
        }
        busy = false;
        render();
    }
}

export async function recordGuestOpen(book_id, part_id) {
    try {
        await starting;
        if (!client || user || !navigator.onLine || navigator.globalPrivacyControl) return;
        const key = 'gokuraku.guest';
        const device = localStorage.getItem(key) || crypto.randomUUID();
        localStorage.setItem(key, device);
        await client.rpc('reader_guest_open', { device, book_id, part_id });
    } catch { /* Analytics must never interrupt reading. */ }
}

function mergeCopies(local, cloud, previous) {
    const merged = { ...local };
    for (const key of Object.keys(local)) {
        const a = local[key], b = cloud[key] ?? null;
        if (a === b || (previous && previous[key] === b)) continue;
        if (a === null || (previous && previous[key] === a)) {
            merged[key] = b;
        } else if (b && key === 'mangaHistory') {
            const entries = [...JSON.parse(a), ...JSON.parse(b)].sort((x,y) => Date.parse(y.timestamp)-Date.parse(x.timestamp));
            const seen = new Set();
            merged[key] = JSON.stringify(entries.filter(item => {
                const id = item.mangaId + ':' + item.chapterId;
                if (seen.has(id)) return false;
                seen.add(id);
                return true;
            }).slice(0,500));
        } else if (b && key === 'mangaBookmarks') {
            const bookmarks = JSON.parse(a);
            const ids = new Set(bookmarks.categories.flatMap(c => c.mangaIds.map(String)));
            for (const category of JSON.parse(b).categories) {
                let target = bookmarks.categories.find(c => c.name === category.name);
                if (!target) {
                    target = { ...category, mangaIds: [] };
                    bookmarks.categories.push(target);
                }
                for (const id of category.mangaIds) if (!ids.has(String(id))) {
                    target.mangaIds.push(id);
                    ids.add(String(id));
                }
            }
            merged[key] = JSON.stringify(bookmarks);
        } else if (b && !previous) {
            merged[key] = b;
        }
    }
    return merged;
}

async function refresh() {
    const owner = user.id;
    if (linked()) {
        const check = await client.from(table).select('revision').eq('user_id', owner).maybeSingle();
        if (owner !== user?.id) return;
        if (check.error) throw check.error;
        if (check.data?.revision === remote.revision && linked()) {
            ready = true;
            if (Object.entries(capture()).some(([k,v]) => v !== (remote.payload[k] ?? null))) return save();
            status = 'Автосинхронізація кожні 30 с · ' + timestamp();
            return;
        }
    }
    const result = await client.from(table).select('*').eq('user_id', owner).maybeSingle();
    if (owner !== user?.id) return;
    if (result.error) throw result.error;
    remote = result.data;
    ready = true;
    const saved = localStorage.getItem(marker);
    if (saved && !saved.startsWith(owner + ':')) {
        status = 'На пристрої залишилися дані іншого акаунта. Виберіть копію для синхронізації.';
        return;
    }
    if (!remote) return save();
    const local = capture();
    const cloud = Object.fromEntries(Object.keys(local).map(k => [k, remote.payload[k] ?? null]));
    const previous = saved && JSON.parse(localStorage.getItem(marker + '.base'));
    const merged = linked() ? local : mergeCopies(local, cloud, previous);
    if (JSON.stringify(merged) !== JSON.stringify(local)) {
        applySnapshot(merged);
        window.dispatchEvent(new Event('reader-synced'));
    }
    if (JSON.stringify(merged) !== JSON.stringify(cloud)) return save();
    remember(cloud);
    status = 'Автосинхронізація кожні 30 с · ' + timestamp();
}

function remember(payload) {
    localStorage.setItem(marker, version(remote));
    try { localStorage.setItem(marker + '.base', JSON.stringify(payload)); }
    catch { localStorage.removeItem(marker + '.base'); }
}

async function save() {
    const owner = user.id;
    const payload = capture();
    const query = remote
        ? client.from(table).update({ payload }).eq('user_id', owner).eq('revision', remote.revision)
        : client.from(table).insert({ user_id: owner, payload });
    const result = await query.select('revision,updated_at').single();
    if (owner !== user?.id) return;
    if (result.error) throw result.error;
    remote = { ...result.data, payload };
    remember(payload);
    status = 'Збережено ' + timestamp() + '. Автозбереження змін кожні 30 с.';
}

function render() {
    if (!card?.isConnected) return;
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = status;
    card.replaceChildren(card.querySelector('h3'));
    const meta = user?.user_metadata || {};
    const login = meta.user_name || meta.preferred_username;
    const avatar = document.createElement('span');
    avatar.className = 'profile-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    const shapes = document.createElement('span');
    shapes.className = 'profile-shapes';
    shapes.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 7; i++) shapes.append(document.createElement('span'));
    const backdrop = document.createElement('span');
    backdrop.className = 'profile-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    avatar.textContent = (login || 'Г')[0].toUpperCase();
    if (meta.avatar_url?.startsWith('https://avatars.githubusercontent.com/')) {
        const image = new Image();
        image.alt = '';
        image.onload = () => {
            avatar.replaceChildren(image);
            backdrop.replaceChildren(image.cloneNode());
        };
        image.src = meta.avatar_url;
    }
    const identity = document.createElement('header');
    const name = document.createElement('h2');
    name.textContent = user ? meta.full_name || meta.name || login || 'Читач' : 'Гість';
    const sub = document.createElement('p');
    if (user) {
        const handle = document.createElement('span');
        handle.textContent = login ? '@' + login : 'GitHub';
        sub.append(handle, 'З нами з ' + new Date(user.created_at).toLocaleDateString('uk-UA'));
    } else {
        sub.textContent = 'Увійди для автосинхронізації між пристроями. Гостьові відкриття розділів враховуються за випадковим кодом браузера.';
    }
    identity.append(name, sub);
    const badge = profileCard.querySelector('.admin-badge');
    if (user && badge) identity.append(badge);
    const actions = document.createElement('span');
    actions.className = 'profile-actions';
    const tools = document.createElement('a');
    tools.href = 'tools.html';
    tools.title = 'Склеювання смуг і стиснення сканів у WebP, AVIF або JPG';
    tools.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-7.91 7.91a2.12 2.12 0 0 1-3-3l7.91-7.91a6 6 0 0 1 7.94-7.94z"/>
    </svg>Інструменти манґи`;
    actions.append(tools);
    profileCard.replaceChildren(shapes, backdrop, avatar, identity, actions);
    function button(text, fn, parent = card) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.disabled = busy;
        b.onclick = fn;
        parent.append(b);
    }
    if (client && !user) {
        button('Увійти через GitHub', () => run(async () => {
            sessionStorage.removeItem('reader.return');
            const { error } = await client.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: callback } });
            if (error) throw error;
        }), actions);
        if (!status) message.textContent = 'Дані зберігаються на цьому пристрої. Для хмарної копії увійди через GitHub.';
    } else if (user) {
        if (ready) {
            button(!remote ? 'Зберегти як першу копію' : !linked() ? 'Замінити хмарну копію' : 'Зберегти в хмарі', () => {
                if (linked() || confirm('Замінити копію в хмарі даними з цього пристрою?')) run(save);
            });
            if (remote) button('Відновити з хмари', () => {
                restoreBackup({ format: 'gokuraku-backup', version: 1, data: remote.payload }, true,
                    () => remember(remote.payload));
            });
        }
        button('Перевірити копію', () => run(refresh));
        button('Вийти', () => run(async () => {
            const { error } = await client.auth.signOut({ scope: 'local' });
            if (error) throw error;
            // Keep the owner marker to prevent cross-account uploads.
        }), actions);
    }
    card.append(message);
}

export function cloudControls(container, profile) {
    profileCard = profile;
    card = container;
    render();
}
