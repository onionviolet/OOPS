// Klein's weekly wage after the story window (book_world_lotm_wage.js): canon terms, half kept until the advance is repaid, one draw per closed week.
import test from 'node:test';
import assert from 'node:assert/strict';
import {wageView, wageStartEffects, wageCollectEffects, WAGE_WEEK, WAGE_START_NOTE, WAGE_PAID_FACT, WAGE_CONTRACT_NOTE, WAGE_ADVANCE_NOTE, WAGE_RATE_FACT, WAGE_RATE_NOTE, wageRateEffects} from '../src/book_world_lotm_wage.js';

const life = ({clock = 0, start, paid, advance = true, rate, rateAt} = {}) => ({clock, actors: {player: {worldId: 'book.lotm.tingen', facts: {...(paid == null ? {} : {[WAGE_PAID_FACT]: paid}), ...(rate == null ? {} : {[WAGE_RATE_FACT]: rate})}}},
    simulation: {knowledge: {player: {[WAGE_CONTRACT_NOTE]: {at: 2088}, ...(advance ? {[WAGE_ADVANCE_NOTE]: {at: 2164}} : {}), ...(start == null ? {} : {[WAGE_START_NOTE]: {at: start}}), ...(rateAt == null ? {} : {[WAGE_RATE_NOTE]: {at: rateAt}})}}}});
const money = effects => effects.filter(e => e.type === 'resource' || e.key === 'money').reduce((n, e) => n + e.amount, 0);

test('only a life holding the Nighthawk contract draws this wage, and it starts once', () => {
    assert.equal(wageView({clock: 0, actors: {player: {worldId: 'book.lotm.tingen'}}, simulation: {knowledge: {player: {}}}}), null);
    assert.equal(wageView({...life(), actors: {player: {worldId: 'book.ri.lead.world'}}}), null);
    const v = wageView(life());
    assert.deepEqual([v.started, v.weeklyPence, v.advanceLeft], [false, 720, 2880]);
    assert.ok(wageStartEffects(life()).some(e => e.key === WAGE_START_NOTE));
    assert.throws(() => wageStartEffects(life({start: 0, paid: 0})), /already/);
});

test('a week pays when it closes; half is kept for eight weeks, then the full three pounds', () => {
    assert.throws(() => wageCollectEffects(life({clock: WAGE_WEEK - 1, start: 0, paid: 0})), /Nothing to collect yet/);
    const one = wageCollectEffects(life({clock: WAGE_WEEK, start: 0, paid: 0}));
    assert.equal(money(one.effects), 360);
    assert.ok(one.effects.some(e => e.key === WAGE_PAID_FACT && e.value === 1), 'progress is a SET to the closed weeks, so a replay cannot pay twice');
    assert.match(one.line, /1 pound 10 soli.*kept 1 pound 10 soli.*10 pounds 10 soli still owed/);
    const nine = wageCollectEffects(life({clock: 9 * WAGE_WEEK, start: 0, paid: 1}));
    assert.equal(money(nine.effects), 7 * 360 + 720, 'weeks 2-8 at half, week 9 in full');
    assert.match(nine.line, /now repaid/);
    const later = wageView(life({clock: 10 * WAGE_WEEK, start: 0, paid: 9}));
    assert.deepEqual([later.owedWeeks, later.net, later.kept, later.advanceLeft], [1, 720, 0, 0]);
});

test('without an advance slip the whole wage is handed over', () => {
    const c = wageCollectEffects(life({clock: 2 * WAGE_WEEK, start: 0, paid: 0, advance: false}));
    assert.equal(money(c.effects), 1440);
    assert.doesNotMatch(c.line, /advance/);
});

