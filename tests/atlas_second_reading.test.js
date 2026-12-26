// Second reading: made-up book, made-up people. No private text, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {view, parseAt, latestChapter} from '../scripts/atlas/second_reading/view.mjs';
import {buildPack, parseChapters, windows, renderText, repeatsIn, booksByUse, sha} from '../scripts/atlas/second_reading/packs.mjs';
import {checkLore, leaks, copied, hintProblems} from '../scripts/atlas/second_reading/check.mjs';
import {assemble, judge, landing} from '../scripts/atlas/second_reading/assemble.mjs';
import {score} from '../scripts/atlas/second_reading/score.mjs';
import {backRequests, chainRequest, skepticRequests, matchRequests, ordinaryRequests, swapEvent, turnsRequest} from '../scripts/atlas/second_reading/requests.mjs';
import {Ledger, bookStep, chunks, collectBatch, mayWeSend, planCode, reconcile, run, sendChunk} from '../scripts/atlas/second_reading/campaign.mjs';
import {PROMPTS, promptFor} from '../scripts/atlas/second_reading/prompts.mjs';

const filler = (c, p) => `On day ${c * 10 + p} the ferry crossed the grey water with ${p + 2} sacks of barley and the bell of quay ${c} rang ${p + 1} times for the morning tide.`;
const special = {c1p2: 'Marl the ferryman oils the lock on the empty boathouse, though nobody has used it in years.', c2p3: 'Tessa hears oars at night, but every boat is tied up.',
    c4p4: 'Marl opens the boathouse and Tessa sees the stolen bell inside.', c6p3: 'Osk, who came on the last boat, burns the ferry at the quay.'};
const shardText = (from, to) => Array.from({length: to - from + 1}, (_, i) => from + i).map(c => `=== Chapter ${c}: Part ${c}\n${[1, 2, 3, 4, 5, 6].map(p => `p${p}: ${special[`c${c}p${p}`] || filler(c, p)}`).join('\n')}`).join('\n\n');
const shards = [{prefix: 'a', text: shardText(1, 3)}, {prefix: 'b', text: shardText(4, 6)}];
const pack = buildPack({key: 'toy', world: 'toy', lang: 'en', title: 'The Ferry Bell', shards});
const people = [{id: 'marl', name: 'Marl Denn', first: 'c1p2', line: 'A ferryman who keeps to himself.', after: 'c4p4', lineAfter: 'The one who took the bell.', actors: []},
    {id: 'tessa', name: 'Tessa Rook', first: 'c2p3', line: 'A girl who sleeps badly.', after: '', lineAfter: ''}, {id: 'newcomer', name: 'The man from the last boat', first: 'c5p1', line: 'He has no luggage.', after: 'c6p3', lineAfter: 'Osk Varn, who burned the ferry.', nameAfter: 'Osk Varn'}];
const turns = {events: [{id: 'e1', at: 'c4p4', title: 'Marl hid the bell in the boathouse', what: 'Marl opens the boathouse. Tessa finds the missing bell there.', changed: 'Tessa knows who took it.', teaser: 'Who rows at night?', askedFrom: 'c2p3', actors: ['marl', 'tessa']},
    {id: 'e2', at: 'c6p3', title: 'The ferry burns', what: 'The newcomer burns the ferry at the quay.', changed: 'Nobody can leave the island.', teaser: '', askedFrom: '', actors: ['newcomer']}], people};
const decoyEvents = [{id: 'e3', at: 'c5p4', title: 'Tessa sells the boathouse', what: 'Tessa sells the boathouse to a stranger.', changed: 'Marl has nowhere to go.'}];
const hint = (event, at, more = {}) => ({event, at, kind: 'behaviour', firstRead: 'Marl looks after a lock nobody needs.', secondRead: 'He was hiding the stolen thing behind it.', strength: 'strong', why: 'The boathouse is said to be empty and unused.', ...more});
const chain = (event, at, more = {}) => ({event, found: true, chain: [{at: 'c1p2', kind: 'cover', what: 'Marl keeps the boathouse locked.', who: ['marl'], because: 'Nobody looks inside.'}],
    roles: [{who: 'marl', role: 'mover', did: 'Took the bell.', knew: 'All of it.', knewAt: 'c1p2', gains: 'A bell.', pays: '', at: ['c1p2', at]}], otherReading: 'He may have been keeping it safe.', open: 'Why he wanted it.', ...more});
