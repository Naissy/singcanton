export function validateWordNotes(value, labels) {
    const errors = [];
    try {
        const notes = value;
        for (const label of new Set(labels)) {
            const n = notes[label];
            if (!n || !n.meaning?.trim() || !n.usage?.trim() || !Array.isArray(n.examples) || n.examples.length < 3) {
                errors.push('Missing learning notes: ' + label);
                continue;
            }
            for (const e of n.examples)
                if (!e.context?.trim() || !e.translation?.trim() || !e.cantonese || !e.jyutping || e.cantonese.match(/\p{Script=Han}/gu)?.length !== e.jyutping.split(' ').length || e.jyutping.split(' ').some(s => !/^[a-z]+[1-6]$/.test(s)))
                    errors.push('Invalid family example: ' + label);
            if (new Set(n.examples.map(e => e.cantonese)).size !== n.examples.length)
                errors.push('Repeated example: ' + label);
        }
    }
    catch {
        errors.push('Malformed word notes');
    }
    return errors;
}
export function validateRoomDictionary(value) {
    try {
        const d = value;
        if (d.version !== 1 || !d.entries)
            return ['Invalid dictionary'];
        return Object.entries(d.entries).flatMap(([word, e]) => e.source && e.text && e.copyright && e.license && e.note && /^https:\/\//.test(e.url) && /^https:\/\//.test(e.licenseUrl) && ['yue', 'en'].includes(e.language) ? [] : ['Invalid dictionary credit: ' + word]);
    }
    catch {
        return ['Malformed dictionary'];
    }
}
