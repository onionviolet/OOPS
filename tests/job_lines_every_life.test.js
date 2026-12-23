// Every number on a finished job's line must be true of that job. This walks every action of every life the game registers and holds
// the panel's line, the bank's line and the job's own record against what really changed because of it. "Because of it" is measured
// from outside: the same life lives the same minutes twice, once with the job and once without, so a stipend in the same hour cancels out.
import test from 'node:test';
import assert from 'node:assert/strict';
import {withPanelDom} from './helpers/mini_dom.mjs';
import {commandsOf, everyLife, Life, registry} from './helpers/every_life.mjs';
import {createStructuredPackPanel} from '../src/structured_pack_ui.js';
import {describeSpend} from '../src/away_tally.js';
import {recordMark, recordsSince} from '../src/job_records.js';
import '../src/ui/feel_finish.js';
import {setDisplaySettings} from '../src/display_settings.js';
import {namedResource, namedWound} from '../src/job_takes.js';

const lives = await everyLife();
const find = (el, match) => { if (match(el.dataset)) return el; for (const child of el.children) { const hit = find(child, match); if (hit) return hit; } };
const idle = {level: 0, xp: 0, money: 0, deaths: 0, skills: {}, items: {}, energies: []};

// Read straight from the plan, not through job_records.js.
function purse({plan}) {
    const out = {}, put = (key, n) => { if (Number.isFinite(n)) out[key] = (out[key] || 0) + n; };
    put('coins', plan.external.money);
    for (const [key, n] of Object.entries(plan.gameplay.player.inventory)) { let id = key; try { id = JSON.parse(key).id; } catch { /* a plain key */ } put(id, n); }
    for (const [key, n] of Object.entries(plan.state.actors.player.resources || {})) put(key, n);
    for (const [key, n] of Object.entries(holdings({plan}))) if (/^(wound|store):/.test(key)) put(key.slice(key.indexOf(':') + 1), n);
    return out;
}
// A Gu's own store sits in its own corner of the save, not in the purse: every number there, by its path.
function stores(value, path = '', out = {}) { if (typeof value === 'number') out[path] = value; else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) stores(v, `${path}.${k}`, out); return out; }
const body = ({plan}) => ({...plan.vitals.player, ...Object.fromEntries(Object.values(plan.state.simulation.energies?.player || {}).map(e => [e.policy.label, e.reserve]))});
const less = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, Math.round(((a[k] || 0) - (b[k] || 0)) * 1e6) / 1e6]).filter(([, n]) => n));

