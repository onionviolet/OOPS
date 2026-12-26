// Free rehearsal: the real text and the real request builder, with the hand-run readers' answers played back. No network. Prints what each pass would cost.
//   node scripts/atlas/second_reading/rehearse.mjs hp1 [--swap]
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Ledger, bookStep, priceOf, chunks} from './campaign.mjs';
import {toBatchLine} from '../../lead_run/openai_batch.mjs';
import {gather, eventIndex, assemble} from './assemble.mjs';
import {loadPack, loadTimeline, smallFacts} from './packs.mjs';
import {compareAt} from './view.mjs';
import {checkLore} from './check.mjs';

const key = process.argv[2], swap = process.argv.includes('--swap'), pack = loadPack(key), g = gather(key), {all, find} = eventIndex(g), timeline = loadTimeline(pack);
const dir = mkdtempSync(join(tmpdir(), 'rehearse-')), ledger = new Ledger(dir), total = {};
const hand = g.hints.map(h => ({...h, id: find(h.event)?.id})).filter(h => h.id && pack.index.has(h.at)), chainOf = new Map(g.chains.map(c => [find(c.event)?.id, c]));
const eventAt = (text, n) => { const m = new RegExp(`^${n} \\| (c\\d+p\\d+) \\| (.*?) \\| `, 'm').exec(text); return m && all.find(e => e.at === m[1] && e.title === m[2]); };
function answer(r) {
    const u = r.params.messages[0].content[0].text, {pass} = r.meta;
    if (pass === 'lines') return {lines: r.meta.chapters.map(c => ({at: pack.paras.find(q => q.n === c).at, text: 'A line that stands in for the real one.'})), people: []};
    if (pass === 'ordinary') return {moments: []};
    if (pass === 'back') return {hints: r.meta.variant === 'swap' ? [] : r.meta.events.flatMap(n => { const e = eventAt(u, n); return hand.filter(h => h.id === e?.id && compareAt(h.at, r.meta.from) >= 0 && compareAt(h.at, r.meta.to) <= 0).map(({id, file, ...h}) => ({...h, event: n})); })};
    if (pass === 'chain') { const e = eventAt(u.replace('EVENT\n', ''), r.meta.event); const {event, ...c} = chainOf.get(e.id) || {found: false, chain: [], roles: [], otherReading: '', open: ''}; return c; }
    if (pass === 'skeptic') return {verdicts: Object.keys(r.meta.items).map(id => ({id, verdict: 'supported', reason: ''}))};
    return {answers: Object.entries(r.meta.items).map(([id, x]) => ({id, pick: 'ABCD'[x.options.indexOf(x.event)], sure: 'high'}))};
}
let s; const ids = new Set();
for (let i = 0; i < 12; i++) {
    s = bookStep(key, ledger, {swap, pack, timeline}); if (['done', 'stuck'].includes(s.step)) break;
    for (const r of s.ask) { const p = priceOf(r), t = total[r.meta.pass] ||= {requests: 0, tokensIn: 0, likely: 0, atMost: 0, model: r.params.model}; if (ids.has(r.custom_id)) throw new Error('same id twice'); ids.add(r.custom_id);
        t.requests++; t.tokensIn += p.input; t.likely += p.expected; t.atMost += p.most; if (JSON.stringify(toBatchLine(r)).length < 100) throw new Error('empty'); ledger.record(r.hash, {ok: true, rows: answer(r)}); }
    chunks(s.ask);
}
for (const t of Object.values(total)) { t.likely = Number(t.likely.toFixed(4)); t.atMost = Number(t.atMost.toFixed(4)); }
console.log(JSON.stringify({book: key, sent: 'nothing', step: s.step, why: s.why, missed: s.missed, passes: total, likely: Number(Object.values(total).reduce((a, t) => a + t.likely, 0).toFixed(3)), atMost: Number(Object.values(total).reduce((a, t) => a + t.atMost, 0).toFixed(3))}, null, 1));
if (s.step === 'done') { const r = assemble(s.input, pack, s.timeline, {facts: smallFacts(key, pack)}), p = checkLore(r.lore, pack); console.log(JSON.stringify({...r.counts, errors: p.filter(x => x.level === 'error')})); }
rmSync(dir, {recursive: true, force: true});
