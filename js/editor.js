import { initTheme } from './theme.js';

initTheme();

const nav = document.querySelector('.editor-nav');
const current = nav.dataset.editor;

document.querySelector('.empty-art').innerHTML = `
  <div class="art-back"></div>
  <div class="art-paper"><div class="art-frame"><span class="bubble bubble-first"></span><span class="bubble bubble-second"></span></div><div class="art-panels"><span></span><span></span></div></div>
  <span class="art-spark"><i data-lucide="${current === 'typer' ? 'type' : 'sparkles'}"></i></span>`;
// The rest of the interface is initialized by each editor.
window.lucide?.createIcons({ root: nav });
window.lucide?.createIcons({ root: document.querySelector('.empty-art') });
