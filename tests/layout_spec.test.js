import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT_SPEC, workspaceRegions, regionFor, shellOrder, companionsFor, companionPanels, topRowHeight, contextOf, contextLabel, gridTemplate } from '../src/layout_spec.js';

test('workspace region descriptors preserve native reading order and labels', () => {
    assert.deepEqual(workspaceRegions(), [
        {id:'player', label:'player'}, {id:'focus', label:'Around you'},
        {id:'inventory', label:'inventory'}, {id:'actions', label:'actions'}, {id:'journal', label:'Journal and skills'}, {id:'log', label:'log'},
    ]);
});
test('a new or reordered region is supplied by the spec without another host list', () => {
    const regions = {map:{label:'Local map',panels:[]}, ...LAYOUT_SPEC.regions};
    const spec = {...LAYOUT_SPEC, regions};
    assert.deepEqual(workspaceRegions(spec).map(r=>r.id), ['map','player','focus','inventory','actions','journal','log']);
    assert.deepEqual(workspaceRegions(spec)[0], {id:'map',label:'Local map'});
    assert.equal(workspaceRegions().length, 6);
});

// R17 is structural (AR9): the spec must reproduce the R16 decisions exactly. The R16 code is kept
// here verbatim as the reference.
function r16ParityRegion(id, combat) {
    // R21c: the status window joins You (R16 sent it to the fallback, where the shell parked it).
    if (['vitals', 'shell-character', 'status-window'].includes(id)) return 'player';
    if (id === 'focus') return 'focus';
    // R22c (FC4): the item detail sits beside the actions idle too (R16 put it in Around you).
    if (id === 'shell-detail') return 'actions';
    if (['belongings', 'combat-controls', 'shell-inventory-tools'].includes(id)) return 'inventory';
    if (['messages', 'shell-log-tools'].includes(id)) return 'log';
    // Round 14 (PS119, PS122): Journal and Skills have YAIR's third column.
    if (['records', 'skills'].includes(id)) return 'journal';
    return 'actions';
}
const r16Order = companions => ['vitals', 'shell-character', 'condition', 'status-window', 'combat-controls', 'shell-inventory-tools', 'belongings', 'focus', 'shell-detail', 'time', 'location', 'village-scene', 'current-work', 'combat', 'local-actions', ...companions, 'pane-navigation', 'records', 'skills', 'messages', 'shell-log-tools'];
// Every panel ID registered by the game at R17 start, plus an unknown one.
const IDS = ['vitals', 'time', 'location', 'combat-controls', 'skills', 'records', 'preparation', 'belongings', 'local-actions', 'messages',
    'beginning', 'combat', 'continuation', 'current-work', 'customization', 'customization-effects', 'customization-preview', 'customization-rules', 'customization-sites',
    'equipment-comparison', 'focus', 'herbal-experiments', 'known-people', 'known-routes', 'ledger', 'memories', 'notebook', 'optional-worlds', 'pane-navigation', 'patrol',
    'projects', 'reading-reference', 'shell-character', 'shell-detail', 'shell-inventory-tools', 'shell-log-tools', 'stance', 'status-window', 'village-neighbors',
    'village-scene', 'village-travelers', 'world-events', 'some-future-panel'];

test('panels retain R16 region assignments except the intentionally rehomed item inspector', () => {
    for (const combat of [false, true]) for (const id of IDS.filter(id=>id!=='shell-detail')) assert.equal(regionFor(id, {combat}), r16ParityRegion(id, combat), `${id} combat=${combat}`);
});
test('item inspection preserves nearby context during idle and travel, with service and combat homes retained',()=>{
    assert.equal(regionFor('shell-detail',{context:'idle'}),'actions');
    assert.equal(regionFor('shell-detail',{context:'travel'}),'actions');
    assert.equal(regionFor('shell-detail',{context:'service'}),'focus');
    assert.equal(regionFor('shell-detail',{context:'combat'}),'actions');
});