const input = () => ({key: 'toy', windows: whole, turns: structuredClone(turns), decoyEvents: structuredClone(decoyEvents),
    hints: [hint('e1', 'c1p2'), hint('e1', 'c2p3', {kind: 'planted', firstRead: 'Tessa hears things at night.', strength: 'fair', secondRead: 'Marl really was rowing.'}), hint('e2', 'c5p1', {firstRead: 'A traveller arrives with empty hands.'}), hint('e3', 'c2p3', {firstRead: 'She is tired of the noise.', secondRead: 'She wants to be rid of the place.'})],
    chains: [chain('e1', 'c4p4'), chain('e2', 'c6p3', {roles: [{who: 'newcomer', role: 'mover', did: 'Set the fire.', knew: '', knewAt: '', gains: '', pays: '', at: ['c6p3']}]}), {event: 'e3', found: false, chain: [], roles: []}],
    verdicts: ['e1@c1p2', 'e1@c2p3', 'e2@c5p1', 'e3@c2p3'].map(id => ({id, verdict: 'supported', reason: 'x'})),
    answers: ['m1', 'm2', 'm3', 'm4'].map(id => ({id, pick: 'A', sure: 'high'})),
    matchKey: {m1: {event: 'e1', at: 'c1p2', kind: 'behaviour', options: ['e1', 'e2']}, m2: {event: 'e1', at: 'c2p3', kind: 'planted', options: ['e1', 'e2']}, m3: {event: 'e2', at: 'c5p1', kind: 'behaviour', options: ['e2']}, m4: {event: 'e3', at: 'c2p3', kind: 'behaviour', options: ['e3', 'e2']}}});
const whole = [{file: 'a.json', from: 'c1p1', to: 'c3p6'}, {file: 'b.json', from: 'c4p1', to: 'c6p6'}];
const facts = [1, 2, 3, 4, 5, 6].flatMap(c => [1, 5].map(p => ({at: `c${c}p${p}`, firstRead: `The quay bell rings and barley goes over on day ${c}${p}.`})));
const build = (more = {}) => assemble({...input(), ...more}, pack, {lines: []}, {facts});

