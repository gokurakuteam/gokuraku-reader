/* ==========================================================================
   GOKURAKU TOOLS - COMMON UTILITIES & TAB NAVIGATION (tools-common.js)
   ========================================================================== */

import { initTheme } from './theme.js';

import { initSnow } from './snow.js';

initTheme();
initSnow();

// --- 2. Tab Navigation ("Склеювач" <-> "Стискач") ---
export function initTabSwitcher() {
    const tabs = document.querySelectorAll('.tool-tab[data-tab]');
    const titleBadge = document.getElementById('tool-active-title');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tool = tab.dataset.tab;
            switchTool(tool);
        });
    });

    // Check URL hash (e.g. #compressor or #slicer)
    const hash = window.location.hash.replace('#', '');
    if (hash === 'compressor' || hash === 'slicer') {
        switchTool(hash);
    } else {
        switchTool('slicer');
    }
}

export function switchTool(toolName) {
    const tabs = document.querySelectorAll('.tool-tab[data-tab]');
    const views = document.querySelectorAll('.tools-view');
    const titleBadge = document.getElementById('tool-active-title');

    tabs.forEach(t => {
        if (t.dataset.tab === toolName) {
            t.classList.add('active');
        } else {
            t.classList.remove('active');
        }
    });

    views.forEach(v => {
        if (v.id === `view-${toolName}`) {
            v.classList.add('active');
        } else {
            v.classList.remove('active');
        }
    });


    if (titleBadge) {
        titleBadge.textContent = toolName === 'compressor' ? 'Стискач' : 'Склеювач';
    }

    window.location.hash = toolName;
    if (window.lucide) {
        lucide.createIcons();
    }
}

// --- 3. Format & File Utilities ---
export function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(2) + ' ' + sizes[i];
}

export function yieldToMain() {
    return new Promise(resolve => setTimeout(resolve, 0));
}

export function loadImage(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = reject;
        img.src = url;
    });
}

export function canvasToBlob(canvas, format, quality) {
    return new Promise(resolve => {
        let mimeType = 'image/jpeg';
        if (format === 'webp') mimeType = 'image/webp';
        else if (format === 'avif') mimeType = 'image/avif';
        
        const q = quality / 100;
        canvas.toBlob(blob => {
            if (!blob && format === 'avif') {
                // Fallback to webp if browser canvas fails avif encoding
                canvas.toBlob(resolve, 'image/webp', q);
            } else {
                resolve(blob);
            }
        }, mimeType, q);
    });
}

export async function extractZipEntries(file) {
    const validExts = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'avif'];
    const extractedFiles = [];

    const zip = new JSZip();
    const contents = await zip.loadAsync(file);

    for (const filename of Object.keys(contents.files)) {
        const zipEntry = contents.files[filename];
        if (!zipEntry.dir) {
            if (filename.includes('__MACOSX/') || filename.split('/').pop().startsWith('.')) continue;

            const ext = filename.split('.').pop().toLowerCase();
            if (validExts.includes(ext)) {
                const blob = await zipEntry.async("blob");
                const cleanName = filename.split('/').pop();
                const mime = ext === 'jpg' ? 'jpeg' : ext;
                const extractedFile = new File([blob], cleanName, { type: `image/${mime}` });
                extractedFiles.push(extractedFile);
            }
        }
    }
    return extractedFiles;
}

// --- 4. Shared Download Modal Controller ---
let currentDownloadHandler = null;
let currentArchiveBaseName = "archive";

export function setupDownloadModal({ onConfirm }) {
    currentDownloadHandler = onConfirm;
}

export function openDownloadModal(defaultBaseName, onConfirm) {
    currentDownloadHandler = onConfirm;
    currentArchiveBaseName = defaultBaseName || "archive";

    const modal = document.getElementById('download-modal');
    const baseInput = document.getElementById('modal-basename');
    const chapterInput = document.getElementById('modal-chapter');

    baseInput.value = currentArchiveBaseName;
    chapterInput.value = "";
    updateModalPreview();

    modal.classList.add('modal-open');
    if(desktopPointer.matches){
        modal.returnFocus=document.activeElement;
        modal.setAttribute('role','dialog');
        modal.setAttribute('aria-modal','true');
        modal.onkeydown=e=>{
            if(e.key!=='Tab')return;
            const controls=[...modal.querySelectorAll('input,button:enabled')].filter(el=>el.getClientRects().length);
            if(e.target===(e.shiftKey?controls[0]:controls.at(-1))){
                e.preventDefault();
                (e.shiftKey?controls.at(-1):controls[0]).focus();
            }
        };
        baseInput.focus();
    }
    if (window.lucide) {
        lucide.createIcons({ root: modal });
    }
}

