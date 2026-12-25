// Village neighbors: the world runs on the calendar plus the player's choices.
import test from 'node:test';
import assert from 'node:assert/strict';
import {startNeighbors, normalizeNeighbors, neighborWorld, neighborAction, neighborAdvance, neighborView, neighborFlags, recordRunner, regardWords, whyNot, awayNews, villageStep, villageWords} from '../src/neighbors.js';
import {NEIGHBORS, CHAPTERS, RUNNER_PARCEL} from '../src/neighbors_content.js';
import {normalizeLocalLife, advanceLocalLife, localLifeAction, LAID_UP_BONUS} from '../src/absorb_c2/local_life.js';

const frame = (over = {}) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, clock: 100, calendarMinute: 2000,
    day: 1, money: 100, have: () => 0, level: () => 0, ...over});
const fresh = () => startNeighbors(1);
const titles = w => Object.fromEntries(Object.entries(w.open).map(([who, c]) => [who, c.id]));

test('every chapter is well formed and every branch leads somewhere real', () => {
    const items = new Set(['Rough wood log', 'Linen cloth', 'Stale bread', 'Golmoon leaf', 'Low quality iron ore', 'Rat pelt']);
    for (const p of NEIGHBORS) for (const id of [p.first, ...p.tail]) assert.equal(CHAPTERS[id]?.who, p.id, `${p.id} ${id}`);
    for (const [id, c] of Object.entries(CHAPTERS)) {
        assert.ok(c.days >= 2, id);
        assert.equal(c.alone.at(-1).if, undefined, `${id} needs a rule with no condition`);
        for (const o of [...c.help, ...c.alone]) if (o.next) assert.equal(CHAPTERS[o.next]?.who, c.who, `${id} -> ${o.next}`);
        if (c.who === 'runner') continue;
        // Nobody is locked out by their pack: one way in needs no item and no skill.
        assert.ok(c.help.some(o => !o.items && !o.skill && o.regard === undefined), `${id} needs a way to help with work or coin`);
        for (const o of c.help) {
            assert.ok(o.label && o.you && Number.isFinite(o.gain), `${id}:${o.id}`);
            for (const [item] of o.items || []) assert.ok(items.has(item), item);
        }
    }
    for (const [item] of RUNNER_PARCEL) assert.ok(items.has(item));
});

test('the village moves on without the player, and the same calendar day always gives the same village', () => {
    const n = fresh();
    assert.deepEqual(titles(neighborWorld(n, 1)), {wend: 'wend.roof', hesk: 'hesk.well'});
    const week = neighborWorld(n, 8);
    assert.ok(week.news.length >= 4 && week.news.every(x => !x.mine));
    // Jumping straight there and looking on every day agree.
    for (let day = 1; day <= 8; day++) neighborWorld(n, day);
    assert.deepEqual(neighborWorld(structuredClone(n), 8), week);
    // News never arrives before its day, and the earlier history never rewrites itself.
    for (let day = 2; day <= 30; day++) {
        const now = neighborWorld(n, day).news, before = neighborWorld(n, day - 1).news;
        assert.deepEqual(now.slice(0, before.length), before, `day ${day}`);
        assert.ok(now.every(x => x.day <= day));
    }
    // A long absence keeps producing small troubles instead of going quiet.
    assert.ok(Object.keys(neighborWorld(n, 200).open).length >= 1);
    assert.ok(neighborWorld(n, 200).news.length > neighborWorld(n, 100).news.length);
});

test('helping changes what happens next and how the person treats you', () => {
    const alone = neighborWorld(fresh(), 6);
    const done = neighborAction(fresh(), frame(), 'help:wend.roof:slate');
    assert.equal(done.ok, true);
    assert.equal(done.native.money, -25);
    assert.equal(done.native.reputation.Village, 1);
    const next = neighborWorld(done.state, 2), helped = neighborWorld(done.state, 6);
    assert.equal(next.regard.wend, 1);
    assert.equal(next.open.wend.id, 'wend.chair');
    assert.ok(helped.news.some(x => x.mine && x.who === 'wend'));
    assert.equal(alone.regard.wend || 0, 0);
    assert.ok(!alone.news.some(x => x.mine));
    // The same chapter cannot be helped twice.
    assert.equal(neighborAction(done.state, frame(), 'help:wend.roof:slate').ok, false);
});

