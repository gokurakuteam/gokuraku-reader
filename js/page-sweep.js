const sections = ['home', 'catalog', 'cabinet'];
let entryIndex = window.navigation?.currentEntry?.index;
let activeSlide;

export function beginNavigation(from, to) {
    activeSlide?.skipTransition();
    const nextIndex = window.navigation?.currentEntry?.index;
    const back = nextIndex < entryIndex;
    entryIndex = nextIndex;

    if (!from || !document.startViewTransition ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

    if (from === to) {
        if (to !== 'reader') return null;
        const previous = document.querySelector('.prev-chapter-btn');
        const next = document.querySelector('.next-chapter-btn');
        if (previous?.hash === location.hash) return 'right';
        if (next?.hash === location.hash) return 'left';
        return back ? 'right' : 'left';
    }

    // Keep the direction of the navigation bar, including browser history traversal.
    if (sections.includes(from) && sections.includes(to)) {
        return sections.indexOf(to) < sections.indexOf(from) ? 'right' : 'left';
    }
    return back || from === 'reader' || (from === 'title' && to !== 'reader') ? 'right' : 'left';
}

export function slidePages(direction, update) {
    if (!direction) return update();
    const slide = document.startViewTransition(update);
    const root = document.documentElement;
    root.dataset.slide = direction;
    activeSlide = slide;
    const cleanup = () => {
        if (activeSlide !== slide) return;
        activeSlide = null;
        delete root.dataset.slide;
    };
    slide.finished.then(cleanup, cleanup);
    return slide.updateCallbackDone;
}