test('chapters keep unique places, a wrong printed number is put right, and a repeated place stops the book', () => {
    assert.equal(pack.chapters.length, 6); assert.equal(pack.index.size, 36);
    const p = n => `=== 第${n}章 x\np1: 字\n`;
    assert.deepEqual(parseChapters([{prefix: 's', text: p(1) + p(4) + p(3) + p(4)}]).chapters.map(c => c.n), [1, 2, 3, 4]);
    assert.deepEqual(parseChapters([{prefix: 's', text: p(5) + p(6) + p(6) + p(8)}]).chapters.map(c => c.n), [5, 6, 7, 8]);
    assert.throws(() => parseChapters([{prefix: 's', text: p(1) + p(2) + p(2) + p(3)}]), /places would repeat/);
    assert.deepEqual(parseChapters([{prefix: 's', text: p(1) + p(2) + p(7)}]).chapters.map(c => c.n), [1, 2, 7], 'a skipped chapter keeps its number');
});
test('stretches cover every paragraph once and stop short of an event', () => {
    const w = windows(pack, {tokens: 300, overlap: 60, min: 50, cuts: ['c4p4', 'c6p3']});
    assert.equal(w[0].fresh, 'c1p1'); assert.equal(w.at(-1).to, 'c6p6');
    for (let i = 1; i < w.length; i++) assert.equal(pack.index.get(w[i].fresh), pack.index.get(w[i - 1].to) + 1);
    for (const at of ['c4p4', 'c6p3']) assert.ok(w.some(x => x.fresh === at));
    assert.deepEqual(w, windows(pack, {tokens: 300, overlap: 60, min: 50, cuts: ['c4p4', 'c6p3']}));
});
test('an author’s note is not read or cited, a P.S. in a story letter is, and text printed twice is flagged', () => {
    const zh = buildPack({key: 'z', world: 'z', lang: 'zh', title: 'z', shards: [{prefix: 'z', text: `=== 第1章 甲\n${Array.from({length: 9}, (_, i) => `p${i + 1}: 船在第${i}天过了河。`).join('\n')}\np10: PS：周一求推荐票~`}]});
    assert.deepEqual([...zh.notes], ['c1p10']); assert.ok(!renderText(zh, 0, 9).includes('推荐票'));
    assert.ok(hintProblems(hint('e', 'c1p10'), {at: 'c1p11'}, zh).includes('an author’s note, not the story'));
    const letter = buildPack({key: 'l', world: 'l', lang: 'en', title: 'l', shards: [{prefix: 'l', text: '=== Chapter 1: A\np1: Dear Tess,\np2: P.S. Do not open the boathouse.'}]});
    assert.equal(letter.notes.size, 0);
    const twice = [...pack.paras.slice(0, 5), ...pack.paras.slice(0, 5)].map((q, i) => ({...q, at: `c1p${i + 1}`}));
    assert.deepEqual(repeatsIn(twice), [{from: 'c1p6', to: 'c1p10', of: 'c1p1'}]); assert.deepEqual(pack.repeats, []);
});
test('the file says which chapters were reread, worked out from the stretches, and the view counts only so far', () => {
    assert.deepEqual(build().lore.reread, {chapters: [1, 2, 3, 4, 5, 6], of: 6});
    const part = build({windows: [{from: 'c1p1', to: 'c2p6'}, {from: 'c4p3', to: 'c4p6'}, {file: 'x.json', from: '', to: ''}]});
    assert.deepEqual(part.lore.reread, {chapters: [1, 2], of: 6}); assert.deepEqual(part.counts.hintFilesWithoutRange, ['x.json']);
    assert.deepEqual(view(build().lore, 3).reread, {chapters: [1, 2, 3], of: 3}); assert.equal(view(build().lore, 'x').reread, undefined);
    assert.ok(checkLore({...build().lore, reread: {chapters: [1, 44], of: 6}}, pack).some(p => p.where === 'reread'));
});
test('hints are kept by the named rule: reader, skeptic, then the match test', () => {
    assert.deepEqual([['strong', 'supported', 'hit'], ['strong', 'supported', 'miss'], ['strong', 'stretched', 'hit'], ['strong', 'stretched', 'miss'], ['fair', 'supported', 'hit'], ['fair', 'supported', ''], ['weak', 'supported', 'hit'], ['strong', 'wrong', 'hit']].map(x => judge(...x)),
        ['clear', 'maybe', 'maybe', null, 'maybe', null, null, null]);
});
test('a made-up event never reaches the lore file; its surviving passages go to the roads file', () => {
    const r = build(), text = JSON.stringify(r.lore);
    assert.deepEqual(r.lore.events.map(e => e.id), ['e1', 'e2']); assert.ok(!/sells|rid of the place|tired of the noise/.test(text));
    assert.equal(r.roads.invented, true); assert.equal(r.roads.roads.length, 1); assert.equal(r.roads.roads[0].invented, true); assert.equal(r.roads.roads[0].passages[0].at, 'c2p3');
    const shown = view({...r.lore, roads: r.roads.roads, decoys: decoyEvents}, 99); assert.ok(!JSON.stringify(shown).includes('sells'));
    assert.ok(!JSON.stringify(view(r.roads, 99)).includes('sells'));
    assert.deepEqual(checkLore(r.lore, pack), []);
    assert.ok(checkLore({...r.lore, events: [...r.lore.events, {...r.lore.events[1], id: 'e9', title: 'Tessa sells the boathouse'}]}, pack, {decoys: ['Tessa sells the boathouse']}).some(p => /made up/.test(p.what)));
});
test('an event nobody could confirm is kept out, whatever its hints say', () => {
    const c = input().chains;
    assert.deepEqual(build({chains: [c[0], {...c[1], found: false}, c[2]]}).lore.events.map(e => e.title), ['Marl hid the bell in the boathouse']);
    assert.deepEqual(build({chains: [c[0]]}).lore.events.length, 1, 'no answer is not a yes');
    const lost = structuredClone(turns); lost.events[1].at = 'c3p1';
    assert.equal(landing(lost.events[1], pack), false); assert.equal(build({turns: lost}).lore.events.length, 1);
    assert.equal(build({chains: [...c.slice(0, 2), {...c[2], found: true}]}).roads.roads.length, 0, 'a made-up event that turns out to be real is looked at by hand');
});
test('hint after its event, place that is not there, copied wording and changed edition are caught', () => {
    const r = build({hints: [hint('e1', 'c4p5'), hint('e1', 'c9p1'), hint('e1', 'c1p2', {secondRead: 'He oils the lock on the empty boathouse, though nobody has used it in years.'})]});
    assert.equal(r.lore.events[0].hints.length, 0);
    assert.deepEqual(r.setAside.items.filter(x => x.kind === 'hint').map(x => x.why).sort(), ['no such place', 'not before its event', 'repeats the book’s wording']);
    const again = buildPack({key: 'toy', world: 'toy', lang: 'en', title: 'x', shards: [shards[0], {prefix: 'b', text: shards[1].text.replace('burns', 'sinks')}]});
    assert.ok(checkLore(build().lore, again).some(p => /another edition/.test(p.what)));
    const late = build().lore; late.events[0].hints[0].at = 'c4p6'; assert.ok(checkLore(late, pack).some(p => p.what === 'not before its event'));
});
test('copied wording counts whole words, and characters for Chinese', () => {
    const zh = {lang: 'zh', paras: [{text: '他把那口旧钟藏在空船屋的木板下面，谁也没有看见。'}]};
    assert.deepEqual([...copied([{id: 'a', text: '他把那口旧钟藏在空船屋'}, {id: 'b', text: '旧钟藏在船屋里'}], zh)], ['a']);
    const en = {lang: 'en', paras: [{text: 'one two three four five'}, {text: 'six seven eight nine ten'}]};
    assert.deepEqual([...copied([{id: 'a', text: 'One two, three four five six seven eight nine'}, {id: 'b', text: 'one two three four five six seven eight ninety'}], en)], ['a']);
});

