import { deriveProgress, gradeSequence, shuffle } from '../../words/core.mjs';
export const defaultState = () => ({ version: 1, events: [], lastZoneId: '', objectStates: {}, dialogue: null, practice: null, settings: { readings: true, translations: true, actionAudio: true, hotspots: false }, updatedAt: 0 });
export function unionEvents(...groups) { return [...new Map(groups.flat().map(e => [e.id, e])).values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id)); }
export function completedTasks(data, events) { return new Set(data.tasks.filter(t => events.some(e => e.type === t.trigger && e.targetId === t.targetId || t.trigger === 'hotspot_answer_correct' && e.type === 'answer_submitted' && e.correct && !e.unavailable && e.targetId === t.targetId)).map(t => t.id)); }
export function wordProgress(events) {
    const progress = deriveProgress(events.filter(e => ['word_seen', 'answer_submitted', 'self_rating'].includes(e.type)).map(e => ({ eventId: e.id, createdAt: e.timestamp, timeZone: e.timeZone, sessionId: e.attemptId?.split(':')[0] || e.id, exerciseId: e.questionId, type: e.type === 'word_seen' ? 'flip' : e.type === 'self_rating' ? 'self_rating' : 'answer', senseIds: e.wordIds || [e.targetId], exerciseType: e.exerciseType, result: e.type === 'answer_submitted' ? (e.unavailable ? 'unavailable' : e.correct ? 'correct' : 'incorrect') : undefined, assisted: e.assisted, rating: e.rating, firstAttempt: true })));
    for (const e of events)
        if (e.type === 'word_seen' && progress[e.targetId] && !progress[e.targetId].nextReviewAt)
            progress[e.targetId].nextReviewAt = new Date(Date.parse(e.timestamp) + 86400000).toISOString();
    return progress;
}
export function grade(q, selected) {
    if (q.type === 'sentence') {
        if (new Set(selected).size !== selected.length || selected.some(id => !q.tokens.some(t => t.id === id)))
            return false;
        return gradeSequence(selected.map(id => q.tokens.find(t => t.id === id).text), q.acceptedTexts);
    }
    if (q.type === 'listen-hotspot')
        return selected.length === 1 && q.correctHotspotIds.includes(selected[0]);
    return selected.length === 1 && selected[0] === q.correctId;
}
export function newPractice(questions, limit = 8) { const randomized = shuffle(questions), firsts = [...new Set(randomized.map(q => q.type))].map(type => randomized.find(q => q.type === type)); const picked = shuffle([...firsts, ...randomized.filter(q => !firsts.includes(q))].slice(0, limit)); return { id: crypto.randomUUID(), questionIds: picked.map(q => q.id), index: 0, answers: [], orders: Object.fromEntries(picked.map(q => [q.id, q.type === 'sentence' ? shuffle(q.tokens.map(t => t.id)) : q.type === 'listen-hotspot' ? [] : shuffle(q.options.map(o => o.id))])), selected: [], hinted: [], startedAt: new Date().toISOString() }; }
export function createProgress(storage, data, onError) {
    const key = 'singcanton:scene-learning:v1:' + data.scene.id;
    let state = defaultState(), writable = true;
    function parse(raw) {
        if (!raw)
            return null;
        const value = JSON.parse(raw);
        if (value?.version !== 1 || !Array.isArray(value.events) || !value.events.every(e => e && typeof e.id === 'string' && typeof e.targetId === 'string' && typeof e.type === 'string' && Number.isFinite(Date.parse(e.timestamp))) || !value.settings || !value.objectStates)
            throw Error();
        if (value.dialogue && (!Array.isArray(value.dialogue.history) || !value.dialogue.history.every(row => data.phrases.some(p => p.id === row.phraseId)) || !data.dialogues.some(d => d.id === value.dialogue?.dialogueId && d.nodes.some(n => n.id === value.dialogue?.nodeId))))
            value.dialogue = null;
        if (value.practice && (!Array.isArray(value.practice.questionIds) || !value.practice.questionIds.every(id => data.questions.some(q => q.id === id)) || !Array.isArray(value.practice.answers) || !Array.isArray(value.practice.selected) || !Array.isArray(value.practice.hinted) || !value.practice.orders || value.practice.questionIds.some(id => { const q = data.questions.find(q => q.id === id); const order = value.practice.orders[id]; const expected = q.type === 'sentence' ? q.tokens.map(t => t.id) : q.type === 'listen-hotspot' ? [] : q.options.map(o => o.id); return !Array.isArray(order) || order.length !== expected.length || new Set(order).size !== order.length || order.some(id => !expected.includes(id)); }) || !Number.isSafeInteger(value.practice.index) || value.practice.index < 0 || value.practice.index > value.practice.questionIds.length))
            value.practice = null;
        return { ...defaultState(), ...value, settings: { ...defaultState().settings, ...value.settings } };
    }
    try {
        state = parse(storage.getItem(key)) || state;
    }
    catch {
        writable = false;
        onError('本機進度無法讀取，本次暫存在記憶體；原記錄未覆蓋。');
    }
    function save() { state.updatedAt = Date.now(); if (!writable)
        return false; try {
        const other = parse(storage.getItem(key));
        if (other)
            state.events = unionEvents(other.events, state.events);
        storage.setItem(key, JSON.stringify(state));
        return true;
    }
    catch {
        writable = false;
        onError('未能保存本機進度；請保持本頁開啟，檢查瀏覽器儲存設定。');
        return false;
    } }
    function add(event) { if (state.events.some(e => e.id === event.id || event.type === 'answer_submitted' && e.type === event.type && e.attemptId === event.attemptId))
        return false; state.events = unionEvents(state.events, [event]); save(); return true; }
    return { key, get state() { return state; }, get writable() { return writable; }, save, add, refresh() { try {
            const other = parse(storage.getItem(key));
            if (other)
                state.events = unionEvents(state.events, other.events);
        }
        catch {
            onError('另一頁的進度未能讀取。');
        } } };
}
