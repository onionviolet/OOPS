// The box map. The Atlas canvas draws and routes it; this file adds the minutes on
// each walk, the way from you to a chosen box, native scrolling and arrow keys.
import {boxCanvas, element as el} from '/canvas.mjs';
import {villageDiagram} from '/village-layout.mjs';
import {minutesText, foldedFights} from '/home-life.mjs';

const MARKS = {
    people: {key: 'people', icon: 'group', label: 'People'}, trader: {key: 'trader', icon: 'storefront', label: 'Shop'},
    work: {key: 'work', icon: 'work', label: 'Work'}, rest: {key: 'rest', icon: 'bed', label: 'Bed'},
};
const asWork = new Set(['jobs', 'woodcutting', 'mining', 'herbalism', 'fishing', 'craft', 'training']);
const marksOf = place => [...new Set([...(place.people.some(p => !p.trader) ? ['people'] : []),
    ...place.marks.map(key => asWork.has(key) ? 'work' : key)])].filter(key => MARKS[key]).map(key => MARKS[key]);
// Newer places the shared layout has no spot for yet, set beside what they join.
const SPOTS = {'Temple district': [13, 2], Temple: [14, 2], "Artisans' quarter": [13, 3], Gallows: [13, 4], 'Dungeon entrance': [13, 5], 'Miasma meadow': [10, 6]};
export const legendMarks = Object.values(MARKS);

const SVG = 'http://www.w3.org/2000/svg';
const bends = path => path.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map(pair => pair.split(' ').map(Number));

// Wider and a little taller than the shared grid: room for minutes and marks.
const WIDE = 1.3, TALL = 1.1;
// A slanted walk becomes one with square corners, round the boxes where it can.
function squared(path, a, b, nodes) {
    const points = bends(path);
    if (points.every(([x, y], i) => !i || Math.abs(x - points[i - 1][0]) < 1 || Math.abs(y - points[i - 1][1]) < 1)) return;
    const across = Math.abs(a.x - b.x) > (a.w + b.w) / 2, right = b.x > a.x ? 1 : -1, down = b.y > a.y ? 1 : -1, ways = [];
    const side = (n, s) => [n.x + s * (n.w / 2 + 3), n.y], edge = (n, s) => [n.x, n.y + s * (n.h / 2 + 3)];
    for (const t of [.5, .3, .7, .15, .85]) {
        if (across) { const [p, q] = [side(a, right), side(b, -right)], x = p[0] + (q[0] - p[0]) * t; ways.push([p, [x, p[1]], [x, q[1]], q]); }
        const [p, q] = [edge(a, down), edge(b, -down)], y = p[1] + (q[1] - p[1]) * t;
        if ((q[1] - p[1]) * down > 6) ways.push([p, [p[0], y], [q[0], y], q]);
    }
    if (across && Math.abs(a.y - b.y) > b.h) ways.push([side(a, right), [b.x, a.y], edge(b, -down)], [edge(a, down), [a.x, b.y], side(b, -right)]);
    const crosses = way => nodes.filter(n => n !== a && n !== b && way.some(([x, y], i) => i && Math.max(x, way[i - 1][0]) > n.x - n.w / 2 - 3 && Math.min(x, way[i - 1][0]) < n.x + n.w / 2 + 3
        && Math.max(y, way[i - 1][1]) > n.y - n.h / 2 - 3 && Math.min(y, way[i - 1][1]) < n.y + n.h / 2 + 3)).length;
    const best = ways.map(way => ({way, cost: crosses(way) * 1000 + way.length * 12 + way.reduce((sum, [x, y], i) => sum + (i ? Math.abs(x - way[i - 1][0]) + Math.abs(y - way[i - 1][1]) : 0), 0)})).sort((p, q) => p.cost - q.cost)[0];
    if (best) path.setAttribute('d', best.way.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' '));
}