test('a choice costs what it says and refuses with a reason the player can act on', () => {
    const n = fresh(), world = neighborWorld(n, 1), timber = CHAPTERS['wend.roof'].help.find(o => o.id === 'timber');
    assert.equal(whyNot(timber, n, world, frame()), 'Costs 3 Rough wood logs; you have 0.');
    assert.equal(whyNot(timber, n, world, frame({have: () => 3})), '');
    assert.equal(whyNot(timber, n, world, frame({location: 'Shack'})), 'Go to the Village to help with this.');
    const paid = neighborAction(n, frame({have: () => 5}), 'help:wend.roof:timber');
    assert.deepEqual(paid.native.items, [{item_id: 'Rough wood log', count: 3, spend: true}]);
    assert.equal(neighborAction(n, frame({money: 3}), 'help:wend.roof:slate').ok, false);
    assert.deepEqual(n, fresh(), 'a refused or accepted choice never edits the caller’s state');
    assert.equal(neighborAction(n, frame({location: 'Shack'}), 'help:wend.roof:slate').ok, false);
    assert.equal(neighborAction(n, frame({day: 9}), 'help:wend.roof:slate').ok, false, 'the moment has passed');
});

test('work is done in person, keeps while away from the screen and pays once', () => {
    let s = neighborAction(fresh(), frame(), 'help:wend.roof:shingle').state;
    assert.equal(s.work.minutes, 0);
    assert.equal(neighborAction(s, frame(), 'help:hesk.well:boil').ok, false, 'one job at a time');
    s = neighborAdvance(s, frame({location: 'Shack'}), 500).state;
    assert.equal(s.work.minutes, 0);
    s = neighborAdvance(s, frame({idle: false}), 500).state;
    assert.equal(s.work.minutes, 0);
    s = neighborAdvance(s, frame(), 100).state;
    assert.equal(s.work.minutes, 100);
    const end = neighborAdvance(s, frame({day: 2}), 100);
    assert.equal(end.state.work, null);
    assert.equal(end.native.skillXp.Woodworking, 20);
    assert.equal(end.native.reputation.Village, 1);
    assert.equal(neighborAdvance(end.state, frame({day: 2}), 500).native.skillXp.Woodworking, undefined);
    // Left too long, the job goes on without you.
    const late = neighborAdvance(neighborAction(fresh(), frame(), 'help:wend.roof:shingle').state, frame({day: 6}), 10);
    assert.equal(late.state.work, null);
    assert.ok(late.messages.some(m => m.includes('went ahead without you')));
    assert.ok(late.messages.some(m => m.startsWith('Village news:')));
});

test('news is told once, only in the Village, and summed up after a long absence', () => {
    let away = neighborAdvance(fresh(), frame({day: 20, location: 'Shack'}), 10);
    assert.deepEqual(away.messages, []);
    const back = neighborAdvance(away.state, frame({day: 20}), 10);
    assert.equal(back.messages.length, 3);
    assert.deepEqual(neighborAdvance(back.state, frame({day: 20}), 10).messages, []);
});

test('friends teach once a day', () => {
    const n = fresh();
    assert.equal(neighborAction(n, frame(), 'lesson:wend').ok, false);
    // Befriend Wend over his first two chapters.
    let s = neighborAction(n, frame(), 'help:wend.roof:shingle').state;
    s = neighborAdvance(s, frame(), 200).state;
    s = neighborAction(s, frame({day: 2, have: () => 1}), 'help:wend.chair:cloth').state;
    assert.equal(neighborWorld(s, 2).regard.wend, 4);
    const taught = neighborAction(s, frame({day: 2}), 'lesson:wend');
    assert.equal(taught.native.skillXp.Crafting, 12);
    assert.equal(neighborAction(taught.state, frame({day: 2}), 'lesson:wend').ok, false);
    assert.equal(neighborAction(taught.state, frame({day: 3}), 'lesson:wend').ok, true);
});

