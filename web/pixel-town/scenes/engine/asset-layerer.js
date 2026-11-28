import { validateAssetManifest, localAssetPath, hitObject, pointInPolygon, polygonArea } from './asset-content.js';
import { nextTransition } from './asset-actions.js';
/** Shared Scene Engine asset adapter. All transforms use the immutable master coordinate system. */
export class LayeredScene {
    viewport;
    manifest;
    assetRoot;
    canvas = document.createElement('canvas');
    board = document.createElement('div');
    overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    hidden = new Set();
    transforms = new Map();
    ready;
    onSelect = () => { };
    onChange = () => { };
    onAction = () => { };
    onNPC = () => { };
    actionStates = new Map();
    actions = [];
    markers = document.createElement('div');
    characters = document.createElement('div');
    actionTimers = new Map();
    markerPositions = new Map();
    view = 'composite';
    showHotspots = false;
    showMasks = false;
    showMarkers = true;
    unfilled = false;
    moveMode = false;
    selectedId = null;
    scale = 1;
    initialized = false;
    images = new Map();
    pointer = null;
    resize;
    constructor(viewport, manifest, assetRoot) {
        this.viewport = viewport;
        this.manifest = manifest;
        this.assetRoot = assetRoot;
        const errors = validateAssetManifest(manifest);
        if (errors.length)
            throw Error(errors.join('; '));
        this.board.className = 'asset-board';
        this.canvas.width = manifest.canvas.width;
        this.canvas.height = manifest.canvas.height;
        this.canvas.setAttribute('aria-hidden', 'true');
        this.overlay.setAttribute('viewBox', `0 0 ${manifest.canvas.width} ${manifest.canvas.height}`);
        this.overlay.setAttribute('aria-hidden', 'true');
        this.markers.className = 'action-markers';
        this.characters.className = 'scene-characters';
        this.characters.addEventListener('click', event => { const b = event.target.closest('[data-npc]'); if (b && event.detail === 0)
            this.onNPC(b.dataset.npc); });
        this.markers.addEventListener('click', event => { const b = event.target.closest('[data-scene-object]'); if (b && event.detail === 0)
            this.selectMarker(b); });
        this.board.append(this.canvas, this.characters, this.overlay, this.markers);
        viewport.replaceChildren(this.board);
        viewport.tabIndex = 0;
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', '客廳場景；左右拖動或使用方向鍵瀏覽，點媽媽聊天，或用物件列表選取小物件');
        viewport.addEventListener('pointerdown', this.down);
        viewport.addEventListener('pointermove', this.move);
        viewport.addEventListener('pointerup', this.up);
        viewport.addEventListener('pointercancel', this.cancel);
        viewport.addEventListener('keydown', this.key);
        this.resize = new ResizeObserver(() => this.layout());
        this.resize.observe(viewport);
        const paths = new Set([manifest.master.asset, manifest.base, manifest.unfilledBase, ...manifest.objects.filter(o => o.mode === 'sprite').map(o => o.asset), ...(manifest.sceneEdit ? [manifest.sceneEdit.asset] : [])]);
        this.ready = Promise.all([...paths].map(async (path) => { const image = new Image(); image.src = assetRoot + localAssetPath(path); await image.decode(); this.images.set(path, image); })).then(() => { this.layout(); this.render(); });
    }
    layout() {
        const center = this.initialized ? (this.viewport.scrollLeft + this.viewport.clientWidth / 2) / this.scale : this.manifest.initialFocus.x;
        this.scale = this.viewport.clientHeight / this.manifest.canvas.height;
        this.board.style.width = this.manifest.canvas.width * this.scale + 'px';
        this.board.style.height = this.viewport.clientHeight + 'px';
        this.viewport.scrollLeft = center * this.scale - this.viewport.clientWidth / 2;
        this.initialized = true;
    }
    coordinate(event) { const box = this.board.getBoundingClientRect(); return { x: (event.clientX - box.left) / this.scale, y: (event.clientY - box.top) / this.scale }; }
    down = (event) => {
        if (event.button !== 0 || this.pointer)
            return;
        const p = this.coordinate(event), object = hitObject(this.manifest.objects, p.x, p.y, this.view === 'master' ? new Set() : this.hidden, this.view === 'master' ? new Map() : this.transforms);
        const marker = event.target.closest('[data-scene-object]');
        const npc = event.target.closest('[data-npc]')?.dataset.npc;
        this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: this.viewport.scrollLeft, action: marker?.dataset.sceneObject, npc, object: !npc && this.moveMode && this.view === 'composite' && object?.debugMovable ? object : undefined, transform: { ...(object ? this.transforms.get(object.id) : undefined) || { x: 0, y: 0 } }, moved: false };
        this.viewport.setPointerCapture(event.pointerId);
    };
    move = (event) => {
        const p = this.pointer;
        if (!p || p.id !== event.pointerId)
            return;
        const dx = event.clientX - p.x, dy = event.clientY - p.y;
        if (Math.hypot(dx, dy) > 7)
            p.moved = true;
        if (!p.moved)
            return;
        if (p.object) {
            const b = p.object.bbox;
            this.transforms.set(p.object.id, { x: Math.round(Math.max(-b.x, Math.min(this.manifest.canvas.width - b.x - b.width, p.transform.x + dx / this.scale))), y: Math.round(Math.max(-b.y, Math.min(this.manifest.canvas.height - b.y - b.height, p.transform.y + dy / this.scale))) });
            this.render();
        }
        else
            this.viewport.scrollLeft = p.scroll - dx;
    };
    up = (event) => {
        const p = this.pointer;
        if (!p || p.id !== event.pointerId)
            return;
        this.pointer = null;
        if (this.viewport.hasPointerCapture(event.pointerId))
            this.viewport.releasePointerCapture(event.pointerId);
        if (p.moved) {
            this.onChange();
            return;
        }
        if (p.npc) {
            this.onNPC(p.npc);
            return;
        }
        if (p.action) {
            const marker = this.markers.querySelector(`[data-scene-object="${p.action}"]`);
            if (marker)
                this.selectMarker(marker);
            return;
        }
        const xy = this.coordinate(event), object = hitObject(this.manifest.objects, xy.x, xy.y, this.view === 'master' ? new Set() : this.hidden, this.view === 'master' ? new Map() : this.transforms);
        if (object) {
            this.selectedId = object.id;
            this.renderOverlay();
            this.onSelect(object);
        }
    };
    cancel = () => { this.pointer = null; };
    key = (event) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        this.viewport.scrollLeft = event.key === 'Home' ? 0 : event.key === 'End' ? this.viewport.scrollWidth : this.viewport.scrollLeft + (event.key === 'ArrowLeft' ? -180 : 180);
    } };
    render() {
        const context = this.canvas.getContext('2d');
        context.clearRect(0, 0, this.canvas.width, this.canvas.height);
        context.imageSmoothingEnabled = false;
        const path = this.view === 'master' ? this.manifest.master.asset : this.unfilled ? this.manifest.unfilledBase : this.manifest.base;
        const base = this.images.get(path);
        if (base)
            context.drawImage(base, 0, 0);
        if (this.view === 'composite' && this.manifest.sceneEdit) {
            const e = this.manifest.sceneEdit, image = this.images.get(e.asset);
            if (image)
                context.drawImage(image, e.bbox.x, e.bbox.y);
        }
        if (this.view === 'composite')
            for (const o of [...this.manifest.objects].sort((a, b) => a.zIndex - b.zIndex))
                if (o.mode === 'sprite' && !this.hidden.has(o.id)) {
                    const image = this.images.get(o.asset), t = this.transforms.get(o.id) || { x: 0, y: 0 };
                    if (image)
                        context.drawImage(image, o.bbox.x + t.x, o.bbox.y + t.y);
                }
        if (this.view === 'composite')
            for (const a of this.actions)
                if (a.patch && this.actionStates.get(a.id) === a.changed && !a.objectIds.some(id => this.hidden.has(id))) {
                    const image = this.images.get(a.patch.asset);
                    if (image)
                        context.drawImage(image, a.patch.bbox.x, a.patch.bbox.y);
                }
        this.renderMarkers();
        this.characters.hidden = this.view === 'master' || this.showMasks || this.showHotspots || this.moveMode;
        this.characters.querySelectorAll('[data-npc]').forEach(b => b.hidden = this.hidden.has(b.dataset.npc));
        this.renderOverlay();
        this.onChange();
    }
    async loadCharacters(characters) {
        const buttons = await Promise.all(characters.map(async (npc) => { const b = document.createElement('button'), img = new Image(), name = document.createElement('span'); img.src = this.assetRoot + localAssetPath(npc.image); await img.decode(); img.alt = ''; img.draggable = false; b.className = 'npc-actor'; b.dataset.npc = npc.id; b.setAttribute('aria-label', `和${npc.name}聊天`); b.style.left = npc.bbox.x / this.canvas.width * 100 + '%'; b.style.top = npc.bbox.y / this.canvas.height * 100 + '%'; b.style.width = npc.bbox.width / this.canvas.width * 100 + '%'; b.style.height = npc.bbox.height / this.canvas.height * 100 + '%'; b.style.zIndex = String(npc.zIndex); name.className = 'npc-invitation'; name.textContent = npc.name + ' · 傾兩句'; b.append(img, name); return b; }));
        this.characters.replaceChildren(...buttons);
        this.render();
    }
    async loadActions(config) {
        await Promise.all(config.actions.map(async (a) => { if (a.patch) {
            const image = new Image();
            image.src = this.assetRoot + localAssetPath(a.patch.asset);
            await image.decode();
            this.images.set(a.patch.asset, image);
        } }));
        this.actions = config.actions;
        for (const a of this.actions)
            this.actionStates.set(a.id, a.initial);
        this.placeMarkers();
        this.render();
    }
    actionForMarker(id) { return this.actions.find(a => (a.markerObjectId || a.objectIds[0]) === id); }
    selectMarker(button) { if (button.dataset.sceneAction) {
        this.onAction(button.dataset.sceneAction);
        return;
    } const o = this.manifest.objects.find(o => o.id === button.dataset.sceneObject); if (o)
        this.onSelect(o); }
    /** Small objects claim their points first; furniture finds free space inside its polygon. */
    placeMarkers() {
        this.markerPositions.clear();
        for (const a of this.actions)
            this.markerPositions.set(a.markerObjectId || a.objectIds[0], a.point);
        for (const o of [...this.manifest.objects].sort((a, b) => polygonArea(a.hotspot.points) - polygonArea(b.hotspot.points))) {
            if (this.markerPositions.has(o.id))
                continue;
            const b = o.bbox, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
            let best = { x: cx, y: cy }, score = -Infinity;
            for (let y = b.y + 3; y < b.y + b.height; y += 7)
                for (let x = b.x + 3; x < b.x + b.width; x += 7) {
                    if (!pointInPolygon(x, y, o.hotspot.points))
                        continue;
                    const distance = Math.min(65, ...[...this.markerPositions.values()].map(p => Math.hypot(x - p.x, y - p.y)));
                    const candidate = distance - Math.hypot(x - cx, y - cy) * .12;
                    if (candidate > score) {
                        score = candidate;
                        best = { x, y };
                    }
                }
            this.markerPositions.set(o.id, best);
        }
    }
    renderMarkers() {
        this.markers.hidden = !this.showMarkers || this.view === 'master' || this.moveMode || this.showMasks || this.showHotspots;
        for (const o of this.manifest.objects) {
            const point = this.markerPositions.get(o.id);
            if (!point)
                continue;
            const a = this.actionForMarker(o.id);
            let b = this.markers.querySelector(`[data-scene-object="${o.id}"]`);
            if (!b) {
                b = document.createElement('button');
                b.className = 'scene-marker' + (a ? ' has-action' : '');
                b.dataset.sceneObject = o.id;
                if (a)
                    b.dataset.sceneAction = a.id;
                b.style.left = point.x / this.canvas.width * 100 + '%';
                b.style.top = point.y / this.canvas.height * 100 + '%';
                b.append(document.createElement('i'), document.createElement('span'));
                this.markers.append(b);
            }
            const t = a && nextTransition(a, this.actionStates.get(a.id) || a.initial), label = a ? (t?.phrase || '聞緊香薰') : o.label;
            b.querySelector('span').textContent = label;
            b.setAttribute('aria-label', a ? `${o.label}：${label}` : o.label);
            b.hidden = this.hidden.has(o.id);
            b.disabled = !!a && !t;
        }
    }
    executeAction(id) {
        const a = this.actions.find(a => a.id === id);
        if (!a?.patch)
            return;
        const t = nextTransition(a, this.actionStates.get(id) || a.initial);
        if (!t)
            return;
        this.actionStates.set(id, t.to);
        this.view = 'composite';
        a.objectIds.forEach(id => this.hidden.delete(id));
        this.render();
        clearTimeout(this.actionTimers.get(id));
        if (a.durationMs)
            this.actionTimers.set(id, window.setTimeout(() => { this.actionStates.set(id, a.initial); this.render(); }, a.durationMs));
        return t.id;
    }
    renderOverlay() {
        this.overlay.replaceChildren();
        for (const o of this.manifest.objects) {
            if (this.view === 'composite' && this.hidden.has(o.id) && !this.showMasks)
                continue;
            if (!this.showHotspots && !(this.showMasks && o.mode === 'sprite'))
                continue;
            const t = (this.view === 'composite' ? this.transforms.get(o.id) : null) || { x: 0, y: 0 }, polygon = document.createElementNS(this.overlay.namespaceURI, 'polygon');
            polygon.setAttribute('points', o.hotspot.points.map(p => `${p[0] + t.x},${p[1] + t.y}`).join(' '));
            polygon.setAttribute('class', `asset-hotspot ${o.mode === 'sprite' ? 'dynamic' : ''} ${this.showMasks && o.mode === 'sprite' ? 'mask-visible' : ''} ${o.id === this.selectedId ? 'selected' : ''}`);
            this.overlay.append(polygon);
            if (this.showHotspots) {
                const text = document.createElementNS(this.overlay.namespaceURI, 'text');
                text.setAttribute('x', String(o.bbox.x + o.bbox.width / 2 + t.x));
                text.setAttribute('y', String(o.bbox.y + o.bbox.height / 2 + t.y));
                text.textContent = String(o.number);
                this.overlay.append(text);
            }
        }
    }
    focusObject(id) { const o = this.manifest.objects.find(o => o.id === id); if (!o)
        return; const t = (this.view === 'composite' ? this.transforms.get(id) : null) || { x: 0, y: 0 }; this.viewport.scrollLeft = (o.bbox.x + o.bbox.width / 2 + t.x) * this.scale - this.viewport.clientWidth / 2; this.selectedId = id; this.renderOverlay(); }
    focusPoint(x) { this.viewport.scrollLeft = x * this.scale - this.viewport.clientWidth / 2; }
    reset() { this.actionTimers.forEach(clearTimeout); this.actionTimers.clear(); for (const a of this.actions)
        this.actionStates.set(a.id, a.initial); this.hidden.clear(); this.transforms.clear(); this.view = 'composite'; this.showMarkers = true; this.showMasks = false; this.showHotspots = false; this.unfilled = false; this.moveMode = false; this.selectedId = null; this.render(); this.viewport.scrollLeft = this.manifest.initialFocus.x * this.scale - this.viewport.clientWidth / 2; }
    destroy() { this.actionTimers.forEach(clearTimeout); this.resize.disconnect(); this.viewport.removeEventListener('pointerdown', this.down); this.viewport.removeEventListener('pointermove', this.move); this.viewport.removeEventListener('pointerup', this.up); this.viewport.removeEventListener('pointercancel', this.cancel); this.viewport.removeEventListener('keydown', this.key); }
}
