import { localAssetPath } from './asset-content.js';
export function validateSceneActions(value, objectIds, masterHash) {
    const errors = [];
    try {
        const data = value;
        if (data.version !== 1 || data.masterSha256 !== masterHash || !Array.isArray(data.actions))
            return ['Action configuration/master mismatch'];
        const ids = new Set();
        for (const a of data.actions) {
            if (!/^[a-z][a-z0-9-]*$/.test(a.id) || ids.has(a.id))
                errors.push('Duplicate/invalid action ' + a.id);
            ids.add(a.id);
            if (!a.objectIds.length || a.objectIds.some(id => !objectIds.includes(id)))
                errors.push('Missing action object ' + a.id);
            if (a.markerObjectId && !a.objectIds.includes(a.markerObjectId))
                errors.push('Invalid marker object ' + a.id);
            if (![a.point.x, a.point.y].every(Number.isFinite) || a.point.x < 0 || a.point.x > 1774 || a.point.y < 0 || a.point.y > 887)
                errors.push('Invalid marker ' + a.id);
            for (const t of a.transitions) {
                if (ids.has(t.id))
                    errors.push('Duplicate transition ' + t.id);
                ids.add(t.id);
                if (!t.phrase || t.phrase.match(/\p{Script=Han}/gu)?.length !== t.jyutping.split(' ').length || t.jyutping.split(' ').some(s => !/^[a-z]+[1-6]$/.test(s)))
                    errors.push('Invalid action reading ' + t.id);
            }
            if (a.patch) {
                localAssetPath(a.patch.asset);
                localAssetPath(a.patch.mask);
                const b = a.patch.bbox;
                if (b.x < 0 || b.y < 0 || b.width <= 0 || b.height <= 0 || b.x + b.width > 1774 || b.y + b.height > 887)
                    errors.push('Invalid action patch ' + a.id);
            }
        }
    }
    catch {
        errors.push('Malformed action data');
    }
    return errors;
}
export function nextTransition(action, state) { return action.transitions.find(t => t.from === state); }
export function createActionProgress(storage, onError) {
    const key = 'singcanton:living-room-actions:v1';
    let completed = [];
    let writable = true;
    try {
        const raw = storage.getItem(key);
        if (raw) {
            const data = JSON.parse(raw);
            if (data.version !== 1 || !Array.isArray(data.completed) || !data.completed.every((id) => typeof id === 'string'))
                throw Error();
            completed = [...new Set(data.completed)];
        }
    }
    catch {
        writable = false;
        onError('学习记录暂存在本页，原记录未覆盖。');
    }
    return { get completed() { return [...completed]; }, record(id) { if (completed.includes(id))
            return false; completed.push(id); if (writable)
            try {
                storage.setItem(key, JSON.stringify({ version: 1, completed }));
            }
            catch {
                writable = false;
                onError('本次学习记录未能保存。');
            } return true; } };
}