test('default shell order matches R16 for the parity shell and the plain shell', () => {
    // R22b (SU1): the opponent list joins the fight companions, ahead of Skills.
    // Round 14: Journal and Skills are fixed in the third column; only the fight's opponent list is a companion.
    assert.deepEqual(shellOrder({parity: true}), r16Order(['opponents']));
    assert.deepEqual(shellOrder({parity: false}), r16Order([]));
    assert.deepEqual(companionPanels(), ['opponents']);
});

test('companions and top-row numbers match R16 (round 14: Journal and Skills are no longer companions)', () => {
    assert.deepEqual(companionsFor({combat: false, available: ['skills', 'records', 'x']}), []);
    assert.deepEqual(companionsFor({combat: true, available: ['skills', 'records', 'opponents']}), ['opponents']);
    // R16 formula with its literal numbers.
    const r16 = ({player, focus, combat, board, fontSize, frame = 6, elastic = 0, viewport = 0}) => {
        const cap = Math.min(board * 0.55, Math.max(240, fontSize * 17.5, viewport * 0.38));
        const need = Math.max(player, Math.min(player + elastic, cap), combat ? focus : 0) + frame;
        return Math.round(Math.max(fontSize * 10, Math.min(Math.min(board * 0.62, board - fontSize * 11), need)));
    };
    for (const fontSize of [14, 17.5, 21]) for (const board of [500, 688, 1000, 1348]) for (const player of [20, 200, 330, 900])
        for (const elastic of [0, 126]) for (const combat of [false, true]) {
            const args = {player, focus: 390, combat, board, fontSize, elastic, viewport: board + 80, frame: 6 + Math.ceil(fontSize * 0.6)};
            assert.equal(topRowHeight(args), r16(args), JSON.stringify(args));
        }
});

test('a panel can be moved or a companion added by data alone', () => {
    const spec = {...LAYOUT_SPEC, regions: {...LAYOUT_SPEC.regions, log: {panels: ['messages', 'shell-log-tools', 'world-events']}},
        contexts: {...LAYOUT_SPEC.contexts, idle: {companions: ['records', 'skills', 'known-routes']}}};
    assert.equal(regionFor('world-events', {}, spec), 'log');
    assert.deepEqual(companionsFor({combat: false, available: ['known-routes', 'records']}, spec), ['records', 'known-routes']);
    assert.deepEqual(shellOrder({parity: true}, spec).slice(15, 18), ['records', 'skills', 'known-routes']);
});

