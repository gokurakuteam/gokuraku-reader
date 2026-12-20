(() => {
    const root = document.documentElement;
    const entering = root.dataset.toolMotion === 'open';
    const reduced = window.gokuMotion;
    let pending = false;

    function revealWorkspace() {
        if (!pending || document.hidden || document.readyState === 'loading') return;
        pending = false;
        if (reduced.matches) return;
        const panel = document.querySelector('main');
        panel?.animate(reduced.light ? [{ opacity: .4 }, { opacity: 1 }] : [
            { clipPath: 'inset(0 41% 86% round 64px)', opacity: .15 },
            { clipPath: 'inset(2% 3% 4% round 36px)', opacity: 1, offset: .7 },
            { clipPath: 'inset(0 round 0px)', opacity: 1 }
        ], { duration: reduced.light ? 180 : 540, easing: 'cubic-bezier(.32, 0, .22, 1)' });
    }

    function fallback() {
        pending = true;
        revealWorkspace();
    }

    function reveal(event) {
        const previous = window.navigation?.activation?.from?.url || document.referrer;
        if (!entering && !(previous && /\/(cleaner|typer)(?:\/index\.html|\/)?$/.test(new URL(previous).pathname))) return;
        if (reduced.matches) return;

        const transition = event.viewTransition;
        if (!transition) return fallback();

        // The editor already declares its opening animation in the initial HTML.
        if (!entering) {
            root.dataset.toolMotion = 'close';
            transition.finished.finally(() => delete root.dataset.toolMotion);
        }
        transition.ready.catch(fallback);
    }

    // pagereveal may fire before the parser has created the workspace.
    document.addEventListener('DOMContentLoaded', revealWorkspace);
    document.addEventListener('visibilitychange', revealWorkspace);
    window.addEventListener('onpagereveal' in window ? 'pagereveal' : 'pageshow', reveal);
})();