export function drawMap(host, {places: all, start, here: at, away, open, lit, choose}) {
    host.replaceChildren();
    const folded = foldedFights(all), places = all.filter(p => !folded.has(p.id)), boxOf = id => folded.get(id) || id, here = at && boxOf(at);
    const shown = villageDiagram(places.map(p => ({...p, label: p.name, marks: [{key: 'trader'}], activities: [], people: [], current: !away && p.id === (here || start)})));
    const lowest = Math.max(...shown.nodes.filter(n => !SPOTS[n.id]).map(n => n.y));
    const nodes = shown.nodes.map(node => ({...node, ...(SPOTS[node.id] && (node.y >= lowest) ? {x: SPOTS[node.id][0] * 120, y: SPOTS[node.id][1] * 62} : {}), danger: node.danger && {...node.danger, challenge: false}, marks: marksOf(places.find(p => p.id === node.id)), group: node.id === here || !away && !here && node.id === start ? 'here' : ''}))
        .map(node => ({...node, x: node.x * WIDE, y: node.y * TALL, w: 116, h: 41}));
    const edges = shown.edges.map((edge, n) => ({...edge, kind: 'w' + n, corridor: edge.corridor && edge.corridor * TALL}));
    let ready = false;
    const board = boxCanvas({parent: host, title: 'Village region', nodes, edges, marks: [], kind: 'village', initial: here || start,
        select: id => { if (ready) choose(id); }});
    const frame = host.querySelector('.box-canvas'), view = frame.querySelector('.canvas-viewport'), svg = view.querySelector('svg');
    for (const part of ['.canvas-inspector', '.canvas-toolbar', '.canvas-legend']) frame.querySelector(part).remove();
    const scroller = el('div', null, 'map-scroll');
    scroller.setAttribute('role', 'group');
    scroller.setAttribute('aria-label', 'Map of the Village region. Arrow keys move between boxes, Enter opens one.');
    view.replaceWith(scroller);
    scroller.append(view);
    view.removeAttribute('tabindex');
    view.removeAttribute('aria-label');
    const boxes = new Map([...view.querySelectorAll('.canvas-box')].map(box => [box.dataset.id, box]));
    const nodeOf = new Map(nodes.map(node => [node.id, node]));
    const [left, top, width, height] = svg.getAttribute('viewBox').split(' ').map(Number);

    for (const [id, box] of boxes) {
        box.removeAttribute('aria-pressed');
        box.classList.toggle('is-lit', lit.has(id));
        box.classList.toggle('is-shut', !open.has(id));
        box.tabIndex = -1;
        const place = places.find(p => p.id === id), name = box.querySelector('.canvas-label');
        name.textContent = name.textContent.replaceAll('’', "'"); // the pixel face has no curly mark
        box.classList.toggle('mid-label', place.name.length > 17);
        box.classList.toggle('longer-label', place.name.length > 30);
        box.setAttribute('aria-label', [place.name, id === here ? 'you are here' : !away && !here && id === start ? 'a new life starts here' : open.has(id) ? 'open' : 'not open yet',
            lit.has(id) ? 'a choice from a book is played here' : '', place.danger ? 'fighting' : '', ...marksOf(place).map(m => m.label.toLowerCase())].filter(Boolean).join(', '));
    }
    const home = boxes.get(here || start), tag = home.querySelector('.canvas-current');
    home.tabIndex = 0;
    if (tag) tag.textContent = here ? 'You are here' : 'A new life starts here';

    // Minutes sit on the walk itself, clear of boxes and of each other.
    const taken = nodes.map(n => [n.x - n.w / 2 - 2, n.y - n.h / 2 - 15, n.x + n.w / 2 + 2, n.y + n.h / 2 + 2]);
    const hub = nodes.reduce((a, b) => edges.filter(e => e.from === b.id || e.to === b.id).length > edges.filter(e => e.from === a.id || e.to === a.id).length ? b : a, nodes[0]);
    const paths = new Map();
    const labels = document.createElementNS(SVG, 'g');
    labels.setAttribute('class', 'walk-minutes');
    for (const edge of edges) {
        const path = svg.querySelector('.edge-' + edge.kind);
        squared(path, nodeOf.get(edge.from), nodeOf.get(edge.to), nodes);
        const points = bends(path);
        paths.set([edge.from, edge.to].sort().join('|'), path);
        path.classList.toggle('is-shut', !open.has(edge.from) || !open.has(edge.to));
        const minutes = places.find(p => p.id === edge.from).routes.find(r => r.id === edge.to)?.minutes;
        if (!minutes) continue;
        const text = minutesText(minutes), w = text.length * 6.1 + 6, spots = [];
        for (let i = 1; i < points.length; i++) {
            const [ax, ay] = points[i - 1], [bx, by] = points[i], length = Math.hypot(bx - ax, by - ay);
            for (let t = 8; t < length - 6; t += 6) spots.push([ax + (bx - ax) * t / length, ay + (by - ay) * t / length]);
        }
        // Many walks leave the Village, so their minutes stand by the far end.
        const far = edge.from === hub.id ? points.at(-1) : edge.to === hub.id ? points[0] : null;
        const mid = spots[Math.floor(spots.length / 2)];
        // A walk with a leg of its own carries its minutes there, where no other walk runs beside it.
        const leg = points.length === 4 && !edge.corridor && Math.hypot(points[2][0] - points[1][0], points[2][1] - points[1][1]) > 34 && [(points[1][0] + points[2][0]) / 2, (points[1][1] + points[2][1]) / 2];
        const [gx, gy] = leg || far || mid || points[0];
        spots.sort((a, b) => Math.hypot(a[0] - gx, a[1] - gy) - Math.hypot(b[0] - gx, b[1] - gy));
        const spot = spots.find(([x, y]) => taken.every(([l, t, r, b]) => x + w / 2 < l || x - w / 2 > r || y + 7 < t || y - 7 > b));
        if (!spot || Math.hypot(spot[0] - gx, spot[1] - gy) > 90) continue;
        taken.push([spot[0] - w / 2, spot[1] - 7, spot[0] + w / 2, spot[1] + 7]);
        const back = document.createElementNS(SVG, 'rect'), label = document.createElementNS(SVG, 'text');
        for (const [name, value] of Object.entries({x: spot[0] - w / 2, y: spot[1] - 6.5, width: w, height: 13})) back.setAttribute(name, value);
        label.setAttribute('x', spot[0]);
        label.setAttribute('y', spot[1] + 3.6);
        label.textContent = text;
        labels.append(back, label);
    }
    svg.append(labels);

    const least = () => Math.min(scroller.clientWidth / width, scroller.clientHeight / height);
    let scale = 0, last = here || start;
    function size(next) {
        const cx = (scroller.scrollLeft + scroller.clientWidth / 2) / (scale || 1), cy = (scroller.scrollTop + scroller.clientHeight / 2) / (scale || 1);
        scale = Math.max(Math.min(1.24, next), Math.min(1.24, least()));
        view.style.width = Math.floor(width * scale) + 'px';
        view.style.height = Math.floor(height * scale) + 'px';
        scroller.scrollLeft = cx * scale - scroller.clientWidth / 2;
        scroller.scrollTop = cy * scale - scroller.clientHeight / 2;
    }
    function show(id, smooth = true) {
        last = id;
        const node = nodeOf.get(id);
        scroller.scrollTo({left: (node.x - left) * scale - scroller.clientWidth / 2, top: (node.y - top) * scale - scroller.clientHeight / 2,
            behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'});
    }
    // Readable first: the whole height when it fits, never smaller than its words allow.
    // The strip kept free at the bottom is where the zoom buttons stand.
    size(Math.max(.92, (scroller.clientHeight - 46) / height));
    show(here || start, false);

    // The canvas has its own drag and wheel. Scrolling does both jobs here, and touch too.
    for (const type of ['wheel', 'keydown', 'pointerdown', 'focusin']) scroller.addEventListener(type, event => {
        if (type === 'keydown') moveBy(event);
        if (type === 'pointerdown') drag(event);
        event.stopPropagation();
    }, {capture: true, passive: type === 'wheel'});
    function drag(event) {
        if (event.pointerType !== 'mouse' || event.button || event.target.closest('button')) return;
        const from = [event.clientX + scroller.scrollLeft, event.clientY + scroller.scrollTop];
        const move = e => { scroller.scrollLeft = from[0] - e.clientX; scroller.scrollTop = from[1] - e.clientY; };
        scroller.setPointerCapture(event.pointerId);
        scroller.classList.add('is-dragging');
        scroller.addEventListener('pointermove', move);
        scroller.addEventListener('lostpointercapture', () => { scroller.removeEventListener('pointermove', move); scroller.classList.remove('is-dragging'); }, {once: true});
    }
    const steps = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    function moveBy(event) {
        const step = steps[event.key], from = nodeOf.get(event.target.dataset?.id);
        if (!step || !from) return;
        event.preventDefault();
        const next = nodes.map(node => {
            const dx = node.x - from.x, dy = node.y - from.y, along = dx * step[0] + dy * step[1], across = Math.abs(dx * step[1]) + Math.abs(dy * step[0]);
            return {node, along, cost: along + across * 2.2};
        }).filter(o => o.along > 8).sort((a, b) => a.cost - b.cost)[0]?.node;
        if (next) focus(next.id);
    }
    function focus(id) {
        for (const box of boxes.values()) box.tabIndex = -1;
        boxes.get(id).tabIndex = 0;
        boxes.get(id).focus({preventScroll: true});
        show(id);
    }
    // Turning a phone or widening the window keeps the same spot in the middle.
    let seen = [scroller.clientWidth, scroller.clientHeight];
    const observer = new ResizeObserver(() => {
        if (!scroller.isConnected) return observer.disconnect();
        if (seen[0] === scroller.clientWidth && seen[1] === scroller.clientHeight) return;
        seen = [scroller.clientWidth, scroller.clientHeight];
        size(scale);
        show(last, false);
    });
    observer.observe(scroller);
    ready = true;
    return {
        mark(chosen, walk = []) {
            const id = chosen && boxOf(chosen), way = [...new Set(walk.map(boxOf))];
            for (const [key, box] of boxes) {
                box.classList.toggle('is-chosen', key === id);
                box.classList.toggle('on-way', way.includes(key));
                if (key === id) box.setAttribute('aria-current', 'true'); else box.removeAttribute('aria-current');
            }
            for (const path of paths.values()) path.classList.remove('on-way');
            svg.append(labels); // the canvas lifts a chosen box's walks; minutes stay on top
            for (let i = 1; i < way.length; i++) paths.get([way[i - 1], way[i]].sort().join('|'))?.classList.add('on-way');
            if (id) { for (const box of boxes.values()) box.tabIndex = -1; boxes.get(id).tabIndex = 0; }
        },
        show: (id, smooth) => show(boxOf(id), smooth), focus,
        zoom: by => size(scale * by),
        whole: () => size(0),
    };
}
