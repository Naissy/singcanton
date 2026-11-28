import { createFavorites } from '../../../learn/core.mjs';
import { createAudio } from './audio.js';
import { esc, reading } from './view.js';
/** Uses the same favorites IDs and storage as the existing classroom, not a copy. */
export async function mountSceneSaved(host, onStatus) {
    const favorites = createFavorites(localStorage);
    let saved;
    try {
        saved = favorites.read();
    }
    catch {
        return;
    }
    if (![...saved].some(id => id.startsWith('scene-')))
        return;
    const section = document.createElement('section');
    section.className = 'scene-saved-bridge';
    section.innerHTML = '<h2>情景小鎮收藏</h2><p>正在讀取…</p>';
    host.append(section);
    if (!document.querySelector('link[data-scene-bridge]')) {
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = '/pixel-town/scenes/bridge.css';
        style.dataset.sceneBridge = '';
        document.head.append(style);
    }
    const audio = createAudio(onStatus);
    const stop = () => audio.stop();
    window.addEventListener('hashchange', stop, { once: true });
    window.addEventListener('pagehide', stop, { once: true });
    try {
        const response = await fetch('/pixel-town/scenes/data/words.json');
        if (!response.ok)
            throw Error();
        const words = await response.json();
        if (!section.isConnected)
            return;
        const render = () => { const ids = favorites.read(); section.innerHTML = `<h2>情景小鎮收藏</h2><div>${words.filter(w => ids.has(w.id)).map(w => `<article><div>${reading(w.word, w.jyutping)}<p>${esc(w.meaning)}</p></div><button data-scene-audio="${w.id}" aria-label="播放${w.word}">▷ 發音</button><button data-scene-unsave="${w.id}" aria-label="取消收藏${w.word}">★</button><a href="/pixel-town/scenes/?scene=${encodeURIComponent(w.sceneId)}">返回場景 ↗</a></article>`).join('') || '<p>暫時未有場景詞彙收藏。</p>'}</div>`; };
        render();
        section.addEventListener('click', e => { const button = e.target.closest('button'); if (!button)
            return; if (button.dataset.sceneAudio) {
            const w = words.find(w => w.id === button.dataset.sceneAudio);
            if (w)
                void audio.play(w.audio);
        } if (button.dataset.sceneUnsave) {
            try {
                favorites.toggle(button.dataset.sceneUnsave);
                render();
                onStatus('已取消收藏。');
            }
            catch {
                onStatus('收藏未能保存。');
            }
        } });
    }
    catch {
        if (section.isConnected)
            section.innerHTML = '<h2>情景小鎮收藏</h2><p>場景詞彙暫時未能載入，收藏記錄仍保留。</p><a href="/pixel-town/scenes/">返回場景課程 →</a>';
    }
}
