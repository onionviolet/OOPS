// The faults the cost tags were found with, each played in its own life. The every-life test holds all of them together.
import test from 'node:test';
import assert from 'node:assert/strict';
import {commandsOf, everyLife, Life, registry} from './helpers/every_life.mjs';
import {costTags, priceWords, lateWords, shortNames} from '../src/ui/cost_chips.js';
import {describeTakes} from '../src/job_takes.js';
import {recordMark, recordsSince} from '../src/job_records.js';
import {withPanelDom} from './helpers/mini_dom.mjs';
import {createStructuredPackPanel} from '../src/structured_pack_ui.js';
import '../src/ui/feel_finish.js';
import {setDisplaySettings} from '../src/display_settings.js';

const lives = [...(await everyLife()).values()];
const lifeWith = id => Life.begin(lives.find(d => commandsOf(d).some(c => c.id === id)), 1).adoptAll();
const act = (life, id) => life.view().actions.find(a => a.id === id), namesIn = life => shortNames(life.view().actions.flatMap(a => a.takes.map(t => t.label)));
const tags = (life, id) => costTags(act(life, id), namesIn(life)).filter(t => t.kind !== 'time').map(t => t.text);
const settle = life => { const job = life.jobs[0]; return job ? life.step(job.due - life.plan.state.clock) : life; };
const within = (id, use) => { const life = lifeWith(id), command = commandsOf(life.d).find(c => c.id === id), was = registry.simulation.commands.get(id); try { return use(life.within(command)); } finally { registry.simulation.commands.set(id, was); } };

test('the Second Trial names its health and its injury, before and after', () => {
    assert.deepEqual(within('book.ss.trial.steady', l => tags(l, 'book.ss.trial.steady')), ['10 health']);
    within('book.ss.trial.rushed', life => {
        assert.deepEqual(tags(life, 'book.ss.trial.rushed'), ['25 health', 'an injury']);
        assert.deepEqual(priceWords(act(life, 'book.ss.trial.rushed')), ['costs 25 health, an injury']);
        const mark = recordMark(), after = settle(life.start('book.ss.trial.rushed')), [record] = recordsSince(mark).filter(r => r.kind === 'job');
        assert.equal(life.plan.vitals.player.health - after.plan.vitals.player.health, 25);
        assert.equal(lateWords(record.late, {}), ' It took 25 health and left an injury.');
        assert.equal(lateWords(record.late, {}, '', 'You survived, injured.'), ' It took 25 health.', 'the story has already said so');
    });
});

test('things that share a name are never added up, and a debt you clear is no price', () => {
    assert.deepEqual(within('book.hp.trade.repay', l => tags(l, 'book.hp.trade.repay')), ['6 trade units']);
    assert.deepEqual(within('book.ri_rebirth.return', l => tags(l, 'book.ri_rebirth.return')).sort(), ['1 Gu', '1 body', '3 primeval essence', '3 ranks of cultivation']);
    const row = id => ({kind: 'item', id, label: 'Shard', amount: 2, use: 'uses', listed: true});
    assert.deepEqual(costTags({takes: [row('a'), row('b')]}).map(t => t.text), ['2 shards', '2 shards']);
});

test('a keepsake that comes back is borrowed, and a price the act already states is not said twice', () => {
    assert.deepEqual(within('book.ss.apprentice.study', l => tags(l, 'book.ss.apprentice.study')), ['needs 1 keepsake']);
    assert.deepEqual(within('book.ss.apprentice.fit_coat', l => tags(l, 'book.ss.apprentice.fit_coat')), []);
    assert.deepEqual(costTags({label: 'Sell a fruit · receive 1 stone', takes: [{kind: 'item', id: 'stone', label: 'Stone', amount: 1, use: 'uses'}]}).map(t => t.text), ['1 stone'], 'pay is not a price');
    assert.deepEqual(costTags({label: 'Take in a Little Light Gu · 2 stones, 1 essence', takes: [{kind: 'item', id: 'stone', label: 'Primeval stone', amount: 2, use: 'gives', listed: true}]}), []);
});

