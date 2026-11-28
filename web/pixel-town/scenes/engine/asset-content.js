export function localAssetPath(path) {
    if (!/^[a-zA-Z0-9_./-]+$/.test(path) || path.startsWith('/') || path.split('/').includes('..'))
        throw Error('Unsafe asset path');
    return path;
}
export function validateAssetManifest(value) {
    const errors = [];
    try {
        const d = value;
        if (d.schemaVersion !== 1 || d.coordinateSystem !== 'source-pixels-top-left' || !Number.isInteger(d.canvas.width) || !Number.isInteger(d.canvas.height) || d.canvas.width <= 0 || d.canvas.height <= 0 || !Array.isArray(d.objects))
            return ['Invalid manifest schema'];
        [d.base, d.unfilledBase, d.removalMask, d.master.asset].forEach(localAssetPath);
        if (d.sceneEdit) {
            const e = d.sceneEdit, b = e.bbox;
            localAssetPath(e.asset);
            localAssetPath(e.mask);
            if (e.sourceSha256 !== d.master.sha256 || b.x < 0 || b.y < 0 || b.width <= 0 || b.height <= 0 || b.x + b.width > d.canvas.width || b.y + b.height > d.canvas.height || e.removedObjectIds.some(id => d.objects.some(o => o.id === id)))
                errors.push('Invalid scene edit');
        }
        const ids = new Set();
        for (const o of d.objects) {
            if (!/^[a-z][a-z0-9_]*$/.test(o.id) || ids.has(o.id))
                errors.push('Duplicate/invalid object ID: ' + o.id);
            ids.add(o.id);
            const b = o.bbox;
            if (![b.x, b.y, b.width, b.height].every(Number.isInteger) || b.width <= 0 || b.height <= 0 || b.x < 0 || b.y < 0 || b.x + b.width > d.canvas.width || b.y + b.height > d.canvas.height)
                errors.push('Invalid bbox: ' + o.id);
            if (!['sprite', 'hotspot-only'].includes(o.mode) || !['verified', 'reconstructed', 'needs-review'].includes(o.quality) || !Number.isFinite(o.zIndex))
                errors.push('Invalid object mode/quality: ' + o.id);
            if (o.hotspot.type !== 'polygon' || o.hotspot.points.length < 3 || o.hotspot.points.some(p => p.length !== 2 || !p.every(Number.isFinite) || p[0] < 0 || p[1] < 0 || p[0] > d.canvas.width || p[1] > d.canvas.height))
                errors.push('Invalid hotspot: ' + o.id);
            if (o.mode === 'sprite') {
                if (!o.asset || !o.mask || !o.anchor)
                    errors.push('Missing sprite metadata: ' + o.id);
                else {
                    localAssetPath(o.asset);
                    localAssetPath(o.mask);
                    if (o.anchor.x < 0 || o.anchor.y < 0 || o.anchor.x >= b.width || o.anchor.y >= b.height)
                        errors.push('Invalid anchor: ' + o.id);
                }
                for (const p of Object.values(o.states || {}))
                    localAssetPath(p);
            }
        }
        for (const id of d.futureOcclusion.foregroundObjectIds)
            if (!ids.has(id))
                errors.push('Unknown foreground reference: ' + id);
    }
    catch {
        errors.push('Malformed asset manifest');
    }
    return errors;
}
export function pointInPolygon(x, y, points) {
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
            hit = !hit;
    }
    return hit;
}
export function polygonArea(points) {
    return Math.abs(points.reduce((sum, p, i) => { const next = points[(i + 1) % points.length]; return sum + p[0] * next[1] - next[0] * p[1]; }, 0) / 2);
}
export function hitObject(objects, x, y, hidden, transforms) {
    return objects.filter(o => !hidden.has(o.id) && pointInPolygon(x - (transforms.get(o.id)?.x || 0), y - (transforms.get(o.id)?.y || 0), o.hotspot.points))
        .sort((a, b) => polygonArea(a.hotspot.points) - polygonArea(b.hotspot.points) || b.zIndex - a.zIndex)[0];
}