// W-Rate: Dunn's ch171 raise to ten pounds a week (2,400 pence) from the moment the act completes.
const TEN = 2400, W = WAGE_WEEK;
test('rate effects are a SET fact plus a stamped note, and reject a bad figure', () => {
    const e = wageRateEffects(TEN, {note: 'Dunn raises your pay.'});
    assert.deepEqual(e[0], {type: 'fact', scope: 'actor', actor: 'player', key: WAGE_RATE_FACT, value: TEN});
    assert.equal(e[1].key, WAGE_RATE_NOTE); assert.equal(e[1].value, 'Dunn raises your pay.');
    for(const bad of [0, -1, 1.5, '2400', null]) assert.throws(() => wageRateEffects(bad), /positive whole/);
});
test('no rate state pays the old 720 constant, and a half-written pair is ignored', () => {
    const base = wageCollectEffects(life({clock: 3 * W, start: 0, paid: 0}));
    assert.equal(base.view.weeklyPence, 720);
    assert.equal(money(base.effects), 360 * 3);
    for(const half of [{rate: TEN}, {rateAt: 0}]) assert.equal(money(wageCollectEffects(life({clock: 3 * W, start: 0, paid: 0, ...half})).effects), 360 * 3);
});
test('weeks closed before the change keep the old rate; later weeks pay the new one; a mix pays each its own', () => {
    // three weeks closed at the old rate; the raise lands mid week 4; weeks 4 and 5 close after it.
    const s = life({clock: 5 * W, start: 0, paid: 0, advance: false, rate: TEN, rateAt: 3 * W + 100});
    const v = wageView(s);
    assert.equal(v.weeklyPence, TEN);
    assert.equal(v.gross, 3 * 720 + 2 * TEN);
    assert.equal(money(wageCollectEffects(s).effects), 3 * 720 + 2 * TEN);
    const split = wageView(life({clock: 5 * W, start: 0, paid: 3, advance: false, rate: TEN, rateAt: 3 * W + 100}));
    assert.deepEqual([split.owedWeeks, split.net], [2, 2 * TEN]);
    const edge = wageView(life({clock: 4 * W, start: 0, paid: 3, advance: false, rate: TEN, rateAt: 4 * W}));
    assert.equal(edge.net, TEN, 'a week closing at the stamp pays the new rate');
});
test('the kept share follows each week\'s rate, never exceeds the 12-pound advance, and reaches it', () => {
    const s = life({clock: 40 * W, start: 0, paid: 0, rate: TEN, rateAt: 2 * W + 1});
    const all = wageView(s);
    assert.equal(all.kept, 2880, 'the whole advance is kept, no more');
    assert.equal(all.advanceLeft, 2880, 'nothing is paid yet, so the owed figure is the whole advance');
    // weeks 1,2 keep 360 each; week 3 keeps min(1200, 2160)=1200; week 4 keeps min(1200, 960)=960; then nothing.
    const after = wageView(life({clock: 40 * W, start: 0, paid: 40, rate: TEN, rateAt: 2 * W + 1}));
    assert.equal(after.advanceLeft, 0);
    assert.equal(all.gross, 2 * 720 + 38 * TEN);
    assert.equal(all.net, all.gross - 2880);
    const one = wageCollectEffects(life({clock: 3 * W, start: 0, paid: 2, rate: TEN, rateAt: 2 * W + 1}));
    assert.equal(money(one.effects), TEN - 1200, 'week 3: half of ten pounds kept against the advance');
    assert.equal(one.view.advanceLeft, 2880 - 720);
});
test('the view, the budget and the ledger show the new rate', async () => {
    const {officeBudget} = await import('../src/lotm_office_day.js');
    const {wageLedger} = await import('../src/lotm_work_day.js');
    const v = wageView(life({clock: 5 * W + 5, start: 0, paid: 5, advance: false, rate: TEN, rateAt: 3 * W + 100}));
    assert.equal(v.weeklyPence, TEN);
    assert.match(officeBudget(v, null)[0], /Next week: 10 pounds pay · 10 pounds to you/);
    const L = wageLedger(wageView(life({clock: 5 * W + 5, start: 0, paid: 3, advance: false, rate: TEN, rateAt: 3 * W + 100})));
    assert.deepEqual(L.rows.map(r => r.paid), [720, 720, 720, TEN, TEN, TEN]);
    assert.equal(L.weekly, TEN);
});
