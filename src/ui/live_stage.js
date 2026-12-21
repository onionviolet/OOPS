// The live stage (LS1, proposal 2026-12-21): a picture of where you are and what you are doing, in the
// height the centre column has left over. It reads the frame the place view already builds and the fight
// log already on the page; it stores nothing, decides nothing and moves no control. It is a strip in the
// actions region like Ready now, not a panel, and it gives way to every row that needs the space.
import {current_game_time} from '../game_time.js';
import {getDisplaySetting, subscribeDisplaySettings, effectsCap} from '../display_settings.js';
import {Scene, partFor, WORKS} from './stage/scene.js';
import {kitElement} from './kit.js';

const TASKS = new Set(['activity', 'action', 'sleep', 'reading']); // centre views that leave room for a picture
const MIN_HEIGHT = 96, ROWS = 172, WORK_FPS = 9, FIGHT_FPS = 15;
const setting = () => getDisplaySetting('panel.feel.stage') || 'on';
const motionAllowed = () => setting() === 'on' && effectsCap() === 'full' && getDisplaySetting('panel.look.motion') !== 'reduce'
    && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

/** Pure: screen pixels per drawn pixel, so figures keep a readable size in a short strip and a tall one. */
export const stageScale = height => Math.max(2, Math.min(5, Math.round(height / ROWS)));
/** Pure: the facts a scene needs, from the frame the place view reads and the clock. */
export function stageState(frame, {hour, season, weather, numbers = true}) {
    const doing = frame.doing || {};
    return {worldId: frame.worldId, place: frame.place, types: (frame.placeTypes || []).map(t => String(t.id || t.label || t)), roofed: !!doing.roofed, hour, season, weather, numbers,
        enemies: (frame.enemies || []).map(e => ({id: e.id, name: e.name, health: e.healthProgress ?? 100})), people: (frame.people || []).map(({id, name, role}) => ({id, name, role})),
        work: doing.work || null, acting: doing.acting || null, asleep: !!doing.asleep, reading: !!doing.reading, weapon: doing.weapon || null};
}
/** Pure: the hour, season and weather where the hero is. Another world's own calendar comes before the home clock. */
export function stageClock(frame, header, home) {
    const local = frame.calendar, hour = header.hour ?? (Number.isFinite(local?.hour) ? local.hour + (local.minute || 0) / 60 : home.hour + home.minute / 60);
    const word = String(header.season || local?.seasonId || ''), season = ['Spring', 'Summer', 'Autumn', 'Winter'].find(s => s.toLowerCase() === word.toLowerCase()) || (/fall/i.test(word) ? 'Autumn' : 'Summer');
    const sky = String(header.weather || ''), weather = /snow|sleet|blizzard/i.test(sky) ? 'Snow' : /rain|drizzl|storm|shower/i.test(sky) ? 'Rain' : 'Dry'; return {hour, season, weather};
}
/** Pure: the picture in words, for anyone who cannot see it. */
export function stageWords(state) {
    const part = partFor(state), foes = [...new Set(state.enemies.map(e => e.name))].slice(0, 3).join(', ');
    const doing = part === 'fight' ? `You are fighting${foes ? ` ${foes}` : ''}.` : part === 'sleep' ? 'You are asleep.' : part === 'read' ? 'You are reading.' : WORKS.includes(part) ? `Your work: ${part}.` : part === 'busy' ? 'You are at work.' : '';
    return `${state.place || 'Here'}. ${doing}`.trim();
}
/** Pure: one fight log line as a stage event, from the marks the log already gives it. */
export function eventOfLine({outcome, direction, subject, kind = '', text = ''}) {
    if (!['hit', 'miss', 'block', 'defeat'].includes(outcome) || !['dealt', 'taken'].includes(direction)) return null;
    const foe = subject || null, mine = direction === 'dealt', amount = outcome === 'hit' ? String(text).match(/\bfor (\d[\d,]*(?:\.\d+)?)/)?.[1]?.replace(/,/g, '') ?? null : null;
    return {outcome, by: mine ? 'you' : foe, target: mine ? foe : 'you', amount, critical: /critical/.test(kind)};
}

