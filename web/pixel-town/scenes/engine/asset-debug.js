import { SceneEngine } from './engine.js';
import { validateAssetManifest } from './asset-content.js';
import { esc, reading } from './view.js';
import { createAudio } from './audio.js';
import { validateSceneActions, nextTransition, createActionProgress } from './asset-actions.js';
import { createRoomJournal } from './asset-journal.js';
import { validateWordNotes, validateRoomDictionary } from './asset-word-notes.js';
import { validateRoomConversation, createRoomConversation } from './asset-dialogue.js';
const assetRoot = '/pixel-town/scenes/living-room/';
const viewport = document.querySelector('#asset-viewport');
const panel = document.querySelector('#asset-panel');
const panelContent = document.querySelector('#panel-content');
const status = document.querySelector('#asset-status');
const debug = new URLSearchParams(location.search).get('debug') === '1';
let noticeTimer, voiceSequence = 0;
function notice(text) { status.textContent = text; clearTimeout(noticeTimer); noticeTimer = window.setTimeout(() => status.textContent = '', 3200); }
const audio = createAudio(text => { if (/未能|未有|失败/.test(text))
    notice(text); });
function openPanel(title, html, kind = 'page') { voiceSequence++; audio.stop(); document.querySelector('#panel-title').textContent = title; panel.dataset.kind = kind; panelContent.innerHTML = html; if (!panel.open)
    panel.showModal(); panelContent.scrollTop = 0; }
