// "Costs" is for what is gone afterwards, "needs" for what you keep. Each line here is held against what the game really takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/native_battle.js';
import {expeditionRegistry as registry} from '../src/expedition_content.js';
import {joinField, fieldContext} from '../scripts/field_fixtures.mjs';
import {beginTempoFight, commitTempoMove, tempoView} from '../src/tempo_fight.js';
import {startNeighbors, neighborWorld, neighborAction, neighborView} from '../src/neighbors.js';
import {CHAPTERS} from '../src/neighbors_content.js';
import {createAgingContactPanel} from '../src/aging_contact_ui.js';
import {freshAging, stepAging, treat, agingView, DAY} from '../src/aging_contact.js';
import {guCareRows} from '../src/ready_sources.js';
import {RI_DAY_DIETS} from '../src/ri_lead_day_facts.js';
import {guLeadDay} from '../src/world_packs/book_gu_lead_day.js';
import {withPanelDom} from './helpers/mini_dom.mjs';

const NEEDS = /\bneeds?\b/i, COSTS = /\bcosts\b/i;

test('a neighbour\'s request says "costs" for the coins and goods it takes, and "needs" only for the skill you keep', () => {
    const c = (day, over) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, clock: day * 1440, calendarMinute: day * 1440, day, money: 0, have: () => 0, level: () => 0, ...over});
    const rich = {money: 1000, have: () => 50, level: () => 99}, seen = new Set(), all = Object.entries(CHAPTERS).flatMap(([id, x]) => x.help.map(o => ({o, key: `help:${id}:${o.id}`})));
    // Walk many villages, taking a different way in each time, and look at every request that comes up.
    for (let way = 0; way < 12; way++) {
        let state = startNeighbors(1);
        for (let day = 1; day <= 60; day++) for (const [who, open] of Object.entries(neighborWorld(state, day).open)) {
            const rows = frame => neighborView(state, frame).people.find(p => p.id === who)?.trouble?.options || [];
            const poor = rows(c(day)), skilled = rows(c(day, {level: () => 99}));
            poor.forEach((row, i) => {
                const {o} = all.find(x => x.key === row.id), done = neighborAction(state, c(day, rich), row.id); if (!done.ok) return;
                const paid = -done.native.money > 0 || done.native.items.some(x => x.spend); seen.add(row.id);
                // The price stands beside the button once; the reason only says what you're short of.
                if (paid) { assert.match(skilled[i].reason, /^You have (\d|nothing)/, row.id); assert.doesNotMatch(`${skilled[i].cost} ${skilled[i].reason}`.replace(/needs \w+ \d+/, ''), NEEDS, row.id); }
                for (const it of done.native.items.filter(x => x.spend)) assert.match(skilled[i].cost, new RegExp(`\\b${it.count} `), row.id);
                if (o.skill) { if (row.reason) assert.match(row.reason, new RegExp(`^Needs ${o.skill[0]} ${o.skill[1]}`)); assert.match(row.cost, new RegExp(`needs ${o.skill[0]} ${o.skill[1]}`), row.id); }
                else assert.doesNotMatch(`${row.cost} ${row.reason}`, NEEDS, row.id);
            });
            const open_ = poor.map(r => r.id).filter(id => !all.find(x => x.key === id).o.work), pick = open_[(way + day) % (open_.length || 1)], done = pick && way && neighborAction(state, c(day, rich), pick);
            if (done?.ok) state = done.state;
        }
    }
    const missed = all.filter(({o, key}) => !o.retired && (o.coins || o.items || o.skill) && o.regard === undefined && !seen.has(key)).map(x => x.key);
    // Wend's split boards only come if Harl is hurt while the first roof still leaks, which no walk here meets. Its price goes through the same line.
    assert.deepEqual(missed.filter(key => key !== 'help:wend.salvage:stock'), [], 'every request with a price or a skill was looked at');
});