let host = null, canvas = null, context = null, scene = null, state = null, size = null, timer = 0, image = null, drawnStill = '', watching = null, downAt = -9;
const now = () => performance.now() / 1000;
const seen = new WeakMap();
function readLog(records) {
    if (!scene || !state?.enemies.length) return;
    const lines = new Set(); for (const r of records) { if (r.type === 'attributes') lines.add(r.target); else for (const n of r.addedNodes) if (n.dataset?.combatOutcome) lines.add(n); }
    for (const line of [...lines].slice(-6)) {
        const d = line.dataset, count = Number(d.repeat) || 1; if (seen.get(line) === count) continue; seen.set(line, count);
        const e = eventOfLine({outcome: d.combatOutcome, direction: d.combatDirection, subject: d.combatSubject, kind: d.logKind, text: line.textContent}); if (!e) continue;
        if (e.outcome === 'defeat') { if (e.target === 'you') downAt = now(); continue; } scene.event(e, now());
    }
}
function mount() {
    const region = document.querySelector('#main_content[data-parity="r3"] [data-region="actions"]'); if (!region) return false;
    if (!host) {
        host = kitElement('div'); host.id = 'live_stage'; host.dataset.spare = ''; canvas = kitElement('canvas'); canvas.setAttribute('role', 'img'); host.append(canvas); context = canvas.getContext('2d', {alpha: false}); scene = new Scene();
        new ResizeObserver(([entry]) => { const {width, height} = entry.contentRect, fits = height >= MIN_HEIGHT && width >= 160; host.dataset.fits = String(fits); const next = fits ? {k: stageScale(height), width, height} : null; if (JSON.stringify(next) !== JSON.stringify(size)) { size = next; refresh(); } }).observe(host);
        document.addEventListener('visibilitychange', () => schedule()); subscribeDisplaySettings(() => { drawnStill = ''; refresh(); });
        const log = document.getElementById('message_box_div'); if (log) { watching = new MutationObserver(readLog); watching.observe(log, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-repeat']}); }
    }
    if (host.parentElement !== region) region.append(host); return true;
}
function paint(t) {
    if (!size || !state || document.hidden) return; const w = Math.ceil(size.width / size.k), h = Math.ceil(size.height / size.k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; image = context.createImageData(w, h); }
    scene.update({...state, heroDown: t - downAt < 3}, w, h, t); image.data.set(scene.draw(t)); context.putImageData(image, 0, 0);
}
function schedule() {
    clearTimeout(timer); timer = 0; if (!size || !state || document.hidden || !motionAllowed()) return;
    timer = setTimeout(() => { paint(now()); schedule(); }, 1000 / (state.enemies.length ? FIGHT_FPS : WORK_FPS));
}
function refresh() {
    if (!host || !state) return; if (motionAllowed()) { if (!timer) { paint(now()); schedule(); } return; }
    // Still picture: one paint when what it shows changes, on a settled pose, so nothing on the page moves.
    clearTimeout(timer); timer = 0; const key = JSON.stringify([size, {...state, hour: Math.floor(state.hour * 6)}]); if (key === drawnStill) return; drawnStill = key; scene.arrived = -9; paint(1000);
}
/** Called with every place frame. Returns whether the stage is on, so the place header can drop its own small picture. */
export function showStage(frame, header) {
    const root = document.getElementById('main_content'), task = root?.dataset.centerTask, {effects, displayContrast} = document.documentElement.dataset;
    const on = setting() !== 'off' && effects !== 'off' && displayContrast !== 'high' && (!task || TASKS.has(task)) && mount();
    if (root && root.dataset.stage !== String(on)) root.dataset.stage = String(on); if (host) host.hidden = !on; if (!on) { clearTimeout(timer); timer = 0; return false; }
    const next = stageState(frame, {...stageClock(frame, header, current_game_time), numbers: getDisplaySetting('panel.feel.floats') !== 'off'});
    const words = stageWords(next); if (canvas.getAttribute('aria-label') !== words) canvas.setAttribute('aria-label', words); state = next; refresh(); return host.dataset.fits === 'true';
}
