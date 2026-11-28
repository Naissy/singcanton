const pathPattern = /^(?:assets|data)\/[a-zA-Z0-9/_.-]+$/;
export function assetURL(path) { if (!pathPattern.test(path) || path.includes('..'))
    throw Error('Invalid scene asset path'); return '/pixel-town/scenes/' + path; }
export function indexes(data) { const map = (items) => new Map(items.map(item => [item.id, item])); return { words: map(data.words), phrases: map(data.phrases), hotspots: map(data.hotspots), zones: map(data.zones), npcs: map(data.npcs), dialogues: map(data.dialogues), tasks: map(data.tasks), questions: map(data.questions) }; }
export function validateContent(input, { release = false } = {}) {
    const errors = [];
    const fail = (message) => errors.push(message);
    if (!input || typeof input !== 'object')
        return ['Content must be an object'];
    const d = input;
    const tables = ['zones', 'hotspots', 'words', 'phrases', 'npcs', 'dialogues', 'tasks', 'questions'];
    if (!d.scene || d.scene.schemaVersion !== 1 || !tables.every(t => Array.isArray(d[t])))
        return ['Invalid scene schema'];
    for (const table of tables) {
        const seen = new Set();
        for (const item of d[table]) {
            if (!item || typeof item.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(item.id) || seen.has(item.id)) {
                fail('Invalid or duplicate ID in ' + table);
                continue;
            }
            seen.add(item.id);
        }
    }
    if (errors.length)
        return errors;
    const m = indexes(d);
    const refs = (ids, map, where) => { if (!Array.isArray(ids) || ids.some(id => !map.has(id)))
        fail('Missing reference: ' + where); };
    const asset = (path) => { try {
        assetURL(path);
    }
    catch {
        fail('Unsafe asset: ' + path);
    } };
    refs(d.scene.zoneIds, m.zones, 'scene zones');
    refs(d.scene.quizIds, m.questions, 'scene questions');
    refs(d.scene.phraseIds, m.phrases, 'scene phrases');
    asset(d.scene.cover);
    for (const z of d.zones) {
        asset(z.background);
        if (!z.artboard || z.artboard.width <= 0 || z.artboard.height <= 0)
            fail('Invalid artboard: ' + z.id);
        refs(z.hotspotIds, m.hotspots, z.id);
        refs(z.taskIds, m.tasks, z.id);
        for (const id of z.hotspotIds || [])
            if (m.hotspots.get(id)?.zoneId !== z.id)
                fail('Zone ownership: ' + id);
    }
    for (const h of d.hotspots) {
        const r = h.rect;
        if (!r || ![r.x, r.y, r.w, r.h].every(Number.isFinite) || r.x < 0 || r.y < 0 || r.w <= 0 || r.h <= 0 || r.x + r.w > 1 || r.y + r.h > 1)
            fail('Invalid rectangle: ' + h.id);
        asset(h.sprite);
        if (!m.zones.has(h.zoneId))
            fail('Unknown zone: ' + h.id);
        if (h.kind === 'object') {
            refs(h.wordIds, m.words, h.id);
            refs(h.phraseIds, m.phrases, h.id);
        }
        else if (h.kind !== 'npc' || !m.npcs.has(h.npcId || ''))
            fail('Unknown NPC: ' + h.id);
        if (h.states) {
            const ids = new Set(h.states.map(s => s.id));
            if (ids.size !== h.states.length || !ids.has(h.defaultState || ''))
                fail('Invalid states: ' + h.id);
            h.states.forEach(s => asset(s.image));
            for (const a of h.actions || [])
                if (!ids.has(a.from) || !ids.has(a.to) || !m.phrases.has(a.phraseId))
                    fail('Invalid action: ' + h.id);
        }
    }
    for (const w of d.words) {
        asset(w.image);
        refs(w.exampleIds, m.phrases, w.id);
        if (w.exampleIds.length < 2)
            fail('Two examples required: ' + w.id);
    }
    for (const item of [...d.words, ...d.phrases]) {
        const text = 'word' in item ? item.word : item.cantonese;
        if (!item.jyutping || item.jyutping.split(' ').some(s => !(/^[a-z]+[1-6]$/.test(s))))
            fail('Invalid Jyutping: ' + item.id);
        if ([...text].filter(c => /\p{Script=Han}/u.test(c)).length !== item.jyutping.split(' ').length)
            fail('Reading alignment: ' + item.id);
        if (!['draft', 'approved'].includes(item.reviewStatus) || (release && item.reviewStatus !== 'approved'))
            fail('Review required: ' + item.id);
        if (!item.audio || item.audio.locale !== 'yue-HK' || item.audio.jyutping !== item.jyutping)
            fail('Invalid audio: ' + item.id);
        if (item.audio.url)
            asset(item.audio.url);
    }
    for (const p of d.phrases)
        refs(p.wordIds, m.words, p.id);
    for (const npc of d.npcs) {
        asset(npc.portrait);
        if (!m.dialogues.has(npc.dialogueId))
            fail('Missing dialogue: ' + npc.id);
    }
    for (const dialogue of d.dialogues) {
        if (!Array.isArray(dialogue.nodes)) {
            fail('Invalid nodes');
            continue;
        }
        const nodes = new Map(dialogue.nodes.map(n => [n.id, n]));
        if (nodes.size !== dialogue.nodes.length || !nodes.has(dialogue.startNodeId))
            fail('Invalid dialogue start: ' + dialogue.id);
        const reach = new Set();
        const visit = (id) => { if (reach.has(id))
            return; reach.add(id); const n = nodes.get(id); if (!n)
            return; for (const c of n.choices || [])
            visit(c.nextNodeId); };
        visit(dialogue.startNodeId);
        const exits = new Set(dialogue.nodes.filter(n => n.end).map(n => n.id));
        let changed = true;
        while (changed) {
            changed = false;
            for (const n of dialogue.nodes)
                if (!exits.has(n.id) && n.choices?.some(c => exits.has(c.nextNodeId))) {
                    exits.add(n.id);
                    changed = true;
                }
        }
        for (const n of dialogue.nodes) {
            if (!reach.has(n.id) || !exits.has(n.id))
                fail('Unreachable or non-exiting dialogue node: ' + n.id);
            if (!m.phrases.has(n.phraseId) || !Array.isArray(n.choices) || (!n.end && !n.choices.length))
                fail('Invalid node: ' + n.id);
            const choiceIds = new Set();
            for (const c of n.choices || []) {
                if (choiceIds.has(c.id) || !m.phrases.has(c.phraseId) || !nodes.has(c.nextNodeId) || (c.taskId && !m.tasks.has(c.taskId)))
                    fail('Invalid dialogue choice: ' + c.id);
                choiceIds.add(c.id);
            }
        }
    }
    for (const task of d.tasks) {
        if (!m.zones.has(task.zoneId))
            fail('Task zone: ' + task.id);
        if (task.trigger === 'dialogue_completed' && !m.dialogues.has(task.targetId) || task.trigger === 'hotspot_answer_correct' && !m.hotspots.has(task.targetId) || task.trigger === 'action_completed' && !d.hotspots.some(h => h.actions?.some(a => a.id === task.targetId)))
            fail('Task target: ' + task.id);
        if (task.questionId && !m.questions.has(task.questionId))
            fail('Task question: ' + task.id);
    }
    for (const q of d.questions) {
        refs(q.wordIds, m.words, q.id);
        if (q.phraseId && !m.phrases.has(q.phraseId))
            fail('Question phrase: ' + q.id);
        if (q.type === 'sentence') {
            const ids = new Set(q.tokens.map(t => t.id));
            if (ids.size !== q.tokens.length || !q.acceptedTexts.length)
                fail('Invalid sentence pool: ' + q.id);
            for (const answer of q.acceptedTexts) {
                const pool = q.tokens.map(t => t.text);
                for (const token of answer) {
                    const i = pool.indexOf(token);
                    if (i < 0) {
                        fail('Impossible sentence: ' + q.id);
                        break;
                    }
                    pool.splice(i, 1);
                }
            }
        }
        else if (q.type === 'listen-hotspot') {
            refs(q.correctHotspotIds, m.hotspots, q.id);
            if (!m.zones.has(q.zoneId) || q.correctHotspotIds.some(id => m.hotspots.get(id)?.zoneId !== q.zoneId))
                fail('Listening zone: ' + q.id);
        }
        else if (['choice', 'fill', 'listen-choice'].includes(q.type)) {
            if (!q.options?.length || new Set(q.options.map(o => o.id)).size !== q.options.length || q.options.filter(o => o.id === q.correctId).length !== 1)
                fail('Question options: ' + q.id);
            if (q.image)
                asset(q.image);
        }
        else
            fail('Unknown question type');
        if (q.type === 'listen-choice' || q.type === 'listen-hotspot')
            if (!q.audio || q.audio.locale !== 'yue-HK')
                fail('Missing listening audio: ' + q.id);
    }
    if (release && (!d.scene.published || d.scene.placeholder))
        fail('Publish requires approved content and final artwork');
    return errors;
}
export async function loadContent(path) { const response = await fetch(assetURL(path)); if (!response.ok)
    throw Error('暫時讀唔到場景，請重試。'); const raw = await response.json(); let errors; try {
    errors = validateContent(raw);
}
catch {
    throw Error('場景資料格式有誤。');
} if (errors.length)
    throw Error('場景資料未通過檢查：' + errors.slice(0, 3).join('；')); return raw; }
