// "Costs" is for what is gone afterwards, "needs" for what you keep. This looks at every line the game can show for the one mistake
// that kept coming back: an amount of something the action uses up, called a need. tests/spent_never_needed.test.js plays the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {commandsOf, everyLife, registry} from './helpers/every_life.mjs';
import {structuredActionReasons, spentReason} from '../src/structured_action_reasons.js';
import {UNMET_REASON} from '../src/player_reasons.js';
import {quoteRoute, defineRoute} from '../src/travel_legs.js';
import {shortOfText} from '../src/crafting_visibility.js';
import {craftingRowsFromStates} from '../src/ready_sources.js';

const NEED = /\b(?:needs?|requires?)\b/i;
// What only ever leaves the player: a purse, a day's strength, a Gu keeper's fuel.
const SPENT = String.raw`(?:(?:whole |carried |native |actual |owned |current |primeval |workshop units of |measures of |more )*)(?:coins?|money|pence|stones?|stamina|essence|condensate)\b`;
const LINE = new RegExp(String.raw`\b(?:needs?|requires?) (?:\$\{[^}]*\}|\d[\d,]*|one|two|three|four|five|ten|an?) ${SPENT}`, 'i');
const files = (dir, out = []) => { for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const at = path.join(dir, e.name); if (e.isDirectory()) { if (!/world_packs|preview/.test(at)) files(at, out); } else if (/\.js$/.test(e.name)) out.push(at); } return out; };
// Someone else's wants, in their own story.
const STORY = /Sela needs eight coins|Sela explains that she needs eight coins/;

test('no line outside the stories calls coins, stamina or essence a need', () => {
    const found = [];
    for (const file of files('src')) fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const text = line.replace(/(^|\s)\/\/.*$/, '').replace(/^\s*\*.*$/, ''); if (LINE.test(text) && !STORY.test(text)) found.push(`${file}:${i + 1} ${LINE.exec(text)[0]}`);
    });
    assert.deepEqual(found, []);
});

test('a blocked action in any life says "costs" for what it takes, and "need" only for what you keep', async () => {
    const lives = await everyLife(), commands = [...new Set([...registry.simulation.commands.values(), ...[...lives.values()].flatMap(commandsOf)])], wrong = []; let turned = 0;
    const leaves = r => !r ? [] : [...(typeof r.reason === 'string' ? [r.reason] : []), ...(r.all || r.any || []).flatMap(leaves)];
    const COUNT = '(\\d[\\d,]*|a|an|one|two|three|four|five|ten|twenty|thirty-two|thirty-eight|sixty)', value = w => ({a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, twenty: 20, 'thirty-two': 32, 'thirty-eight': 38, sixty: 60})[w] ?? Number(w.replace(/,/g, ''));
    for (const c of commands) for (const reason of new Set([...(c.reason ? [c.reason] : []), ...leaves(c.requires)])) {
        const shown = structuredActionReasons(c, [reason], {}).join(' '); if (shown !== reason) { turned++; assert.match(shown, /^Costs | costs /, c.id); }
        // An amount still called a need must not be an amount the action takes.
        const took = (c.costs || []).filter(e => !e.actor || e.actor === 'player' || e.actor === '$actor').map(e => e.type === 'energy' ? e.output : e.count ?? -e.amount);
        for (const part of shown.split(/(?<=[.;]) /).filter(s => NEED.test(s))) for (const [, n, what] of part.matchAll(new RegExp(`\\b${COUNT} (${'(?:whole |primeval |parts of |jars of |raw |dried |tufts of |handling )*'}(?:stones?|essence|petals|lees|shards|moss|meat|merit|spirituality|pence|stamina|parts|practice|Qi|bundle))`, 'g')))
            if (took.includes(value(n))) wrong.push(`${c.id}: ${shown}`);
    }
    assert.deepEqual([...new Set(wrong)], []); assert.ok(turned > 60, `${turned} blocked reasons name a price`);
});

test('a price you cannot meet says what you hold, and a kept thing stays a need', () => {
    const key = JSON.stringify({id: 'moss'}), command = {id: 'x', requires: {all: [{fact: `item.${key}`, op: 'gte', value: 3, reason: 'You need 3 tufts of moss for this.'}]}, costs: [{type: 'item', actor: 'player', key, amount: -3}]};
    assert.deepEqual(structuredActionReasons(command, [UNMET_REASON], {[`item.${key}`]: 1}), ['Costs 3 tufts of moss; you have 1.']);
    assert.deepEqual(structuredActionReasons({...command, costs: []}, [UNMET_REASON], {[`item.${key}`]: 1}), ['You need 3 tufts of moss for this.']);
    assert.equal(spentReason('You need the bond you felt there before.', command, {}), 'You need the bond you felt there before.');
    const held = {...command, costs: [{type: 'item', actor: 'player', key, amount: -2}]}; assert.equal(spentReason('You need 3 tufts of moss.', held, {}), 'You need 3 tufts of moss.', 'three to hold, two to spend: not a price of three');
});

test('a fare is a cost, and still stops a journey you cannot pay for', () => {
    const route = defineRoute({id: 'r', world: 'base.frontier', legs: [{id: 'leg', from: 'a', to: 'b', means: 'road', minutes: 30, fare: {sum: 5}}]});
    const poor = quoteRoute(route, {money: 2}), rich = quoteRoute(route, {money: 5});
    assert.match(poor.legs[0].reasons[0], /^The fare costs 5 money; you have 2\.$/); assert.equal(poor.legs[0].eligible, false); assert.equal(rich.legs[0].eligible, true); assert.deepEqual(rich.legs[0].reasons, []);
});

test('a recipe row says how much is short, and Ready still finds it', () => {
    const row = (need, have, material) => ({missing: true, known: true, need, have, material});
    assert.deepEqual(craftingRowsFromStates([{name: 'Wool cloth', text: '2 Wool short'}, {name: 'Charm', text: '5 unfamiliar items short'}, {name: 'Trophy', text: '2 of 3 materials short'}]).map(r => [r.state, r.gap, r.uses]), [['near', '2 Wool short', ['Wool']], ['rest', '', []], ['rest', '', []]]);
    assert.equal(shortOfText([row(3, 1, {material_id: 'Wool'}), {missing: false}]), '2 Wool short');
});
