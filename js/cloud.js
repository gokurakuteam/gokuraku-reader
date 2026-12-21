import { projectUrl, publishableKey } from './supabase-config.js';
import { snapshot, restoreBackup } from './backup.js';

const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl) && publishableKey.startsWith('sb_publishable_');
const marker = 'gokuraku.cloud.version';
const table = 'reader_state';
const callback = new URL('./', location.href).href;
let profileCard, client, user, card, remote, baseline, busy = false, ready = false;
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
        status = 'Не вдалося підключитися. Перевірте мережу та повторіть вхід.';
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
            remote = baseline = null;
            status = user ? 'Перевірте хмарну копію.' : 'Сеанс завершено. Дані на пристрої залишилися.';
            render();
        }
    });
    status = failed ? 'Вхід не завершено. Спробуйте ще раз у цій вкладці.' : '';
    render();
    if (user) run(refresh);
    setInterval(() => {
        if (navigator.onLine && user && ready && linked() && JSON.stringify(capture()) !== baseline) run(save);
    }, 30000);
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
            remote = baseline = null;
        }
        busy = false;
        render();
    }
}

async function refresh() {
    const owner = user.id;
    const result = await client.from(table).select('*').eq('user_id', owner).maybeSingle();
    if (owner !== user?.id) return;
    if (result.error) throw result.error;
    remote = result.data;
    ready = true;
    if (!remote) {
        status = 'Це перший вхід. Збережіть дані цього пристрою в хмарі, щоб увімкнути автозбереження.';
        return;
    }
    baseline = JSON.stringify(Object.fromEntries(Object.keys(capture()).map(k => [k, remote.payload[k]])));
    status = linked() ? 'Автозбереження змін кожні 30 с. Копія від ' + timestamp()
        : 'Копія від ' + timestamp() + '. Виберіть, яку версію залишити. За потреби спочатку експортуйте локальну копію.';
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
    baseline = JSON.stringify(payload);
    localStorage.setItem(marker, version(remote));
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
        sub.textContent = 'Увійдіть для синхронізації, оцінок і коментарів.';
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
        if (!status) message.textContent = 'Дані зберігаються на цьому пристрої. Для хмарної копії увійдіть через GitHub.';
    } else if (user) {
        if (ready) {
            button(remote && !linked() ? 'Замінити хмарну копію' : 'Зберегти в хмарі', () => {
                if (!remote || linked() || confirm('Замінити копію в хмарі даними з цього пристрою?')) run(save);
            });
            if (remote) button('Відновити з хмари', () => {
                restoreBackup({ format: 'gokuraku-backup', version: 1, data: remote.payload }, true,
                    () => localStorage.setItem(marker, version(remote)));
            });
        }
        button('Перевірити копію', () => run(refresh));
        button('Вийти', () => run(async () => {
            const { error } = await client.auth.signOut({ scope: 'local' });
            if (error) throw error;
            localStorage.removeItem(marker);
        }), actions);
    }
    card.append(message);
}

export function cloudControls(container, profile) {
    profileCard = profile;
    card = container;
    render();
}
