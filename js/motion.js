// Run before first paint, including on standalone tool pages.
(() => {
    const key = 'gokuMotion';
    const system = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia('(max-width: 768px), (pointer: coarse)');
    const limited = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
    const root = document.documentElement;
    const navigation = document.createElement('style');
    document.head.append(navigation);
    let mode = 'auto';

    function syncControls() {
        document.querySelectorAll('input[name="motion-mode"]').forEach(input => {
            input.checked = input.value === mode;
        });
    }

    function apply() {
        const previous = root.dataset.motion;
        const light = mode === 'light' || limited || mobile.matches;
        const next = mode === 'off' || system.matches ? 'off' : light ? 'light' : 'full';
        root.dataset.motion = next;
        navigation.textContent = next === 'full' ? '@view-transition { navigation: auto; }' : '';
        syncControls();
        if (previous !== next) window.dispatchEvent(new Event('motionchange'));
    }

    function restore() {
        try { mode = localStorage.getItem(key) || 'auto'; } catch {}
        apply();
    }

    window.gokuMotion = {
        get matches() { return root.dataset.motion === 'off'; },
        get light() { return root.dataset.motion === 'light'; },
        dismissOverlay(overlay) {
            if (overlay.inert) return;
            if (this.matches || !overlay.animate) return overlay.remove();
            overlay.inert = true;
            const timing = { duration: 160, easing: 'ease-out', fill: 'forwards' };
            if (!this.light) {
                overlay.firstElementChild.animate([{ translate: '0 0' }, { translate: '0 8px' }], timing);
            }
            const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], timing);
            fade.finished.then(() => overlay.remove(), () => overlay.remove());
        },
        reveal(element) {
            if (!element?.animate || this.matches) return;
            const frames = this.light ? [{ opacity: .5 }, { opacity: 1 }] : [
                { opacity: .4, translate: '0 5px' }, { opacity: 1, translate: '0 0' }
            ];
            return element.animate(frames, { duration: this.light ? 160 : 220, easing: 'ease-out' });
        },
        async removeClosedDialog(dialog) {
            const transitions = (dialog.getAnimations?.() || []).filter(animation => animation.transitionProperty === 'opacity');
            await Promise.allSettled(transitions.map(animation => animation.finished));
            if (!dialog.open) dialog.remove();
        },
        syncControls
    };
    document.addEventListener('change', ({ target }) => {
        if (!target.matches('input[name="motion-mode"]')) return;
        mode = target.value;
        try { localStorage.setItem(key, mode); } catch {}
        apply();
    });
    window.addEventListener('storage', e => {
        if (!e.key || e.key === key) restore();
    });
    window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
    system.addEventListener('change', apply);
    mobile.addEventListener('change', apply);
    restore();
})();