// R21 (MB1): placement moves boxes between slots; an empty placement is the R20 layout.
test('R21 placement: swaps main boxes, places companions, keeps the log and defaults', async () => {
    const {boxRegion, regionFit} = await import('../src/layout_spec.js');
    const {normalizePlacement, moveBox, resetContext, isDefault, swapCompanions} = await import('../src/shell_layout_edit.js');
    for (const combat of [false, true]) for (const id of IDS) assert.equal(regionFor(id, {combat, placement: {boxes: {}, companions: {}}}), regionFor(id, {combat}), id);
    let p = normalizePlacement(null);
    assert.equal(isDefault(p, 'idle'), true);
    p = moveBox(p, 'idle', 'inventory', 'player');
    assert.equal(boxRegion('inventory', p.contexts.idle), 'player');
    assert.equal(boxRegion('you', p.contexts.idle), 'inventory', 'You swaps into the slot Inventory left');
    assert.equal(regionFor('belongings', {placement: p.contexts.idle}), 'player');
    assert.equal(regionFor('vitals', {combat: true, placement: p.contexts.combat}), 'player', 'the fight layout is separate');
    p = moveBox(p, 'idle', 'you', 'player');
    assert.deepEqual(p.contexts.idle.boxes, {}, 'moving back home clears the entries');
    assert.equal(moveBox(p, 'idle', 'you', 'log').contexts.idle.boxes.you, undefined, 'the log is not a slot (UR11)');
    assert.equal(moveBox(p, 'idle', 'you', 'actions').contexts.idle.boxes.you, undefined, 'main boxes do not join the actions');
    p = moveBox(p, 'idle', 'journal', 'inventory');
    assert.equal(regionFor('records', {placement: p.contexts.idle}), 'inventory');
    p = moveBox(p, 'idle', 'journal', 'journal');
    p = swapCompanions(p, 'idle'); assert.equal(p.contexts.idle.swap, true);
    p = moveBox(p, 'idle', 'around', 'inventory');
    assert.equal(regionFor('shell-detail', {placement: p.contexts.idle}), 'actions', 'R22c: item detail stays beside the actions when Around you moves');
    assert.equal(isDefault(resetContext(p, 'idle'), 'idle'), true);
    assert.equal(normalizePlacement({version: 1, spec: 1, contexts: {idle: {boxes: {you: 'focus'}}}}).stale, true, 'an older spec version is dropped (GU6)');
    // Round 14 (spec 6): the four columns change every slot, so a placement from an older spec starts from the defaults.
    assert.equal(normalizePlacement({version: 1, spec: 5, contexts: {idle: {boxes: {you: 'focus'}}}}).stale, true);
    assert.equal(regionFit(['vitals', 'shell-character']), 'content');
    assert.equal(regionFit(['focus']), 'combat');
    assert.equal(regionFit(['belongings', 'records']), 'fill');
});

// UIL1: v3 keeps every R21 navigation route, label and hotkey, and v2 placements read unchanged.
test('UIL1 route table keeps the R21 routes, labels, hotkeys and tabs in bar order', async () => {
    const {routeTable, routeById} = await import('../src/layout_spec.js');
    const r21 = [['Actions','h','local-actions'],['Stats','e','preparation'],['Condition','o','condition'],['Inventory','i','belongings'],['Crafting','c','crafting'],['Mixing','m','mixing'],
        ['Journal','j','records','journal_show_quests'],['Bestiary','b','records','journal_show_bestiary'],['Books','a','records','journal_show_books'],
        ['Data','d','records','journal_show_data'],['Knows','f','records','journal_show_knows'],['Notebook','n','notebook'],['Skills','k','skills'],
        ['People','p','known-people'],['Travelers','t','village-travelers'],['Projects','r','projects'],['Ledger','l','ledger'],['Organizations','x','management'],
        ['Worlds','w','optional-worlds'],['Beginning','g','beginning'],['Capability runs','u','capability-runs'],['Connection','y','continuation'],['Settings','s','customization']];
    assert.deepEqual(routeTable().map(r => [r.label, r.key, r.target, ...(r.tab ? [r.tab] : [])]), r21);
    assert.deepEqual(routeTable().filter(r => r.pane).sort((x, y) => x.pane - y.pane).map(r => r.label), ['Actions', 'Skills', 'Crafting', 'Mixing'], 'Center views keep their R21 order');
    assert.equal(routeById('records:bestiary').tab, 'journal_show_bestiary');
    // The Notebook content is the workspace-owned 'notebook' module; the Journal tab alone showed an empty box.
    assert.equal(routeById('records:notebook').target, 'notebook');
    assert.equal(routeById('belongings').open, 'in-place');
    assert.equal(routeById('continuation').select, 'continuation_open', 'Connection opens the existing owner, with its discovery gate');
});

