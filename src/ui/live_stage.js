// The live stage (LS1, proposal 2026-12-21): a picture of where you are and what you are doing, in the
// height the centre column has left over. It reads the frame the place view already builds and the fight
// log already on the page; it stores nothing, decides nothing and moves no control. It is a strip in the
// actions region like Ready now, not a panel, and it gives way to every row that needs the space.
import {current_game_time} from '../game_time.js';
import {getDisplaySetting, subscribeDisplaySettings, effectsCap} from '../display_settings.js';
import {Scene, partFor, WORKS} from './stage/scene.js';
import {readStory, onDeed, onLine} from './stage/happenings.js';
import {deedOf} from './stage/world_air.js';
import {kitElement} from './kit.js';

const TASKS = new Set(['activity', 'action', 'sleep', 'reading', 'mixing', 'dialogue']); // centre views that leave room for a picture; crafting's recipe list needs all of it
const STORY = 'workspace:beginning'; // a life's own list: it keeps a band of picture above it when the player asks for one
const clothes = () => getDisplaySetting('panel.feel.clothes') === 'on'; // the hero wears what he has on
const worlds = () => getDisplaySetting('panel.feel.worlds') === 'on';
// A phone has no spare column: there the picture takes the place card's own room, where the card kept two lines of a longer text.
const onPhone = () => !!globalThis.matchMedia?.('(max-width: 48rem)')?.matches && document.getElementById('main_content')?.dataset.parity !== 'r3';
const MIN_HEIGHT = 96, ROWS = 172, WORK_FPS = 9, FIGHT_FPS = 15;
const setting = () => getDisplaySetting('panel.feel.stage') || 'off';
const motionAllowed = () => setting() === 'moving' && effectsCap() === 'full' && getDisplaySetting('panel.look.motion') !== 'reduce'
    && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

/** Pure: screen pixels per drawn pixel, so figures keep a readable size in a short strip and a tall one. */
export const stageScale = height => Math.max(2, Math.min(5, Math.round(height / ROWS)));
/** Pure: the ids of what the hero has on. A worn piece has left the bag, so the bag alone cannot tell the picture. */
/** Pure: slot by slot, the piece the eye meets: an armour's outer part, a blade, a shield's face, or the whole garment. */
export const gearBy = gear => Object.fromEntries(Object.entries(gear || {}).filter(([, item]) => item).map(([slot, {id, components: c}]) => [slot, c?.external || c?.head || c?.shield_base || id]));
export const wornBy = gear => Object.values(gear || {}).filter(Boolean).map(item => item.id);
/** Pure: the facts a scene needs, from the frame the place view reads and the clock. */
export function stageState(frame, {hour, season, weather, timeless = false, numbers = true, task = '', reply = '', story = null, clothed = false}) {
    const doing = frame.doing || {}, job = story?.job || '', own = story ? {own: true, job, gu: story.gu || [], act: story.act || '', progress: story.progress || 0, done: story.done || {}, stock: story.stock || {}, offers: story.offers || []} : {};
    return {worldId: frame.worldId, place: frame.place, types: (frame.placeTypes || []).map(t => String(t.id || t.label || t)), roofed: !!doing.roofed, hour, season, weather, numbers, ...(own.own && timeless ? {timeless} : {}),
        enemies: (frame.enemies || []).map(e => ({id: e.id, name: e.name, health: e.healthProgress ?? 100})), people: [...(story?.people || []), ...(frame.people || []).filter(p => !story?.people?.some(q => q.id === p.id)).map(({id, name, role}) => ({id, name, role}))],
        work: doing.work || null, acting: doing.acting || null, asleep: !!doing.asleep, reading: !!doing.reading || /^(read|study)\b/i.test(job), bench: task === 'mixing' ? task : null, talking: task === 'dialogue' && (frame.people || []).some(p => p.id === doing.talking) ? doing.talking : null, reply, weapon: doing.weapon || null, worn: doing.worn || [], ...(clothed ? {gear: doing.gear || {}} : {}), ...own};
}
/** Pure: the hour, season and weather where the hero is. Another world's own calendar comes before the home clock. */
export function stageClock(frame, header, home) {
    const local = frame.calendar, hour = header.hour ?? (Number.isFinite(local?.hour) ? local.hour + (local.minute || 0) / 60 : home.hour + home.minute / 60);
    const word = String(header.season || local?.seasonId || ''), season = ['Spring', 'Summer', 'Autumn', 'Winter'].find(s => s.toLowerCase() === word.toLowerCase()) || (/fall/i.test(word) ? 'Autumn' : 'Summer');
    const sky = String(header.weather || ''), weather = /snow|sleet|blizzard/i.test(sky) ? 'Snow' : /rain|drizzl|storm|shower/i.test(sky) ? 'Rain' : 'Dry'; const timeless = header.hour == null && Object.hasOwn(frame, 'calendar') && !local; return {hour, season, weather: timeless && !header.weather ? 'Dry' : weather, ...(timeless ? {timeless} : {})};
}
/** Pure: the picture in words, for anyone who cannot see it. */
export function stageWords(state) {
    const part = partFor(state), foes = [...new Set(state.enemies.map(e => e.name))].slice(0, 3).join(', ');
    const doing = part === 'fight' ? `You are fighting${foes ? ` ${foes}` : ''}.` : part === 'sleep' ? 'You are asleep.' : part === 'read' ? 'You are reading.' : part === 'mixing' ? 'You are at the mixing counter.' : part === 'talk' ? `You are talking with ${state.people.find(p => p.id === state.talking).name}.` : WORKS.includes(part) ? `Your work: ${part}.` : part === 'busy' ? 'You are at work.' : '';
    return `${state.place || 'Here'}. ${doing}`.trim();
}
/** Pure: one fight log line as a stage event, from the marks the log already gives it. */
export function eventOfLine({outcome, direction, subject, kind = '', text = ''}) {
    if (!['hit', 'miss', 'block', 'defeat'].includes(outcome) || !['dealt', 'taken'].includes(direction)) return null;
    const foe = subject || null, mine = direction === 'dealt', amount = outcome === 'hit' ? String(text).match(/\bfor (\d[\d,]*(?:\.\d+)?)/)?.[1]?.replace(/,/g, '') ?? null : null;
    return {outcome, by: mine ? 'you' : foe, target: mine ? foe : 'you', amount, critical: /critical/.test(kind)};
}

