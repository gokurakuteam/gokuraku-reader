const key = 'gokuSnowMode';
const mode = () => localStorage.getItem(key) || 'auto';

function syncSnow() {
    const preference = mode();
    const month = new Date().getMonth();
    const enabled = preference === 'on' || (preference === 'auto' && (month === 11 || month === 0));
    document.documentElement.classList.toggle('snowy', enabled);
    document.querySelectorAll('input[name="snow-mode"]').forEach(input => {
        input.checked = input.value === preference;
    });

    const layer = document.querySelector('.snowfall');
    if (!enabled || window.gokuMotion.matches) {
        layer?.remove();
        return;
    }
    const light = window.gokuMotion.light;
    // Every second particle carries a smaller companion on the same transform.
    const density = light ? Math.min(28, innerWidth / 30) : Math.min(80, innerWidth / 16);
    const count = Math.ceil(density * 2 / 3);
    const layout = document.documentElement.dataset.motion + ':' + count;
    if (layer?.dataset.layout === layout) {
        layer.classList.toggle("paused", document.hidden);
        return;
    }
    layer?.remove();

    const snow = document.createElement('div');
    snow.className = 'snowfall';
    snow.setAttribute('aria-hidden', 'true');
    snow.dataset.layout = layout;
    snow.classList.toggle("paused", document.hidden);
    for (let i = 0; i < count; i++) {
        const flake = document.createElement('i');
        const depth = Math.random();
        const duration = 19 - depth * 11;
        flake.style.left = (i + Math.random()) / count * 100 + '%';
        flake.style.width = 2 + depth * 4 + 'px';
        flake.style.opacity = 0.35 + depth * 0.6;
        if (i % 2 === 0) {
            const x = (Math.random() * 18 + 10) * (i % 4 ? -1 : 1);
            const y = Math.random() * 36 - 18;
            flake.style.setProperty('--companion', x + 'px ' + y + 'px 0 -0.5px #fff9');
        }
        flake.style.animationDuration = duration + 's';
        flake.style.animationDelay = -Math.random() * duration + 's';
        snow.append(flake);
    }
    document.body.append(snow);
}

export function initSnow() {
    let width = innerWidth;
    let resizeTimer;
    window.addEventListener('resize', () => {
        if (width === innerWidth) return;
        width = innerWidth;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(syncSnow, 180);
    });
    window.addEventListener('motionchange', syncSnow);
    document.addEventListener('visibilitychange', syncSnow);
    syncSnow();
    window.addEventListener('storage', event => {
        if (!event.key || event.key === key) syncSnow();
    });
}

export function initSnowSettings() {
    syncSnow();
    document.querySelectorAll('input[name="snow-mode"]').forEach(input => {
        input.onchange = () => {
            localStorage.setItem(key, input.value);
            syncSnow();
        };
    });
}
