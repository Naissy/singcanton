import { createToneAnnotation } from '../../tone-annotation.mjs';
import { assetURL } from './content.js';
export const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function reading(text, jyutping) { const node = document.createElement('span'); node.className = 'reading'; node.lang = 'yue'; node.setAttribute('aria-label', text + '，' + jyutping); let i = 0; const syllables = jyutping.split(' '); for (const char of text) {
    if (!/\p{Script=Han}/u.test(char)) {
        node.append(char);
        continue;
    }
    const ruby = document.createElement('ruby');
    ruby.setAttribute('aria-hidden', 'true');
    const han = document.createElement('span');
    han.textContent = char;
    ruby.append(han, createToneAnnotation(document, syllables[i++] || ''));
    node.append(ruby);
} return node.outerHTML; }
export const playButtons = (id) => `<span class="audio-buttons"><button data-audio="${esc(id)}" aria-label="播放讀音">▷ 聽讀音</button><button data-audio="${esc(id)}" data-slow="1" aria-label="慢速讀音">0.75×</button></span>`;
export function phraseRow(p, withAudio = true) { return `<div class="phrase-row">${reading(p.cantonese, p.jyutping)}<p class="translation" lang="zh-Hans">${esc(p.translation)}</p>${withAudio ? playButtons(p.id) : ''}</div>`; }
function position(h) { return `left:${h.rect.x * 100}%;top:${h.rect.y * 100}%;width:${h.rect.w * 100}%;height:${h.rect.h * 100}%`; }
export function canvas(data, zone, state, { hearing = false, enabled = true } = {}) {
    const hs = zone.hotspotIds.map(id => data.hotspots.find(h => h.id === id));
    return `<div class="scene-canvas ${hearing ? 'listening-canvas' : ''}" style="aspect-ratio:${zone.artboard.width}/${zone.artboard.height}" data-zone-canvas="${zone.id}"><img class="scene-background" src="${assetURL(zone.background)}" alt="${esc(zone.title)}的像素房間占位圖" draggable="false"><span class="image-error" hidden>場景圖片未能載入；可使用下方物件列表。</span>${hs.map((h, i) => {
        const sprite = h.states?.find(s => s.id === (state.objectStates[h.id] || h.defaultState))?.image || h.sprite;
        return `<button class="hotspot ${h.kind}" data-hotspot="${h.id}" style="${position(h)}" aria-label="${hearing ? '物件 ' + (i + 1) : esc(h.label)}" ${hearing && (h.kind === 'npc' || !enabled) ? 'disabled' : ''}><img src="${assetURL(sprite)}" alt="" draggable="false"><span class="hotspot-dot" aria-hidden="true">${h.kind === 'npc' ? '···' : '+'}</span><span class="object-label">${hearing ? i + 1 : esc(h.label)}</span></button>`;
    }).join('')}</div>`;
}
export function trapDialog(dialog, onClose) { dialog.addEventListener('cancel', e => { e.preventDefault(); onClose(); }); dialog.addEventListener('click', e => { if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    const p = e;
    if (p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom)
        onClose();
} }); }
