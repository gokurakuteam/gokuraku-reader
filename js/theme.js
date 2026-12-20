// The reader and standalone tools use the same palette without loading the shop or catalog.
function palette(id, name, price, primary, primaryLight, mangaId) {
    return {
        id, type: 'theme', mangaId, name, price,
        colors: { primary, primaryLight, glow: primary + '66', glowLight: primaryLight + '40' }
    };
}

export const THEMES = [
    palette('theme_gokuraku', 'Gokuraku', 0, '#809eff', '#2549bb'),
    palette('theme_old_style', 'Мій кіт трохи інший', 0, '#52e4b1', '#006649', 6),
    palette('theme_love_is_an_illusion', 'Кохання — це ілюзія', 200, '#d5a5ff', '#7532a8', 1),
    palette('theme_shape_of_symphaty', 'Форма симпатії', 500, '#ff9eac', '#a12e50', 4),
    palette('theme_merry_marbling', 'Щасливий Мармур', 800, '#70dbed', '#006678', 2),
    palette('theme_ichi_the_witch', 'Відьма Ічі', 1200, '#ffd363', '#855100', 8),
    palette('theme_sunset', 'Молочний Чай', 350, '#ffac76', '#a03c08', 19),
    palette('theme_matcha', 'Той, хто подобається', 650, '#b8e779', '#42640b', 12),
    palette('theme_twilight', 'Мерехтлива таємниця шепоче цієї ночі', 950, '#ada8ff', '#5041b5', 24),
    palette('theme_title_23', 'Кривавий місяць', 1800, '#ff6579', '#ae1233', 23),
    palette('theme_title_26', 'Димова завіса', 2600, '#a8c4d6', '#325775', 26),
    palette('theme_title_10', 'Кон-кон Тон-тон', 4000, '#ff91ce', '#9e1465', 10),
    palette('theme_title_27', 'Шах і мат', 7500, '#d9d4c9', '#544e45', 27),
    palette('theme_title_14', 'Хаскі та його вчитель білий кіт', 12000, '#6dd6ff', '#005f88', 14),
    palette('theme_title_15', 'Лиходій хоче жити', 25000, '#d0a2ff', '#622c93', 15),
    palette('theme_title_5', 'Солодке собаче життя', 50000, '#ffc68a', '#85430e', 5),
    palette('theme_title_20', 'Око за око', 100000, '#58e0d9', '#006862', 20),
];

export const THEME_KEY = 'gokuActiveThemeId';
export const THEME_MODE_KEY = 'gokuThemeMode';
export const getSavedThemeId = () => localStorage.getItem(THEME_KEY) || THEMES[0].id;
export const getThemeMode = () => localStorage.getItem(THEME_MODE_KEY) || 'system';

const darkMode = matchMedia('(prefers-color-scheme: dark)');

export function applyThemeMode(mode) {
    document.documentElement.dataset.theme = mode === 'system'
        ? (darkMode.matches ? 'dark' : 'light')
        : mode;
}

// Compare black and white against each palette's solid fill.
function accentText(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
        const channel = parseInt(pair, 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (luminance + 0.05) ** 2 >= 0.0525 ? '#000' : '#fff';
}

export function applyAccent({ colors }) {
    const style = document.documentElement.style;
    style.setProperty('--theme-on-dark', accentText(colors.primary));
    style.setProperty('--theme-on-light', accentText(colors.primaryLight || colors.primary));
    style.setProperty('--theme-accent-dark', colors.primary);
    style.setProperty('--theme-glow-dark', colors.glow);
    style.setProperty('--theme-accent-light', colors.primaryLight || colors.primary);
    style.setProperty('--theme-glow-light', colors.glowLight || colors.glow);
}

export function initTheme() {
    function sync() {
        applyThemeMode(getThemeMode());
        const id = getSavedThemeId();
        applyAccent(THEMES.find(theme => theme.id === id) || THEMES[0]);
    }

    sync();
    darkMode.addEventListener('change', sync);
    window.addEventListener('storage', event => {
        if (!event.key || event.key === THEME_KEY || event.key === THEME_MODE_KEY) sync();
    });
}