// ---- the chapter limit ---------------------------------------------------------------------------------------------
const full = () => ({...build().lore, parts: [{title: 'The Quiet Island', from: 1, to: 3}, {title: 'After the Fire', from: 4, to: 6}]});
test('no later title, name, sentence, place, count or id shows at any limit', () => {
    const lore = full(); assert.deepEqual(leaks(lore), []);
    for (let L = 0; L <= 6; L++) {
        const v = view(lore, L), s = JSON.stringify(v), n = lore.events.filter(e => parseAt(e.at).chapter <= L).length;
        for (const e of lore.events) if (parseAt(e.at).chapter > L) for (const t of [e.title, e.what, e.changed, e.otherReading, ...e.hints.map(h => h.secondRead), ...e.chain.map(x => x.what), ...e.roles.map(x => x.did)]) if (t && !lore.events.some(o => parseAt(o.at).chapter <= L && JSON.stringify(o).includes(t))) assert.ok(!s.includes(t), `${L}: ${t}`);
        assert.deepEqual(v.events.map(e => e.id), Array.from({length: n}, (_, i) => `e${i + 1}`));
        assert.equal(s.includes('After the Fire'), L >= 4); assert.equal(s.includes('Osk Varn'), L >= 6); assert.equal(s.includes('The one who took the bell'), L >= 4); assert.equal(s.includes('The man from the last boat'), L >= 5);
        assert.ok(latestChapter(v) <= L);
    }
    assert.equal(view(lore, 6).people.at(-1).name, 'The man from the last boat'); assert.equal(view(lore, 6).people.at(-1).nameAfter, 'Osk Varn');
});
test('a row waits for the latest place it draws on, also one written inside its sentences, and nothing says that rows wait', () => {
    const lore = full(), base = {who: 'marl', role: 'helper', did: 'SECRET-A', knew: '', knewAt: '', gains: '', pays: '', at: ['c1p2']};
    const rows = [{...base, did: 'SECRET-B', at: ['c1p2', 'c6p1']}, {...base, did: 'SECRET-C', knewAt: 'c6p2'}, {...base, did: 'SECRET-D', knew: 'It comes out at c6p3 that he saw it.'}, {...base, did: 'SECRET-E (see chapter 6)'}, {...base, did: 'SECRET-F', pays: 'All of it, in chapters 5 to 6.'}];
    lore.events[0].roles.push(...rows);
    lore.events[0].chain.push({at: 'c3p1', kind: 'chance', what: 'SECRET-G', who: ['newcomer', 'marl'], because: 'as c6p1 shows'});
    assert.deepEqual(leaks(lore), []);
    for (let L = 4; L <= 5; L++) { const s = JSON.stringify(view(lore, L)); assert.ok(!s.includes('SECRET-'), String(L)); assert.ok(!/hidden|waiting|withheld|remaining/i.test(s)); }
    assert.deepEqual(view(lore, 5), (() => { const x = full(); return view(x, 5); })(), 'hidden rows leave no trace at all');
    assert.equal(JSON.stringify(view(lore, 6)).match(/SECRET-/g).length, 6);
});
test('what a person missed waits for its own place, apart from the row, and files without it still work', () => {
    const c = input().chains, role = {who: 'tessa', role: 'target', did: 'Went on sleeping badly.', knew: 'Marl was the kindest man on the quay.', knewAt: '', gains: '', pays: '', at: ['c2p3']};
    const make = extra => { const x = structuredClone(c); x[0].roles.push({...role, ...extra}); return build({chains: x}); }, last = v => v.events[0].roles.at(-1);
    const r = make({gap: 'GAP: Marl was the one rowing.', gapAt: 'c5p2'}); assert.deepEqual(checkLore(r.lore, pack), []); assert.deepEqual(r.lore.events[0].roles.at(-1).gapAt, ['c5p2']);
    assert.equal(last(view(r.lore, 4)).did, role.did, 'the row itself shows'); assert.ok(!JSON.stringify(view(r.lore, 4)).includes('gap')); assert.equal(last(view(r.lore, 5)).gap, 'GAP: Marl was the one rowing.');
    assert.deepEqual(view(r.lore, 4), view(make({}).lore, 4), 'a waiting gap leaves no trace');
    const list = make({gap: 'GAP', gapAt: ['c2p1', 'c6p1']}).lore; assert.ok(!('gap' in last(view(list, 5)))); assert.equal(last(view(list, 6)).gap, 'GAP');
    const said = make({gap: 'GAP. This comes out at c6p3.'}).lore; assert.ok(!('gap' in last(view(said, 5)))); assert.ok(last(view(said, 6)).gap);
    const none = make({gap: 'GAP'}).lore; assert.ok(!('gap' in last(view(none, 5)))); assert.ok(last(view(none, 6)).gap); assert.ok(checkLore(none, pack).some(p => /names no place/.test(p.what)));
    const lost = make({gap: 'GAP', gapAt: 'c9p9'}); assert.ok(!JSON.stringify(lost.lore).includes('GAP')); assert.ok(lost.setAside.items.some(x => x.kind === 'gap'));
    assert.ok(checkLore(make({knew: 'She thought him kind. She was wrong.'}).lore, pack).some(p => /from outside/.test(p.what)));
    assert.ok(leaks(r.lore, (l, L) => ({...view(l, L), x: L < 5 ? l.events[0].roles.at(-1).gap : ''})).length, 'the checker would see it');
});
test('written ordinary moments replace the raw notes, and a line that would not pass is set aside', () => {
    const good = [{at: 'c1p4', line: 'The bell on quay one rings for the tide.'}, {at: 'c2p5', line: 'Barley goes over by boat, as it does most days.'}, {at: 'c5p2', line: 'Five sacks are late.'}];
    const bad = [['c1p2', 'Marl oils a lock.'], ['c9p1', 'It rains.'], ['c3p1', 'barley; rope; tide'], ['c3p2', 'Duration: a week of rain.'], ['c3p3', 'On day 33 the ferry crossed the grey water with 5 sacks of barley.'], ['c1p4', 'A second line for the same place.']].map(([at, line]) => ({at, line}));
    const r = build({ordinary: [...good, ...bad]}); assert.deepEqual(r.lore.passages.map(p => p.at), ['c1p4', 'c2p5', 'c5p2']); assert.equal(r.lore.passages[0].firstRead, good[0].line); assert.equal(r.counts.passagesFrom, 'ordinary moments');
    assert.deepEqual(r.setAside.items.filter(x => x.kind === 'ordinary').map(x => x.why).sort(), ['a second line for one paragraph', 'no such place', 'not a plain sentence', 'not a plain sentence', 'repeats the book’s wording', 'sits on the paragraph of a kept sign']);
    assert.deepEqual(leaks(r.lore), []); assert.equal(build().counts.passagesFrom, 'raw scene notes');
    assert.ok(checkLore(build({ordinary: good.slice(0, 2)}).lore, pack).some(p => p.where === 'chapter 5' && /no ordinary moment/.test(p.what)));
});
test('nothing about the later book can be told from what is shown: change all of it and the page is the same', () => {
    for (let L = 0; L <= 6; L++) {
        const a = full(), b = full(), later = at => parseAt(at).chapter > L;
        for (const e of b.events) if (later(e.at)) { e.title = 'X'; e.what = 'Y'; e.id = 'zz'; e.changed = 'W'; e.chain = []; e.roles = [{who: 'marl', role: 'mover', did: 'Q', at: []}]; e.hints.forEach(h => { h.secondRead = 'Z'; h.strength = 'weak'; h.kind = 'echo'; h.sure = 'maybe'; h.why = 'V'; }); }
        b.chapters = 900; b.people.forEach(p => { if (p.after && later(p.after)) { p.lineAfter = 'M'; p.nameAfter = 'N'; } }); b.people = b.people.filter(p => !later(p.first)); b.parts = b.parts.filter(p => p.from <= L).map(p => ({...p, to: Math.max(p.to, 700)}));
        const cut = v => ({...v, parts: v.parts.map(p => ({...p, to: 0}))});
        assert.deepEqual(cut(view(b, L)), cut(view(a, L)), String(L));
    }
});
test('before its event a hint is one ordinary passage among others, or is not there at all', () => {
    const lore = full(), v = view(lore, 1), p = v.passages.find(x => x.at === 'c1p2');
    assert.deepEqual(Object.keys(p), ['at', 'text']); assert.ok(v.passages.length > 1); assert.ok(v.passages.every(x => Object.keys(x).join() === 'at,text'));
    delete lore.passages; assert.deepEqual(view(lore, 1).passages, []);
});
test('odd limits and broken files show nothing and never throw', () => {
    for (const L of [undefined, null, NaN, -1, 1.5, '', 'x', Infinity, true, {}, [6]]) { const v = view(full(), L); assert.equal(v.limit, -1); assert.equal(v.events.length + v.people.length + v.passages.length + v.questions.length + v.parts.length, 0); }
    assert.equal(view(full(), '4').events.length, 1);
    for (const bad of [null, 3, 'x', {}, {events: 'x', people: [null, 4], passages: {}}, {events: [{at: 'c1', title: 'A'}, {at: 'c0x', title: 'B'}, null], people: [{id: 'q', name: 'C'}]}]) assert.equal(view(bad, 9).events.length, 0);
    assert.ok(!readFileSync(new URL('../scripts/atlas/second_reading/view.mjs', import.meta.url), 'utf8').match(/^\s*import\s|\brequire\(|\bprocess\./m));
});
test('the checker sees a leak when there is one', () => {
    const lore = full();
    assert.ok(leaks(lore, (l, L) => ({...view(l, L), total: l.events.length})).length);
    assert.ok(leaks(lore, (l, L) => ({...view(l, L), next: l.events.find(e => parseAt(e.at).chapter > L)?.title})).length);
    const early = full(); early.events[1].hints[0].firstRead = 'Osk Varn arrives.'; early.people[2].name = 'Osk Varn';
    early.events[0].hints[0].firstRead = 'Osk Varn is not far.'; assert.ok(checkLore(early).some(p => /not met yet/.test(p.what)));
    const id = full(); id.people[2].id = 'varn'; assert.ok(checkLore(id).some(p => /id carries a name/.test(p.what)));
});

// ---- requests --------------------------------------------------------------------------------------------------------
const blindEvents = [{n: 'T1', ...turns.events[0]}, {n: 'T2', ...decoyEvents[0]}, {n: 'T3', ...turns.events[1]}];
const textOf = r => r.params.system[0].text + r.params.messages[0].content[0].text;
test('no request says which events are made up, and readers are never told that any are', () => {
    const lines = [{at: 'c1p2', upto: 'c1p2', text: 'Marl oils a lock.'}, {at: 'c3p1', upto: 'c6p3', text: 'LATER-LINE'}], eventOf = id => [...turns.events, ...decoyEvents].find(e => e.id === id);
    const hints = input().hints, back = backRequests(pack, blindEvents), ch = chainRequest(pack, blindEvents[1], {lines, hints: [], people}), sk = skepticRequests(pack, hints, eventOf), ma = matchRequests(pack, hints, eventOf, () => ['e1', 'e2', 'e3']);
    for (const r of [...back, ch, ...sk, ...ma]) assert.ok(!/decoy|made.?up|never happen|fake|"e3"|\be3\b/i.test(textOf(r)), r.meta.pass);
    for (const p of ['back', 'chain', 'skeptic', 'match']) assert.ok(!/decoy|made.?up|never happen|fake|not be in the book/i.test(PROMPTS[p]));
    assert.ok(!textOf(ch).includes('LATER-LINE')); assert.ok(!textOf(ma[0]).includes('hiding the stolen'), 'the match test does not show the hint');
    for (const r of back) for (const n of r.meta.events) assert.ok(pack.index.get(blindEvents.find(e => e.n === n).at) > pack.index.get(r.meta.to));
    assert.equal(JSON.stringify(back), JSON.stringify(backRequests(pack, blindEvents)));
});
test('the ordinary pass covers every chapter and is told nothing about signs or events', () => {
    const r = ordinaryRequests(pack), sent = r.map(textOf).join('\n');
    for (let c = 1; c <= 6; c++) assert.ok(sent.includes(`=== Chapter ${c}:`));
    assert.ok(!/LATER EVENTS|\bhints?\b|\bsigns?\b|foreshadowing|decoy|Marl hid the bell in the boathouse/i.test(sent));
});
test('the style lines are in every prompt that writes prose, and Harry Potter readers get examples that give nothing away', () => {
    for (const p of ['turns', 'back', 'chain', 'ordinary']) { assert.ok(PROMPTS[p].includes('Tell it like a friend who has just finished the book'), p); assert.ok(PROMPTS[p].indexOf('Before you answer, reread each sentence') < PROMPTS[p].indexOf('Return one JSON object'), p); }
    for (const p of Object.keys(PROMPTS)) { assert.ok(!/Harry|Hagrid|Snape|Vernon|Lily|Voldemort|Hermione|McGonagall|Ollivander|\bhat\b/.test(promptFor(p, 'hp')), p); assert.equal(promptFor(p, 'ri'), PROMPTS[p]); assert.ok(!/undefined|\$\{/.test(PROMPTS[p])); }
    assert.ok(/"gap":"","gapAt"/.test(PROMPTS.chain) && !/Say so plainly if they knew nothing/.test(PROMPTS.chain));
});
test('reader files hold the prompt and nothing about the test; only the coordinator file explains it', async () => {
    const {promptFiles, READER_PASSES} = await import('../scripts/atlas/second_reading/prompt_files.mjs'), files = promptFiles();
    for (const p of READER_PASSES) assert.equal(files[`prompt-${p}.txt`], `${PROMPTS[p]}\n`);
    for (const [f, text] of Object.entries(files)) { assert.ok(!text.includes('\r')); if (!f.startsWith('coordinator/')) assert.ok(!/decoy|made.?up|never happen|HOW_TO_RUN/i.test(text), f); }
    assert.match(files['coordinator/HOW_TO_RUN.md'], /paid pilot is `ri1`/);
});
test('clumsy lines are warned about', () => {
    const lore = build().lore; assert.deepEqual(checkLore(lore, pack), []);
    const l = structuredClone(lore); l.events[0].hints[0].why = 'This shows somehow that he hides it.'; l.events.push({...l.events[1], id: 'e3', title: 'The end'}); l.events[0].title = 'The bell'; 
    const w = checkLore(l, pack).filter(p => p.level === 'warning').map(p => p.what); for (const x of [/template/, /foggy word: somehow/, /start with The/]) assert.ok(w.some(s => x.test(s)), String(x));
});
test('the name swap changes who did it and nothing else', () => {
    const s = swapEvent(turns.events[0], people); assert.equal(s.id, 'e1~swap'); assert.equal(s.at, 'c4p4'); assert.ok(!/Marl opens/.test(s.what)); assert.ok(/opens the boathouse/.test(s.what));
    assert.equal(swapEvent({id: 'x', at: 'c1p1', title: 'Rain', what: 'It rains.', actors: []}, people), null);
});
test('rates are per event, so made-up and real events can be compared', () => {
    const s = score({...input(), windows: [{from: 'c1p1', to: 'c3p6'}, {from: 'c4p1', to: 'c6p6'}]}, pack);
    assert.equal(s.real.hints, 3); assert.equal(s.decoy.hints, 1); assert.equal(s.decoy.kept, 1); assert.equal(s.real.matched, '3 of 3'); assert.ok(s.inventedShare.kept > 0);
});

// ---- money -------------------------------------------------------------------------------------------------------------
const temp = t => { const d = mkdtempSync(join(tmpdir(), 'second-reading-')); t.after(() => rmSync(d, {recursive: true, force: true})); return d; };
const env = {OPENAI_API_KEY: 'test-value'}, plan = (more = {}) => ({name: 'pilot', cap: 3, campaignCap: 120, books: ['toy'], options: {swap: false}, estimate: {total: 0.1}, ...more});
/** A stand-in for OpenAI: keeps files and batches in memory and answers each request by pass. Answers come back in reverse order. */
function fakeProvider(answer, {crashAt = null} = {}) {
    const files = new Map(), batches = new Map(), sent = []; let n = 0;
    const ok = body => ({ok: true, status: 200, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), clone() { return this; }});
    const fetchFn = async (url, init = {}) => {
        const path = url.replace('https://api.openai.com/v1', '');
        if (path === '/files') { const id = `file${++n}`; files.set(id, await init.body.get('file').text()); return ok({id}); }
        if (path === '/batches' && init.method === 'POST') {
            const b = JSON.parse(init.body), id = `batch${++n}`, lines = files.get(b.input_file_id).trim().split('\n').map(l => JSON.parse(l));
            const out = lines.map(l => ({custom_id: l.custom_id, response: {status_code: 200, body: {status: 'completed', output: [{type: 'message', content: [{type: 'output_text', text: JSON.stringify(answer(l))}]}], usage: {input_tokens: 1000, output_tokens: 100}}}})).reverse();
            files.set(`${id}out`, out.map(l => JSON.stringify(l)).join('\n')); batches.set(id, {id, status: 'completed', metadata: b.metadata, input_file_id: b.input_file_id, output_file_id: `${id}out`, request_counts: {total: lines.length, completed: lines.length}}); sent.push(...lines.map(l => l.custom_id));
            if (crashAt === 'after') throw new Error('line dropped'); return ok({id});
        }
        if (path.startsWith('/batches?')) return ok({data: [...batches.values()], has_more: false});
        const f = /^\/files\/(\w+)(\/content)?$/.exec(path); if (f) { if (init.method === 'DELETE') { files.delete(f[1]); return ok({}); } return ok(files.get(f[1])); }
        return ok(batches.get(path.split('/')[2]));
    };
    return {fetchFn, sent, files, batches};
}
const answers = l => { const s = l.body.instructions, u = l.body.input[0].content[0].text;
    if (s === PROMPTS.turns) return {events: turns.events, people: people.map(({id, name, first, line, after, lineAfter}) => ({id, name, first, line, after, lineAfter})), neverHappened: decoyEvents.map(({at, title, what, changed}) => ({at, title, what, changed}))};
    if (s === PROMPTS.back) { const t = /^(T\d+) \| c4p4/m.exec(u); return {hints: t && u.includes('\nc1p2: ') ? [hint(t[1], 'c1p2')] : []}; }
    if (s === PROMPTS.chain) return /sells the boathouse/.test(u.split('\n')[1]) ? {found: false, chain: [], roles: [], otherReading: '', open: ''} : (({event, ...c}) => ({...c, roles: c.roles.map(r => ({...r, gap: 'GAP: the girl was awake.', gapAt: ['c2p3']}))}))(chain('', /c4p4/.test(u.split('\n')[1]) ? 'c4p4' : 'c6p3'));
    if (s === PROMPTS.skeptic) return {verdicts: [...u.matchAll(/^ITEM (\w+)/gm)].map(m => ({id: m[1], verdict: 'supported', reason: 'x'}))};
    if (s === PROMPTS.ordinary) return {moments: [...u.matchAll(/^(c\d+p5): /gm)].map(m => ({at: m[1], line: `The bell rings and the barley goes over, place ${m[1].slice(1, 2)}.`}))};
    return {answers: u.split('\n\n').map(x => ({id: /^ITEM (\w+)/.exec(x)[1], pick: /([A-D])\. Marl hid the bell in the boathouse/.exec(x)[1], sure: 'high'}))}; };
const timeline = {lines: [1, 2, 3, 4, 5, 6].map(c => ({at: `c${c}p1`, upto: `c${c}p1`, text: `The ferry crosses on day ${c}.`, from: 'scene', great: false})), gaps: []};
const stepFor = (key, ledger, o) => bookStep(key, ledger, {...o, pack, timeline, handTurns: false});
const quiet = {env, log: () => {}, wait: async () => {}, now: () => new Date('2026-12-27T00:00:00Z')};

test('a whole paid run, answers out of order, then a rerun that sends nothing', async t => {
    const dir = temp(t), p = fakeProvider(answers); let result;
    const finish = s => { result = s; return {step: s.step}; }, r = await run(plan(), {...quiet, dir, fetchFn: p.fetchFn, step: stepFor, finish});
    assert.equal(r.finished, true); assert.equal(new Set(p.sent).size, p.sent.length); assert.ok(r.spent > 0);
    const made = assemble(result.input, pack, timeline, {facts}); assert.deepEqual(made.lore.events.map(e => e.title), ['Marl hid the bell in the boathouse', 'The ferry burns']); assert.equal(made.lore.events[0].hints[0].sure, 'clear');
    assert.ok(result.scores().main.real.hints >= 1);
    assert.equal(made.counts.passagesFrom, 'ordinary moments'); assert.deepEqual(made.lore.passages.map(x => x.at), ['c1p5', 'c2p5', 'c3p5', 'c4p5', 'c5p5', 'c6p5']); assert.equal(made.lore.events[0].roles[0].gapAt[0], 'c2p3');
    const n = p.sent.length, again = await run(plan(), {...quiet, dir, fetchFn: p.fetchFn, step: stepFor, finish}); assert.equal(p.sent.length, n); assert.equal(again.spent, r.spent);
    assert.ok(!existsSync(join(dir, 'running.pid'))); assert.ok(!readFileSync(join(dir, 'ledger.json'), 'utf8').includes('test-value'));
    assert.equal([...p.files.keys()].length, 0, 'files are deleted from the provider after collection');
});
test('a changed text is a new request; an unchanged one is not', () => {
    const lines = timeline.lines, a = turnsRequest(pack, lines), other = {...pack, title: 'Other'};
    assert.equal(a.hash, turnsRequest(pack, lines).hash); assert.notEqual(a.hash, turnsRequest(other, lines).hash);
});
test('the cap, STOP, the grant date and a missing price all refuse before anything is sent', async t => {
    const dir = temp(t), l = new Ledger(dir), p = fakeProvider(answers), c = chunks([turnsRequest(pack, timeline.lines)])[0], now = new Date('2026-12-27');
    assert.throws(() => mayWeSend(l, plan({cap: 0.01}), 0.02, now), /limit of pilot/); assert.throws(() => mayWeSend(l, plan({cap: 100, campaignCap: 5}), 6, now), /campaign limit/);
    assert.throws(() => mayWeSend(l, plan(), NaN, now), /no price/); assert.throws(() => mayWeSend(l, plan({cap: 500}), 1, now), /usable cap/); assert.throws(() => mayWeSend(l, plan(), 0.1, new Date('2027-01-25T00:00:00Z')), /grant ended/);
    l.data.batches.x = {id: 'x', plan: 'pilot', state: 'asked', most: 2.99, requests: []}; assert.throws(() => mayWeSend(l, plan(), 0.02, now), /limit of pilot/, 'promised money counts'); delete l.data.batches.x;
    writeFileSync(join(dir, 'STOP'), ''); await assert.rejects(sendChunk(l, plan(), c, {env, fetchFn: p.fetchFn, now: () => now}), /STOP/); assert.equal(p.files.size, 0);
    await assert.rejects(run(plan({estimate: {total: 4}}), {...quiet, dir, fetchFn: p.fetchFn, step: stepFor}), /over the/);
});
test('a crash after the batch was asked for is found again by its label, not paid again', async t => {
    const dir = temp(t), l = new Ledger(dir), p = fakeProvider(answers, {crashAt: 'after'}), r = turnsRequest(pack, timeline.lines), c = chunks([r])[0], now = () => new Date('2026-12-27');
    await assert.rejects(sendChunk(l, plan(), c, {env, fetchFn: p.fetchFn, now}), /line dropped/);
    const back = new Ledger(dir); assert.equal(back.list()[0].state, 'asked'); assert.equal(back.standing(r.hash), 'out'); await assert.rejects(sendChunk(back, plan(), c, {env, fetchFn: p.fetchFn, now}), /not paying twice/);
    assert.deepEqual(await reconcile(back, {env, fetchFn: p.fetchFn}), []); assert.equal(back.list()[0].state, 'sent'); await collectBatch(back, back.list()[0], {env, fetchFn: p.fetchFn}); assert.equal(back.standing(r.hash), 'done'); assert.equal(p.sent.length, 1);
    const lost = new Ledger(temp(t)); lost.data.batches.y = {id: 'y', plan: 'pilot', state: 'asked', most: 1, requests: [{id: 'q', hash: 'h'}]}; assert.deepEqual(await reconcile(lost, {env, fetchFn: p.fetchFn}), ['y']); assert.equal(lost.exposure(), 1, 'an unknown batch keeps holding its money');
});
test('an unreadable answer is tried once more and then left as a gap', t => {
    const l = new Ledger(temp(t)); assert.equal(l.standing('h'), 'ask'); l.record('h', {ok: false}); assert.equal(l.standing('h'), 'ask'); l.record('h', {ok: false}); assert.equal(l.standing('h'), 'failed'); l.record('h', {ok: true, rows: {}}); l.record('h', {ok: false}); assert.equal(l.standing('h'), 'done');
});
test('the plan code changes with the books and the cap, not with the estimate', () => { assert.equal(planCode(plan()), planCode(plan({estimate: {total: 2}}))); assert.notEqual(planCode(plan()), planCode(plan({cap: 4}))); assert.notEqual(planCode(plan()), planCode(plan({books: ['a']}))); });
test('books go by use, rulebooks are left out, and an original on the shelf replaces its translation', () => {
    const b = (key, world, lang = 'en') => ({key, world, lang, type: 'html'}), list = booksByUse([b('dcc1', 'dcc'), b('cpred', 'cyberpunk'), b('pr', 'pr'), b('ri2', 'ri'), b('ri1', 'ri'), b('coi', 'coi'), b('lotm2', 'lotm'), b('hp1', 'hp'), b('lotm1', 'lotm')], {coizh: {key: 'coizh', world: 'coi', lang: 'zh', replaces: ['coi']}});
    assert.deepEqual(list.map(x => x.key), ['lotm1', 'lotm2', 'ri1', 'ri2', 'hp1', 'coizh', 'pr', 'dcc1']); assert.equal(sha('a').length, 64);
});

test('the pilot always holds a book, and an empty plan is refused', async () => {
    const {makePlans, run} = await import('../scripts/atlas/second_reading/campaign.mjs');
    await assert.rejects(() => run({name: 'empty', cap: 3, books: [], options: {}}), /holds no books/);
    assert.equal(typeof makePlans, 'function');
});
