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
    if (!enabled || window.gokuMotion.matches || document.hidden) {
        layer?.remove();
        return;
    }
    if (layer?.dataset.motion === document.documentElement.dataset.motion) return;
    layer?.remove();

    const snow = document.createElement('div');
    snow.className = 'snowfall';
    snow.setAttribute('aria-hidden', 'true');
    snow.dataset.motion = document.documentElement.dataset.motion;
    const count = window.gokuMotion.light
        ? Math.min(28, Math.ceil(window.innerWidth / 30))
        : Math.min(80, Math.ceil(window.innerWidth / 16));
    for (let i = 0; i < count; i++) {
        const flake = document.createElement('i');
        const depth = Math.random();
        const duration = 19 - depth * 11;
        flake.style.left = (i + Math.random()) / count * 100 + '%';
        flake.style.width = 2 + depth * 4 + 'px';
        flake.style.opacity = 0.35 + depth * 0.6;
        flake.style.animationDuration = duration + 's';
        flake.style.animationDelay = -Math.random() * duration + 's';
        snow.append(flake);
    }
    document.body.append(snow);
}

export function initSnow() {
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
