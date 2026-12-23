import { getAllManga } from '../data-manager.js';
import { getEffectiveCover } from '../storage-manager.js';

let currentHeroIndex = 0;
let heroTimer = null;
let heroSlides = [];
let heroThumbs = [];
let heroPills = [];
let paused = false;
let visible = false;
let observer;

export function disposeCarousel() {
    clearInterval(heroTimer);
    observer?.disconnect();
    visible = false;
    heroSlides = [];
    heroThumbs = [];
    heroPills = [];
}
const reducedMotion = window.gokuMotion;

function loadArt(image, primary, fallback) {
    const urls = [...new Set([primary, fallback].filter(Boolean))];
    function tryNext() {
        const url = urls.shift();
        if (url) image.src = url;
        else image.remove();
    }
    image.onerror = tryNext;
    image.onload = () => image.classList.add('loaded');
    tryNext();
}

// Індивідуальні focal points (objectPosition) для ідеального фокусування на персонажах
const FOCAL_POINTS = {
    'kokhannia-tse-iliuziia': 'center 18%',
    'vidma-ichi': 'center 30%',
    'shchaslyvyi-marmur': 'center 38%',
    'khaski-ta-ioho-vchytel-bilyi-kit': 'center 22%',
    'khlopets-u-meni': 'center 25%',
    'forma-sympatii': 'center 20%',
    'solodke-sobache-zhyttia': 'center 25%',
    'mii-kit-trokhy-inshyi': 'center 30%',
    'hra-v-kokhannia': 'center 28%',
    'kon-kon-ton-ton': 'center 25%',
    'mahichna-bytva-prysviachuietsia-tobi': 'center 30%',
    'toi-khto-podobaietsia': 'center 22%',
    '11-ta-shkilna-poizdka': 'center 25%',
    'shakh-i-mat-pidkory-moie-sertse': 'center 20%',
    'nevdalyi-pryklad-bezdohannoho-prokliattia': 'center 28%',
    'rabovlasnyk-z-inshoho-svitu': 'center 20%',
    'ian-ilvu-ta-ia': 'center 25%'
};

function switchSlide(index) {
    if (heroSlides.length === 0) return;
    const total = heroSlides.length;
    currentHeroIndex = (index + total) % total;

    heroSlides.forEach((slide, i) => {
        slide.inert = i !== currentHeroIndex;
        slide.classList.toggle('active', i === currentHeroIndex);
    });

    heroThumbs.forEach((thumb, i) => {
        thumb.setAttribute('aria-pressed', i === currentHeroIndex);
        thumb.classList.toggle('active', i === currentHeroIndex);
    });

    heroPills.forEach((pill, i) => {
        pill.setAttribute('aria-pressed', i === currentHeroIndex);
        pill.classList.toggle('active', i === currentHeroIndex);
    });

    const position = document.querySelector('.hero-position');
    if (position) position.textContent = `${currentHeroIndex + 1} / ${total}`;

    // Плавне горизонтальне прокручування ЛИШЕ всередині контейнера пігулок (без стрибків сторінки наверх!)
    const mobileSwitcher = document.querySelector('.mobile-hero-switcher');
    if (mobileSwitcher && heroPills[currentHeroIndex]) {
        const pill = heroPills[currentHeroIndex];
        const pillLeft = pill.offsetLeft;
        const pillWidth = pill.offsetWidth;
        const containerWidth = mobileSwitcher.clientWidth;
        mobileSwitcher.scrollTo({
            left: pillLeft - (containerWidth / 2) + (pillWidth / 2),
            behavior: reducedMotion.matches ? 'instant' : 'smooth'
        });
    }
}

document.addEventListener('visibilitychange', resetTimer);
window.addEventListener('motionchange', resetTimer);

function resetTimer() {
    if (heroTimer) clearInterval(heroTimer);
    const hero = document.querySelector('.hero-showcase');
    if (!visible || document.hidden || reducedMotion.matches || paused || heroSlides.length < 2 || !hero ||
        hero.matches(':hover') && matchMedia('(hover: hover)').matches ||
        hero.querySelector('.hero-content:focus-within')) return;
    heroTimer = setInterval(() => {
        switchSlide(currentHeroIndex + 1);
    }, 8500);
}

