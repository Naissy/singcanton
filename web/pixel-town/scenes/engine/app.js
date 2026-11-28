import { SceneEngine } from './engine.js';
import { loadContent, assetURL } from './content.js';
import { esc } from './view.js';
const root = document.querySelector('#scene-app');
let engine = null;
let catalog = [];
let storage;
try {
    storage = localStorage;
}
catch {
    storage = { getItem() { throw Error(); }, setItem() { throw Error(); } };
}
async function route() { engine?.destroy(); engine = null; const id = new URL(location.href).searchParams.get('scene'); if (!id) {
    showCatalog();
    return;
} const entry = catalog.find(s => s.id === id); if (!entry) {
    root.innerHTML = '<h1>暫時未有呢個場景</h1><a href="/pixel-town/scenes/">返回課程</a>';
    return;
} root.innerHTML = '<p class="loading" role="status">開門先，準備返屋企…</p>'; try {
    const data = await loadContent(entry.url);
    engine = new SceneEngine(root, data, storage);
}
catch (error) {
    root.innerHTML = `<section class="empty-state"><h1>場景暫時未能打開</h1><p>${esc(error instanceof Error ? error.message : '讀取失敗')}</p><button id="retry">重新載入</button><a href="/pixel-town/scenes/">返回課程</a></section>`;
    root.querySelector('#retry')?.addEventListener('click', () => void route());
} }
function showCatalog() {
    root.innerHTML = `<section class="catalog-intro"><div><span class="eyebrow">SCENE LEARNING / 情景小鎮</span><h1>生活入面，<br><em>每樣嘢都有句廣東話。</em></h1><p>一個房間，幾個熟悉嘅人。<br>撳下物件、聽下發音，慢慢學識點講。</p><span class="catalog-tag">自由探索 · 點讀 · 多輪對話 · 小練習</span></div><div class="welcome-art" aria-hidden="true"><img class="welcome-door" src="${assetURL('assets/door-open.svg')}" alt=""><img class="welcome-mama" src="${assetURL('assets/mama.svg')}" alt=""><span>返嚟喇。</span></div></section><div class="section-heading"><h2>今日，去邊度學？</h2><span>由屋企開始</span></div><div class="scene-course-grid">${catalog.map(c => {
        let seen = 0, zone = c.startZoneId;
        try {
            const s = JSON.parse(storage.getItem('singcanton:scene-learning:v1:' + c.id) || 'null');
            seen = new Set((s?.events || []).filter((e) => e.type === 'word_seen').map((e) => e.targetId)).size;
            zone = s?.lastZoneId || zone;
        }
        catch { }
        return `<a class="scene-course" href="?scene=${encodeURIComponent(c.id)}&zone=${encodeURIComponent(zone)}"><div class="course-cover"><img class="cover-background" src="${assetURL(c.cover)}" alt="${esc(c.title)}插畫">${(c.previewSprites || []).map(s => `<img class="cover-sprite" src="${assetURL(s.image)}" alt="" style="left:${s.rect.x * 100}%;top:${s.rect.y * 100}%;width:${s.rect.w * 100}%;height:${s.rect.h * 100}%">`).join('')}${c.placeholder ? '<span>像素占位素材</span>' : ''}</div><div class="course-copy"><span class="eyebrow">${esc(c.label)}</span><h3>${esc(c.title)}</h3><p>${esc(c.subtitle)}</p><div class="course-meta">${c.zones} 個角落 · ${c.words} 件物件 · 約 ${c.minutes} 分鐘</div><div class="progress-track"><span style="width:${100 * seen / c.words}%"></span></div><div class="course-bottom"><span>已探索 ${seen} / ${c.words}</span><strong>${seen ? '繼續探索' : '開始探索'} ↗</strong></div></div></a>`;
    }).join('')}</div><p class="catalog-footnote">唔需要順序闖關。你可以去任何角落，先學最想用嘅一句。<br>目前圖像為可替換占位素材，教學內容待人工覆核。</p>`;
}
async function start() { try {
    const response = await fetch('/pixel-town/scenes/data/catalog.json');
    if (!response.ok)
        throw Error();
    catalog = await response.json();
    if (!Array.isArray(catalog) || catalog.some(c => !c.id || !c.url))
        throw Error();
    await route();
}
catch {
    root.innerHTML = '<div class="empty-state"><h1>課程目錄未能載入</h1><p>請檢查網絡後重試。</p><button id="retry-load">重新載入</button></div>';
    root.querySelector('#retry-load')?.addEventListener('click', () => void start());
} }
window.addEventListener('popstate', () => void route());
void start();