test('the inn\'s shelf charges its keeper for putting a plate up and for lifting it down', () => {
    const P = 'book.twi.preservation.', order = commandsOf(lifeWith(P + 'shelf').d).map(c => c.id); let life = lifeWith(P + 'shelf');
    const reserve = l => Object.values(l.plan.state.simulation.energies.player).reduce((n, e) => n + e.reserve, 0), paid = {};
    for (const id of order) { if (!life.can(id)) continue; const said = tags(life, id), before = reserve(life), begun = life.start(id); paid[id.slice(P.length)] = [said, before - reserve(begun)]; life = settle(begun); }
    for (const step of ['shelf', 'retrieve']) { const [said, took] = paid[step]; assert.ok(took > 0, `${step} takes effort`); assert.ok(said.some(t => t.startsWith(`${took} `)), `${step} says ${said}, took ${took}`); }
    assert.ok(paid.shelf[0].includes('2 effort') && paid.shelf[0].includes('leave 1 plate'), `a plate set down is no price: ${paid.shelf[0]}`);
});

test('an outcome that only sometimes costs says may, with no number, and keeps the story\'s own surprise', () => {
    const state = {simulation: {energies: {player: {}}}}, start = new Map(), branches = [new Map([['vital:health', -5]]), new Map()];
    assert.deepEqual(costTags({takes: describeTakes({id: 'x'}, {start, branches}, state)}).map(t => t.text), ['may cost health']);
    const lycan = 'book.ri.lead.lightning_lycan.flee_the_lightning_lycan', said = within(lycan, l => costTags(act(l, lycan), namesIn(l)));
    assert.ok(said.some(t => t.text === 'may cost a Gu')); assert.doesNotMatch(JSON.stringify(said), /thunder.shield/i);
});

test('a price stays on the row while the act is out of reach', () => {
    const life = lifeWith('book.ss.trial.steady'), id = 'book.twi.door.out_first', door = lifeWith(id), view = within(id, l => { const plan = structuredClone(l.plan); return new Life(l.d, plan, l.record, {...l.base, busy: true}, l.whole).view(); });
    const a = view.actions.find(x => x.id === id); assert.equal(a.eligible, false); assert.match(costTags(a).map(t => t.text).join(), /door charge/); assert.ok(life && door);
    within('warmhand.warm', l => { const v = new Life(l.d, structuredClone(l.plan), l.record, {...l.base, busy: true}, l.whole).view().actions.find(x => x.id === 'warmhand.warm'); assert.deepEqual(costTags(v).map(t => t.text), ['1 loaf', 'some stamina']); });
});

test('a price only a rehearsal can find stays on its row while another job runs', () => {
    const id = 'book.twi.preservation.shelf', life = lifeWith(id), busy = new Life(life.d, structuredClone(life.plan), life.record, {...life.base, busy: true}, life.whole); let now = life;
    setDisplaySettings({'panel.feel.story': 'short'});
    try { withPanelDom(({host, document, tick}) => {
        const make = document.createElement; document.createElement = tag => Object.assign(make(tag), {ownerDocument: document, style: {setProperty() {}}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}}); document.createElementNS = (_, tag) => document.createElement(tag);
        const panel = createStructuredPackPanel({read: () => now.view(), command() {}}), find = (el, match) => match(el) ? el : el.children.map(c => find(c, match)).find(Boolean);
        const read = () => { const out = [], walk = el => { if (el.dataset.takes) out.push(el.textContent.trim()); el.children.forEach(walk); }; walk(find(host, el => el.dataset.structuredRow === id)); return out.sort(); };
        const before = read(); assert.ok(before.length); now = busy; tick(); assert.deepEqual(read(), before); panel.destroy();
    }); } finally { setDisplaySettings({'panel.feel.story': 'full'}); }
});

test('only what comes back exactly was lent; what is spent in work that also pays you the same thing was spent', () => {
    const use = back => describeTakes({id: 'x'}, {start: new Map([['item:stone', 29]]), branches: [new Map([['item:stone', back]])]}, state, {stone: 'Primeval stone'}).map(t => [t.use, t.amount]);
    assert.deepEqual(use(29), [['borrows', 29]]); assert.deepEqual(use(39), [['uses', 29]]); assert.deepEqual(use(0), [['uses', 29]]);
});