test('round 14 (spec 6) reads its own placements and drops older ones, as GU6 dropped v1', async () => {
    const {normalizePlacement} = await import('../src/shell_layout_edit.js');
    const v2 = {version: 1, spec: 6, contexts: {idle: {boxes: {inventory: 'player'}, companions: {}, swap: true}, combat: {boxes: {}, companions: {}, swap: false}}};
    const read = normalizePlacement(v2);
    assert.equal(LAYOUT_SPEC.version, 6);
    assert.equal(read.stale, false);
    assert.equal(read.spec, 6);
    for (const spec of [2, 3, 4, 5]) assert.equal(normalizePlacement({...v2, spec}).stale, true, `spec ${spec} starts fresh`);
    // The contexts the old placement lacks (travel, service) start at the spec defaults.
    assert.deepEqual(Object.keys(read.contexts), ['idle', 'combat', 'travel', 'service']);
    assert.deepEqual({idle: read.contexts.idle, combat: read.contexts.combat}, Object.fromEntries(Object.entries(v2.contexts).map(([k,v])=>[k,{...v,sizes:{}}])));
    assert.equal(regionFor('belongings', {placement: read.contexts.idle}), 'player');
    assert.equal(normalizePlacement({...read}).stale, false, 'a current placement reads back');
    assert.equal(normalizePlacement({version: 1, spec: 1, contexts: v2.contexts}).stale, true);
});

// UIL4 (UIX6): contexts follow what the player is doing, through the one contextOf mechanism.
test('UIL4 contextOf: combat beats an open service view, which beats travel, which beats idle', () => {
    assert.equal(contextOf({}), 'idle');
    assert.equal(contextOf({travel: true}), 'travel');
    for (const task of ['mixing', 'crafting']) {
        assert.equal(contextOf({task}), 'service');
        assert.equal(contextOf({task, travel: true}), 'service', 'an open service view is the current act');
        assert.equal(contextOf({task, travel: true, combat: true}), 'combat');
    }
    assert.equal(contextOf({combat: true, travel: true}), 'combat');
    // Reference views and other center tasks are not services; unknown tasks fall to idle.
    for (const task of ['reading', 'dialogue', 'workspace:records', 'nonsense', null]) assert.equal(contextOf({task}), 'idle', String(task));
    assert.equal(contextLabel('combat'), 'fight');
});

test('UIL4 the new contexts use spec defaults and keep the idle homes and the log column', () => {
    assert.deepEqual(companionsFor({context: 'travel', available: ['records', 'skills']}), []);
    assert.deepEqual(companionsFor({context: 'service', available: ['records', 'skills']}), [], 'service recommends none');
    assert.deepEqual(companionPanels(), ['opponents'], 'round 14: the fight\'s opponent list is the only companion');
    for (const context of ['idle', 'travel', 'service']) {
        assert.equal(regionFor('shell-detail', {context}), context==='service'?'focus':'actions', `${context} item detail keeps its declared home`);
        assert.equal(regionFor('messages', {context}), 'log', `${context} keeps the log column (UR11)`);
    }
    assert.equal(regionFor('shell-detail', {context: 'combat'}), 'actions');
});

test('UIL4 a placement is stored per context and one context never changes another', async () => {
    const {normalizePlacement, moveBox, resetContext, isDefault} = await import('../src/shell_layout_edit.js');
    let p = normalizePlacement(null);
    p = moveBox(p, 'service', 'opponents', 'actions');
    assert.deepEqual(p.contexts.service.companions, {opponents: 'actions'});
    for (const other of ['idle', 'combat', 'travel']) assert.equal(isDefault(p, other), true, `${other} untouched`);
    assert.equal(isDefault(resetContext(p, 'service'), 'service'), true);
    // A stored placement with an unknown context keeps only the contexts the spec declares.
    const raw = {version: 1, spec: 6, contexts: {travel: {boxes: {inventory: 'player'}, companions: {}, swap: false}, nonsense: {boxes: {you: 'focus'}}}};
    const read = normalizePlacement(raw);
    assert.equal(read.contexts.travel.boxes.inventory, 'player');
    assert.equal('nonsense' in read.contexts, false);
});