/** Pure: an act's words for the picture. The name you just pressed is left out when the game says what came of it. */
// The caption stays up while the work runs, so it never says how long is left: the row below counts that down.
export const captionOf = ({label = '', text = ''}) => { if (text?.startsWith('Started: ')) return text.replace(/ [^.]* to go\.$/, ''); const lead = `Done: ${label}. `; return text?.startsWith(lead) && text.length > lead.length ? text.slice(lead.length) : text || ''; };
const now = () => performance.now() / 1000;
/** One canvas that plays a scene: it sizes itself to its host, moves only while it is seen and motion is allowed, and otherwise
    paints once per change. The centre's stage and the title screen are both one of these. */
export class Picture {
    constructor(host, {scale = stageScale, least = MIN_HEIGHT} = {}) {
        this.host = host; this.scene = new Scene(); this.canvas = host.querySelector('canvas'); this.context = this.canvas.getContext('2d', {alpha: false});
        this.size = null; this.state = null; this.timer = 0; this.drawn = ''; this.downAt = -9;
        this.watch = new ResizeObserver(([entry]) => { const {width, height} = entry.contentRect, fits = height >= (onPhone() ? 72 : least) && width >= 160; host.dataset.fits = String(fits); const next = fits ? {k: onPhone() && least === MIN_HEIGHT ? 1 : scale(height), width, height} : null; if (JSON.stringify(next) !== JSON.stringify(this.size)) { this.size = next; this.refresh(); } }); this.watch.observe(host);
        this.wake = () => document.hidden ? this.rest() : this.refresh(); document.addEventListener('visibilitychange', this.wake); this.unsubscribe = subscribeDisplaySettings(() => { if (!worlds()) this.scene.deeds = []; this.drawn = ''; this.refresh(); });
    }
    paint(t, calm = false) {
        const {size, state, canvas, context} = this; if (!size || !state || document.hidden) return false; const w = Math.ceil(size.width / size.k), h = Math.ceil(size.height / size.k);
        if (canvas.width !== w || canvas.height !== h || !this.image) { canvas.width = w; canvas.height = h; this.image = context.createImageData(w, h); }
        this.scene.update({...state, heroDown: t - this.downAt < 3}, w, h, t); if (calm) this.scene.settle(); this.image.data.set(this.scene.draw(t)); context.putImageData(this.image, 0, 0); return true;
    }
    schedule() {
        clearTimeout(this.timer); this.timer = 0; if (!this.size || !this.state || document.hidden || !motionAllowed()) return;
        this.timer = setTimeout(() => { this.paint(now()); this.schedule(); }, 1000 / (this.state.enemies.length || this.scene.through ? FIGHT_FPS : WORK_FPS));
    }
    refresh() {
        if (!this.state) return; if (motionAllowed()) { if (!this.timer) { this.paint(now()); this.schedule(); } return; }
        // Still picture: one paint when what it shows changes, on a settled pose, so nothing on the page moves.
        this.rest(); const {size, state} = this, key = JSON.stringify([size, {...state, hour: Math.floor(state.hour * 6)}]); if (key !== this.drawn && this.paint(1000, true)) this.drawn = key; // counted as shown only once it is painted
    }
    show(state) { const words = stageWords(state); if (this.canvas.getAttribute('aria-label') !== words) this.canvas.setAttribute('aria-label', words); this.state = state; this.refresh(); }
    rest() { clearTimeout(this.timer); this.timer = 0; }
    close() { this.rest(); this.state = null; this.watch.disconnect(); document.removeEventListener('visibilitychange', this.wake); this.unsubscribe?.(); this.host.remove(); }
}