function closePanel() { voiceSequence++; audio.stop(); panel.close(); viewport.focus({ preventScroll: true }); }
document.querySelector('#close-panel').addEventListener('click', closePanel);
panel.addEventListener('cancel', event => { event.preventDefault(); closePanel(); });
panel.addEventListener('click', event => { if (event.target === panel) {
    const r = panel.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
        closePanel();
} });
async function start() {
    const [response, actionResponse, vocabularyResponse, notesResponse, dictionaryResponse, motherResponse] = await Promise.all(['manifest.json', 'actions.json', 'vocabulary.json', 'word-notes.json', 'dictionary.json', 'mother-dialogue.json'].map(path => fetch(assetRoot + path)));
    if (!response?.ok || !actionResponse?.ok || !vocabularyResponse?.ok || !notesResponse?.ok || !dictionaryResponse?.ok || !motherResponse?.ok)
        throw Error('客厅暂时未能打开，请重试。');
    const raw = await response.json();
    const errors = validateAssetManifest(raw);
    if (errors.length)
        throw Error(errors.join('; '));
    const manifest = raw;
    const actionRaw = await actionResponse.json();
    const actionErrors = validateSceneActions(actionRaw, manifest.objects.map(o => o.id), manifest.master.sha256);
    if (actionErrors.length)
        throw Error(actionErrors.join('; '));
    const actions = actionRaw.actions;
    const vocabulary = await vocabularyResponse.json();
    const notes = await notesResponse.json();
    const noteErrors = validateWordNotes(notes, manifest.objects.map(o => o.label));
    if (noteErrors.length)
        throw Error(noteErrors.join('; '));
    for (const o of manifest.objects)
        if (typeof vocabulary[o.label] !== 'string' || !vocabulary[o.label].split(' ').every(s => /^[a-z]+[1-6]$/.test(s)))
            throw Error('缺少词汇读音：' + o.label);
    const dictionary = await dictionaryResponse.json();
    const dictionaryErrors = validateRoomDictionary(dictionary);
    if (dictionaryErrors.length)
        throw Error(dictionaryErrors.join('; '));
    const mother = await motherResponse.json();
    const dialogueErrors = validateRoomConversation(mother, manifest.objects.map(o => o.id));
    if (dialogueErrors.length)
        throw Error(dialogueErrors.join('; '));
    const renderer = SceneEngine.mountAssetLayers(viewport, manifest, assetRoot);
    let storage;
    try {
        storage = localStorage;
    }
    catch {
        storage = { getItem: () => null, setItem: () => { throw Error('Storage unavailable'); } };
    }
    const progress = createActionProgress(storage, notice), journal = createRoomJournal(storage, notice);
    const words = [...new Set(manifest.objects.map(o => o.label))];
    const conversation = createRoomConversation(mother, storage, notice), phrases = new Map(mother.phrases.map(p => [p.id, p]));
    const play = (jyutping, slow = false, sentence = false) => { voiceSequence++; return audio.play({ kind: 'syllables', locale: 'yue-HK', jyutping }, slow, sentence ? (slow ? .9 : 1.3) : undefined); };
    async function playTurns(ids) { const run = ++voiceSequence; for (const id of ids) {
        if (run !== voiceSequence || !panel.open || panel.dataset.kind !== 'conversation')
            return;
        const p = phrases.get(id);
        if (p && !await audio.play(p.audio, false, 1.3))
            return;
    } }
    const findAction = (o) => actions.find(a => a.objectIds.includes(o.id));
    function updateHUD() {
        const found = journal.discovered.filter(w => words.includes(w)).length;
        document.querySelector('#discovery-count').textContent = `${found} / ${words.length}`;
        document.querySelector('#discovery-fill').style.width = found / words.length * 100 + '%';
        document.querySelector('#journal-count').textContent = String(journal.saved.filter(w => words.includes(w)).length);
        document.querySelectorAll('[data-scene-object]').forEach(b => { const o = manifest.objects.find(o => o.id === b.dataset.sceneObject); b.classList.toggle('discovered', !!o && journal.discovered.includes(o.label)); });
    }
    function swatch(o) { const b = o.bbox, scale = Math.min(100 / b.width, 83 / b.height); return `<span class="object-sticker" aria-hidden="true"><span style="width:${b.width * scale}px;height:${b.height * scale}px"><img src="${assetRoot}reference.png" alt="" style="width:${1774 * scale}px;height:${887 * scale}px;left:${-b.x * scale}px;top:${-b.y * scale}px"></span></span>`; }
    const audioButtons = (id, kind = 'word') => `<button class="paper-button listen" data-${kind}-audio="${id}"><span aria-hidden="true">▷</span> 听一听</button><button class="paper-button slow" data-${kind}-audio="${id}" data-slow aria-label="慢速播放">0.75×</button>`;
    function discover(o) { const fresh = journal.discover(o.label); updateHUD(); return fresh; }
    function dictionaryBlock(label) { const d = dictionary.entries[label]; if (!d)
        return ''; return `<details class="dictionary-entry"><summary>查词典 · ${esc(d.source)}</summary><p class="dictionary-text" lang="${d.language === 'en' ? 'en' : 'yue'}">${esc(d.text)}</p><p class="dictionary-note">${esc(d.note)}</p><p class="dictionary-credit">${esc(d.copyright)} · <a href="${esc(d.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(d.license)}</a><br><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">查看来源 ↗</a></p></details>`; }
    function showObject(o, autoplay = true) {
        const fresh = discover(o), saved = journal.saved.includes(o.label), a = findAction(o), note = notes[o.label];
        openPanel('客厅小发现', `<div class="tape-label">${fresh ? '发现一个新词' : '再读一遍，记得更牢'}</div><div class="word-hero">${swatch(o)}<div class="word-reading">${reading(o.label, vocabulary[o.label])}</div></div><p class="word-meaning"><span>中文意思</span>${esc(note.meaning)}</p><div class="reading-controls">${audioButtons(o.id)}</div><p class="word-usage">${esc(note.usage)}</p>${dictionaryBlock(o.label)}<div class="notebook-rule"></div><h3 class="ribbon-heading">同屋企人讲 · ${note.examples.length} 句</h3><div class="example-tabs" role="group" aria-label="选择家常例句">${note.examples.map((e, i) => `<button data-example-tab="${i}" aria-pressed="${i === 0}">${esc(e.context)}</button>`).join('')}</div>${note.examples.map((e, i) => `<section class="family-example" data-example-index="${i}" ${i ? 'hidden' : ''}><p class="example-context">${i + 1} / ${note.examples.length} · ${esc(e.context)}</p>${reading(e.cantonese, e.jyutping)}<p class="example-translation">${esc(e.translation)}</p><div class="example-audio"><button class="paper-button" data-example-audio="${o.id}" data-example="${i}">▷ 听例句</button><button class="paper-button slow" data-example-audio="${o.id}" data-example="${i}" data-slow aria-label="慢速播放例句">慢一点</button></div></section>`).join('')}<button class="journal-save ${saved ? 'is-saved' : ''}" data-save-word="${o.id}" aria-pressed="${saved}"><span>${saved ? '★' : '☆'}</span> ${saved ? '已经记进手账' : '记进我的手账'}<small>${saved ? '再点可移除' : '收好这个粤语词'}</small></button>${a ? `<button class="paper-button primary full" data-action="${a.id}">还可以动手试试 ↗</button>` : ''}<p class="card-footnote">点圆点发现 · 听粤语 · 收进手账</p>`, 'word');
        if (autoplay)
            void play(vocabulary[o.label]);
    }
    function chatLine(id, speaker, current = false) { const p = phrases.get(id); return `<div class="chat-line ${current ? 'current' : ''}"><span class="chat-speaker">${esc(speaker)}</span>${reading(p.cantonese, p.jyutping)}<p class="chat-translation">${esc(p.translation)}</p><div class="chat-audio"><button data-chat-audio="${id}" aria-label="播放：${esc(p.cantonese)}">▷ 听这句</button><button data-chat-audio="${id}" data-slow aria-label="慢速播放：${esc(p.cantonese)}">慢一点</button></div></div>`; }
    function showDialogue(autoplay = true, restart = false) {
        if (restart)
            conversation.restart();
        const s = conversation.session, n = conversation.node, branch = mother.branches.find(b => b.id === conversation.branch);
        openPanel('和妈妈倾两句', `<div class="mother-heading"><span class="mother-portrait"><img src="${assetRoot + mother.npc.image}" alt="妈妈"></span><div><span class="chat-kicker">我返到屋企喇</span><h3>${reading(mother.npc.name, mother.npc.jyutping)}</h3><p>${branch ? esc(branch.label) : '今天过得怎么样？'}</p></div><button class="round-paper" data-mother-name aria-label="播放妈妈的粤语读音">▷</button></div><details class="chat-history"><summary>刚才讲过 · ${s.history.length} 句</summary>${s.history.map(h => chatLine(h.phraseId, h.speaker === 'user' ? '你' : '妈妈')).join('')}</details>${chatLine(n.phraseId, '妈妈', true)}${n.end ? `<div class="conversation-done"><span>✓ 今天这段话，记住了</span><p>三个分支已体验 ${conversation.completed.length} / 3</p></div><button class="paper-button primary full" data-object="${branch?.objectId || 'sofa'}">去看看刚才聊到的物件 ↗</button><button class="paper-button full" data-chat-restart>换个心情，再聊一次</button><button class="chat-exit" data-chat-close>回客厅</button>` : `<p class="reply-prompt">你想怎么回答？<span>先听听，再选一句</span></p><div class="reply-options">${n.choices.map(c => { const p = phrases.get(c.phraseId); return `<div class="reply-card"><button class="reply-choice" data-chat-choice="${c.id}">${reading(p.cantonese, p.jyutping)}<span class="reply-translation">${esc(p.translation)}</span><span class="reply-send">这样回答 ↗</span></button><div class="reply-audio"><button data-chat-audio="${p.id}" aria-label="试听回答：${esc(p.cantonese)}">▷ 听这句</button><button data-chat-audio="${p.id}" data-slow>慢一点</button></div></div>`; }).join('')}</div><button class="chat-exit" data-chat-restart>从回家问候重新聊</button>`}`, 'conversation');
        if (autoplay)
            void playTurns(s.history.length === 1 ? [mother.openingPhraseId, n.phraseId] : [n.phraseId]);
    }
    function showAction(a, autoplay = true) {
        const o = manifest.objects.find(o => o.id === (a.markerObjectId || a.objectIds[0]));
        discover(o);
        const t = nextTransition(a, renderer.actionStates.get(a.id) || a.initial);
        openPanel('动手学一句', `<div class="tape-label">客厅里的小动作</div><div class="action-word"><span>${reading(a.label, a.jyutping)}</span><button class="round-paper" data-noun="${a.id}" aria-label="播放${esc(a.label)}读音">▷</button></div><div class="phrase-paper"><span class="paper-corner" aria-hidden="true">✦</span>${reading(t?.phrase || '聞香薰', t?.jyutping || 'man4 hoeng1 fan1')}<p>${esc(t?.meaning || '感受一下香气')}</p></div><div class="reading-controls">${audioButtons(a.id, 'action')}</div><button class="paper-button primary full execute" data-execute="${a.id}" ${t && a.patch ? '' : 'disabled'}><span>${esc(t?.phrase || '感受香气中…')}</span><b aria-hidden="true">↗</b></button><div class="stamp-row">${a.transitions.map(t => `<span class="mini-stamp ${progress.completed.includes(t.id) ? 'earned' : ''}">${progress.completed.includes(t.id) ? '✓ ' : '○ '}${t.phrase}</span>`).join('')}</div><p class="card-footnote">先听一听，再亲手试一试。</p>`, 'action');
        if (autoplay && t)
            void play(t.jyutping);
    }
    function showActions() { openPanel('今日小任务', `<p class="page-intro">让客厅动起来，也把粤语说出来。</p><div class="task-list">${actions.map(a => { const t = nextTransition(a, renderer.actionStates.get(a.id) || a.initial), done = a.transitions.every(t => progress.completed.includes(t.id)); return `<button class="task-card" data-action="${a.id}"><span class="task-check ${done ? 'done' : ''}">${done ? '✓' : ''}</span><span>${reading(t?.phrase || a.label, t?.jyutping || a.jyutping)}<small>${done ? (a.durationMs ? '香气也记住了' : '两个方向都试过了') : a.durationMs ? '闻一闻，感受香气' : '试完再做反向动作'}</small></span><span class="task-arrow">↗</span></button>`; }).join('')}</div><p class="card-footnote">每个字都带粤拼与声调，不怕读错。</p>`, 'tasks'); }
    function showObjects() {
        openPanel('客厅寻物簿', `<p class="page-intro">圆点藏在物件旁，也可以从这里找。</p><input class="search" id="object-search" type="search" placeholder="找一找：梳化、毛氈、狗仔…" aria-label="搜索物件"><div class="object-listing" id="object-results"></div>`, 'objects');
        const list = document.querySelector('#object-results');
        const filter = (query) => { list.innerHTML = manifest.objects.filter(o => (o.label + ' ' + vocabulary[o.label] + ' ' + o.id).toLowerCase().includes(query.toLowerCase())).map(o => `<button data-object="${o.id}"><span>${reading(o.label, vocabulary[o.label])}</span><small>${journal.saved.includes(o.label) ? '★' : journal.discovered.includes(o.label) ? '✓' : '○'}</small></button>`).join('') || '<p class="empty-note">还没找到，换个词试试。</p>'; };
        filter('');
        document.querySelector('#object-search').addEventListener('input', e => filter(e.target.value));
    }
    function showJournal() {
        const saved = journal.saved.filter(w => words.includes(w)), count = progress.completed.filter(id => actions.some(a => a.transitions.some(t => t.id === id))).length;
        openPanel('我嘅粤语手账', `<div class="journal-heading"><span>我嘅屋企</span><b>客廳篇</b><i aria-hidden="true">★</i></div><div class="journal-stats"><span><b>${journal.discovered.filter(w => words.includes(w)).length}</b> 个词已发现</span><span><b>${count}</b> 个动作已体验</span></div><h3 class="ribbon-heading">收藏嘅词语</h3>${saved.length ? `<div class="saved-words">${saved.map(word => { const o = manifest.objects.find(o => o.label === word); return `<button data-object="${o.id}">${reading(word, vocabulary[word])}<span>★</span></button>`; }).join('')}</div>` : '<p class="empty-note">手账的第一页，留给今天的小发现。<br>点物件，再按「记进我的手账」。</p>'}<h3 class="ribbon-heading">我试过嘅小动作</h3><div class="journal-tasks">${actions.flatMap(a => a.transitions.map(t => `<button data-action="${a.id}"><span class="task-check ${progress.completed.includes(t.id) ? 'done' : ''}">${progress.completed.includes(t.id) ? '✓' : ''}</span><span>${t.phrase}</span></button>`)).join('')}</div><p class="card-footnote">只记录你的真实探索，保存在这部设备。</p><h3 class="ribbon-heading">和妈妈聊过的心情</h3><div class="conversation-stamps">${mother.branches.map(b => `<span class="${conversation.completed.includes(b.id) ? 'done' : ''}">${conversation.completed.includes(b.id) ? '✓' : '○'} ${esc(b.label)}</span>`).join('')}</div><button class="paper-button full" data-mother-chat>找妈妈，再聊两句</button>`, 'journal');
    }
    function showSettings() { openPanel('客厅小设置', `<p class="page-intro">慢慢逛，慢慢学。所有物件都留在原图里。</p><button class="paper-button full" data-toggle-markers>${renderer.showMarkers ? '暂时收起' : '显示'}物件圆点</button><button class="paper-button full" data-toggle-mother>${renderer.hidden.has(mother.npc.id) ? '让妈妈回客厅' : '暂时收起妈妈，看后面的物件'}</button><button class="paper-button full" data-reset>把客厅恢复原样</button><p class="card-footnote">恢复摆设不会清除手账。左右拖动浏览整间客厅。</p>${debug ? '<button class="paper-button full" data-debug>打开素材调试工具</button>' : ''}`, 'settings'); }
    function showDebug() { if (!debug)
        return; openPanel('素材调试', `<p>补底为待人工修补草稿，移动只用于检查。</p>${manifest.objects.filter(o => o.mode === 'sprite').map(o => `<label class="layer-row"><input type="checkbox" data-layer="${o.id}" ${renderer.hidden.has(o.id) ? '' : 'checked'}><span>${esc(o.label)}</span></label>`).join('')}<label class="layer-row"><input type="checkbox" data-masks ${renderer.showMasks ? 'checked' : ''}>提取掩膜</label><label class="layer-row"><input type="checkbox" data-polygons ${renderer.showHotspots ? 'checked' : ''}>热点多边形</label><label class="layer-row"><input type="checkbox" data-unfilled ${renderer.unfilled ? 'checked' : ''}>透明未知背景</label><button class="paper-button full" data-enable-move>拖动狗仔与机器人检查补底</button><button class="paper-button full" data-compare>原始母版对照</button><button class="paper-button full" data-reset>重置</button>`, 'debug'); }
    renderer.onNPC = () => showDialogue();
    document.querySelector('#chat-with-mom').addEventListener('click', () => { renderer.hidden.delete(mother.npc.id); renderer.render(); renderer.focusPoint(mother.npc.initialFocusX); showDialogue(); });
    renderer.onSelect = o => showObject(o);
    renderer.onAction = id => { const a = actions.find(a => a.id === id); if (a)
        showAction(a); };
    renderer.onChange = () => {
        document.querySelector('#repair-warning').hidden = !(debug && renderer.view === 'composite' && (renderer.hidden.size || renderer.transforms.size || renderer.unfilled || renderer.moveMode));
        document.querySelector('#scene-hint').textContent = renderer.moveMode ? '拖动检查补底 · 在设置中恢复' : '左右拖动探索 · 点圆点，发现粤语';
        document.querySelector('#toggle-markers').setAttribute('aria-pressed', String(renderer.showMarkers && renderer.view === 'composite'));
        updateHUD();
    };
    document.querySelectorAll('[data-panel]').forEach(b => b.addEventListener('click', () => { const page = b.dataset.panel; if (page === 'actions')
        showActions();
    else if (page === 'objects')
        showObjects();
    else if (page === 'journal')
        showJournal();
    else
        showSettings(); }));
    const toggleMarkers = () => { renderer.showMarkers = !renderer.showMarkers; renderer.view = 'composite'; renderer.render(); };
    document.querySelector('#toggle-markers').addEventListener('click', toggleMarkers);
    document.querySelector('#reset-scene').addEventListener('click', () => { audio.stop(); renderer.reset(); notice('客厅恢复原样，手账好好收着。'); });
    panel.addEventListener('change', event => { if (!debug)
        return; const input = event.target; if (input.dataset.layer) {
        input.checked ? renderer.hidden.delete(input.dataset.layer) : renderer.hidden.add(input.dataset.layer);
    } if (input.hasAttribute('data-masks'))
        renderer.showMasks = input.checked; if (input.hasAttribute('data-polygons'))
        renderer.showHotspots = input.checked; if (input.hasAttribute('data-unfilled'))
        renderer.unfilled = input.checked; renderer.view = 'composite'; renderer.render(); });
    panel.addEventListener('click', event => {
        const b = event.target.closest('button');
        if (!b)
            return;
        if (b.dataset.object) {
            const o = manifest.objects.find(o => o.id === b.dataset.object);
            if (o) {
                renderer.focusObject(o.id);
                showObject(o);
            }
        }
        if (b.dataset.exampleAudio) {
            const o = manifest.objects.find(o => o.id === b.dataset.exampleAudio), e = o && notes[o.label].examples[Number(b.dataset.example)];
            if (e)
                void play(e.jyutping, b.hasAttribute('data-slow'), true);
        }
        if (b.dataset.exampleTab !== undefined) {
            voiceSequence++;
            audio.stop();
            panelContent.querySelectorAll('[data-example-tab]').forEach(t => t.setAttribute('aria-pressed', String(t === b)));
            panelContent.querySelectorAll('[data-example-index]').forEach(e => e.hidden = e.dataset.exampleIndex !== b.dataset.exampleTab);
        }
        if (b.dataset.chatAudio) {
            const p = phrases.get(b.dataset.chatAudio);
            if (p)
                void play(p.jyutping, b.hasAttribute('data-slow'), true);
        }
        if (b.dataset.chatChoice) {
            const choice = conversation.node.choices.find(c => c.id === b.dataset.chatChoice);
            if (choice && conversation.choose(choice.id)) {
                showDialogue(false);
                void playTurns([choice.phraseId, conversation.node.phraseId]);
            }
        }
        if (b.hasAttribute('data-chat-restart'))
            showDialogue(true, true);
        if (b.hasAttribute('data-chat-close'))
            closePanel();
        if (b.hasAttribute('data-mother-name'))
            void play(mother.npc.jyutping);
        if (b.hasAttribute('data-mother-chat'))
            showDialogue();
        if (b.dataset.wordAudio) {
            const o = manifest.objects.find(o => o.id === b.dataset.wordAudio);
            if (o)
                void play(vocabulary[o.label], b.hasAttribute('data-slow'));
        }
        if (b.dataset.noun) {
            const a = actions.find(a => a.id === b.dataset.noun);
            if (a)
                void play(a.jyutping);
        }
        if (b.dataset.action) {
            const a = actions.find(a => a.id === b.dataset.action);
            if (a) {
                renderer.focusPoint(a.point.x);
                showAction(a);
            }
        }
        if (b.dataset.actionAudio) {
            const a = actions.find(a => a.id === b.dataset.actionAudio), t = a && nextTransition(a, renderer.actionStates.get(a.id) || a.initial);
            if (t)
                void play(t.jyutping, b.hasAttribute('data-slow'));
        }
        if (b.dataset.execute) {
            const a = actions.find(a => a.id === b.dataset.execute);
            if (a) {
                const t = nextTransition(a, renderer.actionStates.get(a.id) || a.initial), id = renderer.executeAction(a.id);
                if (id && t) {
                    const fresh = progress.record(id);
                    closePanel();
                    void play(t.jyutping);
                    notice(fresh ? '✓ 小动作完成，手账盖一枚章！' : '✓ ' + t.phrase);
                }
            }
        }
        if (b.dataset.saveWord) {
            const o = manifest.objects.find(o => o.id === b.dataset.saveWord);
            if (o) {
                const saved = journal.toggle(o.label);
                showObject(o, false);
                notice(saved ? '★ 收好啦，手账里再见！' : '已从收藏移除，发现记录仍保留。');
            }
        }
        if (b.hasAttribute('data-toggle-markers')) {
            toggleMarkers();
            closePanel();
        }
        if (b.hasAttribute('data-toggle-mother')) {
            renderer.hidden.has(mother.npc.id) ? renderer.hidden.delete(mother.npc.id) : renderer.hidden.add(mother.npc.id);
            renderer.render();
            closePanel();
        }
        if (b.hasAttribute('data-compare') && debug) {
            renderer.view = renderer.view === 'master' ? 'composite' : 'master';
            renderer.render();
            closePanel();
        }
        if (b.hasAttribute('data-reset')) {
            renderer.reset();
            closePanel();
        }
        if (b.hasAttribute('data-debug'))
            showDebug();
        if (b.hasAttribute('data-enable-move') && debug) {
            renderer.moveMode = true;
            renderer.view = 'composite';
            renderer.render();
            closePanel();
        }
    });
    await renderer.ready;
    await renderer.loadActions(actionRaw);
    await renderer.loadCharacters([mother.npc]);
    renderer.focusPoint(mother.npc.initialFocusX);
    updateHUD();
    Object.assign(window, { __assetLab: { renderer, manifest, actions, progress, journal, conversation, mother } });
    document.body.dataset.ready = 'true';
    window.addEventListener('pagehide', () => { audio.stop(); renderer.destroy(); }, { once: true });
}
void start().catch(error => { viewport.innerHTML = '<p class="loading">客厅暂时未能打开，请刷新重试。</p>'; notice(error instanceof Error ? error.message : '素材读取失败'); });