test('UIL7 sizes migrate additively, stay per-context, and reset with placements', async () => {
    const {normalizePlacement, resizeContext, resetContext, isDefault, moveBox} = await import('../src/shell_layout_edit.js');
    const v4={version:1,spec:6,contexts:{idle:{boxes:{inventory:'player'},companions:{opponents:'inventory'},swap:true}}};
    const loaded=normalizePlacement(v4);
    assert.deepEqual(loaded.contexts.idle.sizes,{});
    assert.equal(loaded.contexts.idle.boxes.inventory,'player');
    const sizes={topLeft:.4,bottomLeft:.3,log:.25,top:.55};
    const resized=resizeContext(loaded,'service',sizes);
    assert.deepEqual(resized.contexts.idle,loaded.contexts.idle);
    assert.deepEqual(resized.contexts.service.sizes,sizes);
    assert.equal(isDefault(resized,'service'),false);
    const moved=moveBox(resized,'service','opponents','actions');
    assert.deepEqual(moved.contexts.service.sizes,sizes);
    assert.deepEqual(normalizePlacement(JSON.parse(JSON.stringify(moved))),moved);
    assert.equal(isDefault(resetContext(moved,'service'),'service'),true);
    assert.deepEqual(resetContext(moved,'service').contexts.idle,loaded.contexts.idle);
    const dirty=resizeContext(resized,'combat',{top:NaN,log:0,topLeft:Infinity,bottomLeft:2,unknown:.5});
    assert.deepEqual(dirty.contexts.combat.sizes,{});
});

test('UIL7 split clamps protect both adjacent regions including Reports', async () => {
    const {clampSplit}=await import('../src/shell_resize.js');
    assert.equal(clampSplit(-50,1300,300,450),300);
    assert.equal(clampSplit(1500,1300,300,450),850);
    assert.equal(clampSplit(500,1300,300,450),500);
});