/** Pure: a gain the log just reported, or null. */
export function momentOfLine({kind, text = ''}) {
    if (kind === 'skill_raised' || kind === 'level_up') return {kind: 'raise', amount: String(text).match(/\blevel (?:up to )?(\d+)/i)?.[1] ?? null};
    if (kind === 'crafting') return {kind: 'made'};
    return ['combat_loot', 'gathered_loot', 'location_reward'].includes(kind) ? {kind: 'loot'} : null;
}

let stage = null, title = null;
const seen = new WeakMap();
function readLog(records) {
    if (!stage?.timer) return; // hidden or still: nothing would play it
    const lines = new Set(); for (const r of records) { if (r.type === 'attributes') lines.add(r.target); else for (const n of r.addedNodes) if (n.dataset?.logKind) lines.add(n); }
    for (const line of [...lines].slice(-6)) { const m = line.dataset.combatOutcome ? null : momentOfLine({kind: line.dataset.logKind, text: line.textContent}); if (m) stage.scene.moment(m, now()); }
    if (stage.state.enemies.length) for (const line of [...lines].filter(n => n.dataset.combatOutcome).slice(-6)) {
        const d = line.dataset, count = Number(d.repeat) || 1; if (seen.get(line) === count) continue; seen.set(line, count);
        const e = eventOfLine({outcome: d.combatOutcome, direction: d.combatDirection, subject: d.combatSubject, kind: d.logKind, text: line.textContent}); if (!e) continue;
        if (e.outcome === 'defeat') { if (e.target === 'you') stage.downAt = now(); continue; } stage.scene.event(e, now());
    }
}
function mountStage(task) {
    const phone = onPhone(), region = document.querySelector(phone ? '#location_div' : task === STORY ? '#structured_pack_panel' : '#main_content[data-parity="r3"] [data-region="actions"]'); if (!region) return false;
    if (!stage) {
        const box = kitElement('div'), picture = kitElement('canvas'); box.id = 'live_stage'; box.dataset.spare = ''; picture.setAttribute('role', 'img'); const said = kitElement('p'); said.className = 'live-stage-said'; said.setAttribute('aria-hidden', 'true'); said.hidden = true; box.append(picture, said); stage = new Picture(box);
        // The act plays once; the words are the list's own result line, so an error replaces an older success. The list keeps that line for a screen reader.
        let label = ''; onLine(({text, error}) => { said.textContent = captionOf({label, text}); said.hidden = !text; said.dataset.more = String(!!text?.includes('\n')); said.dataset.themeState = error ? 'error' : 'status'; });
        onDeed(act => { label = act.label; if (!worlds()) return; const {text} = act, deed = deedOf({label, text}); if (deed && stage.timer) stage.scene.deed(deed, now()); });
        const log = document.getElementById('message_box_div'); if (log) new MutationObserver(readLog).observe(log, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-repeat']});
    }
    if (stage.host.parentElement !== region) { if (phone) region.querySelector('#location_name_div').after(stage.host); else if (task === STORY) region.prepend(stage.host); else region.append(stage.host); } return true;
}
/** The title opens on the place this save left off, so PLAY steps into a picture you already see (LS2). It adds no control. */
function showTitle(state, header, visible) {
    const host = document.getElementById('title_scene'), left = document.getElementById('title_left_off'); if (!host || !visible) { title?.close(); title = null; return; }
    title ??= new Picture(host, {scale: height => Math.max(3, Math.round(height / 210)), least: 200}); title.show(state);
    const fresh = document.getElementById('launch_life_choice') || document.getElementById('new_game_beginning'), text = fresh ? '' : [state.place, header.date].filter(Boolean).join(' · '); if (left && left.textContent !== text) left.textContent = text;
}
/** Called with every place frame. Returns whether the stage is on, so the place header can drop its own small picture. */
export function showStage(frame, header) {
    const root = document.getElementById('main_content'), task = root?.dataset.centerTask, {effects, displayContrast, startScreen} = document.documentElement.dataset, opening = startScreen === 'open';
    const wanted = setting() !== 'off' && effects !== 'off' && displayContrast !== 'high', next = wanted ? stageState(frame, {...stageClock(frame, header, current_game_time), task, story: worlds() ? readStory() || {} : null, reply: task === 'dialogue' ? document.getElementById('dialogue_answer_div')?.textContent || '' : '', numbers: getDisplaySetting('panel.feel.floats') !== 'off', clothed: clothes()}) : null;
    if (opening || title) showTitle(next, header, opening && wanted);
    const on = wanted && !opening && (onPhone() ? worlds() : !task || TASKS.has(task) || task === STORY && worlds() && root.dataset.parity === 'r3') && mountStage(task);
    if (root && root.dataset.stage !== String(on)) root.dataset.stage = String(on); if (stage) stage.host.hidden = !on; if (!on) { stage?.rest(); return false; }
    stage.show(next); return stage.host.dataset.fits === 'true';
}