test('the healer\'s care says it costs the coins it takes', () => withPanelDom(({document, host}) => {
    const create = document.createElement; document.createElement = tag => Object.assign(create.call(document, tag), {addEventListener() {}});
    let state = {...freshAging(), lastAge: 44}, age = 44, clock = 0;
    while (age < 60) { age += .25; clock += 90 * DAY; state = stepAging(state, {age, clock, minutes: 90 * DAY, worldId: 'base.frontier', inVillage: true}).state; }
    const view = agingView(state, {age, clock, worldId: 'base.frontier'}), {id, cost} = view.conditions[0], took = treat(state, id, clock, cost).paid; assert.equal(took, cost); assert.ok(took > 0);
    createAgingContactPanel({read: () => ({view, contacts: [], here: true, money: took - 1, enrolled: true, credit: null}), commands: {}, stances: {}});
    const find = n => n.dataset?.agingTreat === id ? n : n.children.map(find).find(Boolean), button = find(host); assert.ok(button?.disabled);
    assert.match(button.title, new RegExp(`Costs ${took} coins; you have ${took - 1}\\.`)); assert.doesNotMatch(button.title, NEEDS);
}));

test('a fight move says it costs the stamina, essence or petals it uses up', () => {
    const stats = {attack_points: 45, agility: 5, intuition: 5, defense: 0, attack_count: 1, crit_rate: 0, crit_multiplier: 1.5, stamina_efficiency: 1}, profile = {stats, attackPower: 8, shield: 0, shieldSkill: 0, emptyStaminaMultiplier: .5};
    const kit = {moonblade: {label: 'Moonblade', text: 'A crescent of light.', cost: 5, power: 1.6, spends: {essence: 4}, why: 'Moonglow Gu.'}, disarm: {label: 'Expelliarmus', text: 'A red flash.', cost: 5, power: 1, needs: {wand: 1}, why: 'A spell.'}};
    const fight = over => { const p = joinField(), context = fieldContext(p, 'Village', {vitals: {player: {health: 60, max_health: 60, stamina: 60, max_stamina: 60}}});
        const plan = beginTempoFight(p.state, registry, context, {id: 'words', title: 'Words', stakes: {preset: 'brawl'}, fighters: [
            {id: 'player', side: 'a', name: 'You', hp: 42, maxHp: 60, torn: 10, speed: 200, stamina: 60, maxStamina: 60, profile, moves: ['tend', 'bind_wound', 'moonblade', 'disarm'], kit, means: {essence: 20, wand: 1}, meansLabels: {essence: 'essence', wand: 'the wand'}, ...over},
            {id: 'foe', side: 'b', name: 'The sentry', hp: 30, maxHp: 30, speed: 35, stamina: 30, profile: {...profile, attackPower: .2}, moves: ['jab']}]});
        return {plan, context, me: plan.state.simulation.sessions.player.nativeBattle.fighters.player, row: id => tempoView(plan.state.simulation.sessions.player.nativeBattle).moves.find(m => m.id === id)}; };
    const poor = fight({stamina: 1, means: {essence: 3}}), full = fight();
    for (const [id, of] of [['tend', f => f.stamina], ['bind_wound', f => f.stamina], ['moonblade', f => f.means.essence]]) {
        const after = commitTempoMove(full.plan.state, registry, full.context, {moveId: id}), took = of(full.me) - of(after.state.simulation.sessions.player.nativeBattle.fighters.player), row = poor.row(id);
        assert.ok(took > 0, `${id} takes ${took}`); assert.equal(row.usable, false); assert.match(row.why, new RegExp(`^Costs ${took} `), id); assert.doesNotMatch(`${row.why} ${row.text || ''}`, NEEDS, id);
    }
    assert.match(poor.row('disarm').why, /You (need|have no)/, 'a wand is kept, so it is still something you need');
});

test('a hungry Gu\'s meal says it costs the food it eats', () => {
    for (const d of RI_DAY_DIETS) {
        const command = guLeadDay.commands.find(x => x.id.endsWith(`.feed_${d.slot}`)), eaten = -(command.costs.find(e => e.type === 'item' && e.key.includes(d.food))?.amount || 0); assert.equal(eaten, d.perMeal, d.slot);
        const state = {clock: 100_000, actors: {player: {worldId: 'book.ri.lead.world', facts: {}}}, simulation: {knowledge: {player: {}}, owners: {player: {}}}};
        const row = guCareRows(state, {[JSON.stringify({id: d.gu})]: 1}, () => true).find(r => r.id === d.slot); assert.ok(row, d.slot);
        assert.match(row.gap, new RegExp(`^costs ${eaten} .*; you have 0$`), d.slot); assert.doesNotMatch(row.gap, NEEDS, d.slot);
    }
});
