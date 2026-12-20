import { initCloud } from "./js/cloud.js";
import { loadMangaData } from './data-manager.js';
import { AppHeader, MangaCard } from './js/components.js';
import { handleNavigation } from './js/router.js';
import { initTheme } from './js/theme.js';

import { initSnow } from './js/snow.js';

initCloud();
initTheme();
initSnow();
customElements.define('app-header', AppHeader);
customElements.define('manga-card', MangaCard);

document.addEventListener('DOMContentLoaded', async () => {
    if (!location.hash.startsWith('#reader?offline=1')) loadMangaData().catch(() => {}); // Помилку відобразить маршрутизатор

    if ('serviceWorker' in navigator) {
        const registerSW = () => {
            navigator.serviceWorker.register('sw.js')
                .catch(err => console.log('ServiceWorker registration failed: ', err));
        };
        if (document.readyState === 'complete') {
            registerSW();
        } else {
            window.addEventListener('load', registerSW);
        }
    }

    window.addEventListener('hashchange', handleNavigation);
    await handleNavigation();

    if (window.lucide) {
        lucide.createIcons();
    } else {
        window.addEventListener('load', () => {
            if (window.lucide) lucide.createIcons();
        });
    }

    const appHeader = document.querySelector('app-header');
    if (appHeader && appHeader.shadowRoot) {
        const logoLink = appHeader.shadowRoot.querySelector('.logo');
        if (logoLink) {
            logoLink.addEventListener('click', (e) => {
                const currentHash = window.location.hash.substring(1);
                if (!currentHash || currentHash.startsWith('home')) {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: window.gokuMotion.matches ? 'instant' : 'smooth' });
                }
            });
        }

        appHeader.shadowRoot.querySelectorAll('nav a').forEach(link => {
            link.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                if (window.location.hash.substring(1).startsWith(page)) {
                     e.preventDefault();
                }
            });
        });
    }
});