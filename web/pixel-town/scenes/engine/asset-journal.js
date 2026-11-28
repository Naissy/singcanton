export function createRoomJournal(storage, onError) {
    const key = 'singcanton:living-room-journal:v1';
    let data = { version: 1, discovered: [], saved: [] }, writable = true;
    try {
        const raw = storage.getItem(key);
        if (raw) {
            const value = JSON.parse(raw);
            if (value.version !== 1 || ![value.discovered, value.saved].every(a => Array.isArray(a) && a.every(v => typeof v === 'string')))
                throw Error('Invalid journal');
            data = { version: 1, discovered: [...new Set(value.discovered)], saved: [...new Set(value.saved)] };
        }
    }
    catch {
        writable = false;
        onError('手账暂存在本页，原记录未覆盖。');
    }
    const save = () => { if (writable)
        try {
            storage.setItem(key, JSON.stringify(data));
        }
        catch {
            writable = false;
            onError('手账暂时未能保存，请检查浏览器储存空间。');
        } };
    return { get discovered() { return [...data.discovered]; }, get saved() { return [...data.saved]; }, discover(word) { if (data.discovered.includes(word))
            return false; data.discovered.push(word); save(); return true; }, toggle(word) { const index = data.saved.indexOf(word); if (index < 0) {
            data.saved.push(word);
            if (!data.discovered.includes(word))
                data.discovered.push(word);
        }
        else
            data.saved.splice(index, 1); save(); return index < 0; } };
}