export function closeDownloadModal() {
    const modal = document.getElementById('download-modal');
    if (modal) {
        modal.classList.remove('modal-open');
        modal.returnFocus?.focus();
        modal.returnFocus=null;
    }
}

export function changeChapter(delta) {
    const chInput = document.getElementById('modal-chapter');
    let current = parseFloat(chInput.value) || 0;
    let next = current + delta;
    if (next < 0) next = 0;
    chInput.value = next;
    handleChapterInput();
}

export function handleChapterInput() {
    const baseInput = document.getElementById('modal-basename');
    if (baseInput.value === currentArchiveBaseName) {
        baseInput.value = "";
    }
    updateModalPreview();
}

export function updateModalPreview() {
    const base = document.getElementById('modal-basename').value.trim();
    const ch = document.getElementById('modal-chapter').value.trim();
    const preview = document.getElementById('modal-preview');

    let finalName = "archive";
    if (base && ch) {
        finalName = `${base} Розділ ${ch}`;
    } else if (base) {
        finalName = base;
    } else if (ch) {
        finalName = `Розділ ${ch}`;
    }

    if (preview) preview.textContent = finalName + ".zip";
}

export async function executeModalDownload() {
    if (!currentDownloadHandler) return;
    const finalName = document.getElementById('modal-preview').textContent;
    const confirmBtn = document.getElementById('modal-btn-confirm');
    const originalHTML = confirmBtn.innerHTML;

    confirmBtn.innerHTML = `
        <div class="spinner" style="width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; margin-right: 6px; display: inline-block;"></div>
        Архівування...
    `;
    confirmBtn.disabled = true;

    try {
        await currentDownloadHandler(finalName);
        closeDownloadModal();
    } catch (e) {
        console.error("Archive generation error:", e);
        alert("Помилка при створенні архіву: " + e.message);
    } finally {
        confirmBtn.innerHTML = originalHTML;
        confirmBtn.disabled = false;
        if (window.lucide) lucide.createIcons({ root: confirmBtn });
    }
}

// Global modal event listeners
document.addEventListener('DOMContentLoaded', () => {
    initTabSwitcher();

    const modal = document.getElementById('download-modal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeDownloadModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.classList.contains('modal-open')) {
            closeDownloadModal();
        }
    });

    const basenameInput = document.getElementById('modal-basename');
    if (basenameInput) {
        basenameInput.addEventListener('input', updateModalPreview);
    }

    const chapterInput = document.getElementById('modal-chapter');
    if (chapterInput) {
        chapterInput.addEventListener('input', handleChapterInput);
    }

    const btnConfirm = document.getElementById('modal-btn-confirm');
    if (btnConfirm) {
        btnConfirm.addEventListener('click', executeModalDownload);
    }

    // Handle chapter stepper buttons (replaced inline onclick)
    document.querySelectorAll('[data-chapter-step]').forEach(btn => {
        btn.addEventListener('click', () => {
            const step = parseInt(btn.dataset.chapterStep);
            changeChapter(step);
        });
    });

    // Handle cancel button (replaced inline onclick)
    const cancelBtn = document.getElementById('modal-btn-cancel');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeDownloadModal);
    }
});

// Expose stepper helper to window for inline HTML onclick
window.changeChapter = changeChapter;
window.closeDownloadModal = closeDownloadModal;

const desktopPointer = matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)');
export function desktopFiles(zone, load) {
    if (!desktopPointer.matches) return;
    zone.tabIndex=0;
    zone.setAttribute('role','button');
    zone.title='Вибрати файли або вставити зображення (Ctrl + V)';
    zone.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();zone.click()}
    };
    document.addEventListener('paste',e=>{
        if(!desktopPointer.matches||!zone.getClientRects().length||e.target.closest('input,textarea,[contenteditable]'))return;
        const images=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith('image/'));
        if(images.length){e.preventDefault();load(images)}
    });
}

export function reorderFile(el,file,files,render) {
    if(!desktopPointer.matches)return;
    const type='application/x-gokuraku-file-index';
    el.draggable=true;
    el.ondragstart=e=>e.dataTransfer.setData(type,String(files.indexOf(file)));
    el.ondragover=e=>{if(e.dataTransfer.types.includes(type))e.preventDefault()};
    el.ondrop=e=>{
        if(!e.dataTransfer.types.includes(type))return;
        e.preventDefault();
        const from=Number(e.dataTransfer.getData(type)), to=files.indexOf(file);
        if(Number.isInteger(from)&&from>=0&&from<files.length&&to>=0){
            files.splice(to,0,files.splice(from,1)[0]);
            render();
        }
    };
}