test('what goes wrong for a neighbor changes ordinary life', () => {
    // Left alone on day 1, Harl is hurt by day 7 and the millrace holds up.
    const n = fresh();
    const hurtDay = [...Array(30).keys()].map(i => i + 1).find(d => neighborFlags(n, d).harlHurt);
    assert.ok(hurtDay, 'Harl can be hurt if nobody sits up with him');
    const state = normalizeLocalLife({schema: 3, homeMinutes: 0, itemsBought: 0, watchMinutes: 0, watchShifts: 0, parcelStep: 0, runnerMealsIssued: 0, runnerMealsUsed: 0,
        neighbors: n, watching: true, watchDay: hurtDay, watchMinutes: 500, lastClock: 100, lastLocation: 'Village'});
    const paid = advanceLocalLife(state, {...frame({day: hurtDay, clock: 130}), calendarMinute: hurtDay * 1440 + 1200}, () => .99);
    assert.equal(paid.native.money, 12 + LAID_UP_BONUS);
    assert.equal(paid.native.reputation.Village, 2);
});

test('helping the mill puts a second loaf by, and ignoring it takes nothing away', () => {
    const noon = day => ({...frame({day}), calendarMinute: day * 1440 + 750});
    const eat = (neighbors, day) => localLifeAction(normalizeLocalLife({...normalizeLocalLife(), neighbors}), noon(day), 'meal');
    for (let day = 1; day <= 60; day++) assert.equal(eat(fresh(), day).native.items[0].count >= 1, true, `day ${day}`);
    const dug = neighborAction(fresh(), frame({day: 2}), 'help:pennicks.race:hire').state;
    assert.equal(eat(dug, 3).native.items[0].count, 2);
    assert.equal(eat(dug, 9).native.items[0].count, 1);
});

test('every skill a neighbor rewards exists and can be learned', async () => {
    const {readFileSync} = await import('node:fs');
    const source = readFileSync(new URL('../src/data/skills.js', import.meta.url), 'utf8');
    const rewarded = new Set(NEIGHBORS.map(p => p.lesson.skill));
    for (const c of Object.values(CHAPTERS)) for (const o of c.help) for (const id of Object.keys(o.xp || {})) rewarded.add(id);
    for (const id of rewarded) assert.ok(source.includes(`skills["${id}"] = new Skill(`), id);
});

test('the day-one runner is remembered and comes back', () => {
    for (const fed of [true, false]) {
        const s = recordRunner(fresh(), 1, fed);
        const soon = neighborWorld(s, 2), later = neighborWorld(s, 4);
        assert.ok(!soon.news.some(x => x.who === 'runner'));
        const news = later.news.find(x => x.who === 'runner');
        assert.equal(news.text, CHAPTERS[fed ? 'runner.fed' : 'runner.sent'].alone.at(-1).news);
        assert.equal(later.parcel, fed);
    }
    const s = recordRunner(fresh(), 1, true);
    const claimed = neighborAction(s, frame({day: 4}), 'claim:parcel');
    assert.equal(claimed.ok, true);
    assert.deepEqual(claimed.native.items, RUNNER_PARCEL.map(([item_id, count]) => ({item_id, count})));
    assert.equal(neighborAction(claimed.state, frame({day: 4}), 'claim:parcel').ok, false);
    assert.equal(neighborWorld(claimed.state, 5).parcel, false);
});

test('the local-life runner choice feeds the neighbors, and older saves load untouched', () => {
    const old = normalizeLocalLife({});
    assert.equal(Object.hasOwn(old, 'neighbors'), false);
    const waiting = {...old, encounter: 'runner'};
    const fed = localLifeAction(waiting, frame(), 'help');
    assert.deepEqual(fed.state.neighbors.acts, [{d: 1, t: 'runner', c: 'fed'}]);
    // A frame with no day (older callers) leaves the neighbors alone.
    assert.equal(Object.hasOwn(advanceLocalLife(old, {worldId: 'base.frontier', clock: 1}).state, 'neighbors'), false);
    // A save first seen at day 40 starts its village that day rather than inventing 39 missed days.
    const late = advanceLocalLife(old, {...frame({day: 40}), calendarMinute: 2000}, () => .99).state;
    assert.equal(late.neighbors.since, 40);
    assert.equal(neighborWorld(late.neighbors, 40).news.length, 0);
    assert.equal(startNeighbors(2).since, 1);
});

test('saved state round-trips and rejects damage', () => {
    let s = neighborAction(fresh(), frame(), 'help:wend.roof:shingle').state;
    const local = normalizeLocalLife({...normalizeLocalLife(), neighbors: s});
    assert.deepEqual(normalizeLocalLife(JSON.parse(JSON.stringify(local))).neighbors, s);
    for (const bad of [{...s, schema: 2}, {...s, since: 0}, {...s, acts: [{d: 1}]}, {...s, work: {t: 'x', c: 'y', minutes: -1}}, {...s, lessons: {nobody: 1}}])
        assert.throws(() => normalizeNeighbors(bad), /Invalid saved Village neighbors/);
    // A choice from content that no longer exists is ignored, not fatal.
    const stray = {...fresh(), acts: [{d: 1, t: 'gone.chapter', c: 'x'}]};
    assert.doesNotThrow(() => neighborWorld(stray, 3));
});

