import { LayeredScene } from './asset-layerer.js';
import { indexes, assetURL } from './content.js';
import { createProgress, completedTasks, wordProgress, newPractice, grade } from './progress.js';
import { createAudio } from './audio.js';
import { esc, reading, playButtons, phraseRow, canvas, trapDialog } from './view.js';
import { createFavorites } from '../../../learn/core.mjs';
export class SceneEngine {
    root;
    data;
    static mountAssetLayers(viewport, manifest, assetRoot) { return new LayeredScene(viewport, manifest, assetRoot); }
    maps;
    store;
    audio;
    favorites;
    zoneIndex = 0;
    mode = 'explore';
    sheet = null;
    taskId = null;
    heard = false;
    audioFailed = false;
    assisted = false;
    taskResult = null;
    audioGeneration = 0;
    storageWarning = '';
    destroyed = false;
    scrollFrame = 0;
    resizeObserver = null;
    pendingZone = null;
    onClick;
    onChange;
    onHide = () => { if (document.hidden)
        this.stopAudio(); };
    onPageHide = () => this.stopAudio();
    onImageError = (event) => { if (event.target instanceof HTMLImageElement)
        this.imageError(event.target); };
    constructor(root, data, storage) {
        this.root = root;
        this.data = data;
        this.maps = indexes(data);
        this.store = createProgress(storage, data, message => { this.storageWarning = message; this.status(message); });
        this.audio = createAudio(message => this.status(message));
        this.favorites = createFavorites(storage);
        try {
            this.favorites.read();
        }
        catch {
            this.storageWarning = '本機收藏暫不可用，原資料未覆蓋。';
        }
        const zone = new URL(location.href).searchParams.get('zone') || this.store.state.lastZoneId;
        this.zoneIndex = Math.max(0, data.zones.findIndex(z => z.id === zone));
        this.onClick = e => { const button = e.target.closest('button'); if (button && !button.disabled)
            void this.click(button); };
        this.onChange = e => this.change(e);
        root.addEventListener('click', this.onClick);
        root.addEventListener('change', this.onChange);
        root.addEventListener('error', this.onImageError, true);
        document.addEventListener('visibilitychange', this.onHide);
        window.addEventListener('pagehide', this.onPageHide);
        this.render();
        this.visitZone();
    }
    get state() { return this.store.state; }
    get zone() { return this.data.zones[this.zoneIndex]; }
    status(text) { for (const node of document.querySelectorAll('#scene-status,#sheet-audio-status'))
        node.textContent = text; }
    stopAudio() { this.audioGeneration++; this.audio?.stop(); }
    record(type, targetId, extra = {}) {
        this.store.add({ id: crypto.randomUUID(), sceneId: this.data.scene.id, zoneId: this.zone.id, targetId, type, timestamp: new Date().toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...extra });
        for (const taskId of completedTasks(this.data, this.state.events))
            if (!this.state.events.some(e => e.type === 'task_completed' && e.targetId === taskId))
                this.store.add({ id: crypto.randomUUID(), sceneId: this.data.scene.id, zoneId: this.zone.id, targetId: taskId, type: 'task_completed', timestamp: new Date().toISOString() });
        const seen = new Set(this.state.events.filter(e => e.type === 'word_seen').map(e => e.targetId)).size, p = wordProgress(this.state.events), mastered = this.data.words.filter(w => p[w.id]?.state === 'mastered').length;
        const counter = this.root.querySelector('.explore-count');
        if (counter)
            counter.innerHTML = `<b>${seen}</b> / ${this.data.words.length}<small>已探索 · 掌握 ${mastered}</small>`;
        const bar = this.root.querySelector('.scene-heading .progress-track span');
        if (bar)
            bar.style.width = 100 * seen / this.data.words.length + '%';
    }
    visitZone() { this.state.lastZoneId = this.zone.id; this.record('zone_viewed', this.zone.id); const url = new URL(location.href); url.searchParams.set('zone', this.zone.id); history.replaceState(null, '', url); }
    change(event) { const input = event.target; const key = input.dataset.setting; if (!key)
        return; this.state.settings[key] = input.checked; this.store.save(); this.applySettings(); }
    applySettings() { this.root.classList.toggle('no-readings', !this.state.settings.readings); this.root.classList.toggle('no-translations', !this.state.settings.translations); this.root.classList.toggle('show-hotspots', this.state.settings.hotspots); }
    saved(id) { try {
        return this.favorites.read().has(id);
    }
    catch {
        return false;
    } }
    setZone(index, scroll = true) {
        if (index < 0 || index >= this.data.zones.length)
            return;
        if (index !== this.zoneIndex) {
            this.closeSheet(false);
            this.stopAudio();
            this.zoneIndex = index;
            this.visitZone();
        }
        this.root.querySelectorAll('[data-zone]').forEach(b => { b.setAttribute('aria-pressed', String(Number(b.dataset.zone) === index)); });
        this.root.querySelectorAll('.zone-slide').forEach((slide, i) => { slide.inert = i !== index; slide.setAttribute('aria-hidden', String(i !== index)); });
        if (scroll) {
            const carousel = this.root.querySelector('.zone-carousel');
            this.pendingZone = index;
            carousel?.scrollTo({ left: index * carousel.clientWidth, behavior: 'auto' });
        }
        this.renderTasks();
        const title = this.root.querySelector('#zone-caption');
        if (title)
            title.textContent = this.zone.description;
    }
    render() {
        this.resizeObserver?.disconnect();
        this.pendingZone = null;
        this.stopAudio();
        this.sheet = null;
        const seen = new Set(this.state.events.filter(e => e.type === 'word_seen').map(e => e.targetId)), progress = wordProgress(this.state.events), mastered = this.data.words.filter(w => progress[w.id]?.state === 'mastered').length;
        this.root.innerHTML = `<header class="scene-heading"><a href="/pixel-town/scenes/" class="back">← 場景課程</a><div class="scene-title"><div><span class="eyebrow">SCENE 01 / A LITTLE LIFE IN CANTONESE</span><h1>${esc(this.data.scene.title)}</h1></div><span class="explore-count"><b>${seen.size}</b> / ${this.data.words.length}<small>已探索 · 掌握 ${mastered}</small></span></div><div class="progress-track" aria-label="探索進度"><span style="width:${100 * seen.size / this.data.words.length}%"></span></div></header>
  <nav class="mode-nav" aria-label="學習方式">${['explore', 'practice', 'review', 'saved'].map((m, i) => `<button data-mode="${m}" aria-pressed="${this.mode === m}">${['自由探索', '練習', '待鞏固', '收藏'][i]}</button>`).join('')}</nav>
  <div id="scene-main"></div><div class="page-tools"><details><summary>學習顯示設定</summary>${['readings', 'translations', 'hotspots', 'actionAudio'].map((key, i) => `<label><input type="checkbox" data-setting="${key}" ${this.state.settings[key] ? 'checked' : ''}> ${['顯示粵拼與聲調', '顯示普通話意思', '顯示可探索物件', '執行動作時播放'][i]}</label>`).join('')}</details><p class="storage-note">${this.storageWarning || '進度與課程收藏保存在此瀏覽器，未同步至帳號。'}</p><p class="asset-note">◇ 圖像為可替換的像素占位素材 · 教學內容待人工覆核</p></div>
  <dialog class="learning-sheet" aria-labelledby="sheet-title"><div class="sheet-top"><span class="sheet-handle" aria-hidden="true"></span><button data-command="stop-audio" class="sheet-stop">停止播放</button><button class="sheet-close" data-command="close" aria-label="關閉詳情">✕</button></div><div id="sheet-audio-status" role="status" aria-live="polite"></div><div id="sheet-content"></div></dialog>`;
        trapDialog(this.dialog(), () => this.closeSheet());
        this.applySettings();
        if (this.mode === 'explore')
            this.renderExplore();
        else if (this.mode === 'practice')
            this.renderPractice();
        else
            this.renderCollection();
    }
    imageError(img) { img.hidden = true; img.closest('.scene-canvas')?.querySelector('.image-error')?.removeAttribute('hidden'); const button = img.closest('.hotspot'); button?.classList.add('missing-art'); this.status('圖片未能載入，仍可點選標示或下方物件列表。'); }
    dialog() { return this.root.querySelector('dialog'); }
    main() { return this.root.querySelector('#scene-main'); }
    renderExplore() {
        if (this.taskId) {
            this.renderTask();
            return;
        }
        this.main().innerHTML = `<div class="explore-layout"><section class="scene-stage"><nav class="zone-tabs" aria-label="房間分區">${this.data.zones.map((z, i) => `<button data-zone="${i}" aria-pressed="${i === this.zoneIndex}">${esc(z.title)}</button>`).join('')}</nav><div class="zone-carousel" aria-label="左右滑動切換房間分區">${this.data.zones.map((z, i) => `<section class="zone-slide" aria-label="${esc(z.title)}" ${i !== this.zoneIndex ? 'inert aria-hidden="true"' : ''}>${canvas(this.data, z, this.state)}</section>`).join('')}</div><div class="zone-dots" aria-label="分頁">${this.data.zones.map((z, i) => `<button data-zone="${i}" aria-pressed="${i === this.zoneIndex}" aria-label="切換到${esc(z.title)}"><span></span></button>`).join('')}</div><p class="scene-caption" id="zone-caption">${esc(this.zone.description)}</p><p class="gesture-hint">左右輕掃換個角落 · 點物件學詞 · 點家人傾偈</p></section><aside class="scene-companion"><div id="task-panel"></div><details class="object-list"><summary>物件與人物列表</summary><div id="accessible-objects"></div></details><details class="daily-phrases"><summary>返到屋企，可以咁講</summary>${this.data.scene.phraseIds.map(id => phraseRow(this.maps.phrases.get(id))).join('')}</details><p class="gentle-note">唔使一次學晒。<br>今日認識一個詞，已經係好開始。</p></aside></div>`;
        const carousel = this.root.querySelector('.zone-carousel');
        carousel.style.scrollBehavior = 'auto';
        carousel.scrollLeft = this.zoneIndex * carousel.clientWidth;
        // Preserve the selected zone while native scroll snapping reacts to a viewport resize.
        this.resizeObserver?.disconnect();
        this.resizeObserver = new ResizeObserver(() => { this.pendingZone = this.zoneIndex; carousel.scrollTo({ left: this.zoneIndex * carousel.clientWidth, behavior: 'auto' }); });
        this.resizeObserver.observe(carousel);
        const manualScroll = () => { this.pendingZone = null; };
        carousel.addEventListener('pointerdown', manualScroll, { passive: true });
        carousel.addEventListener('wheel', manualScroll, { passive: true });
        carousel.addEventListener('scroll', () => { cancelAnimationFrame(this.scrollFrame); this.scrollFrame = requestAnimationFrame(() => { const width = carousel.clientWidth; if (!width)
            return; if (this.pendingZone !== null) {
            if (Math.abs(carousel.scrollLeft - this.pendingZone * width) >= 8)
                return;
            this.pendingZone = null;
        } const index = Math.round(carousel.scrollLeft / width); if (Math.abs(carousel.scrollLeft - index * width) < 8 && index !== this.zoneIndex)
            this.setZone(index, false); }); }, { passive: true });
        this.renderTasks();
    }
    renderTasks() {
        if (this.mode !== 'explore' || this.taskId)
            return;
        const panel = this.root.querySelector('#task-panel');
        if (!panel)
            return;
        const done = completedTasks(this.data, this.state.events);
        panel.innerHTML = `<div class="task-panel"><span class="eyebrow">一件小事，一句廣東話</span><h2>呢度有咩做？</h2>${this.zone.taskIds.map(id => { const t = this.maps.tasks.get(id); return `<button class="task-row" data-task="${id}"><span class="task-icon">${done.has(id) ? '✓' : '○'}</span><span>${esc(t.title)}<small>${done.has(id) ? '已完成，可以再玩' : '點此開始'}</small></span><span>↗</span></button>`; }).join('')}</div>`;
        const list = this.root.querySelector('#accessible-objects');
        if (list)
            list.innerHTML = this.zone.hotspotIds.map(id => { const h = this.maps.hotspots.get(id); const w = h.wordIds ? this.maps.words.get(h.wordIds[0]) : undefined; const npc = h.npcId ? this.maps.npcs.get(h.npcId) : undefined; return `<button data-hotspot="${h.id}">${reading(h.label, w?.jyutping || npc.jyutping)}<span>↗</span></button>`; }).join('');
    }
    closeSheet(focus = true) { const previous = this.sheet; this.stopAudio(); this.dialog()?.close(); this.sheet = null; document.body.classList.remove('sheet-open'); if (focus && previous) {
        const h = this.data.hotspots.find(h => previous.kind === 'word' ? h.wordIds?.includes(previous.id) : h.npcId === previous.id);
        if (h)
            this.root.querySelector(`[data-hotspot="${h.id}"]`)?.focus({ preventScroll: true });
    } }
    showSheet() { const dialog = this.dialog(); if (!dialog.open) {
        dialog.showModal();
        document.body.classList.add('sheet-open');
    } this.root.querySelector('#sheet-title')?.focus({ preventScroll: true }); }
    openWord(id, record = true) { const w = this.maps.words.get(id); if (!w)
        return; this.stopAudio(); this.sheet = { kind: 'word', id }; if (record)
        this.record('word_seen', id, { wordIds: [id] }); this.renderWord(w); this.showSheet(); }
    renderWord(w) {
        const h = this.data.hotspots.find(h => h.wordIds?.includes(w.id)), current = h ? this.state.objectStates[h.id] || h.defaultState : '';
        const actions = h?.actions?.filter(a => !a.from || a.from === current) || [];
        this.root.querySelector('#sheet-content').innerHTML = `<div class="word-sheet"><div class="sheet-kicker"><span class="eyebrow">屋企嘅小物件</span><button data-save="${w.id}" aria-pressed="${this.saved(w.id)}" aria-label="${this.saved(w.id) ? '取消收藏' : '收藏'}${w.word}">${this.saved(w.id) ? '★ 已收藏' : '☆ 收藏'}</button></div><div class="word-identity"><img src="${assetURL(w.image)}" alt="${esc(w.word)}占位圖"><div><h2 id="sheet-title" tabindex="-1">${reading(w.word, w.jyutping)}</h2><p class="translation" lang="zh-Hans">${esc(w.meaning)}</p></div></div>${playButtons(w.id)}<div class="state-actions">${actions.map(a => `<button class="primary" data-action="${a.id}">${esc(a.label)} ↗</button>`).join('')}${h?.states ? `<span class="state-badge">目前：${current === 'on' ? '開着' : current === 'off' ? '關着' : current === 'open' ? '門開着' : '門關着'}</span>` : ''}</div><h3>平時可以咁講</h3>${w.exampleIds.map(id => phraseRow(this.maps.phrases.get(id))).join('')}<button class="wide soft" data-practice-word="${w.id}">加入練習 →</button><p class="fine-print">參考音以已有粵語音節錄音串接，並非自然連讀示範。</p></div>`;
    }
    doAction(id) { const h = this.data.hotspots.find(h => h.actions?.some(a => a.id === id)), a = h?.actions?.find(a => a.id === id); if (!h || !a)
        return; const before = this.state.objectStates[h.id] || h.defaultState; if (before !== a.from)
        return; this.state.objectStates[h.id] = a.to; this.record('action_completed', id); this.updateCanvas(); this.renderTasks(); if (this.sheet?.kind === 'word')
        this.renderWord(this.maps.words.get(this.sheet.id)); this.status(a.label + '，做咗喇。'); if (this.state.settings.actionAudio)
        void this.play(a.phraseId); }
    updateCanvas() { for (const z of this.data.zones) {
        const container = this.root.querySelector(`[data-zone-canvas="${z.id}"]`);
        if (container)
            container.outerHTML = canvas(this.data, z, this.state);
    } this.applySettings(); }
    openNPC(id, restart = false) {
        const npc = this.maps.npcs.get(id);
        if (!npc)
            return;
        this.stopAudio();
        const d = this.maps.dialogues.get(npc.dialogueId);
        if (restart || !this.state.dialogue || this.state.dialogue.dialogueId !== d.id) {
            this.state.dialogue = { dialogueId: d.id, nodeId: d.startNodeId, history: [], ended: false };
            this.record('dialogue_started', d.id);
        }
        this.sheet = { kind: 'dialogue', id };
        this.renderDialogue();
        this.showSheet();
    }
    renderDialogue() {
        const s = this.state.dialogue;
        const d = this.maps.dialogues.get(s.dialogueId);
        const npc = this.maps.npcs.get(d.npcId);
        const n = d.nodes.find(n => n.id === s.nodeId);
        this.root.querySelector('#sheet-content').innerHTML = `<div class="dialogue-sheet"><div class="npc-heading"><img src="${assetURL(npc.portrait)}" alt="${npc.name}占位肖像"><div><span class="eyebrow">屋企人 · 傾兩句</span><h2 id="sheet-title" tabindex="-1">${reading(npc.name, npc.jyutping)}</h2></div></div><div class="chat-history">${s.history.map(row => `<div class="chat-line ${row.speaker}"><span class="speaker-name">${row.speaker === 'user' ? '你' : npc.name}</span>${phraseRow(this.maps.phrases.get(row.phraseId))}</div>`).join('')}</div><div class="chat-line npc current"><span class="speaker-name">${npc.name}</span>${phraseRow(this.maps.phrases.get(n.phraseId))}</div>${n.end ? `<p class="dialogue-done">✓ 傾完兩輪喇。每個自然回答都係好選擇。</p><div class="sheet-actions"><button data-command="restart-dialogue">重新傾過</button><button class="primary" data-command="close">返去探索</button></div>` : `<p class="reply-label">你會點答？</p><div class="reply-options">${n.choices.map(c => `<button data-choice="${c.id}">${phraseRow(this.maps.phrases.get(c.phraseId), false)}<span class="reply-arrow">↗</span></button>`).join('')}</div>`}</div>`;
    }
    choose(id) {
        const s = this.state.dialogue;
        if (!s)
            return;
        const d = this.maps.dialogues.get(s.dialogueId), n = d.nodes.find(n => n.id === s.nodeId), c = n.choices.find(c => c.id === id);
        if (!c || s.ended)
            return;
        this.stopAudio();
        s.history.push({ speaker: 'npc', phraseId: n.phraseId }, { speaker: 'user', phraseId: c.phraseId });
        if (c.taskId) {
            s.pendingTask = { taskId: c.taskId, nextNodeId: c.nextNodeId };
            this.store.save();
            this.closeSheet(false);
            this.startTask(c.taskId);
            return;
        }
        this.advanceDialogue(c.nextNodeId);
    }
    advanceDialogue(id) { const s = this.state.dialogue; s.nodeId = id; delete s.pendingTask; const d = this.maps.dialogues.get(s.dialogueId), n = d.nodes.find(n => n.id === id); s.ended = n.end; if (n.end && !this.state.events.some(e => e.type === 'dialogue_completed' && e.targetId === d.id))
        this.record('dialogue_completed', d.id);
    else
        this.store.save(); this.renderDialogue(); this.showSheet(); this.renderTasks(); }
    startTask(id) {
        const task = this.maps.tasks.get(id);
        if (!task)
            return;
        if (task.trigger === 'dialogue_completed') {
            const npc = this.data.npcs.find(n => n.dialogueId === task.targetId);
            this.openNPC(npc.id, true);
            return;
        }
        if (task.trigger === 'action_completed') {
            const h = this.data.hotspots.find(h => h.actions?.some(a => a.id === task.targetId));
            this.openWord(h.wordIds[0]);
            return;
        }
        this.closeSheet(false);
        this.taskId = id;
        this.zoneIndex = this.data.zones.findIndex(z => z.id === task.zoneId);
        this.heard = false;
        this.assisted = false;
        this.audioFailed = false;
        this.taskResult = null;
        this.mode = 'explore';
        this.render();
    }
    taskQuestion() { return this.maps.questions.get(this.maps.tasks.get(this.taskId).questionId); }
    renderTask() { const q = this.taskQuestion(); if (q.type !== 'listen-hotspot')
        return; this.main().innerHTML = `<section class="task-practice"><div class="task-banner"><span class="eyebrow">聽音搵物</span><h2>聽一聽，幫屋企人搵嘢。</h2><p>完成播放後，點選場景中的物件。</p><button class="primary" data-command="listen">▷ 播放任務</button><button data-command="listen-slow">0.75× 慢速</button><button data-command="stop-audio" aria-label="停止播放">■ 停止</button>${this.audioFailed ? '<p class="error">暫時未有粵語音訊，請重試；可返回探索，這次不計錯。</p>' : ''}</div><div class="task-canvas">${canvas(this.data, this.maps.zones.get(q.zoneId), this.state, { hearing: true, enabled: this.heard && this.taskResult !== true })}</div><div class="task-feedback" aria-live="polite">${this.taskResult === true ? '<h3>✓ 搵到喇，唔該晒！</h3><button class="primary" data-command="finish-task">' + (this.state.dialogue?.pendingTask ? '繼續對話 →' : '返回探索 →') + '</button>' : this.taskResult === false ? '<p>再聽一次，搵吓另一件物件。</p>' : ''}</div><button class="text-button" data-command="cancel-task">← 返回自由探索</button></section>`; }
    answerTask(id) { if (!this.heard || this.taskResult === true)
        return; const q = this.taskQuestion(); const correct = grade(q, [id]); this.taskResult = correct; this.record('answer_submitted', correct ? id : q.id, { questionId: q.id, attemptId: crypto.randomUUID() + ':' + q.id, correct, assisted: this.assisted, wordIds: q.wordIds, exerciseType: q.type }); this.renderTask(); }
    finishTask() { const s = this.state.dialogue, pending = s?.pendingTask; this.taskId = null; this.render(); if (s && pending) {
        this.sheet = { kind: 'dialogue', id: this.maps.dialogues.get(s.dialogueId).npcId };
        this.advanceDialogue(pending.nextNodeId);
    } }
    beginPractice(wordIds) { this.closeSheet(false); this.taskId = null; const questions = wordIds ? this.data.questions.filter(q => q.wordIds.some(id => wordIds.includes(id))) : this.data.questions; this.state.practice = newPractice(questions); this.store.save(); this.mode = 'practice'; this.heard = false; this.audioFailed = false; this.render(); }
    question() { const p = this.state.practice; return p ? this.maps.questions.get(p.questionIds[p.index] || '') : undefined; }
    renderPractice() {
        const p = this.state.practice;
        if (!p) {
            this.main().innerHTML = '<section class="practice-start"><span class="eyebrow">TRY A LITTLE, LEARN A LITTLE</span><h2>睇過、聽過，試吓自己用。</h2><p>每輪 8 題，包含看圖、聽音、詞義與組句。<br>答錯的詞會回到「待鞏固」。</p><button class="primary" data-command="start-practice">開始小練習 →</button></section>';
            return;
        }
        const q = this.question();
        if (!q) {
            const valid = p.answers.filter(a => !a.unavailable && !a.assisted), correct = valid.filter(a => a.correct).length, wrong = p.answers.filter(a => !a.correct && !a.unavailable).flatMap(a => this.maps.questions.get(a.questionId).wordIds);
            this.main().innerHTML = `<section class="practice-summary"><span class="eyebrow">今次學到呢度</span><h2>又多幾句，講得出口。</h2><strong class="score">${correct} <small>/ ${valid.length}</small></strong><p>首次無提示答對 · 輔助 ${p.answers.filter(a => a.assisted).length} · 無音頻／跳過 ${p.answers.filter(a => a.unavailable).length}</p><div class="summary-words">${[...new Set(wrong)].map(id => { const w = this.maps.words.get(id); return reading(w.word, w.jyutping); }).join('')}</div><div class="sheet-actions"><button data-mode="review">鞏固錯詞</button><button class="primary" data-command="start-practice">新一輪 →</button></div><button data-mode="explore">返回屋企</button></section>`;
            return;
        }
        const answer = p.answers.find(a => a.questionId === q.id), listening = q.type === 'listen-choice' || q.type === 'listen-hotspot';
        let body = `<div class="question-heading"><span class="eyebrow">小練習 ${p.index + 1} / ${p.questionIds.length}</span><h2 tabindex="-1" id="question-title">${esc(q.prompt)}</h2></div>`;
        if (listening)
            body += `<div class="listening-controls"><button class="primary" data-command="listen">▷ 聽一聽</button><button data-command="listen-slow">0.75× 慢速</button><button data-command="stop-audio">■ 停止</button>${this.audioFailed ? '<p class="error">音頻未能播放，可重試或不計分跳過。</p>' : ''}</div>`;
        if (q.type === 'sentence') {
            body += `<div class="sentence-zone" aria-label="已選詞塊">${p.selected.length ? p.selected.map(id => q.tokens.find(t => t.id === id)).map(t => `<button class="token" data-remove="${t.id}" ${answer ? 'disabled' : ''}>${reading(t.text, t.jyutping)}</button>`).join('') : '<span>點選下方詞塊，砌出一句說話。</span>'}</div><div class="token-bank">${p.orders[q.id].filter(id => !p.selected.includes(id)).map(id => q.tokens.find(t => t.id === id)).map(t => `<button class="token" data-token="${t.id}" ${answer ? 'disabled' : ''}>${reading(t.text, t.jyutping)}</button>`).join('')}</div>${answer ? '' : `<div class="sheet-actions"><button data-command="clear-tokens" ${!p.selected.length ? 'disabled' : ''}>清空</button><button class="primary" data-command="check-sentence" ${!p.selected.length ? 'disabled' : ''}>檢查句子</button></div>`}`;
        }
        else if (q.type === 'listen-hotspot')
            body += `<div class="practice-canvas">${canvas(this.data, this.maps.zones.get(q.zoneId), this.state, { hearing: true, enabled: this.heard && !answer })}</div>`;
        else {
            if (q.image)
                body += `<img class="question-image" src="${assetURL(q.image)}" alt="請辨認這件物件的占位圖">`;
            if (q.wordId) {
                const w = this.maps.words.get(q.wordId);
                body += `<div class="question-word">${reading(w.word, w.jyutping)}${playButtons(w.id)}</div>`;
            }
            body += `<div class="question-options">${p.orders[q.id].map(id => q.options.find(o => o.id === id)).map((o, i) => `<button data-option="${o.id}" ${answer || listening && !this.heard ? 'disabled' : ''} class="${answer && o.id === q.correctId ? 'correct' : answer?.selected.includes(o.id) && !answer.correct ? 'incorrect' : ''}"><span class="option-letter">${String.fromCharCode(65 + i)}</span>${o.jyutping ? reading(o.text, o.jyutping) : esc(o.text)}${answer && o.id === q.correctId ? ' ✓' : ''}</button>`).join('')}</div>`;
        }
        if (answer)
            body += `<div class="answer-feedback ${answer.correct ? 'good' : 'bad'}" id="answer-feedback" tabindex="-1" role="status"><h3>${answer.unavailable ? '已跳過 · 不計分' : answer.correct ? '✓ 答啱咗' : '再睇一次，下次會記得'}</h3><p>${esc(q.explanation)}</p>${q.phraseId ? phraseRow(this.maps.phrases.get(q.phraseId)) : q.wordIds.map(id => { const w = this.maps.words.get(id); return `<div>${reading(w.word, w.jyutping)}<p class="translation">${w.meaning}</p>${playButtons(w.id)}</div>`; }).join('')}</div><button class="primary wide" data-command="next-question">下一題 →</button>`;
        else
            body += '<button class="text-button" data-command="skip-question">跳過，不計分 →</button>';
        this.main().innerHTML = `<section class="practice-panel">${body}</section>`;
        this.applySettings();
    }
    submit(selected, unavailable = false) { const p = this.state.practice, q = this.question(); if (!p || !q || p.answers.some(a => a.questionId === q.id))
        return; if (!unavailable && (q.type === 'listen-choice' || q.type === 'listen-hotspot') && !this.heard)
        return; this.stopAudio(); const correct = !unavailable && grade(q, selected); p.answers.push({ questionId: q.id, correct, unavailable, assisted: p.hinted.includes(q.id), selected }); this.record('answer_submitted', q.type === 'listen-hotspot' && correct ? selected[0] : q.id, { questionId: q.id, attemptId: p.id + ':' + q.id, correct, unavailable, assisted: p.hinted.includes(q.id), wordIds: q.wordIds, exerciseType: q.type }); this.renderPractice(); this.root.querySelector('#answer-feedback')?.focus({ preventScroll: true }); }
    renderCollection() {
        const p = wordProgress(this.state.events);
        const list = this.data.words.filter(w => this.mode === 'saved' ? this.saved(w.id) : p[w.id]?.state === 'review' || p[w.id]?.nextReviewAt && Date.parse(p[w.id].nextReviewAt) <= Date.now());
        this.main().innerHTML = `<section class="collection"><div class="collection-heading"><div><span class="eyebrow">慢慢學，再見面</span><h2>${this.mode === 'saved' ? '收藏嘅屋企詞' : '待鞏固嘅詞'}</h2></div><a href="/learn/#saved">課程收藏 ↗</a></div>${list.length ? `<div class="collection-grid">${list.map(w => `<article><img src="${assetURL(w.image)}" alt="${w.word}占位圖"><h3>${reading(w.word, w.jyutping)}</h3><p class="translation">${w.meaning}</p>${playButtons(w.id)}<button data-word="${w.id}">翻卡與例句</button>${this.mode === 'review' ? `<div class="self-rating"><button data-rating="again" data-word-id="${w.id}">未識</button><button data-rating="good" data-word-id="${w.id}">識得</button></div>` : `<button data-save="${w.id}" aria-label="取消收藏${w.word}">★ 取消收藏</button>`}</article>`).join('')}</div><button class="primary" data-command="review-practice">用呢啲詞練習 →</button>` : '<div class="empty-state"><h3>暫時未有詞語</h3><p>探索屋企時收藏喜歡的詞，練習答錯的詞會自動來這裡。</p><button class="primary" data-mode="explore">返去探索 →</button></div>'}</section>`;
        this.applySettings();
    }
    async play(id, slow = false) { const item = this.maps.words.get(id) || this.maps.phrases.get(id); if (!item)
        return; const generation = ++this.audioGeneration; const ok = await this.audio.play(item.audio, slow); if (ok && generation === this.audioGeneration)
        this.record('audio_played', id); }
    async listen(slow = false) { const q = this.taskId ? this.taskQuestion() : this.question(); if (!q || !('audio' in q))
        return; const generation = ++this.audioGeneration; this.heard = false; const ok = await this.audio.play(q.audio, slow); if (generation !== this.audioGeneration || this.destroyed)
        return; this.heard = ok; this.audioFailed = !ok; if (ok)
        this.record('audio_played', q.id); this.taskId ? this.renderTask() : this.renderPractice(); }
    async click(b) {
        if (b.dataset.audio) {
            await this.play(b.dataset.audio, !!b.dataset.slow);
            return;
        }
        if (b.dataset.zone !== undefined) {
            this.setZone(Number(b.dataset.zone));
            return;
        }
        if (b.dataset.mode) {
            this.closeSheet(false);
            this.taskId = null;
            this.mode = b.dataset.mode;
            this.heard = false;
            this.render();
            return;
        }
        if (b.dataset.save) {
            try {
                const saved = this.favorites.toggle(b.dataset.save);
                this.record(saved ? 'word_saved' : 'word_unsaved', b.dataset.save);
                this.status(saved ? '已加入課程收藏。' : '已取消收藏。');
                if (this.sheet?.kind === 'word')
                    this.renderWord(this.maps.words.get(this.sheet.id));
                else
                    this.renderCollection();
            }
            catch {
                this.status('收藏未能保存，原記錄未覆蓋。');
            }
            return;
        }
        if (b.dataset.action) {
            this.doAction(b.dataset.action);
            return;
        }
        if (b.dataset.task) {
            this.startTask(b.dataset.task);
            return;
        }
        if (b.dataset.choice) {
            this.choose(b.dataset.choice);
            return;
        }
        if (b.dataset.hotspot) {
            if (this.taskId) {
                this.answerTask(b.dataset.hotspot);
                return;
            }
            if (this.mode === 'practice') {
                this.submit([b.dataset.hotspot]);
                return;
            }
            const h = this.maps.hotspots.get(b.dataset.hotspot);
            h.kind === 'npc' ? this.openNPC(h.npcId) : this.openWord(h.wordIds[0]);
            return;
        }
        if (b.dataset.word) {
            this.openWord(b.dataset.word);
            return;
        }
        if (b.dataset.practiceWord) {
            this.beginPractice([b.dataset.practiceWord]);
            return;
        }
        if (b.dataset.option) {
            this.submit([b.dataset.option]);
            return;
        }
        if (b.dataset.token || b.dataset.remove) {
            const p = this.state.practice, q = this.question();
            if (p.answers.some(a => a.questionId === q.id))
                return;
            p.selected = b.dataset.token ? [...p.selected, b.dataset.token] : p.selected.filter(id => id !== b.dataset.remove);
            this.store.save();
            this.renderPractice();
            return;
        }
        if (b.dataset.rating) {
            this.record('self_rating', b.dataset.wordId, { wordIds: [b.dataset.wordId], rating: b.dataset.rating });
            this.renderCollection();
            return;
        }
        switch (b.dataset.command) {
            case 'close':
                this.closeSheet();
                this.renderTasks();
                break;
            case 'restart-dialogue':
                if (this.sheet)
                    this.openNPC(this.sheet.id, true);
                break;
            case 'listen':
                await this.listen();
                break;
            case 'listen-slow':
                await this.listen(true);
                break;
            case 'stop-audio':
                this.stopAudio();
                this.status('已停止播放。');
                break;
            case 'cancel-task':
                this.taskId = null;
                this.render();
                break;
            case 'finish-task':
                this.finishTask();
                break;
            case 'start-practice':
                this.beginPractice();
                break;
            case 'check-sentence':
                this.submit(this.state.practice.selected);
                break;
            case 'clear-tokens':
                this.state.practice.selected = [];
                this.store.save();
                this.renderPractice();
                break;
            case 'skip-question':
                this.submit([], true);
                break;
            case 'next-question': {
                const p = this.state.practice, q = this.question();
                if (q && !p.answers.some(a => a.questionId === q.id))
                    return;
                p.index++;
                p.selected = [];
                this.heard = false;
                this.audioFailed = false;
                this.stopAudio();
                this.store.save();
                this.renderPractice();
                this.root.querySelector('#question-title')?.focus();
                break;
            }
            case 'review-practice': {
                const progress = wordProgress(this.state.events), ids = this.data.words.filter(w => this.mode === 'saved' ? this.saved(w.id) : progress[w.id]?.state === 'review' || progress[w.id]?.nextReviewAt && Date.parse(progress[w.id].nextReviewAt) <= Date.now()).map(w => w.id);
                this.beginPractice(ids);
                break;
            }
        }
    }
    destroy() { this.destroyed = true; this.resizeObserver?.disconnect(); this.stopAudio(); cancelAnimationFrame(this.scrollFrame); this.root.removeEventListener('click', this.onClick); this.root.removeEventListener('change', this.onChange); this.root.removeEventListener('error', this.onImageError, true); document.removeEventListener('visibilitychange', this.onHide); window.removeEventListener('pagehide', this.onPageHide); document.body.classList.remove('sheet-open'); }
}
