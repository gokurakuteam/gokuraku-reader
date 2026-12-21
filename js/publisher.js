import { localMinute, releaseTime } from './release-time.mjs';
import { setupPicker } from './publisher-picker.js';
import { editions } from './editions.js';
import { communitySession } from './cloud.js';
import { mediaHost } from './publications.js';
import { setupTabs } from './ui.js';
import { getAllManga, fetchMangaDetails, loadMangaData } from '../data-manager.js';

let generation = 0;
window.addEventListener('reader-auth', () => {
    generation++;
    const tab = document.querySelector('[data-tab="admin"]');
    if (tab?.classList.contains('active')) document.querySelector('[data-tab="bookmarks"]')?.click();
    tab?.remove();
    document.querySelector('.admin-badge')?.remove();
    document.querySelector('.publisher')?.remove();
    const profile = document.querySelector('.profile-card');
    if (profile) setTimeout(() => mountPublisher(profile), 0);
});

export async function mountPublisher(profile) {
    const version = generation;
    const { user, client } = await communitySession();
    if (!user || !profile?.isConnected) return;
    const { data } = await client.rpc('reader_is_admin');
    if (data === true) await loadMangaData();
    const tabs = document.querySelector('.tabs:has([data-tab="bookmarks"])');
    if (!tabs || version !== generation || data !== true || !profile.isConnected || document.querySelector('.publisher')) return;
    const badge = document.createElement('span');
    badge.className = 'admin-badge';
    badge.textContent = 'Адміністратор сайту';
    (profile.querySelector("header") || profile).append(badge);
    const tab = document.createElement('button');
    tab.className = 'tab-link';
    tab.dataset.tab = 'admin';
    tab.title = tab.ariaLabel = 'Редакція';
    tab.innerHTML = '<svg class="tab-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 21h14a2 2 0 0 0 2-2V3H7v16a2 2 0 0 1-4 0V8h4M11 7h6v4h-6zM11 15h6M11 18h4"/></svg><span>Редакція</span>';
    tabs.querySelector('[data-tab="clicker"]').before(tab);
    const panel = document.createElement('section');
    panel.id = 'admin';
    panel.setAttribute('aria-label', 'Редакція');
    panel.className = 'publisher tab-content';
    panel.innerHTML = `
      <div class="publish-modes pub-sections">
        <button type="button" aria-pressed="true">Публікації</button>
        <button type="button" aria-pressed="false">Статистика</button>
      </div>
      <section class="pub-stats" hidden></section>
      <form>
        <fieldset>
          <div class="publish-modes">
            <button type="button" data-mode="chapter"><i data-lucide="file-plus-2"></i>Новий розділ</button>
            <button type="button" data-mode="title"><i data-lucide="book-plus"></i>Новий тайтл</button>
            <button type="button" data-mode="edit-chapter"><i data-lucide="file-pen"></i>Редагувати розділ</button>
            <button type="button" data-mode="edit-title"><i data-lucide="book-open"></i>Редагувати тайтл</button>
          </div>
          <input type="hidden" name="mode" value="chapter">
          <div class="pub-picker">
            <input type="hidden" name="manga">
            <div class="pub-chosen"></div>
            <label>Виберіть тайтл<input type="search" name="lookup" placeholder="Пошук українською, англійською або мовою оригіналу"></label>
            <div class="pub-grid"></div>
          </div>
          <div class="pub-work"><div class="pub-main">
          <label hidden>Розділ<select name="existing" required disabled></select></label>
          <fieldset data-part="title" hidden disabled>
            <label>Назва тайтлу<input name="book" required maxlength="180"></label>
            <div class="publish-row">
              <label>Англійська назва (необов’язково)<input name="english" maxlength="240"></label>
              <label>Оригінальна назва (необов’язково)<input name="original" maxlength="240"></label>
            </div>
            <label>Посилання на видання · по одному в рядку<textarea name="sources" rows="2" placeholder="https://…"></textarea></label>
            <div class="publish-row">
              <label>MangaUpdates<input name="source" type="url" pattern="https?://.+" placeholder="https://www.mangaupdates.com/…"></label>
              <label>Оцінка з 10<input name="mu" type="number" step="0.01" min="0" max="10" placeholder="7.50"></label>
            </div>
            <label>Тип<select name="kind"><option>Манґа</option><option>Манхва</option><option>Маньхва</option><option>Комікс</option><option>Роман</option></select></label>
            <label>Статус<select name="status"><option>Виходить</option><option>Завершено</option><option>Закинуто</option></select></label>
            <strong>Жанри</strong><input type="hidden" name="genres">
            <div class="pub-chips pub-genres"></div>
            <div class="pub-add"><input name="newGenre" maxlength="64" placeholder="Новий жанр" aria-label="Новий жанр"><button type="button" data-genre>Додати</button></div>
            <label>Опис<textarea name="description" rows="4" maxlength="12000"></textarea></label>
          </fieldset>
          <fieldset data-part="chapter">

            <div class="publish-row">
              <label>Том<input name="volume" type="number" min="0" max="9999" value="1" required></label>
              <label>Розділ<input name="number" type="number" min="0" max="999999" step="any" placeholder="1 або 1.5" required></label>
            </div>
            <label data-visibility>Доступ<select name="visibility">
              <option value="publish">Випуск для читачів</option>
              <option value="draft">Чернетка · лише адміністратори</option>
            </select></label>
            <div class="publish-row" data-schedule>
              <label>Час випуску · порожньо — зараз<input type="datetime-local" name="release"></label>
              <label>Часовий пояс<select name="zone">
                <option value="Europe/Berlin">Німеччина · Берлін</option>
                <option value="Europe/Kyiv">Україна · Київ</option>
              </select></label>
            </div>
            <label>Назва розділу (необов’язково)<input name="chapterName" maxlength="180"></label>
            <label>Вміст<select name="format"><option value="keep" hidden>Залишити без змін</option><option value="pages">Сторінки</option><option value="text">Текст роману</option><option value="link">Зовнішнє посилання</option></select></label>
          </fieldset>
          <fieldset data-teams hidden>
            <details>
              <summary>Команди співпраці</summary>
              <div data-partners></div>
              <button type="button" data-team>Додати команду</button>
              <label hidden><input name="propagate" type="checkbox"> Застосувати до всіх розділів</label>
            </details>
          </fieldset>
          </div>
          <fieldset class="pub-content" hidden disabled>
            <label hidden>URL розділу<input name="external" type="url" required pattern="https?://.+" placeholder="https://…"></label>
            <div class="publish-row" data-links hidden>
              <button type="button" data-open>Відкрити посилання</button>
              <button type="button" data-copy>Скопіювати посилання</button>
            </div>
            <label hidden>Текст розділу<textarea name="story" rows="10" maxlength="500000"></textarea></label>
          </fieldset>
          <fieldset class="pub-covers" hidden disabled>
            <strong>Обкладинки</strong>
            <small>Для єдиної обкладинки залиште том порожнім. Якщо обкладинок кілька, читач побачить свій поточний том.</small>
            <div data-covers></div>
            <button type="button" data-cover>＋ Додати обкладинку</button>
          </fieldset>
          <div class="publish-images">
            <div class="publish-row">
              <button type="button" data-folder><i data-lucide="folder-open"></i> Вибрати теку</button>
              <button type="button" data-clean>Вилучити недоступні</button>
            </div>
            <input hidden name="folder" type="file" webkitdirectory multiple>
            <label class="publish-drop"><i data-lucide="image-up"></i><span></span><input name="images" type="file" accept="image/webp,image/jpeg,image/png" multiple></label>
            <small>WebP, JPEG або PNG. Файли сортуються за номером у назві. Перевірте порядок перед публікацією.</small>
            <ol></ol>
          </div>
          </div><div class="pub-actions">
          <button type="button" data-read hidden>Читати чернетку</button>
          <button type="button" data-reset hidden>Скинути зміни</button>
          <button type="submit" class="button button-primary">Опублікувати</button></div>
        </fieldset>
        <progress hidden></progress>
        <p role="status"></p>
      </form>`;
    tabs.after(panel);
    setupTabs(null, [tab]);
    window.lucide?.createIcons({root: tabs});
    window.lucide?.createIcons({root: panel});
    if (location.hash === '#cabinet?tab=admin') tab.click();
    const form = panel.querySelector('form');
    setupStats(panel, client);
    const fields = form.elements;
    const value = name => fields.namedItem(name).value.trim();
    const status = form.querySelector('p');
    const progress = form.querySelector('progress');
    const list = form.querySelector('ol');
    const images = form.querySelector('.publish-images');
    const drop = images.querySelector('label');
    const books = getAllManga().map(book => ({...book})).sort((a,b) => a.title.localeCompare(b.title,'uk'));
    const renderPicker = setupPicker(form, books);
    const selected = () => books.find(m => m.id === Number(value('manga')));
    const isBook = () => value('mode').endsWith('title');
    const editing = () => value('mode').startsWith('edit-');
    const current = () => selected()?.chapters.find(c => c.id === Number(value('existing')));
    const privateChapter = () => current()?.draft || current()?.releaseAt;
    const draftMode = () => !isBook() && value('visibility') === 'draft';
    fields.visibility.onchange = () => syncMode(false);
    fields.release.oninput = () => syncMode(false);
    const submit = form.querySelector('[type=submit]');
    let ready = null;
    const isText = () => !isBook() && value('format') === 'text';
    let files = [];
    const partners = form.querySelector('[data-partners]');
    const covers = form.querySelector('[data-covers]');
    const reset = form.querySelector('[data-reset]');
    const folder = form.querySelector('[data-folder]');
    const clean = form.querySelector('[data-clean]');
    const linkMode = () => !isBook() && value('format') === 'link';
    function entry(container, html) {
        const row = document.createElement('div');
        row.className = 'pub-entry';
        row.innerHTML = html + '<button type="button" aria-label="Вилучити">×</button>';
        row.querySelector('button').onclick = () => row.remove();
        container.append(row);
        return row;
    }
    function addTeam(team = {}) {
        const row = entry(partners, '<input required placeholder="Назва команди" aria-label="Назва команди"><input type="url" required placeholder="https://…" aria-label="Посилання команди">');
        row.children[0].value = team.name || '';
        row.children[1].value = team.url || '';
    }
    function addCover(url = '', volume = '') {
        const row = entry(covers, '<label class="pub-art"><span>＋ Зображення</span><input type="file" accept="image/webp,image/jpeg,image/png"></label><label>Том<input type="number" min="0" max="9999" placeholder="Без тому"></label>');
        row.querySelector('[type=number]').value = volume;
        row.dataset.url = url;
        const input = row.querySelector('[type=file]');
        input.required = !url;
        const preview = new Image();
        preview.alt = 'Обкладинка';
        if (url) preview.src = url;
        const caption = row.querySelector('span');
        if (url) caption.textContent = 'Замінити';
        input.onchange = () => {
            if (!input.files.length) { preview.src = url; return; }
            caption.textContent = 'Замінити';
            const src = URL.createObjectURL(input.files[0]);
            preview.onload = preview.onerror = () => URL.revokeObjectURL(src);
            preview.src = src;
        };
        input.parentElement.prepend(preview);
    }
    form.querySelector('[data-team]').onclick = () => addTeam();
    form.querySelector('[data-cover]').onclick = () => addCover();
    reset.onclick = () => {
        if (!confirm('Скинути незбережені зміни?')) return;
        const mode = value('mode'), manga = value('manga'), existing = value('existing');
        form.reset();
        fields.mode.value = mode;
        fields.manga.value = manga;
        fields.existing.value = existing;
        fill();
    };
    function syncMode(refreshPicker = true) {
        const creating = value('mode') === 'title';
        const chooseChapter = value('mode') === 'edit-chapter';
        const loaded = ready && ready === selected();
        fields.manga.parentElement.hidden = fields.manga.disabled = creating;
        fields.existing.parentElement.hidden = fields.existing.disabled = !chooseChapter || !loaded;
        const show = creating || (loaded && (!chooseChapter || current()));
        for (const part of form.querySelectorAll('[data-part]')) {
            part.disabled = part.hidden = !show || part.dataset.part !== (isBook() ? 'title' : 'chapter');
        }
        for (const button of form.querySelectorAll('[data-mode]')) {
            button.setAttribute('aria-pressed', button.dataset.mode === value('mode'));
        }
        reset.hidden = !show;
        const teams = form.querySelector('[data-teams]');
        teams.disabled = teams.hidden = !show;
        fields.propagate.parentElement.hidden = value('mode') !== 'edit-title';
        const content = form.querySelector('.pub-content');
        content.hidden = content.disabled = !show || !(isText() || linkMode());
        fields.external.parentElement.hidden = fields.external.disabled = !linkMode();
        form.querySelector('[data-links]').hidden = !linkMode();
        folder.parentElement.hidden = isBook();
        submit.disabled = !show;
        submit.hidden = !show;
        const locked = editing() && !privateChapter();
        form.querySelector('[data-visibility]').hidden = locked;
        fields.release.disabled = form.querySelector('[data-schedule]').hidden = locked || draftMode();
        form.querySelector('[data-read]').hidden = !chooseChapter || !current()?.draft;
        submit.textContent = draftMode() ? 'Зберегти чернетку' : current()?.draft && !value('release') ? 'Опублікувати зараз' : editing() ? 'Зберегти зміни' : !isBook() && value('release') ? 'Запланувати' : 'Опублікувати';
        fields.format.options[0].hidden = !chooseChapter || !!current()?.pages?.length || !!current()?.externalUrl;
        fields.story.parentElement.hidden = fields.story.disabled = !isText();
        fields.story.required = isText();
        images.hidden = !show || isBook() || value('format') !== 'pages';
        covers.parentElement.hidden = covers.parentElement.disabled = !show || !isBook();
        drop.querySelector('span').textContent = 'Виберіть або перетягніть сторінки';
        form.querySelector('.pub-work').hidden = !show && !(chooseChapter && loaded);
        if (refreshPicker) renderPicker(creating ? null : selected());
        status.textContent = '';
    }
    function fill() {
        const c = current();
        files = (c?.pages || []).map(url => ({url, name: url.split('/').pop()}));
        draw();
        partners.replaceChildren();
        covers.replaceChildren();
        if (value('mode') === 'title') { fields.genres.value = ''; addCover(); }
        fields.propagate.checked = false;
        (c?.teams ?? ready?.teams ?? []).forEach(addTeam);
        fields.external.value = c?.externalUrl || '';
        fields.volume.value = c?.volume ?? ready?.chapters.at(-1)?.volume ?? 1;
        fields.number.value = c?.chapter ?? Math.floor(Number(ready?.chapters.at(-1)?.chapter ?? 0)) + 1;
        fields.visibility.value = c?.draft ? 'draft' : 'publish';
        fields.release.value = c?.releaseAt ? localMinute(c.releaseAt, value('zone')) : '';
        fields.chapterName.value = c?.title ?? '';
        fields.format.value = c ? c.externalUrl ? 'link' : files.length ? 'pages' : 'keep' : ready?.type === 'Роман' ? 'text' : 'pages';
        fields.story.value = c?.story || '';
        if (c?.content && !c.story) {
            const template = document.createElement('template');
            template.innerHTML = c.content.replace(/<br\s*\/?>|<\/p>/gi, '\n');
            fields.story.value = template.content.textContent.trim();
        }
        if (value('mode') === 'edit-title' && ready) {
            for (const [vol,url] of Object.entries(ready.volumeCovers || {})) addCover(url,vol);
            for (const url of ready.extraCovers || []) addCover(url);
            if (!covers.children.length) addCover(ready.coverImage);
            const edition = editions[ready.id] || {};
            fields.english.value = edition.name || '';
            fields.original.value = edition.original || '';
            fields.sources.value = (edition.links || []).join('\n');
            fields.source.value = edition.source || '';
            fields.mu.value = edition.mu ?? '';
            fields.book.value = ready.title;
            fields.kind.value = ready.type;
            fields.status.value = ready.status;
            fields.genres.value = ready.genres.join(', ');
            fields.description.value = ready.description || '';
        }
        syncMode();
    }
    form.querySelector('[data-open]').onclick = () => {
        if (fields.external.reportValidity()) window.open(value('external'),'_blank','noopener,noreferrer');
    };
    form.querySelector('[data-copy]').onclick = async () => {
        if (!fields.external.reportValidity()) return;
        try {
            await navigator.clipboard.writeText(value('external'));
            status.textContent = 'Посилання скопійовано.';
        } catch { fields.external.select(); }
    };
    form.querySelector('[data-read]').onclick = () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'draft-reader';
        dialog.innerHTML = '<header><button type="button">Закрити</button><button type="button">Опублікувати зараз</button></header><h2></h2>';
        dialog.querySelector('h2').textContent = 'Чернетка · Розділ ' + value('number') + ' ' + value('chapterName');
        const [close, publish] = dialog.querySelectorAll('button');
        close.onclick = () => dialog.close();
        publish.onclick = () => {
            dialog.close();
            fields.visibility.value = 'publish';
            fields.release.value = '';
            syncMode(false);
            form.requestSubmit();
            fields.visibility.value = 'draft';
            syncMode(false);
        };
        const urls = [];
        dialog.onclose = () => {
            urls.forEach(url => URL.revokeObjectURL(url));
            dialog.remove();
        };
        panel.append(dialog);
        dialog.showModal();
        if (linkMode()) {
            const link = document.createElement('a');
            link.textContent = 'Відкрити зовнішній розділ';
            if (/^https?:\/\//i.test(value('external'))) link.href = value('external');
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            dialog.append(link);
        } else if (images.hidden) {
            const story = document.createElement('article');
            story.textContent = value('story');
            dialog.append(story);
        } else for (const file of files) {
            const image = new Image();
            image.alt = file.name;
            dialog.append(image);
            if (file.preview || !file.url) {
                Promise.resolve(file.preview || file).then(blob => {
                    if (!dialog.open) return;
                    image.src = URL.createObjectURL(blob);
                    urls.push(image.src);
                }).catch(() => { image.alt = 'Сторінка недоступна'; });
            } else image.src = file.url;
        }
    };
    fields.existing.onchange = fill;
    fields.format.onchange = () => syncMode(false);
    let request = 0;
    async function selectBook() {
        const token = ++request;
        ready = null;
        fields.existing.replaceChildren(new Option('Вибрати розділ', ''));
        fill();
        const book = selected();
        if (!book || value('mode') === 'title') return;
        status.textContent = 'Завантажуємо тайтл…';
        try {
            await fetchMangaDetails(book.id);
            if (token !== request) return;
            const source = getAllManga().find(m => m.id === book.id);
            const { data: pending, error } = await client.rpc('reader_scheduled', {title_id:book.id});
            if (token !== request) return;
            if (error) {
                status.textContent = 'Не вдалося отримати розклад. Перевірте publishing.sql у Supabase.';
                return;
            }
            Object.assign(book, source, { chapters: [...source.chapters, ...pending.map(c => ({
                ...c, pages:c.pages.map(key => mediaHost + '/' + key)
            }))].sort((a,b) => a.volume-b.volume || a.chapter-b.chapter) });
            ready = book;
            for (const c of [...book.chapters].reverse()) {
                fields.existing.add(new Option('Том ' + c.volume + ' · Розділ ' + c.chapter +
                    (c.title ? ' — ' + c.title : '') + (c.draft ? ' · Чернетка' : c.releaseAt ? ' · Заплановано на ' +
                    localMinute(c.releaseAt, 'Europe/Kyiv').replace('T',' ') + ' (Київ)' : ''), c.id));
            }
            fill();
            if (editing() && !book.imported && book.id < 1000000 && (isBook() || !book.chapters.some(c => c.id >= 1000000))) {
                status.textContent = 'Для редагування архіву імпортуйте каталог у Supabase.';
                submit.disabled = true;
            } else if (editing() && !isBook() && !book.chapters.length) status.textContent = 'У тайтлі ще немає розділів.';
        } catch {
            if (token === request) status.textContent = 'Не вдалося завантажити дані. Виберіть тайтл повторно.';
        }
    }
    fields.manga.onchange = selectBook;
    for (const button of form.querySelectorAll('[data-mode]')) {
        button.onclick = () => {
            if (button.dataset.mode === value('mode')) return;
            const id = value('manga');
            form.reset();
            fields.mode.value = button.dataset.mode;
            fields.manga.value = id;
            selectBook();
        };
    }
    function draw() {
        list.replaceChildren();
        clean.hidden = true;
        files.forEach((file, i) => {
            const row = document.createElement('li');
            const preview = new Image();
            const url = file.url || URL.createObjectURL(file);
            preview.onload = () => { if (!file.url) URL.revokeObjectURL(url); };
            preview.onerror = () => {
                preview.onload();
                if (!row.isConnected) return;
                row.dataset.broken = 'true';
                label.textContent += ' · Недоступна';
                clean.hidden = false;
            };
            preview.tabIndex = 0;
            preview.title = 'Переглянути';
            preview.onclick = () => {
                const dialog = document.createElement('dialog');
                dialog.className = 'pub-preview';
                const full = new Image();
                if (file.preview) file.preview.then(blob => {
                    if (dialog.open) full.src = URL.createObjectURL(blob);
                }).catch(() => dialog.close());
                else full.src = file.url || URL.createObjectURL(file);
                dialog.append(full);
                dialog.onclick = () => dialog.close();
                dialog.onclose = () => {
                    if (!file.url || file.preview) URL.revokeObjectURL(full.src);
                    dialog.remove();
                };
                panel.append(dialog);
                dialog.showModal();
            };
            preview.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); preview.click(); } };
            if (url.startsWith(mediaHost + '/scheduled/') && privateChapter()) {
                file.preview ??= worker('/preview' + url.slice(mediaHost.length));
                file.preview.then(blob => {
                    if (!row.isConnected) return;
                    preview.onload = () => URL.revokeObjectURL(preview.src);
                    preview.src = URL.createObjectURL(blob);
                }).catch(() => preview.onerror());
            } else preview.src = url;
            preview.alt = '';
            const label = document.createElement('span');
            label.textContent = (i+1) + '. ' + file.name + (file.size ? ' · ' + (file.size/1048576).toFixed(2) + ' МіБ' : '');
            row.append(preview, label);
            for (const [symbol, delta, name] of [['↻',null,'Замінити'],['↑',-1,'Вище'],['↓',1,'Нижче'],['×',0,'Видалити']]) {
                if (isBook() && (delta || (delta === 0 && file.url))) continue;
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = symbol;
                button.setAttribute('aria-label', name + ' · ' + file.name);
                button.disabled = delta !== null && !files[i+delta];
                button.onclick = () => {
                    if (delta === null) {
                        const picker = document.createElement('input');
                        picker.type = 'file';
                        picker.accept = fields.images.accept;
                        picker.onchange = () => {
                            if (files[i] !== file || fields[0].disabled || !picker.files.length) return;
                            files[i] = picker.files[0];
                            draw();
                        };
                        picker.click();
                        return;
                    }
                    if (delta) [files[i],files[i+delta]] = [files[i+delta],files[i]];
                    else files.splice(i,1);
                    draw();
                };
                row.append(button);
            }
            list.append(row);
        });
    }
    function add(picked) {
        if (fields[0].disabled || !picked.length) return;
        const path = file => file.webkitRelativePath || file.name;
        const batch = [...picked].sort((a,b) => path(a).localeCompare(path(b),'uk',{numeric:true}));
        if (batch.some(f => !['image/webp','image/jpeg','image/png'].includes(f.type))) {
            status.textContent = 'Виберіть лише WebP, JPEG або PNG.'; return;
        }
        if (isBook() ? batch.length !== 1 : files.length + batch.length > 500) {
            status.textContent = isBook() ? 'Потрібна одна обкладинка.' : 'Максимум 500 сторінок.'; return;
        }
        files = isBook() ? batch : files.concat(batch);
        status.textContent = '';
        draw();
    }
    clean.onclick = () => {
        if (!confirm('Вилучити недоступні сторінки зі списку? Помилка може бути тимчасовою.')) return;
        files = files.filter((_,i) => !list.children[i].dataset.broken);
        draw();
    };
    folder.onclick = () => fields.folder.click();
    fields.folder.onchange = () => {
        add([...fields.folder.files].filter(f => fields.images.accept.split(',').includes(f.type)));
        fields.folder.value = '';
    };
    fields.images.onchange = () => { add(fields.images.files); fields.images.value = ''; };
    drop.ondragover = event => event.preventDefault();
    drop.ondrop = async event => {
        event.preventDefault();
        const entries = Array.from(event.dataTransfer.items, item => item.webkitGetAsEntry?.());
        if (!entries.some(entry => entry?.isDirectory)) return add(event.dataTransfer.files);
        if (isBook()) { status.textContent = 'Виберіть одну обкладинку.'; return; }
        const token = request, chapter = current(), batch = [];
        async function collect(entry) {
            if (entry.isFile) {
                const file = await new Promise((ok,fail) => entry.file(ok,fail));
                if (fields.images.accept.split(',').includes(file.type)) batch.push(file);
                if (batch.length > 500) throw Error('Максимум 500 сторінок.');
                return;
            }
            const reader = entry.createReader();
            while (true) {
                const items = await new Promise((ok,fail) => reader.readEntries(ok,fail));
                if (!items.length) break;
                for (const child of items) await collect(child);
            }
        }
        try {
            for (const entry of entries.filter(Boolean)) await collect(entry);
            if (request === token && chapter === current() && !images.hidden) add(batch);
        } catch (error) { status.textContent = error.message; }
    };
    syncMode();

    async function worker(route, body) {
        const { data: { session } } = await client.auth.getSession();
        if (!panel.isConnected || session?.user.id !== user.id) throw Error('Увійдіть знову.');
        const response = await fetch(mediaHost + route, {
            method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token }, body,
            redirect: 'error', signal: AbortSignal.timeout(90000)
        });
        if (!response.ok) throw Error('R2 · HTTP ' + response.status + '. Перевірте Worker і права адміністратора.');
        return route.startsWith('/preview/') ? response.blob() : response.json();
    }
    const uploads = [new WeakMap(), new WeakMap()];
    form.onsubmit = async event => {
        event.preventDefault();
        if (fields[0].disabled || submit.disabled) return;
        const book = isBook();
        const text = isText();
        const title = value(book ? 'book' : 'chapterName');
        const genres = [...new Set(value('genres').split(',').map(g => g.trim()).filter(Boolean))];
        const manga = selected();
        const volume = Number(value('volume'));
        const number = Number(value('number'));
        const item = book ? { mode:'title', title, genres, kind:value('kind'), status:value('status'), description:value('description') }
            : { mode:'chapter', title, manga:manga?.id, volume, number, story:text ? value('story') : '', pages:[] };
        try {
            if (!book && (!editing() || privateChapter())) {
                if (draftMode()) item.draft = true;
                else if (value('release')) {
                    item.releaseAt = releaseTime(value('release'), value('zone'));
                    if (Date.parse(item.releaseAt) <= Date.now()) throw Error('Виберіть майбутній час випуску.');
                } else if (editing()) item.releaseAt = null;
            }
            item.teams = Array.from(partners.children, row => ({
                name:row.children[0].value.trim(), url:row.children[1].value.trim()
            }));
            if (linkMode()) item.externalUrl = value('external');
            const gallery = [];
            if (book) {
                const links = value('sources').split(/\s+/).filter(Boolean);
                if (links.some(url => !/^https?:\/\//i.test(url) || !URL.canParse(url))) throw Error('Перевірте адреси видань.');
                item.edition = { ...(editing() ? editions[manga.id] : {}), name:value('english'), original:value('original'),
                    links, source:value('source'), mu:value('mu') ? Number(value('mu')) : null };
                if (!covers.children.length) throw Error('Додайте обкладинку.');
                item.volumeCovers = {};
                item.extraCovers = [];
                item.propagate = fields.propagate.checked;
                for (const row of covers.children) {
                    const numberField = row.querySelector('[type=number]');
                    const vol = numberField.value === '' ? '' : String(numberField.valueAsNumber);
                    const file = row.querySelector('[type=file]').files[0];
                    if (vol && vol in item.volumeCovers) throw Error('Для тому ' + vol + ' уже є обкладинка.');
                    const target = vol ? item.volumeCovers : item.extraCovers;
                    const key = vol || target.length;
                    target[key] = row.dataset.url;
                    if (file) gallery.push({file,target,key});
                }
            }
            if (editing()) {
                item.mode = value('mode');
                item.id = book ? manga.id : current().id;
                if (item.id < 1000000 && !manga.imported) throw Error('Спершу імпортуйте каталог у Supabase.');
            }
            if (book && !title) throw Error('Введіть назву тайтлу.');
            if (/[<>"]/.test(title + (book ? genres.join() : ''))) throw Error('У назвах і жанрах замініть символи < > " на типографські лапки.');
            if (book && books.some(m => m.id !== item.id && m.title.toLowerCase() === title.toLowerCase())) throw Error('Такий тайтл уже існує.');
            if (!book && !(editing() && +current().volume === volume && +current().chapter === number) && manga.chapters.some(c => c.id !== item.id && +c.volume === volume && +c.chapter === number)) throw Error('Такий розділ уже є в цьому томі.');
            if (text ? !item.story : !images.hidden && !files.length && !(book && editing())) throw Error('Додайте текст або зображення.');
            const summary = book ? title : manga.title + ' · Том ' + volume + ', розділ ' + number;
            if (item.draft) {
                status.textContent = 'Зберігаємо чернетку…';
            } else if (item.releaseAt) {
                if (!confirm('Запланувати «' + summary + '» на ' + value('release').replace('T',' ') +
                    ' (' + fields.zone.selectedOptions[0].text + ')? До випуску розділ бачитимуть лише адміністратори.')) return;
            } else if (!confirm((editing() && !privateChapter() ? 'Зберегти зміни в «' : 'Опублікувати «') + summary + '» для всіх читачів?')) return;
            fields[0].disabled = true;
            const primary = images.hidden ? [] : files;
            const queue = [...primary, ...gallery.map(g => g.file)];
            if (queue.length) {
                progress.hidden = false;
                progress.max = queue.length;
                progress.value = 0;
                status.textContent = 'Перевіряємо вільне місце…';
                let available = queue.some(f => !f.url) ? (await worker('/capacity')).available : 0;
                const keys = [];
                for (const file of queue) {
                    if (file.url) {
                        if (!file.url.startsWith(mediaHost + '/')) throw Error('Сторінка з невідомого сховища.');
                        keys.push(file.url.slice(mediaHost.length+1));
                        progress.value = keys.length;
                        continue;
                    }
                    status.textContent = 'Завантаження ' + (keys.length+1) + ' / ' + queue.length + ' · ' + file.name;
                    const uploaded = uploads[Number(!!(item.releaseAt || item.draft))];
                    if (!uploaded.has(file)) {
                        const blob = await webp(file);
                        if (blob.size > 16 * 1024 * 1024) throw Error(file.name + ' перевищує 16 МіБ після конвертації.');
                        available -= blob.size;
                        if (available < 0) throw Error('Перевищено ліміт сховища 9,5 ГБ.');
                        const { key } = await worker(item.releaseAt || item.draft ? '/schedule' : '/upload', blob);
                        if (!/^(pages|scheduled)\/[a-f0-9]{64}\.webp$/.test(key)) throw Error('Некоректна відповідь R2.');
                        uploaded.set(file, key);
                    }
                    keys.push(uploaded.get(file));
                    progress.value = keys.length;
                }
                if (book) {

                    gallery.forEach(({target,key},i) => target[key] = mediaHost + '/' + keys[primary.length+i]);
                } else item.pages = keys;
            }
            if (book) {
                const first = Object.values(item.volumeCovers)[0] || item.extraCovers[0];
                if (first?.startsWith(mediaHost + '/pages/')) item.cover = first.slice(mediaHost.length+1);
            }
            if (!panel.isConnected) return;
            status.textContent = item.draft ? 'Зберігаємо чернетку…' : item.releaseAt ? 'Плануємо випуск…' : 'Публікація…';
            const { data: id, error } = await client.rpc(book ? 'reader_publish_v3' : 'reader_publish_v5', { item });
            if (error?.code === 'PGRST202') throw Error('Оновіть publishing.sql у Supabase.');
            if (error) throw Error(error.code === '23505' ? 'Такий запис уже існує.' : 'Supabase · ' + error.message);
            if (item.draft) {
                fields.mode.value = 'edit-chapter';
                await selectBook();
                if (ready === manga) {
                    fields.existing.value = id;
                    fill();
                    status.textContent = 'Чернетку збережено. Її бачать лише адміністратори.';
                }
                return;
            }
            if (item.releaseAt) {
                const time = value('release');
                const zone = value('zone');
                form.reset();
                fields.mode.value = 'chapter';
                fields.manga.value = manga.id;
                fields.zone.value = zone;
                await selectBook();
                if (ready === manga) {
                    fields.release.value = time;
                    syncMode(false);
                    status.textContent = 'Заплановано · ' + summary + '. Можна додати наступний розділ на той самий час.';
                }
                return;
            }
            const url = new URL('./', location.href);
            url.hash = 'title?id=' + (book && !editing() ? id : manga.slug || manga.id);
            location.replace(url.href);
            location.reload();
        } catch (error) {
            status.textContent = error.message + ' Перевірте дані й повторіть спробу.';
        } finally {
            progress.hidden = true;
            fields[0].disabled = false;
        }
    };
}

async function webp(file) {
    const bitmap = await createImageBitmap(file);
    try {
        if (file.type === 'image/webp') return file;
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .94));
        if (blob?.type !== 'image/webp') throw Error('Не вдалося конвертувати ' + file.name);
        return blob;
    } finally { bitmap.close(); }
}

function setupStats(panel, client) {
    const [editor, stats] = panel.querySelectorAll('.pub-sections button');
    const form = panel.querySelector('form');
    const section = panel.querySelector('.pub-stats');
    let request = 0;
    function switchView(show) {
        editor.setAttribute('aria-pressed', String(!show));
        stats.setAttribute('aria-pressed', String(show));
        form.hidden = show;
        section.hidden = !show;
        section.replaceChildren();
        return ++request;
    }
    editor.onclick = () => switchView(false);
    stats.onclick = async () => {
        const token = switchView(true);
        section.textContent = 'Завантажуємо статистику…';
        const { data, error } = await client.rpc('reader_editor_stats');
        if (request !== token || !panel.isConnected) return;
        if (error) {
            section.textContent = 'Статистика недоступна. Перевірте права адміністратора та скрипти community.sql і publishing.sql.';
            return;
        }
        section.innerHTML = '<button type="button">Оновити</button><h3>Активність за тайтлами</h3><div></div><small>Включно з розділами й уподобаннями коментарів. Видалені коментарі не враховано.</small><h3></h3><input type="search" aria-label="Пошук за GitHub-логіном" placeholder="Пошук за GitHub-логіном"><div></div>';
        section.querySelector('button').onclick = stats.onclick;
        const [titles, users] = section.querySelectorAll('div');
        function table(container, headers, rows) {
            if (!rows.length) {
                container.textContent = 'Немає записів';
                return;
            }
            const grid = document.createElement('table');
            const head = grid.createTHead().insertRow();
            for (const label of headers) {
                const th = document.createElement('th');
                th.textContent = label;
                head.append(th);
            }
            const body = grid.createTBody();
            for (const values of rows) {
                const row = body.insertRow();
                for (const cell of values) row.insertCell().append(String(cell));
            }
            container.replaceChildren(grid);
        }
        const names = new Map(getAllManga().map(m => [String(m.id),m.title]));
        table(titles, ['Тайтл','Коментарі','Реакції','Уподобання','Оцінки'], data.titles.map(t =>
            [names.get(t.manga) || '№ ' + t.manga,t.comments,t.reactions,t.likes,t.ratings]));
        section.querySelectorAll('h3')[1].textContent = 'Зареєстровані користувачі · ' + data.users.length;
        const search = section.querySelector('input');
        search.oninput = () => table(users, ['GitHub','Реєстрація','Роль'], data.users
            .filter(u => (u.login || '').toLowerCase().includes(search.value.trim().toLowerCase().replace(/^@/,'')))
            .map(u => [u.login ? '@' + u.login : 'Без логіна', new Date(u.joined).toLocaleDateString('uk-UA'),
                u.admin ? 'Адміністратор' : 'Читач']));
        search.oninput();
    };
}
