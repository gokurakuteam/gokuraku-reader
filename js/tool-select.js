// Keep the original fields as the source of truth for both processing pipelines.
function enhanceSelect(field) {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'slicer-select tool-select-trigger';
    trigger.id = field.id + '-trigger';
    const label = document.querySelector('label[for="' + field.id + '"]');
    if (label) label.htmlFor = trigger.id;

    const menu = document.createElement('div');
    menu.className = 'tool-select-menu';
    menu.id = field.id + '-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', label?.textContent || 'Варіанти');
    trigger.setAttribute('aria-controls', menu.id);
    trigger.setAttribute('aria-expanded', 'false');
    field.after(trigger);
    // Escape the sticky sidebar's scrolling container.
    document.body.append(menu);
    field.hidden = true;

    const items = Array.from(field.options, option => {
        const item = document.createElement('button');
        item.type = 'button';
        item.textContent = option.textContent;
        item.disabled = option.disabled;
        item.onclick = () => {
            close();
            trigger.focus({ preventScroll: true });
            if (field.value === option.value) return;
            field.value = option.value;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
        };
        menu.append(item);
        return item;
    });

    function sync() {
        trigger.textContent = field.options[field.selectedIndex]?.textContent || '';
        trigger.setAttribute('aria-label', (label?.textContent.trim() || 'Вибір') + ' · ' + trigger.textContent);
        items.forEach((item, index) => item.setAttribute('aria-pressed', String(index === field.selectedIndex)));
    }

    function position() {
        const rect = trigger.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= innerHeight || !rect.width) return close();
        const below = innerHeight - rect.bottom;
        const above = below < Math.min(menu.scrollHeight + 16, 340) && rect.top > below;
        Object.assign(menu.style, {
            left: rect.left + 'px',
            width: rect.width + 'px',
            maxHeight: Math.min(330, (above ? rect.top : below) - 16) + 'px',
            top: above ? 'auto' : rect.bottom + 6 + 'px',
            bottom: above ? innerHeight - rect.top + 6 + 'px' : 'auto',
        });
    }

    function outside(event) {
        if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
    }
    function close() {
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', outside, true);
        document.removeEventListener('focusin', outside);
        window.removeEventListener('scroll', position, true);
        window.removeEventListener('resize', position);
    }
    function open() {
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        position();
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('focusin', outside);
        window.addEventListener('scroll', position, true);
        window.addEventListener('resize', position);
        const current = items[field.selectedIndex];
        current?.focus({ preventScroll: true });
        if (current) menu.scrollTop = current.offsetTop - 6;
    }
    trigger.onclick = () => menu.hidden ? open() : close();
    trigger.onkeydown = event => {
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault();
            open();
        }
    };
    menu.onkeydown = event => {
        if (event.key === 'Escape' || event.key === 'Tab') {
            if (event.key === 'Escape') event.preventDefault();
            close();
            trigger.focus({ preventScroll: true });
            return;
        }
        const enabled = items.filter(item => !item.disabled);
        const index = enabled.indexOf(event.target);
        const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: enabled.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        enabled[(target + enabled.length) % enabled.length].focus();
    };
    field.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    sync();
}

// The compressor checks browser AVIF support before the menu is built.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('select.slicer-select').forEach(enhanceSelect);
});