test('the view shows who needs help, what it costs and what already happened', () => {
    const view = neighborView(fresh(), frame());
    assert.equal(view.needing, 2);
    const wend = view.people.find(p => p.id === 'wend');
    assert.equal(wend.trouble.title, 'The leaking roof');
    assert.deepEqual(wend.trouble.options.map(o => [o.cost, o.disabled]), [['3 h of work', false], ['3 Rough wood logs', true], ['2C 5W', false]]);
    const later = neighborView(fresh(), frame({day: 6}));
    assert.ok(later.people.find(p => p.id === 'wend').history[0].text);
});

test('the parcel card tells the runner’s story, so the list of news does not tell it again', () => {
    const mentions = (s, day) => awayNews(neighborWorld(s, day)).filter(n => n.who === 'runner').length;
    const fed = recordRunner(fresh(), 1, true);
    assert.equal(neighborWorld(fed, 4).parcel, true);
    assert.equal(mentions(fed, 4), 0, 'the card is up');
    assert.equal(mentions(neighborAction(fed, frame({day: 4}), 'claim:parcel').state, 5), 0, 'nor once it is collected');
    assert.equal(mentions(recordRunner(fresh(), 1, false), 4), 1, 'with no parcel there is no card, so the news stays');
    const later = neighborWorld(fresh(), 8);
    assert.deepEqual(awayNews(later), later.news.filter(n => !n.mine), 'nothing else is dropped');
});

test('the runner is remembered once, however many more runners visit', () => {
    let s = recordRunner(fresh(), 1, true);
    s = neighborAction(s, frame({day: 4}), 'claim:parcel').state;
    s = recordRunner(s, 6, true);
    for (let day = 8; day < 38; day++) s = recordRunner(s, day, false);
    assert.equal(s.acts.filter(a => a.t === 'runner').length, 1);
    const later = neighborWorld(s, 40);
    assert.equal(later.news.filter(n => n.who === 'runner').length, 1);
    assert.equal(later.parcel, false);
    // Saves written before this rule may hold repeats: they count for nothing.
    const repeats = {...fresh(), acts: Array.from({length: 30}, (_, i) => ({d: i * 3 + 1, t: 'runner', c: 'sent'}))};
    assert.equal(neighborWorld(repeats, 100).news.filter(n => n.who === 'runner').length, 1);
});

test('a long life never outgrows its save', () => {
    const s = {...fresh(), acts: Array.from({length: 6000}, (_, i) => ({d: i, t: 'gone.chapter', c: 'x'}))};
    assert.equal(normalizeNeighbors(s).acts.length, 6000);
});

test('one long step finishes a job on the day it was done, like many short ones', () => {
    const begun = () => neighborAction(fresh(), frame({day: 1, calendarMinute: 1440 + 480}), 'help:wend.roof:shingle').state;
    const jumped = neighborAdvance(begun(), frame({day: 6, calendarMinute: 6 * 1440 + 480}), 5 * 1440);
    assert.equal(jumped.state.work, null);
    assert.deepEqual(jumped.state.acts, [{d: 1, t: 'wend.roof', c: 'shingle'}]);
    assert.equal(jumped.native.skillXp.Woodworking, 20);
    // Started too late to finish before the last day ends, one long step cannot rescue it.
    const tight = neighborAction(fresh(), frame({day: 3, calendarMinute: 3 * 1440 + 1400}), 'help:wend.roof:shingle').state;
    const missed = neighborAdvance(tight, frame({day: 6, calendarMinute: 6 * 1440 + 1400}), 3 * 1440);
    assert.deepEqual(missed.state.acts, []);
    assert.ok(missed.messages.some(m => m.includes('went ahead without you')));
});

test('the log names what moved on and the digest says how it went', () => {
    const heard = neighborAdvance(fresh(), frame({day: 8}), 10).messages.filter(m => m.startsWith('Village news:'));
    const stories = neighborWorld(fresh(), 8).news.map(n => n.text);
    assert.ok(heard.length);
    for (const line of heard) assert.ok(/ managed without you: /.test(line) && !stories.some(t => line.includes(t)), line);
});