test('resize handles follow actual board geometry changes and release their observer/frame on destroy', async () => {
    const {createDom}=await import('../scripts/headless/dom.mjs');
    const {createShellResize}=await import('../src/shell_resize.js');
    const dom=createDom();dom.loadHTML('<html><body><div id="root"><div id="board"></div></div></body></html>');
    const previous=Object.fromEntries(['document','getComputedStyle','ResizeObserver','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
    const root=dom.document.getElementById('root'),board=dom.document.getElementById('board');root.dataset.parity='r3';
    let height=800,callback,disconnected=false,nextFrame=0;const frames=new Map(),observed=[];
    const box=(left,top,width,h)=>({left,top,width,height:h,right:left+width,bottom:top+h});
    board.getBoundingClientRect=()=>box(0,0,1000,height);
    const regions=Object.fromEntries(['player','focus','inventory','actions','log'].map((id,i)=>{const n=dom.document.createElement('div');board.append(n);n.getBoundingClientRect=()=>box(i===4?800:i%2*400,i>1&&i<4?200:0,i===4?200:400,i>1?height-200:200);n.getClientRects=()=>[n.getBoundingClientRect()];return[id,n];}));
    const create=dom.document.createElement.bind(dom.document);dom.document.createElement=tag=>{const n=create(tag);if(tag==='canvas')n.getContext=()=>({measureText:()=>({width:0})});return n;};
    Object.assign(globalThis,{document:dom.document,getComputedStyle:()=>({paddingLeft:'0',paddingTop:'0',columnGap:'6',rowGap:'6',display:'block',getPropertyValue:()=> '14'}),
        ResizeObserver:class{constructor(fn){callback=fn;}observe(n){observed.push(n);}disconnect(){disconnected=true;}},
        requestAnimationFrame:fn=>{frames.set(++nextFrame,fn);return nextFrame;},cancelAnimationFrame:id=>frames.delete(id)});
    let controller;
    try {
        controller=createShellResize({root,board,regions,read:()=>({}),context:()=> 'service',commit:()=>{throw Error('Geometry measurement must not save a split');}});
        controller.measure();const handle=board.querySelector('[data-shell-resize="bottomLeft"]');assert.equal(handle.style.height,'600px');
        assert.ok(observed.includes(board));assert.ok(observed.includes(regions.inventory));
        height=700;callback();callback();assert.equal(frames.size,1,'geometry notifications share one frame');
        const [id,run]=[...frames][0];frames.delete(id);run();assert.equal(handle.style.height,'500px');
        callback();controller.destroy();controller=null;assert.equal(disconnected,true);assert.equal(frames.size,0);
    } finally {controller?.destroy();Object.assign(globalThis,previous);}
});

test('UIL7 the row divider spans only columns where a box ends above and another starts below', async () => {
    const {dividerSpan}=await import('../src/shell_resize.js');
    const box=(left,right)=>({left,right});
    // Focus away: the actions box spans both rows, so the divider covers the left column only.
    assert.deepEqual(dividerSpan([box(17,518)],[box(17,646)]),[17,518]);
    // Focus present: left and centre columns both split.
    assert.deepEqual(dividerSpan([box(17,518),box(524,1396)],[box(17,646),box(652,1396)]),[17,1396]);
    assert.equal(dividerSpan([box(17,518)],[box(700,900)]),null);
});

// UM8 (2026-10-22): the grid is spec data. The host writes these strings; CSS has one generic rule.
test('UM8 grid bands give YAIR\'s four columns (round 14, PS119, PS128)', () => {
    const at = w => px => w >= px;
    const base = gridTemplate({atLeast: at(1536)}), wide = gridTemplate({atLeast: at(1920)}), huge = gridTemplate({atLeast: at(3000)});
    assert.equal(base.areas, '"player focus journal log" "inventory actions journal log"');
    assert.equal(base.columns, 'minmax(0,300fr) minmax(0,440fr) minmax(0,320fr) minmax(0,300fr)');
    assert.equal(wide.areas, base.areas);
    assert.equal(wide.columns, 'minmax(0,372fr) minmax(0,640fr) minmax(0,470fr) minmax(0,374fr)');
    assert.equal(huge.columns, 'minmax(0,420fr) minmax(0,900fr) minmax(0,620fr) minmax(0,460fr)');
    // Each column's share is its width over the whole, so the inventory composition sizes against the real tracks.
    for (const [g, cols] of [[base, [300, 440, 320, 300]], [wide, [372, 640, 470, 374]], [huge, [420, 900, 620, 460]]]) {
        const total = cols.reduce((a, b) => a + b, 0);
        cols.forEach((c, i) => assert.ok(Math.abs(parseFloat(g.shares[i]) - c / total * 100) < 1e-6, `${i}`));
    }
});
test('a column whose regions have nothing to show gives its width to the column before it (round 14, PS99)', () => {
    const g = gridTemplate({atLeast: px => px <= 1920, empty: ['journal']});
    assert.equal(g.columns, 'minmax(0,372fr) minmax(0,1110fr) minmax(0,0fr) minmax(0,374fr)');
    assert.equal(gridTemplate({atLeast: px => px <= 1920, empty: ['actions']}).columns, gridTemplate({atLeast: px => px <= 1920}).columns, 'a column another region still holds keeps its width');
});
test('UM8 every area names a spec region and every region has an area, unless the band names it in `hidden` (PS192: the focus region has no cell under the Here look)', () => {
    const regions = Object.keys(LAYOUT_SPEC.regions);
    for (const bands of Object.values(LAYOUT_SPEC.grids)) for (const band of bands) {
        const names = new Set(band.areas.join(' ').split(/\s+/));
        assert.deepEqual([...names, ...(band.hidden || [])].sort(), [...regions].sort());
        for (const row of band.areas) assert.equal(row.split(' ').length, band.columns.length);
    }
});
test('UM3 a composition with a sixth region and its own grid is data only', () => {
    const regions = {...LAYOUT_SPEC.regions, map: {label: 'Local map', panels: []}};
    const grids = {...LAYOUT_SPEC.grids, wide: [{minWidth: 1001, areas: ['player focus map log', 'inventory actions actions log'], columns: [1, 1, 1, 1]}]};
    const contexts = {...LAYOUT_SPEC.contexts, travel: {...LAYOUT_SPEC.contexts.travel, grid: 'wide'}};
    const spec = {...LAYOUT_SPEC, regions, grids, contexts};
    assert.deepEqual(workspaceRegions(spec).map(r => r.id), ['player', 'focus', 'inventory', 'actions', 'journal', 'log', 'map']);
    assert.equal(gridTemplate({context: 'travel', atLeast: () => true}, spec).areas, '"player focus map log" "inventory actions actions log"');
    assert.equal(gridTemplate({context: 'idle', atLeast: () => true}, spec).areas, gridTemplate({context: 'idle', atLeast: () => true}).areas);
});

// COV2 / UR69: the lend dial is spec data; the host writes one variable and CSS has one rule.
test('COV2 center lend gives the view the rest: You, a one-fr centre, the Journal column narrowed, Reports (round 14)', async () => {
    const {centerLendColumns} = await import('../src/layout_spec.js');
    const cols = centerLendColumns('14px');
    assert.equal(cols, 'minmax(0,min(calc(14px*24),22%)) minmax(0,1fr) minmax(0,min(calc(14px*26),22%)) minmax(0,min(calc(14px*27),22%))');
    assert.equal(cols.split(' ').length, 4);
    const tight = centerLendColumns('14px', {...LAYOUT_SPEC, centerLend: {sideEm: 20, sideMaxPct: 18, logEm: 22, logMaxPct: 18}});
    assert.match(tight, /\*20\),18%\)/);
});