// Lifting its gate lets this one start on an empty reserve, which the game never allows, so it takes nothing here.
const EMPTY_START = 'book.ri.keeper.rainbow_light.start_solo';
// Terms of a deal, and what other people paid: true on the line, but not about the player's purse.
const TERMS = /on delivery|of delivery pay|to Mara|hall marks?$|^Fors spends/;
const words = text => text.toLowerCase().replace(/[^a-z ]/g, ' ').split(' ').map(w => w.replace(/s$/, '')).filter(w => w && !['receive', 'issued', 'free', 'to', 'you', 'for', 'the', 'a', 'of', 'in', 'use', 'recover', 'up', 'spent', 'it'].includes(w));
/** The number claims after a label's first dot, as {n, atMost, unit}. "1 essence, 2 for the Moonglow Gu" is three essence. */
function claims(tail) {
    const out = [];
    for (const part of tail.replace(/\([^)]*\)/g, '').replace(/rank-\d+/g, '').split(/,| · | for (?=\d)/)) {
        if (TERMS.test(part.trim())) continue;
        for (const [, n, rest] of part.matchAll(/(\d+)(?!\d*%)\s*([^\d]*)/g)) {
            if (/^for the /.test(rest) && out.length) { out.at(-1).n += Number(n); continue; }
            out.push({n: Number(n), atMost: /up to/.test(part), unit: rest.trim()});
        }
    }
    return out;
}
/** What of a line is untrue, given minutes passed, what changed for good, and what was taken when the work began. */
function untrue(tail, {minutes, changed, taken, stored, names}) {
    const seen = {...Object.fromEntries(Object.entries(changed).map(([id, n]) => [`${names[id] || ''} ${id}`, Math.abs(n)])), ...Object.fromEntries(Object.entries(taken).filter(([, n]) => n > 0))};
    return claims(tail).filter(({n, atMost, unit}) => {
        if (/^(min|minutes?)\b/.test(unit)) return n !== minutes;
        if (/^h\b/.test(unit)) return n * 60 !== minutes;
        const want = words(unit), named = Object.entries(seen).filter(([key]) => want.length && want.every(w => words(key.replace(/[._]/g, ' ')).includes(w))).map(([, v]) => v);
        const real = named.length ? named : Object.values(seen);
        return atMost ? named.some(v => v > n) : !real.includes(n) && !(want.length && !named.length && Object.values(stored()).includes(-n));
    }).map(c => `${c.n} ${c.unit}`);
}
// What a player could lose, counted here from the save itself: goods, effort, health, a wound, the door's charge.
const NOT_OURS = /\.debt$|^book\.ri_annexation\.(quarry_|stay$)/;
function holdings({plan}) {
    const out = {}, me = plan.state.actors.player, s = plan.state.simulation, world = plan.state.worlds[me.worldId]?.facts || {};
    for (const [key, n] of Object.entries(plan.gameplay.player.inventory)) { const id = JSON.parse(key).id; out[`item:${id}`] = (out[`item:${id}`] || 0) + n; }
    out['coins:coins'] = plan.external.money;
    for (const [key, n] of Object.entries(me.resources || {})) if (!NOT_OURS.test(key)) out[`resource:${key}`] = n;
    for (const [id, e] of Object.entries(s.energies?.player || {})) out[`energy:${id}`] = e.reserve;
    for (const id of ['health', 'stamina']) out[`vital:${id}`] = plan.vitals.player[id];
    for (const [id, v] of Object.entries(me.facts || {})) if (/\.(injury|injured|wound|splinters?)$/.test(id) && ['number', 'boolean'].includes(typeof v)) out[`wound:${id}`] = -Number(v);
    for (const [id, n] of Object.entries(world)) if (/charge$/.test(id) && typeof n === 'number') out[`store:${id}`] = n;
    return out;
}
const effort = key => /^(vital|energy):/.test(key);
/** What one played act cost for good (`lost`), and what it held and gave back (`lent`). Rest during the work never hides effort it began with. */
function costOf(life, begun, game, without) {
    const was = holdings(life), then = holdings(begun), twin = holdings(without), now = holdings(game), lost = {}, lent = {};
    for (const key of new Set([...Object.keys(was), ...Object.keys(twin), ...Object.keys(now)])) {
        const first = (was[key] || 0) - (then[key] || 0), whole = (twin[key] || 0) - (now[key] || 0), n = Math.round((effort(key) ? Math.max(first, whole) : whole) * 1e6) / 1e6;
        if (n > 0) lost[key] = n; else if (n < 0 && first > 0) lost[key] = first; else if (first > 0) lent[key] = first; // more came back than went in: it was spent, and pay came in after
    }
    const early = {}; for (const key of Object.keys(was)) if (was[key] > (then[key] || 0) && begun !== game) early[key] = was[key] - (then[key] || 0);
    return {lost, lent, early};
}
/** An act's own row as a player reads it before pressing: the tags of Short rows, {'item:x': {text, use}}, or the words of Full rows. */
function rowOf(life, id, rows = 'short') {
    const tags = {}; let row = null, words = '', quote = '', price = '';
    setDisplaySettings({'panel.feel.story': rows});
    try { withPanelDom(({host, document}) => {
        const make = document.createElement; document.createElement = tag => Object.assign(make(tag), {ownerDocument: document, style: {setProperty() {}}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}}); document.createElementNS = (_, tag) => document.createElement(tag);
        const panel = createStructuredPackPanel({read: () => life.view(), command() {}});
        row = find(host, d => d.structuredRow === id);
        const walk = el => { if (el.dataset.takes) tags[el.dataset.takes] = {text: el.textContent.trim(), use: el.dataset.cost}; words += ` ${el.textContent || ''}`; if (/quote/.test(el.className || '')) quote = el.textContent || ''; if (/-costs$/.test(el.id || '')) price = el.textContent || ''; el.children.forEach(walk); }; if (row) walk(row); panel.destroy();
    }); } finally { setDisplaySettings({'panel.feel.story': 'full'}); }
    return row ? {tags, words, quote, price, pupil: !!life.view().pupil} : null;
}
const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], saysIt = (label, n) => label.split(/ · |: /).slice(1).join(' ').split(/[ ,]+/).some(w => Number(w) === n || NUMBER.indexOf(w) === n);
const stems = text => text.toLowerCase().split(/[^a-z’']+/).filter(w => w.length > 2).map(w => w.replace(/leaves$/, 'leaf').replace(/loaves$/, 'loaf').replace(/ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/s$/, ''));
/** The words of Full rows: "costs" names only what you lose, "needs" only what you bring and keep, each thing once and in a player's words. */
function sentenceFaults({quote, words, price, pupil}, ways, names) {
    const out = [], clause = verb => (quote.split(' · ').find(p => p.startsWith(verb + ' ')) || '').slice(verb.length + 1).split(', ').filter(Boolean), costs = clause('costs'), needs = clause('needs');
    const names_ = key => stems(names[key.slice(key.indexOf(':') + 1)] || ''), has = (list, key) => { const want = names_(key); return want.length && list.some(part => { const got = stems(part); return want.length === got.filter(w => w !== 'pair').length && want.every(w => got.includes(w)); }); };
    if (!price) out.push('Details has no price line'); const said = `${quote} ${price}`.match(/to recipient|Entrust|custody|\bheld\b[^.]*\bfor this work|\d+ × |None quoted|Inputs:|local resource/); if (said) out.push(`says "${said[0]}"`);
    for (const list of [costs, needs]) for (const part of new Set(list)) if (list.filter(p => p === part).length > 1) out.push(`says "${part}" twice`);
    const lost = new Set(ways.flatMap(w => Object.keys(w.lost))), lent = new Set(ways.flatMap(w => Object.keys(w.lent)).filter(key => !lost.has(key)));
    if (/Costs nothing/.test(words) && lost.size) out.push(`says it costs nothing, but it takes ${[...lost]}`); if (pupil) return out; // the desk writes its own short lines
    for (const key of lost) if (has(needs, key)) out.push(`"needs ${needs}" but ${key} is gone afterwards`);
    for (const key of lent) { if (has(costs, key)) out.push(`"costs ${costs}" but ${key} comes back`); else if (key.startsWith('item:') && !has(needs, key)) out.push(`never says it needs ${key}`); }
    return out;
}
/** Hold the tags against every way the act can go. */
function rowFaults(command, {tags, words}, full, ways) {
    const out = [], early = ways[0].early, late = ways.flatMap(w => Object.keys(w.lost)).filter(key => !early[key]);
    if (late.length && /None quoted/.test(full.words)) out.push(`Details says no price, but it takes ${late}`);
    // The pupil's desk writes its own short lines and keeps the price under More.
    if (full.pupil && !Object.keys(tags).length) { for (const [key, n] of Object.entries(ways[0].lost)) if (!full.words.split(/[ ,.]+/).includes(String(n))) out.push(`More never says it takes ${n} of ${key}`); return out; }
    const ofWay = key => ways.map(w => w.lost[key] || 0);
    for (const key of new Set(ways.flatMap(w => Object.keys(w.lost)))) {
        const tag = tags[key] || (key.startsWith('item:') ? tags['item:?'] : null), amounts = ofWay(key), sure = amounts.every(n => n === amounts[0]);
        if (!tag) { if (!sure || !saysIt(command.label, amounts[0])) out.push(`never says it can take ${key} (${amounts})`); }
        else if (tag.use === 'may') { if (/\d/.test(tag.text)) out.push(`"${tag.text}" puts a number on what is not settled`); }
        else if (['borrows', 'time'].includes(tag.use) || !sure) out.push(`"${tag.text}" but it takes ${amounts} of ${key}`);
        else if (!key.startsWith('wound:') && Number(tag.text.match(/\d[\d.]*/)?.[0]) !== amounts[0]) out.push(`"${tag.text}" but it takes ${amounts[0]}`);
    }
    for (const [key, tag] of Object.entries(tags)) {
        if (tag.use === 'borrows') { if (!ways.every(w => w.lent[key])) out.push(`"${tag.text}" but it is not lent and given back`); }
        else if (tag.use === 'each') continue; // an order's price comes due later: see the test below
        else if (key === 'item:?') { if (!ways.some(w => Object.keys(w.lost).some(k => k.startsWith('item:') && !tags[k]))) out.push(`"${tag.text}" but nothing more was taken`); }
        else if (!ofWay(key).some(n => n > 0)) out.push(`"${tag.text}" but nothing was taken`);
    }
    return out;
}
const tailOf = (line, label) => { const at = label.indexOf(' · '); return at > 0 && line.includes(label.slice(at)) ? label.slice(at + 3) : ''; };

/** Press the action's own button and play it out; `midway` may interfere once the work is half done. */
function play(life, id, {midway = null, times = 1} = {}) {
    let game = life, begun = life, line = '';
    withPanelDom(({host, tick, document}) => {
        const make = document.createElement; document.createElement = tag => Object.assign(make(tag), {ownerDocument: document, style: {setProperty() {}}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}}); document.createElementNS = (_, tag) => document.createElement(tag);
        const panel = createStructuredPackPanel({read: () => game.view(), command: r => { game = r.type === 'cancel' ? game.cancel(r.jobId) : game.start(r.id); }});
        const button = find(host, d => (times > 1 ? d.structuredRepeat : d.structuredAction) === id);
        if (!button || button.disabled) throw Error('out of reach');
        button.click(); begun = game;
        for (let i = 0; i < times; i++) {
            const job = game.jobs.find(j => j.commandId === id); if (!job) break;
            if (midway) {
                game = game.step(Math.floor((job.due - game.plan.state.clock) / 2)); tick();
                midway({cancel: () => find(host, d => d.structuredCancel === job.id).click(), move: place => { game = game.moved(place); }});
            }
            const left = game.jobs.find(j => j.id === job.id); if (left) game = game.step(left.due - game.plan.state.clock);
            tick();
        }
        line = find(host, d => 'said' in d)?.textContent || ''; panel.destroy();
    });
    return {game, begun, line};
}
const names = new Map(), namesOf = life => names.get(life.d.id) || names.set(life.d.id, life.view().itemNames).get(life.d.id);
function measure(life, id, options) {
    const mark = recordMark(), {game, begun, line} = play(life, id, options), records = recordsSince(mark).filter(r => r.kind === 'job' && r.commandId === id);
    const minutes = game.plan.state.clock - life.plan.state.clock, without = minutes ? life.step(minutes) : life;
    return {game, line, records, minutes, cost: costOf(life, begun, game, without), changed: less(purse(game), purse(without)), taken: less(body(life), body(begun)), stored: () => less(stores(begun.plan.state.simulation), stores(life.plan.state.simulation)), names: namesOf(life),
        bank: describeSpend(idle, idle, records).join(' ')};
}
const recorded = records => { const out = {}; for (const r of records) for (const [rows, sign] of [[r.spent, -1], [r.gained, 1]]) for (const x of rows) if (!['vital', 'energy', 'xp'].includes(x.kind)) out[x.id] = (out[x.id] || 0) + sign * x.amount; return Object.fromEntries(Object.entries(out).filter(([, n]) => n)); };

const tally = {}, faults = [];
const fault = (what, id, detail) => faults.push(`${what} · ${id}: ${detail}`);

function finished(life, command, outcome) {
    const r = measure(life, command.id), at = `${command.id}${outcome ? ` (${outcome.slice(life.whole.id.length + 1)})` : ''}`;
    if (r.records.length !== 1) { fault('one record', at, `${r.records.length} records, "${r.line}"`); return r; }
    const [job] = r.records;
    try { assert.deepEqual(recorded(r.records), r.changed); } catch { fault('record', at, `says ${JSON.stringify(recorded(r.records))}, really ${JSON.stringify(r.changed)}`); }
    for (const [place, line] of [['panel', r.line], ['bank', r.bank]]) {
        const tail = tailOf(line, command.label), wrong = command.id === EMPTY_START ? [] : untrue(tail, r);
        if (wrong.length) fault(place, at, `"${line}" but really ${JSON.stringify({minutes: r.minutes, changed: r.changed, taken: r.taken})}`);
        if (tail && (job.worked === false || job.status !== 'completed')) fault(place, at, `still promises "${tail}" though it ${job.status === 'completed' ? 'did not come off' : 'was ' + job.status}`);
    }
    return r;
}
function unfinished(life, command, how, midway) {
    const r = measure(life, command.id, {midway}), at = `${command.id} (${how})`, [job] = r.records;
    if (!job) { fault('one record', at, `no record, "${r.line}"`); return; }
    tally[job.status === 'completed' ? `${how}, still finished` : how] = (tally[job.status === 'completed' ? `${how}, still finished` : how] || 0) + 1;
    try { assert.deepEqual(recorded(r.records), r.changed); } catch { fault('record', at, `says ${JSON.stringify(recorded(r.records))}, really ${JSON.stringify(r.changed)}`); }
    if (job.status === 'completed') return;
    if (/^Done|times|\+\d|−\d/.test(r.line) || tailOf(r.line, command.label)) fault('panel', at, `"${r.line}"`);
    if (/came back/.test(r.line) && Object.values(r.changed).some(n => n < 0)) fault('panel', at, `"${r.line}" but ${JSON.stringify(r.changed)} is gone`);
    if (/is gone/.test(r.line) && !job.spent.length) fault('panel', at, `"${r.line}" but nothing was lost`);
    if (/Finished/.test(r.bank)) fault('bank', at, `"${r.bank}"`);
}
function repeated(life, command) {
    const r = measure(life, command.id, {times: 2}), done = r.records.filter(x => x.status === 'completed'); if (done.length < 2) return;
    tally.repeated = (tally.repeated || 0) + 1;
    if (!/^Done: /.test(r.line) || !/ 2 times in /.test(r.line)) return; // a life with its own words for the batch
    for (const [, name, sign, n] of r.line.matchAll(/(?:^|[,.] )([^,.]+?) ([+−])(\d+)(?=[,.])/g)) {
        const id = Object.keys(r.names).find(k => r.names[k] === name), real = r.changed[id] || 0;
        if (real !== (sign === '+' ? 1 : -1) * n) fault('repeat', command.id, `"${name} ${sign}${n}", really ${real}`);
    }
    for (const [id, n] of Object.entries(r.changed)) if (r.names[id] && !r.line.includes(`${r.names[id]} ${n > 0 ? '+' : '−'}${Math.abs(n)}`)) fault('repeat', command.id, `leaves out ${r.names[id]} ${n}: "${r.line}"`);
}

test('every number on every job\'s line, in every life, is what that job really did', t => {
    const reached = new Set(), all = [];
    for (const d of lives.values()) {
        if (process.env.LIFE && !process.env.LIFE.split(',').includes(d.id)) continue;
        const base = Life.begin(d, 1).adoptAll(), mine = commandsOf(d).filter(c => c.actorId === 'player'), chapters = [d.simulation.commands, ...(d.extensions || []).map(e => e.commands || [])];
        all.push(...mine);
        // One act, tried from one moment and checked in full: the life as it stands afterwards, or null when that moment does not allow it.
        const tried = (from, command) => {
            const was = registry.simulation.commands.get(command.id); let onward = null;
            try {
                const ways = [], seen = from.within(command); const shown = seen.can(command.id) ? rowOf(seen, command.id) : null, full = shown && rowOf(seen, command.id, 'full');
                for (const outcome of command.outcomes?.length ? command.outcomes.map(o => o.id) : [null]) {
                    const ready = from.within(command, outcome); if (!ready.can(command.id)) throw Error('out of reach'); const r = finished(ready, command, outcome); ways.push(r.cost);
                    tally[r.minutes ? 'jobs finished' : 'instant actions'] = (tally[r.minutes ? 'jobs finished' : 'instant actions'] || 0) + 1;
                    if (r.records[0]?.worked === false) tally['did not come off'] = (tally['did not come off'] || 0) + 1;
                    if (outcome && outcome !== command.outcomes[0].id) continue;
                    onward = new Life(d, r.game.plan, base.record, base.base);
                    if (!r.minutes) continue;
                    if (r.minutes > 1 && was.cancellation !== 'none') unfinished(ready, command, 'cancelled', now => now.cancel());
                    if (r.minutes > 1 && was.completionCoLocated) unfinished(ready, command, 'moved away', now => now.move(d.locations.find(l => l.id !== command.location)?.id || 'Village'));
                    if (command.queueRepeatable !== false && !command.once) try { repeated(ready, command); } catch (e) { if (e.message !== 'out of reach') throw e; }
                }
                if (shown) { tally['tags read'] = (tally['tags read'] || 0) + 1; for (const f of [...rowFaults(command, shown, full, ways), ...sentenceFaults(full, ways, namesOf(from))]) fault('tag', command.id, f); } else (tally.untagged ||= []).push(command.id);
                reached.add(command.id); return onward;
            } catch (error) { (tally.why ||= {})[error.message.slice(0, 90)] = ((tally.why ||= {})[error.message.slice(0, 90)] || 0) + 1; return null; }
            finally { registry.simulation.commands.set(command.id, was); }
        };
        for (const commands of chapters) {
            // A chapter's later work needs what its earlier work left behind, so the life goes on from each action that came off.
            let life = base, left = commands.filter(c => mine.includes(c)), before;
            do {
                before = left.length;
                for (const command of [...left]) for (const from of life === base ? [life] : [life, base]) {
                    const onward = tried(from, command); if (!reached.has(command.id)) continue;
                    if (onward && from === life && commands !== d.simulation.commands) life = onward;
                    left = left.filter(c => c !== command); break;
                }
            } while (left.length && left.length < before);
        }
        // What is still out of reach waits on another chapter, or on a stage of its own route that the walk has already left. So live the
        // life through once, every chapter in order, and at each moment try what is left of the route just worked on.
        const route = c => c.id.slice(0, c.id.lastIndexOf('.')), missing = () => mine.filter(c => !reached.has(c.id)), lived = new Set(); let life = base, count = -1;
        const near = (moment, way) => { for (const c of missing()) if (route(c) === way && !reached.has(c.id)) { const next = tried(moment, c); if (next) near(next, way); } };
        const live = (from, command) => {
            if (!reached.has(command.id)) return tried(from, command); const was = registry.simulation.commands.get(command.id);
            try { const ready = from.within(command); if (!ready.can(command.id)) return null; const begun = ready.start(command.id), job = begun.jobs.find(j => j.commandId === command.id); return new Life(d, (job ? begun.step(job.due - begun.plan.state.clock) : begun).plan, base.record, base.base); }
            catch { return null; } finally { registry.simulation.commands.set(command.id, was); }
        };
        for (let round = 0; round < 4 && missing().length && reached.size !== count; round++) { count = reached.size; for (const c of mine) if (!lived.has(c.id)) { const next = live(life, c); if (next) { lived.add(c.id); life = next; near(next, route(c)); } } }
        const timed = mine.filter(c => c.duration);
        t.diagnostic(`${d.id}: ${mine.filter(c => reached.has(c.id)).length} of ${mine.length} actions, ${timed.filter(c => reached.has(c.id)).length} of ${timed.length} timed`);
    }
    const {why, ...counts} = tally;
    t.diagnostic(`${reached.size} of ${all.length} reached. ${JSON.stringify(counts)}`);
    t.diagnostic(`not reached: ${all.filter(c => !reached.has(c.id)).map(c => c.id).join(' ')}`);
    if (process.env.WHY) t.diagnostic(JSON.stringify(why, null, 1));
    if (!process.env.LIFE) assert.ok(reached.size >= 1300 && counts['did not come off'] >= 20 && counts['moved away'] >= 500 && counts.cancelled >= 500, `The walk reaches too little to prove anything: ${reached.size} actions, ${JSON.stringify(counts)}`);
    assert.equal(faults.length, 0, `${faults.length} untrue:\n${faults.join('\n')}`);
});

// An order costs nothing when it is given and something each time it runs. Give each one with its Gu in care and food in the bag, live to
// the minute it first falls due, and compare with the same life that never gave it.
test('a standing order\'s tag is what one round of it takes', t => {
    const d = [...lives.values()].find(x => x.id === 'book.ri.keeper'), base = Life.begin(d, 1).adoptAll(), orders = commandsOf(d).filter(c => /\.order(_|\.).*[._]on$/.test(c.id)), seen = [];
    const press = (life, id) => { const c = commandsOf(d).find(x => x.id === id), was = registry.simulation.commands.get(id); try { const ready = life.within(c), next = ready.start(id), job = next.jobs.find(j => j.commandId === id); const done = job ? next.step(job.due - next.plan.state.clock) : next; return new Life(d, done.plan, life.record, life.base); } finally { registry.simulation.commands.set(id, was); } };
    for (const command of orders) {
        const slot = command.id.match(/\.order[_.]([a-z]+)_/)[1], took = commandsOf(d).find(c => c.id === `book.ri.keeper.take_${slot}` || c.id === `book.ri.keeper.adopt_${slot}`);
        let life = base; if (took) life = press(life, took.id);
        const was = registry.simulation.commands.get(command.id), view = life.within(command), {tags} = rowOf(view, command.id); registry.simulation.commands.set(command.id, was);
        const plan = structuredClone(life.plan), bag = plan.gameplay.player.inventory;
        for (const item of d.items) if (Object.keys(tags).includes(`item:${item.id}`)) bag[JSON.stringify({id: item.id})] = 99;
        for (const e of Object.values(plan.state.simulation.energies.player)) e.reserve = e.policy.capacity;
        life = new Life(d, plan, life.record, life.base);
        const without = life, given = press(life, command.id);
        assert.ok(Object.keys(tags).length, `${command.id} has no tag`);
        for (const [key, tag] of Object.entries(tags)) {
            const every = / a day$/.test(tag.text) ? 1440 : 1440 * Number(tag.text.match(/every (\d+) days$/)?.[1]);
            // Essence refills by the hour and stops when full, which would hide what the round took. Drain it just before.
            const drained = life => { const near = life.step(every - 30), plan = structuredClone(near.plan); for (const e of Object.values(plan.state.simulation.energies.player)) e.reserve = 3; return new Life(d, plan, near.record, near.base).step(30); };
            const spent = (holdings(drained(without))[key] || 0) - (holdings(drained(given))[key] || 0);
            if (spent) { seen.push(command.id); assert.equal(spent, Number(tag.text.match(/^\d+/)[0]), `${command.id} says "${tag.text}"`); }
        }
    }
    t.diagnostic(`${orders.length} orders, ${seen.length} seen running: ${seen.join(' ')}`);
    assert.ok(seen.length >= orders.length, `only ${seen.length} orders ran`);
});

// A bare number the player can lose needs a name a player can read, and a new wound needs to be known as one.
test('every nameless number an act can take has a name', () => {
    for (const d of lives.values()) {
        for (const c of commandsOf(d).filter(x => x.actorId === 'player')) for (const e of [...c.costs || [], ...c.effects || [], ...(c.outcomes || []).flatMap(o => o.effects || [])])
            if (e.type === 'resource' && !e.native && e.amount < 0 && [undefined, null, 'player', '$actor'].includes(e.actor)) assert.ok(namedResource(e.key), `${c.id} takes ${e.key}, which src/job_takes.js does not name`);
        for (const x of d.expeditions || []) if (x.injuryKey) assert.ok(namedWound(x.injuryKey), `${x.injuryKey} is a wound src/job_takes.js does not name`);
    }
});