test('a night watch can only start in the evening', () => {
    const open = day => neighborWorld(fresh(), day).open.harl?.id === 'harl.prowler';
    const day = Array.from({length: 30}, (_, i) => i + 1).find(open);
    const at = (minute, d = day) => neighborAction(fresh(), frame({day: d, calendarMinute: d * 1440 + minute}), 'help:harl.prowler:sit');
    const morning = at(9 * 60 + 13);
    assert.equal(morning.ok, false);
    assert.equal(morning.messages[0], 'Starts in the evening, from 18:00.');
    assert.equal(at(17 * 60 + 59).ok, false);
    assert.equal(at(18 * 60).ok, true);
    assert.equal(at(21 * 60).ok, true);
    // On the last day a late start would run past midnight and the watch would be lost.
    let last = day;
    while (open(last + 1)) last++;
    assert.equal(at(20 * 60, last).ok, true);
    assert.equal(at(21 * 60, last).messages[0], 'Too late to start tonight.');
});

test('what a neighbor thinks of you never promises help the game does not give', () => {
    const top = regardWords(99);
    assert.notEqual(top, regardWords(4), 'the last step still reads as more than a friend');
    assert.doesNotMatch(top, /take your side|against|protect|defend/);
});

test('the Village names its own next job: what ends today, then Wend’s lesson, then what ends soonest, then tomorrow', () => {
    const c = (day, more = {}) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, day, calendarMinute: day * 1440 + 600, money: 500, have: () => 0, level: () => 0, ...more});
    const state = (acts, work = null) => ({...startNeighbors(1), acts, work});
    const roof = {d: 2, t: 'wend.roof', c: 'shingle'}, race = {d: 2, t: 'pennicks.race', c: 'dig'}, well = {d: 2, t: 'hesk.well', c: 'haul'};
    assert.equal(villageStep(startNeighbors(1), c(2)), null, 'a life that has helped nobody is not told what it is');
    assert.equal(villageStep(state([{d: 1, t: 'runner', c: 'fed'}]), c(2)), null, 'one meal for a stranger is not a trade');

    // Day 2: the well ends tomorrow, the race later.
    assert.equal(villageStep(state([roof]), c(2)).job.who, 'hesk');
    assert.equal(villageStep(state([roof], {t: 'pennicks.race', c: 'dig', minutes: 60}), c(2)).working.words, '3 h to go');
    const done = villageStep(state([roof, race, well]), c(2));
    assert.deepEqual(done.tomorrow.map(p => p.who), ['wend', 'hesk', 'pennicks']);
    assert.equal(villageWords(done, c(2)), 'Wend, Old Hesk and the Pennicks will have more for you tomorrow.');
    assert.equal(villageWords(done, c(2), 'hesk'), 'Wend, the Pennicks and I will have more for you tomorrow.');

    const lesson = villageStep(state([roof, race, well]), c(3));
    assert.equal(lesson.job.who, 'wend'); assert.equal(villageWords(lesson, c(3)), 'Help Wend, and he’ll teach you to craft and gather.');
    assert.doesNotMatch(villageWords(villageStep(state([roof, race, well]), c(3, {taught: true})), c(3, {taught: true})), /teach/);
    // On its last day anything else comes before the lesson.
    const last = villageStep(state([roof]), c(3));
    assert.deepEqual([last.job.who, last.job.left], ['hesk', 1]);
    // His teaching work opens the day after the roof, so day one says when instead of waiting for it (2026-12-25).
    assert.equal(villageStep(state([], {t: 'pennicks.race', c: 'dig', minutes: 9}), c(2, {taught: true})).lesson, undefined);
    assert.equal(villageStep(state([roof]), c(2)).lesson, 'Help Wend tomorrow, and he’ll teach you to craft and gather.');
    assert.equal(done.lesson, 'Help Wend tomorrow, and he’ll teach you to craft and gather.');
    assert.equal(villageStep(state([race, well]), c(2)).lesson, 'Help him again tomorrow, and he’ll teach you to craft and gather.');
    assert.equal(villageStep(state([roof]), c(2, {taught: true})).lesson, '');
    assert.equal(villageWords({tomorrow: []}, c(3)), 'Nobody in the Village needs a hand today.');
});