test('two empty columns side by side both fold into the open column before them (PS99, PS216)', () => {
    const g = gridTemplate({context: 'idle', atLeast: () => true, empty: ['journal', 'log']});
    const cols = g.columns.split(' ');
    assert.equal(cols[2], 'minmax(0,0fr)'); assert.equal(cols[3], 'minmax(0,0fr)');
});

test('PS192: the Here look puts Around you in the Journal column and column 2 spans both rows, except in a fight', async () => {
    const {setHereLook, hereInColumn, regionFor, gridTemplate} = await import('../src/layout_spec.js');
    try {
        setHereLook(true);
        assert.equal(regionFor('focus', {context: 'idle'}), 'journal');
        assert.equal(regionFor('focus', {context: 'combat'}), 'focus');
        assert.equal(regionFor('focus', {context: 'idle', placement: {boxes: {around: 'inventory'}}}), 'inventory', 'a player’s Move to wins');
        assert.equal(hereInColumn('service'), true);
        const here = gridTemplate({atLeast: px => px <= 1920, here: true}), classic = gridTemplate({atLeast: px => px <= 1920});
        assert.match(here.areas, /"player actions journal log" "inventory actions journal log"/);
        assert.match(classic.areas, /"player focus journal log"/);
        setHereLook(false);
        assert.equal(regionFor('focus', {context: 'idle'}), 'focus');
    } finally { setHereLook(false); }
});

test('Village board shares the two middle columns on wide desktops only', () => {
    const grid = (width, villageBoard, here = true) => gridTemplate({atLeast: px => width >= px, here, villageBoard});
    const wide = grid(1920, true), normal = grid(1920, false);
    assert.equal(wide.columns, 'minmax(0,372fr) minmax(0,550fr) minmax(0,560fr) minmax(0,374fr)');
    assert.equal(wide.areas, normal.areas);
    assert.equal(wide.shares[0], normal.shares[0]);
    assert.equal(wide.shares[3], normal.shares[3]);
    assert.ok(parseFloat(wide.shares[2]) > parseFloat(normal.shares[2]));
    for (const width of [1366, 1699, 2800]) assert.deepEqual(grid(width, true), grid(width, false));
    assert.deepEqual(grid(1920, true, false), grid(1920, false, false));
});
