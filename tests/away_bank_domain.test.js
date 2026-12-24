import test from 'node:test';
import assert from 'node:assert/strict';
import {domainRegistry} from '../src/domain_registry.js';
import {awayBankDomain, savedAtMs} from '../src/away_bank_domain.js';
import {configureNativeToolDomains} from '../src/native_tool_domains.js';
import {createReturnDigestRow} from '../src/return_digest_ui.js';
import {createDom} from '../scripts/headless/dom.mjs';

// Real wiring: configureNativeToolDomains hands the bank its ports; the registry saves and loads it.
const MIN = 60000;
let clock = 100, wall = 1e12, assigned = false, calls = [], stopAt = Infinity, stride = 1, options = [];
const root = {get clock() {return clock;}};
const ports = {root: () => root, persist: fn => fn(), writable: () => true, furnaceAssigned: () => assigned,
    fastForward: async (n, o) => {calls.push(n); options.push(o); clock += stride * Math.min(n, stopAt);}};
const realNow = Date.now;
// The bank is configured first, so the call reaches it; later domains need the full game's ports.
function wire() {try {configureNativeToolDomains(ports);} catch {/* unrelated domains */}}
test.before(() => {Date.now = () => wall; wire();});
test.after(() => {Date.now = realNow;});
const bank = awayBankDomain;
const stamp = ms => {const d = new Date(ms), z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}_${z(d.getMinutes())}_${z(d.getSeconds())}`;};
const fresh = () => bank.save({});
const loadAway = (agoMs, slice = {schema: 1, bankedMinutes: 0, remainderMs: 0}) => bank.load(slice, {saved_at: stamp(wall - agoMs)});
const load = slice => bank.load(slice);
const spend = () => domainRegistry.command('awayBank', 'spend')();
const project = () => domainRegistry.project('awayBank');

test('a save without a readable saved_at stamp banks nothing', () => {
    bank.load({schema: 1, bankedMinutes: 4, remainderMs: 0}, {});
    assert.equal(project().bankedMinutes, 4);
});
test('old save without the slice starts empty, with no retroactive bank', () => {
    load(null);
    assert.equal(project().bankedMinutes, 0);
    assert.deepEqual(fresh(), {schema: 1, bankedMinutes: 0, remainderMs: 0}, 'the slice holds no wall time');
});
test('time away banks on load, saves rebase it, reload does not double credit', () => {
    loadAway(90 * MIN + 30000, {schema: 1, bankedMinutes: 5, remainderMs: 0});
    const p = project();
    assert.equal(p.bankedMinutes, 95); assert.equal(p.lastReturn.minutes, 90);
    const saved = fresh();
    assert.equal(saved.bankedMinutes, 95); assert.deepEqual(fresh(), saved, 'saving twice writes identical bytes');
    bank.load(saved, {saved_at: stamp(wall)});
    assert.equal(project().bankedMinutes, 95);
});
test('bank is capped at its capacity and the loss is reported', () => {
    loadAway(8 * 24 * 60 * MIN);
    const p = project();
    assert.equal(p.bankedMinutes, 7 * 24 * 60); assert.equal(p.lastReturn.dropped, 24 * 60);
});
test('an assigned Patient Furnace keeps accruing; the ledger only rebases', () => {
    assigned = true;
    loadAway(60 * MIN, {schema: 1, bankedMinutes: 3, remainderMs: 0});
    assert.equal(project().bankedMinutes, 3);
    assigned = false;
});
test('clock moving backwards banks nothing', () => {
    loadAway(-50 * MIN, {schema: 1, bankedMinutes: 2, remainderMs: 0});
    assert.equal(project().bankedMinutes, 2);
});
test('spending runs the native clock and debits only what it consumed', async () => {
    loadAway(100 * MIN);
    calls = [];
    const r = await spend();
    assert.deepEqual(calls, [60]); assert.equal(r.consumed, 60);
    assert.equal(project().bankedMinutes, 40);
    stopAt = 7;
    await spend();
    const p = project();
    assert.equal(p.bankedMinutes, 33); assert.match(p.lastSpend, /Stopped after 7 min of 40 min/);
    stopAt = Infinity;
    assert.equal(fresh().bankedMinutes, 33);
});
test('invalid slices are rejected and an empty bank cannot be spent', async () => {
    assert.throws(() => bank.validate({schema: 1, bankedMinutes: -1, remainderMs: 0}));
    load(null);
    await assert.rejects(() => spend(), /No time is banked/);
});
test('digest row shows the bank and spends it from the button', async () => {
    const els = [], doc = {createElement: tag => {const l = {};
        const e = {tagName: tag.toUpperCase(), children: [], dataset: {}, hidden: false, textContent: '', append(...c) {e.children.push(...c);}, replaceChildren(...c) {e.children = c;},
            setAttribute() {}, addEventListener: (t, f) => {l[t] = f;}, click: () => l.click()}; els.push(e); return e;}};
    let spent = 0;
    const row = createReturnDigestRow({doc, markRead() {}, spendBank: async () => {spent++;}});
    row.update(null, {bank: {bankedMinutes: 95, capacity: 10080, lastReturn: {minutes: 90, dropped: 0}, spendMinutes: 60, writable: true}});
    assert.equal(row.node.hidden, false);
    const line = els.find(e => e.className === 'return-digest-bank'), btn = els.find(e => e.id === 'away_bank_spend');
    const how = els.find(e => e.className === 'return-digest-bank-how'), summary = els.find(e => e.className === 'return-digest-bank-summary');
    assert.equal(line.textContent, 'You were away 1 h 30 min. 1 h 35 min banked to play.');
    assert.match(how.children[1].textContent, /Playing banked time runs your routine/); assert.equal(summary.hidden, true); assert.equal(btn.textContent, 'Play just 1 h');
    // From a day up the human unit leads and what did not fit is named; the bank's rule waits in the fold.
    row.update(null, {bank: {bankedMinutes: 10080, capacity: 10080, lastReturn: {minutes: 456011, dropped: 445931}, spendMinutes: 60, writable: true}});
    assert.equal(line.textContent, 'You were away 316 days 16 h. The bank is full at 7 days, so 309 days 16 h did not fit.');
    row.update(null, {bank: {bankedMinutes: 10080, capacity: 10080, lastReturn: {minutes: 11880, dropped: 4320}, spendMinutes: 60, writable: true}});
    assert.equal(line.textContent, 'You were away 8 days 6 h. The bank already had some time in it and holds 7 days, so 3 days did not fit.');
    row.update(null, {bank: {bankedMinutes: 10080, capacity: 10080, capacityGrowth: 'Every 30 days you have played, the bank keeps one more day of unused time.', lastReturn: {minutes: 456011, dropped: 445931}, spendMinutes: 60, writable: true}});
    assert.match(how.children[1].textContent, /Every 30 days you have played, the bank keeps one more day of unused time\./, 'an overflow says how the bank grows (AXD2)');
    const banked = {bankedMinutes: 120, spendMinutes: 60, writable: true};
    const recovery = els.find(e => e.className === 'return-digest-recovery');
    row.update(null, {bank: banked, recovery: {reserve: 22, capacity: 44, minutesLeft: 330}});
    assert.equal(recovery.hidden, false);
    assert.match(recovery.textContent, /22\/44.*Sleep another 5 h 30 min/);
    row.update(null, {bank: banked, recovery: {reserve: 44, capacity: 44, minutesLeft: 0}});
    assert.match(recovery.textContent, /44\/44.*wake up and keep any time left in the bank/);
    row.update(null, {bank: banked});
    assert.equal(recovery.hidden, true);
    assert.equal(line.hidden, true); assert.equal(summary.hidden, false); assert.equal(summary.textContent, 'Banked 2 h', 'with no absence to name, the total still shows');
    row.update(null, {bank: {bankedMinutes: 0, spendMinutes: 0, writable: true, lastReturn: {minutes: 90, dropped: 0}}});
    assert.equal(line.textContent, 'You were away 1 h 30 min.'); assert.equal(how.hidden, true);
    await btn.click(); assert.equal(spent, 1);
    row.update(null, {bank: {bankedMinutes: 0, lastReturn: null}}); assert.equal(row.node.hidden, true);
});

test('one bank with a growing cap (TMR6, RCL6): play adds a day per 30 played days and the projection says why', () => {
    const was = clock;
    try {
        clock = 0; loadAway(30 * 24 * 60 * MIN);
        assert.equal(project().capacity, 7 * 24 * 60);assert.deepEqual(project().capacitySources, []);
        clock = 60 * 24 * 60; loadAway(30 * 24 * 60 * MIN);
        assert.equal(project().capacity, 9 * 24 * 60, 'two more days after 60 played days');
        assert.equal(project().bankedMinutes, 9 * 24 * 60);assert.equal(project().capacitySources[0].id, 'play');
        assert.match(project().capacitySources[0].reason, /30 days/);
    } finally {clock = was;}
});

test('another bank draws from this one and the draw is debited (TMR6, RCL6)', async () => {
    const {awayBankBalance, takeAwayBank} = await import('../src/away_bank_domain.js');
    loadAway(10 * MIN);
    assert.equal(awayBankBalance(), 10);
    assert.equal(takeAwayBank(4), 4);assert.equal(awayBankBalance(), 6);
    assert.equal(takeAwayBank(50), 6, 'a draw never takes more than the bank holds');assert.equal(awayBankBalance(), 0);
});

test('a spend counts minutes on the root clock, so a multi-minute tick cannot overdraw it (TMR5, TMR11)', async () => {
    stride = 6; stopAt = 3; options = [];
    try {
        loadAway(30 * MIN);
        const before = clock, r = await spend();
        assert.deepEqual(options.map(o => o.untilClock), [before + 30], 'the spend names the clock minute it stops at');
        assert.equal(r.consumed, 18); assert.equal(project().bankedMinutes, 12, 'the debit is what the clock consumed');
    } finally {stride = 1; stopAt = Infinity;}
});

test('S5: a stamp with its UTC offset reads as the true instant in any timezone; an old stamp keeps its local reading', () => {
    const tz = process.env.TZ;
    try {
        const instant = Date.UTC(2026, 11, 4, 15, 0); // 10:00 in New York (-0500)
        for(const zone of ['America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'UTC']) {
            process.env.TZ = zone;
            assert.equal(savedAtMs('2026-12-04 10_00_00-0500'), instant, `offset stamp in ${zone}`);
            assert.equal(savedAtMs('2026-12-05 00_00_00+0900'), instant, `east offset in ${zone}`);
        }
        // Repeated fall-back hour: 01:30 EST (second pass) and 01:30 EDT (first pass) are an hour apart.
        assert.equal(savedAtMs('2027-11-07 01_30_00-0500') - savedAtMs('2027-11-07 01_30_00-0400'), 60 * 60000);
        // A move east after saving no longer credits the offset difference (the audit measured 840 minutes for New York to Tokyo).
        process.env.TZ = 'Asia/Tokyo';
        assert.equal((instant + 60 * 60000 - savedAtMs('2026-12-04 10_00_00-0500')) / 60000, 60);
        // Old stamps without an offset keep the local reading: they are their own fallback.
        process.env.TZ = 'America/New_York';
        assert.equal(savedAtMs('2026-12-04 10_00_00'), instant);
        for(const bad of ['2026-12-04 10_00_00+05', '2026-12-04 10_00_00 +0500', 'x', undefined]) assert.ok(Number.isNaN(savedAtMs(bad)), String(bad));
    } finally {if(tz === undefined) delete process.env.TZ; else process.env.TZ = tz;}
});

test('a long return with no news shows one play button and is marked read once they act', () => {
    const doc = {createElement: tag => {const l = {};
        const e = {tagName: tag.toUpperCase(), children: [], dataset: {}, hidden: false, textContent: '', append(...c) {e.children.push(...c);}, replaceChildren(...c) {e.children = c;},
            setAttribute() {}, addEventListener: (t, f) => {l[t] = f;}, click: () => l.click()}; return e;}};
    let marked = 0;
    const row = createReturnDigestRow({doc, markRead() {marked++;}, spendBank: async () => {}});
    const bank = {bankedMinutes: 95, capacity: 10080, lastReturn: {minutes: 90, dropped: 0}, spendMinutes: 60, writable: true};
    const find = test => {const walk = e => test(e) ? e : e.children.map(walk).find(Boolean); return walk(row.node);};
    row.update({visible: false}, {bank});
    const button = find(e => e.textContent === 'Mark as read'), one = find(e => e.id === 'away_bank_spend'), all = find(e => e.id === 'away_bank_spend_all');
    const fold = find(e => e.className === 'return-digest-bank-how');
    assert.equal(button.hidden, true); assert.equal(row.node.dataset.unread, 'true');
    assert.equal(all.hidden, false); assert.ok(fold.children.includes(one)); assert.match(one.textContent, /^Play just 1 h/);
    row.acted(); row.update({visible: false}, {bank});
    assert.equal(marked, 1); assert.equal(button.hidden, true); assert.equal(row.node.dataset.unread, 'false');
});

test('a bank spend reports player essence and completed work even when native totals stand still', async () => {
    const {setup} = await import('./helpers/gu_keeper_fixture.mjs');
    const life = setup();
    const original = {...ports};
    ports.root = () => life.p.state;
    ports.tally = () => ({money: 0, level: 0, xp: 0, deaths: 0, skills: {}, items: {}});
    ports.fastForward = async n => life.step(n);
    try {
        wire();
        load({schema: 1, bankedMinutes: 120, remainderMs: 0});
        life.start('rest');
        await spend();
        assert.deepEqual(project().lastSpendLines, ['Rank-one primeval essence +4.', 'Finished: Sit and gather essence · 60 min, up to 3 units.']);
        await spend();
        assert.deepEqual(project().lastSpendLines, ['No changes to report.']);
    } finally {
        delete ports.tally;
        Object.assign(ports, original);
        wire();
    }
});

test('a spend says what it produced, and "all" plays the whole bank', async () => {
    const {describeSpend} = await import('../src/away_tally.js');
    const before = {money: 102, level: 0, xp: 4, deaths: 0, skills: {Running: {name: 'Running', level: 0, xp: 13}}, items: {bread: {name: 'Stale bread', count: 5}}};
    const after = {money: 127, level: 1, xp: 14, deaths: 1, skills: {Running: {name: 'Running', level: 1, xp: 63}}, items: {bread: {name: 'Stale bread', count: 3}, reed: {name: 'Low reed', count: 2}}};
    assert.deepEqual(describeSpend(before, after), ['You reached level 1.', 'Running 0 → 1.', 'Purse +2C 5W.', '−2 Stale bread, +2 Low reed.', 'You were knocked out once.']);
    assert.deepEqual(describeSpend(before, before), ['No changes to report.']);
    const hidden = {...before, skills: {...before.skills, Secret: {name: '?????', level: 0, xp: 9}}};
    assert.deepEqual(describeSpend(before, hidden), ['Practice you cannot name yet.']);
    // The card only fills in if the running game hands its snapshot through to the bank.
    const {readFileSync} = await import('node:fs');
    assert.match(readFileSync(new URL('../src/native_tool_domains.js', import.meta.url), 'utf8'), /configureAwayBank\(\{[^}]*tally: operations\.tally/);
    load({schema: 1, bankedMinutes: 480, remainderMs: 0});
    stopAt = Infinity; calls = [];
    await domainRegistry.command('awayBank', 'spend')('all');
    assert.equal(calls.at(-1), 480);
    assert.equal(project().bankedMinutes, 0);
    assert.match(project().lastSpend, /bank is now empty/);
    // A summary that cannot be taken never blocks the spend.
    load({schema: 1, bankedMinutes: 60, remainderMs: 0});
    ports.tally = () => { throw new Error('broken snapshot'); };
    try {configureNativeToolDomains(ports);} catch {/* unrelated domains */}
    await domainRegistry.command('awayBank', 'spend')('all');
    assert.equal(project().bankedMinutes, 0);
    assert.deepEqual(project().lastSpendLines, []);
    delete ports.tally;
    wire();
});

test('a long spend reports its progress and stops where asked, keeping the rest banked', async () => {
    load({schema: 1, bankedMinutes: 600, remainderMs: 0});
    const seen = [], midway = [], whole = ports.fastForward;
    ports.fastForward = async (n, {continueWhile, onProgress}) => {for (let i = 0; i < 10 && continueWhile(); i++) {clock += 60; onProgress();}};
    wire();
    try {
        await domainRegistry.command('awayBank', 'spend')('all', {onProgress: (done, total) => {midway.push(awayBankDomain.save({}).bankedMinutes); seen.push([done, total]); if (done >= 120) domainRegistry.command('awayBank', 'stop')();}});
    } finally {ports.fastForward = whole; wire();}
    assert.deepEqual(seen, [[60, 600], [120, 600]]);
    assert.deepEqual(midway, [540, 480], 'a save taken mid-spend already owes the minutes played');
    assert.equal(project().bankedMinutes, 480);
    assert.match(project().lastSpend, /^You stopped after 2 h of 10 h/);
});

test('banked time stops when something new needs you, says what, and plays past what already did', async () => {
    let news = [{key:'trouble:a', why:'Hesk needs a hand.'}];
    ports.waiting = () => news;
    const was = ports.fastForward;
    ports.fastForward = async (n, o) => {for (let i = 0; i < n && o.continueWhile(); i++) {clock++; if (i === 9) news = [...news, {key:'runner:3', why:'A runner is at the well.'}];}};
    wire();
    try {
        load({schema:1, bankedMinutes:60, remainderMs:0});
        await spend();
        assert.equal(project().bankedMinutes, 50);
        assert.equal(project().lastSpend, 'Stopped after 10 min of 1 h. A runner is at the well. The rest stays banked.');
        news = [...news, {key:'trouble:b', why:'Wend needs a hand.', asleep:true}];
        const known = news.slice(0, 2), late = news[2];
        news = known;
        ports.fastForward = async (n, o) => {for (let i = 0; i < n && o.continueWhile(); i++) {clock++; if (i === 4) news = [...known, late]; if (i === 19) news = [...known, {...late, asleep:false}];}};
        wire();
        await spend();
        assert.match(project().lastSpend, /^Stopped after 20 min of 50 min. Wend needs a hand/, 'it waits for morning');
        await spend();
        assert.equal(project().bankedMinutes, 0);
        assert.match(project().lastSpend, /^Spent 30 min/);
    } finally {ports.fastForward = was; delete ports.waiting; wire();}
});

test('while banked time plays, only the progress and the stop button hold the controls', async () => {
    const doc = createDom().document;
    let finish;
    const row = createReturnDigestRow({doc, markRead() {}, stopBank() {}, spendBank:() => new Promise(done => {finish = done;})});
    row.update(null, {bank:{bankedMinutes:120, spendMinutes:60, lastReturn:null, lastSpend:'', writable:true}});
    row.node.querySelector('#away_bank_spend').click();
    assert.equal(row.node.dataset.playing, 'true');
    assert.equal(row.node.querySelector('#away_bank_stop').hidden, false);
    finish(); await new Promise(done => setTimeout(done, 0));
    assert.equal(row.node.dataset.playing, 'false');
});

test('with nothing running the bank is one closed line, and playing it waits inside', async () => {
    let news = [];
    ports.waiting = () => news; wire();
    try {
        load({schema:1, bankedMinutes:120, remainderMs:0});
        assert.equal(project().nothingRunning, false);
        news = [{key:'free', why:'Your work has ended.'}];
        assert.equal(project().nothingRunning, true);
        const row = createReturnDigestRow({doc:createDom().document, markRead() {}, spendBank() {}});
        const $ = sel => row.node.querySelector(sel);
        const status = () => $('.return-digest-keys .return-digest-status').textContent;
        const fold = $('.return-digest-bank-how'), title = () => fold.querySelector('summary').textContent;
        row.update(null, {bank:project()});
        assert.equal(title(), '2 h banked. Nothing is running to use it.');
        assert.equal($('.return-digest-bank-summary').hidden, true, 'the total is said once');
        for (const id of ['#away_bank_spend', '#away_bank_spend_all']) assert.equal($(id).parentElement, fold, id);
        assert.match(fold.querySelector('p').textContent, /only pass/);
        assert.equal(status(), '');
        await spend();
        row.update(null, {bank:project()});
        assert.match(status(), /^Spent 1 h/);
        assert.equal(title(), '1 h banked. Nothing is running to use it.');
        news = []; row.update(null, {bank:project()});
        assert.equal(title(), 'How banked time works');
        assert.equal($('#away_bank_spend').closest('.return-digest-bank-how'), null, 'with work running the button is out again');
        const away = {...project(), bankedMinutes:120, lastReturn:{minutes:120, dropped:0}};
        row.update(null, {bank:{...away, nothingRunning:true}});
        assert.equal($('.return-digest-bank').textContent, 'You were away 2 h.');
        row.update(null, {bank:{...away, nothingRunning:false}});
        assert.equal($('.return-digest-bank').textContent, 'You were away 2 h. 2 h banked to play.');
    } finally {delete ports.waiting; wire();}
});

test('news reads as one short list: only a person is named, a passed chance keeps its fold, and acting keeps the answer', async () => {
    const {createDom} = await import('../scripts/headless/dom.mjs');
    let marked = 0;
    const row = createReturnDigestRow({doc: createDom().document, markRead() {marked++;}});
    const line = (text, extra = '') => ({text: text + extra, when: 'just now', at: 1});
    const groups = [{id: 'person:a', kind: 'person', personId: 'a', label: 'Harl', lines: [line('Harl saw you.'), line('Harl asked.')]},
        {id: 'around', kind: 'around', label: 'Around', lines: Array.from({length: 6}, (_, i) => line(`News ${i}.`))},
        {id: 'missed', kind: 'missed', label: 'Missed', lines: [line('A shower passed', ' (you could have chosen: stand in it).')]}];
    const bank = {bankedMinutes: 95, capacity: 10080, lastReturn: {minutes: 90, dropped: 0}, spendMinutes: 60, writable: true};
    row.update({visible: true, groups, livelihoods: [], money: {lines: [], exceptions: []}, spanText: 'about a day'}, {bank});
    const list = row.node.querySelector('.return-digest-groups');
    assert.doesNotMatch(list.textContent, /Around|Missed|·/);
    assert.equal(list.querySelectorAll('.return-digest-who').length, 1);
    assert.equal(list.querySelectorAll('details').length, 1);
    row.acted(); row.acted();
    assert.equal(marked, 1); assert.equal(row.node.dataset.unread, 'false');
});