export async function setupDynamicCarousel() {
    try {
        const carouselItems = getAllManga().filter(book => book.coverImage);

        const slidesContainer = document.querySelector('.hero-slides-container');
        const switcher = document.querySelector('.hero-switcher');
        const mobileSwitcher = document.querySelector('.mobile-hero-switcher');

        if (!slidesContainer) return;

        // Очищаємо контейнери перед новим рендером
        slidesContainer.innerHTML = '';
        if (switcher) switcher.innerHTML = '';
        if (mobileSwitcher) mobileSwitcher.innerHTML = '';

        disposeCarousel();

        // Відбираємо 5 цікавинок випадковим чином
        const selectedItems = [...carouselItems].sort(() => 0.5 - Math.random()).slice(0, 5);

        selectedItems.forEach((manga, index) => {
            const { slug, title } = manga;
            const item = {
                imageUrl: manga.heroImage || manga.backgroundImage || manga.coverImage,
                mangaUrl: '#title?id=' + encodeURIComponent(slug)
            };
            const desc = manga.heroCaption || manga.genres?.join(' · ') || '';
            const focalPoint = (slug && FOCAL_POINTS[slug]) ? FOCAL_POINTS[slug] : 'center 25%';
            const thumbUrl = manga ? getEffectiveCover(manga) : item.imageUrl;
            const readUrl = (manga && manga.chapters && manga.chapters.length > 0)
                ? `#reader?mangaId=${encodeURIComponent(slug)}&chapterId=${encodeURIComponent(manga.chapters[0].chapter)}`
                : item.mangaUrl;

            // 1. Слайд у контейнер (окремий DOM шар для безшовного кросфейду)
            const slide = document.createElement('div');
            slide.className = `hero-slide ${index === 0 ? 'active' : ''}`;
            slide.innerHTML = `
                <img class="hero-banner-img" alt="" style="object-position: ${focalPoint};" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
                <div class="hero-overlay"></div>
                <div class="hero-content">
                    <div class="hero-title-box">
                        <h2 class="hero-title"></h2>
                    </div>
                    <p class="hero-desc"></p>
                    <div class="hero-actions">
                        <a href="${readUrl}" class="btn btn-primary">
                            <i data-lucide="book-open" style="width: 17px; height: 17px;"></i>
                            <span>Читати</span>
                        </a>
                        <a href="${item.mangaUrl}" class="btn btn-secondary">
                            <span>Детальніше</span>
                            <i data-lucide="chevron-right" style="width: 16px; height: 16px;"></i>
                        </a>
                    </div>
                </div>
            `;
            slide.querySelector('.hero-title').textContent = title;
            slide.querySelector('.hero-desc').textContent = desc;
            loadArt(slide.querySelector('img'), item.imageUrl, thumbUrl);
            slidesContainer.appendChild(slide);
            heroSlides.push(slide);

            // 2. Десктопна мініатюра
            if (switcher) {
                const thumb = document.createElement('button');
                thumb.type = 'button';
                thumb.className = `hero-thumb ${index === 0 ? 'active' : ''}`;
                thumb.title = title;
                thumb.setAttribute('aria-label', title);
                thumb.textContent = title.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
                const cover = new Image();
                cover.alt = '';
                cover.decoding = 'async';
                thumb.appendChild(cover);
                loadArt(cover, thumbUrl, item.imageUrl);
                thumb.addEventListener('click', () => {
                    switchSlide(index);
                    resetTimer();
                });
                switcher.appendChild(thumb);
                heroThumbs.push(thumb);
            }

            // 3. Мобільна пігулка
            if (mobileSwitcher) {
                const pill = document.createElement('button');
                pill.type = 'button';
                pill.className = `mobile-thumb-pill ${index === 0 ? 'active' : ''}`;
                pill.textContent = title;
                pill.addEventListener('click', () => {
                    switchSlide(index);
                    resetTimer();
                });
                mobileSwitcher.appendChild(pill);
                heroPills.push(pill);
            }
        });

        // Ініціалізація Lucide для створених слайдів
        if (window.lucide) {
            window.lucide.createIcons({ root: slidesContainer });
        }

        const hero = slidesContainer.closest('.hero-showcase');
        if ('IntersectionObserver' in window) {
            observer = new IntersectionObserver(([entry], source) => {
                if (source !== observer || !hero.isConnected) return;
                visible = entry.isIntersecting;
                resetTimer();
            });
            observer.observe(hero);
        } else {
            visible = true;
        }
        const playback = hero.querySelector('.hero-playback');
        paused = false;
        function updatePlayback() {
            playback.dataset.paused = String(paused);
            playback.setAttribute('aria-label', paused ? 'Увімкнути автоперемикання' : 'Призупинити автоперемикання');
        }
        playback.hidden = heroSlides.length < 2;
        playback.onclick = () => {
            paused = !paused;
            updatePlayback();
            resetTimer();
        };
        hero.onkeydown=e=>{
            if(!matchMedia('(hover:hover) and (pointer:fine) and (min-width:769px)').matches || !['ArrowLeft','ArrowRight'].includes(e.key))return;
            e.preventDefault();
            switchSlide(currentHeroIndex+(e.key==='ArrowRight'?1:-1));
            resetTimer();
        };
        hero.onmouseenter = hero.onmouseleave = resetTimer;
        hero.onfocusin = resetTimer;
        hero.onfocusout = () => queueMicrotask(resetTimer);
        updatePlayback();
        switchSlide(0);
        resetTimer();

    } catch (error) {
        console.error('Failed to load hero carousel data:', error);
        const container = document.querySelector('.hero-slides-container');
        if (container) {
            container.innerHTML = '<p class="error-message" style="padding: 2rem; color: var(--secondary-text); text-align: center;">Не вдалося завантажити цікавинки. Спробуй оновити сторінку.</p>';
        }
    }
}
