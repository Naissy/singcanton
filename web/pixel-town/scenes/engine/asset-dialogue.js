import { localAssetPath } from './asset-content.js';
export function validateRoomConversation(value, objectIds) {
    const errors = [];
    try {
        const c = value;
        if (c.version !== 1 || c.npc.id !== c.dialogue.npcId)
            errors.push('Invalid conversation version or NPC');
        localAssetPath(c.npc.image);
        const b = c.npc.bbox;
        if (![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.x < 0 || b.y < 0 || b.width <= 0 || b.height <= 0 || b.x + b.width > 1774 || b.y + b.height > 887)
            errors.push('NPC outside room');
        const phrases = new Map(c.phrases.map(p => [p.id, p])), nodes = new Map(c.dialogue.nodes.map(n => [n.id, n]));
        if (phrases.size !== c.phrases.length || nodes.size !== c.dialogue.nodes.length)
            errors.push('Repeated phrase/node IDs');
        for (const p of c.phrases)
            if (!p.translation?.trim() || !p.cantonese || p.cantonese.match(/\p{Script=Han}/gu)?.length !== p.jyutping.split(' ').length || p.jyutping.split(' ').some(s => !/^[a-z]+[1-6]$/.test(s)) || p.audio?.locale !== 'yue-HK' || p.audio.jyutping !== p.jyutping)
                errors.push('Invalid dialogue reading: ' + p.id);
        if (!phrases.has(c.openingPhraseId) || !nodes.has(c.dialogue.startNodeId))
            errors.push('Missing opening');
        for (const n of c.dialogue.nodes) {
            if (!phrases.has(n.phraseId) || n.end !== (n.choices.length === 0) || new Set(n.choices.map(ch => ch.id)).size !== n.choices.length)
                errors.push('Invalid node: ' + n.id);
            for (const ch of n.choices)
                if (!phrases.has(ch.phraseId) || !nodes.has(ch.nextNodeId) || ch.taskId)
                    errors.push('Invalid choice: ' + ch.id);
        }
        const root = nodes.get(c.dialogue.startNodeId);
        if (c.branches.length !== 3 || new Set(c.branches.map(b => b.id)).size !== 3 || root?.choices.length !== 3)
            errors.push('Three distinct branches required');
        for (const branch of c.branches)
            if (!objectIds.includes(branch.objectId) || !root?.choices.some(ch => ch.id === branch.id))
                errors.push('Invalid branch: ' + branch.id);
        const visited = new Set();
        function walk(id, path) { if (path.has(id)) {
            errors.push('Dialogue cycle');
            return;
        } const n = nodes.get(id); if (!n)
            return; visited.add(id); const next = new Set(path).add(id); n.choices.forEach(ch => walk(ch.nextNodeId, next)); }
        walk(c.dialogue.startNodeId, new Set());
        if (visited.size !== nodes.size)
            errors.push('Unreachable dialogue node');
    }
    catch {
        errors.push('Malformed conversation');
    }
    return errors;
}
const key = 'singcanton:living-room-conversations:v1';
export function createRoomConversation(data, storage, onStatus) {
    const nodes = new Map(data.dialogue.nodes.map(n => [n.id, n]));
    let session, branch, completed = [];
    let writable = true;
    try {
        const raw = storage.getItem(key);
        if (raw) {
            const v = JSON.parse(raw);
            if (v.version !== 1 || !Array.isArray(v.completed) || v.completed.some((id) => typeof id !== 'string' || !data.branches.some(b => b.id === id)))
                throw Error();
            completed = [...new Set(v.completed)];
        }
    }
    catch {
        writable = false;
        onStatus('聊天进度暂时无法读取，本次仍可继续聊天。');
    }
    function restart() { branch = undefined; session = { dialogueId: data.dialogue.id, nodeId: data.dialogue.startNodeId, history: [{ speaker: 'user', phraseId: data.openingPhraseId }], ended: false }; }
    restart();
    function choose(id) { if (session.ended)
        return false; const n = nodes.get(session.nodeId), ch = n.choices.find(c => c.id === id); if (!ch)
        return false; if (n.id === data.dialogue.startNodeId)
        branch = ch.id; session.history.push({ speaker: 'npc', phraseId: n.phraseId }, { speaker: 'user', phraseId: ch.phraseId }); session.nodeId = ch.nextNodeId; session.ended = nodes.get(ch.nextNodeId).end; if (session.ended && branch && !completed.includes(branch)) {
        completed.push(branch);
        if (writable)
            try {
                storage.setItem(key, JSON.stringify({ version: 1, completed }));
            }
            catch {
                onStatus('聊天已完成，进度暂时无法保存。');
            }
    } return true; }
    return { get session() { return session; }, get node() { return nodes.get(session.nodeId); }, get branch() { return branch; }, get completed() { return [...completed]; }, choose, restart };
}
