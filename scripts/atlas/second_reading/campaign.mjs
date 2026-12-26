// The paid route: OpenAI Batch, one shared ledger, a hard cap, and nothing paid for twice.
//   node scripts/atlas/second_reading/campaign.mjs plan                      write the pilot and full plans and their estimates (free). --cheap-checks checks hints with gpt-6-luna
//   node scripts/atlas/second_reading/campaign.mjs show --plan pilot|full    say in plain words what would be sent (free)
//   node scripts/atlas/second_reading/campaign.mjs dry --books hp1,lotm1     build the real requests for a few books and price them (free)
//   node scripts/atlas/second_reading/campaign.mjs go --plan pilot --agreed <code>   PAID. Only Start-Second-Reading.command runs this, after a typed yes.
//   ... status | reconcile | collect --plan pilot                            (collect and reconcile need the key; they never send)
// A file called STOP beside the ledger ends sending at once. Work already paid for is still collected.
import {existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {priceFor, estimateTokens, requestText} from '../../lead_run/batch_lib.mjs';
import {makeOpenAIClient, toBatchLine, OPENAI_BASE} from '../../lead_run/openai_batch.mjs';
import {booksByUse, loadPack, loadTimeline, smallFacts, readJson, workDir, windows, paraTokens, sha, bookEntry, ORIGINALS, TRANSLATED_ONLY} from './packs.mjs';
import {PASSES, linesRequests, turnsRequest, backRequests, ordinaryRequests, chainRequest, skepticRequests, matchRequests, swapEvent} from './requests.mjs';
import {assemble, gather, writeLore, eventIndex, sureOf} from './assemble.mjs';
import {checkLore, hintProblems} from './check.mjs';
import {score} from './score.mjs';
import {blind} from './cli.mjs';
import {compareAt} from './view.mjs';

export const CAP_USD = 120, PILOT_USD = 3, GRANT_USD = 200, GRANT_ENDS = '2027-01-25';
const CHUNK = {requests: 400, bytes: 80 * 1024 * 1024}, TRIES = 2;
const home = join(workDir, 'pipeline');
const save = (f, v) => { writeFileSync(`${f}.tmp`, JSON.stringify(v, null, 1) + '\n', {mode: 0o600}); renameSync(`${f}.tmp`, f); };
const usd = n => Number(n.toFixed(4)), money = n => `$${n.toFixed(2)}`;

// ---- price ------------------------------------------------------------------------------------------------------------
// Every luna prompt so far was billed as a cache write (1.25x). Terra also reports writes, and its price row has no write price, so assume the same.
const writeFactor = p => p.cacheWriteFactor || 1.25;
export function priceOf(req, {out = PASSES[req.meta.pass].out} = {}) {
    const p = priceFor(req.params.model), input = estimateTokens(requestText(req));
    return {input, expected: (input * writeFactor(p) * p.inPerM + out * p.outPerM) / 1e6 * p.batchFactor,
        // The most it can cost: 40% more input than counted, and a reply that fills all its room.
        most: (input * 1.4 * writeFactor(p) * p.inPerM + req.params.max_tokens * p.outPerM) / 1e6 * p.batchFactor};
}
export function paid(usage = {}, model) {
    const p = priceFor(model);
    return ((usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) * writeFactor(p) + (usage.cache_read_input_tokens || 0) * p.cacheReadFactor) * p.inPerM / 1e6 * p.batchFactor + (usage.output_tokens || 0) * p.outPerM / 1e6 * p.batchFactor;
}

// ---- ledger -----------------------------------------------------------------------------------------------------------
/** One ledger for every plan, so the cap holds across all of them. States: sending -> asked -> sent -> done, or dropped (never reached the provider). */
export class Ledger {
    constructor(dir) { this.dir = dir; this.file = join(dir, 'ledger.json'); this.answers = join(dir, 'answers'); mkdirSync(this.answers, {recursive: true}); this.data = existsSync(this.file) ? readJson(this.file) : {schema: 'second-reading-ledger/1', batches: {}}; }
    save() { save(this.file, this.data); }
    get stopped() { return existsSync(join(this.dir, 'STOP')); }
    list() { return Object.values(this.data.batches); }
    open() { return this.list().filter(b => ['sending', 'asked', 'sent'].includes(b.state)); }
    /** Money spent, plus the most that work still out could cost. */
    exposure(plan = null) { return this.list().filter(b => !plan || b.plan === plan).reduce((s, b) => s + (b.state === 'done' ? b.spent : b.state === 'dropped' ? 0 : b.most), 0); }
    spent(plan = null) { return this.list().filter(b => b.state === 'done' && (!plan || b.plan === plan)).reduce((s, b) => s + b.spent, 0); }
    answerFile(hash) { return join(this.answers, `${hash}.json`); }
    answer(hash) { return existsSync(this.answerFile(hash)) ? readJson(this.answerFile(hash)) : null; }
    /** 'done' | 'out' (being answered now) | 'ask' | 'failed' (tried twice). */
    standing(hash) {
        const a = this.answer(hash);
        if (a?.ok) return 'done';
        if (this.open().some(b => b.requests.some(r => r.hash === hash))) return 'out';
        return (a?.tries || 0) >= TRIES ? 'failed' : 'ask';
    }
    record(hash, r) { const had = this.answer(hash); if (had?.ok) return; save(this.answerFile(hash), {...r, tries: (had?.tries || 0) + 1}); }
}

export function readAnswer(item, model) {
    if (item.result.type !== 'succeeded') return {ok: false, why: item.result.type, usd: 0};
    const m = item.result.message, cost = usd(paid(m.usage, model)), text = (m.content || []).map(b => b.text || '').join('');
    if (m.stop_reason !== 'end_turn') return {ok: false, why: m.stop_reason, usd: cost};
    try { return {ok: true, rows: JSON.parse(text), usd: cost, usage: m.usage}; } catch { return {ok: false, why: 'not readable', usd: cost}; }
}

// ---- what a book needs next --------------------------------------------------------------------------------------------
/**
 * Works out, from the answers already on disk, which requests this book needs now. Order of answers does not matter: each step waits until
 * every request of the step before it is answered or has failed twice.
 */
export function bookStep(key, ledger, {swap = false, compare = [], cheapCheck = '', models = {}, handTurns = true, pack = loadPack(key), dir = workDir, timeline = null} = {}) {
    const opt = pass => (models[pass] ? {model: models[pass]} : {});
    const settle = reqs => { const ask = [], got = [], failed = []; let out = 0;
        for (const r of reqs) { const s = ledger.standing(r.hash); if (s === 'done') got.push({r, rows: ledger.answer(r.hash).rows}); else if (s === 'failed') failed.push(r); else if (s === 'out') out++; else ask.push(r); }
        return {ask, got, failed, out, ready: !ask.length && !out}; };
    const missed = [], wait = (step, s) => ({key, step, ask: s.ask, out: s.out, pack, missed});

    const base = timeline || loadTimeline(pack), lineReqs = linesRequests(pack, base.gaps, opt('lines')), L = settle(lineReqs);
    if (!L.ready) return wait('lines', L);
    missed.push(...L.failed.map(r => `lines ${r.meta.from} to ${r.meta.to}`));
    const extra = L.got.flatMap(g => g.rows.lines || []).filter(r => pack.index.has(r.at)).map(r => ({at: r.at, upto: r.at, text: r.text, from: 'line', great: false}));
    const lines = [...base.lines, ...extra].sort((a, b) => compareAt(a.at, b.at)), names = L.got.flatMap(g => g.rows.people || []).filter(p => pack.index.has(p.at)).sort((a, b) => compareAt(a.at, b.at));
    if (!lines.length) return {key, step: 'stuck', why: 'no timeline', ask: [], out: 0, pack, missed};

    let turns = null, decoyEvents = [];
    const hand = handTurns ? gather(key, dir) : null;
    if (hand?.turns) { const all = eventIndex(hand).all; turns = {...hand.turns, events: all.filter(e => !e.decoy)}; decoyEvents = all.filter(e => e.decoy); }
    else {
        const seen = new Map(); for (const p of names) if (!seen.has(p.name)) seen.set(p.name, p);
        const T = settle([turnsRequest(pack, lines, [...seen.values()].slice(0, 150), opt('turns'))]);
        if (!T.ready) return wait('turns', T);
        if (!T.got.length) return {key, step: 'stuck', why: 'turning points failed twice', ask: [], out: 0, pack, missed};
        const rows = T.got[0].rows, good = e => pack.index.has(e.at) && e.title && e.what, tag = (list, from) => list.filter(good).map((e, i) => ({...e, id: `e${from + i}`}));
        const events = tag(rows.events || [], 1); decoyEvents = tag(rows.neverHappened || [], events.length + 1); turns = {book: key, events, people: rows.people || []};
        if (!events.length) return {key, step: 'stuck', why: 'no usable turning points', ask: [], out: 0, pack, missed};
    }
    const b = blind(turns.events, decoyEvents), byId = new Map([...turns.events, ...decoyEvents].map(e => [e.id, e])), sealed = b.sealed;
    const swapped = swap ? turns.events.map(e => swapEvent(e, turns.people || [])).filter(Boolean) : [];
    const swapBlind = swapped.map((e, i) => ({...e, n: `T${i + 1}`}));

    const main = PASSES.back.model, runs = [{variant: '', reqs: backRequests(pack, b.events, opt('back'))},
        ...compare.filter(m => m !== (models.back || main)).map(m => ({variant: m, reqs: backRequests(pack, b.events, {variant: m, model: m})})),
        ...(swapBlind.length ? [{variant: 'swap', reqs: backRequests(pack, swapBlind, {variant: 'swap', ...opt('back')})}] : [])];
    const B = settle(runs.flatMap(r => r.reqs)), D = settle(hand?.ordinary ? [] : ordinaryRequests(pack, opt('ordinary')));
    if (!B.ready || !D.ready) return wait('back and ordinary', {ask: [...B.ask, ...D.ask], out: B.out + D.out});
    missed.push(...D.failed.map(r => `ordinary moments ${r.meta.from} to ${r.meta.to}`));
    const moments = hand?.ordinary || (D.got.length ? D.got.flatMap(g => g.rows.moments || []) : null);
    missed.push(...B.failed.map(r => `stretch ${r.meta.from} to ${r.meta.to}${r.meta.variant ? ` (${r.meta.variant})` : ''}`));
    const eventId = (variant, n) => (variant === 'swap' ? swapBlind.find(e => e.n === n)?.id : sealed[n]?.id);
    const eventOf = id => swapped.find(e => e.id === id) || byId.get(id);
    const hints = B.got.flatMap(({r, rows}) => (rows.hints || []).map(h => ({...h, event: eventId(r.meta.variant, h.event), variant: r.meta.variant})))
        .filter(h => h.event && !hintProblems(h, eventOf(h.event), pack, turns.people || []).some(p => ['shape', 'no such place', 'not before its event', 'an author’s note, not the story'].includes(p)));
    const own = hints.filter(h => !h.variant);

    const chainReqs = b.events.map(e => chainRequest(pack, e, {lines, hints: own.filter(h => h.event === sealed[e.n].id), people: turns.people || []}, opt('chain')));
    // Checking happens once with the usual models. `cheapCheck` runs it a second time on another model, to see whether that one can be trusted.
    const check = (list, pick) => {
        const reqs = skepticRequests(pack, list, eventOf, pick('skeptic')), K = settle(reqs), items = {}, verdicts = [];
        for (const g of K.got) { Object.assign(items, g.r.meta.items); verdicts.push(...(g.rows.verdicts || []).filter(v => g.r.meta.items[v.id])); }
        if (!K.ready) return {ask: K.ask, out: K.out, ready: false, failed: []};
        // The match test comes last and only for hints that still stand. Rivals are the other later events, made-up ones too.
        const said = new Map(verdicts.map(v => { const x = items[v.id]; return [`${x.variant}|${x.event}|${x.at}|${x.kind}`, v.verdict]; }));
        const standing = list.filter(h => sureOf(h.strength, said.get(`${h.variant}|${h.event}|${h.at}|${h.kind}`)));
        const M = settle(matchRequests(pack, standing, eventOf, h => [...byId.keys()].filter(id => id !== h.event.replace(/~swap$/, '')), pick('match')));
        return {ask: M.ask, out: M.out, ready: M.ready, failed: [...K.failed, ...M.failed], items, verdicts, matchKey: Object.assign({}, ...M.got.map(g => g.r.meta.items)), answers: M.got.flatMap(g => g.rows.answers || [])};
    };
    const C = settle(chainReqs), first = check(hints, opt), cheap = cheapCheck ? check(own, () => ({model: cheapCheck})) : null, parts = [C, first, ...(cheap ? [cheap] : [])];
    if (parts.some(p => !p.ready)) return wait('chains and checks', {ask: parts.flatMap(p => p.ask), out: parts.reduce((n, p) => n + p.out, 0)});
    missed.push(...C.failed.map(() => 'chain for one event'), ...first.failed.map(r => `a set of ${Object.keys(r.meta.items).length} checks (${r.meta.pass})`));

    const chains = C.got.map(g => ({...g.rows, event: sealed[g.r.meta.event].id}));
    const pick = (variant, c = first) => { const mine = Object.fromEntries(Object.entries(c.items).filter(([, x]) => x.variant === variant)), got = B.got.filter(g => g.r.meta.variant === variant);
        return {key, turns, decoyEvents, ordinary: moments, sealed: null, items: mine, answers: c.answers.filter(a => c.matchKey[a.id]?.variant === variant), matchKey: c.matchKey, hints: hints.filter(h => h.variant === variant), chains, verdicts: c.verdicts.filter(v => mine[v.id]),
            windows: got.map(g => ({from: g.r.meta.from, to: g.r.meta.to, events: g.r.meta.events.map(n => eventId(variant, n))}))}; };
    return {key, step: 'done', ask: [], out: 0, pack, missed, timeline: {lines}, input: pick(''), swapped,
        scores: () => ({main: score(pick(''), pack), ...(cheap ? {cheapCheck: score(pick('', cheap), pack)} : {}), ...(swapped.length ? {swap: score(pick('swap'), pack, {swapped}).swapped} : {}), ...Object.fromEntries(compare.filter(m => runs.some(r => r.variant === m)).map(m => [m, score(pick(m), pack)]))})};
}

// ---- estimate -----------------------------------------------------------------------------------------------------------
/** Guesses for a book whose turning points are not chosen yet, from the three hand runs: HP1 gave 15 hints per 10,000 words, RI1 and LOTM volume 1 about 5.5. */
export const GUESS = Object.freeze({events: 15, decoys: 3, hintsPer10k: 8, keptPer10k: 5, itemTokens: 500, optionTokens: 220, chainInput: 13500, turnsInputPerLine: 55});
const costGuess = (pass, model, n, input) => { const p = priceFor(model), out = PASSES[pass].out; return n * (input * writeFactor(p) * p.inPerM + out * p.outPerM) / 1e6 * p.batchFactor; };
/** What a book should cost, per pass, from its size alone. */
export function estimateBook(pack, timeline, {swap = false, compare = [], cheapCheck = '', models = {}} = {}) {
    const m = pass => models[pass] || PASSES[pass].model, share = 1 / Math.max(1, pack.chapters.length), tokens = paraTokens(pack).reduce((s, n) => s + n, 0);
    const events = GUESS.events + GUESS.decoys, cuts = Array.from({length: events}, (_, i) => pack.paras[Math.floor(pack.paras.length * (i + 1) / (events + 1))].at);
    const w = windows(pack, {tokens: PASSES.back.tokens, cuts}).length, perWindow = tokens / w + 2200;
    const plainWindows = Math.ceil(tokens / PASSES.ordinary.tokens), gapTokens = tokens * timeline.gaps.length * share, lines = Math.ceil(gapTokens / PASSES.lines.tokens), hints = pack.words / 1e4 * GUESS.hintsPer10k;
    const runs = 1 + (swap ? 1 : 0), items = hints * (runs + compare.length), tests = Math.ceil(pack.words / 1e4 * GUESS.keptPer10k * (runs + compare.length) / PASSES.match.items);
    const row = {lines: costGuess('lines', m('lines'), lines, lines ? gapTokens / lines + 600 : 0),
        turns: costGuess('turns', m('turns'), 1, Math.min(PASSES.turns.budget, (timeline.lines.length + timeline.gaps.length * 6) * GUESS.turnsInputPerLine) + 1500),
        back: costGuess('back', m('back'), w * runs, perWindow) + compare.reduce((s, x) => s + costGuess('back', x, w, perWindow), 0),
        ordinary: costGuess('ordinary', m('ordinary'), plainWindows, tokens / plainWindows + 1300),
        chain: costGuess('chain', m('chain'), events, GUESS.chainInput), skeptic: costGuess('skeptic', m('skeptic'), Math.ceil(items / PASSES.skeptic.items), PASSES.skeptic.items * GUESS.itemTokens + 700),
        match: costGuess('match', m('match'), tests, PASSES.match.items * (GUESS.itemTokens + GUESS.optionTokens) + 500),
        ...(cheapCheck ? {cheapCheck: costGuess('skeptic', cheapCheck, Math.ceil(hints / PASSES.skeptic.items), PASSES.skeptic.items * GUESS.itemTokens + 700) + costGuess('match', cheapCheck, Math.ceil(tests / runs), PASSES.match.items * (GUESS.itemTokens + GUESS.optionTokens) + 500)} : {})};
    return {book: pack.key, words: pack.words, requests: lines + 1 + plainWindows + w * (runs + compare.length) + events + Math.ceil(items / PASSES.skeptic.items) + tests, ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, usd(v)])), total: usd(Object.values(row).reduce((a, b) => a + b, 0))};
}

export const planCode = plan => sha(JSON.stringify({...plan, estimate: undefined, made: undefined})).slice(0, 12);

// ---- sending and collecting -------------------------------------------------------------------------------------------------
/** Splits by model and by size, in the order given. */
export function chunks(reqs, {requests = CHUNK.requests, bytes = CHUNK.bytes, dollars = Infinity} = {}) {
    const out = [], openFor = new Map();
    for (const r of reqs) {
        const size = Buffer.byteLength(JSON.stringify(toBatchLine(r))) + 1, most = priceOf(r).most; let c = openFor.get(r.params.model);
        if (!c || c.reqs.length >= requests || c.bytes + size > bytes || c.most + most > dollars) { c = {model: r.params.model, reqs: [], bytes: 0, most: 0, expected: 0}; openFor.set(r.params.model, c); out.push(c); }
        c.reqs.push(r); c.bytes += size; c.most += most; c.expected += priceOf(r).expected;
    }
    return out;
}
/** The one gate every paid request passes. Throws with the reason in plain words. */
export function mayWeSend(ledger, plan, most, now = new Date()) {
    if (ledger.stopped) throw new Error('STOP file found: nothing more is sent');
    if (now >= new Date(`${GRANT_ENDS}T00:00:00Z`)) throw new Error(`the grant ended on ${GRANT_ENDS}: nothing is sent`);
    if (!(plan.cap > 0) || plan.cap > GRANT_USD) throw new Error('the plan has no usable cap');
    if (!Number.isFinite(most) || most < 0) throw new Error('no price for this work: nothing is sent');
    const total = Math.min(plan.campaignCap || CAP_USD, GRANT_USD), out = ledger.exposure(), mine = ledger.exposure(plan.name);
    if (mine + most > plan.cap) throw new Error(`this would pass the ${money(plan.cap)} limit of ${plan.name}: ${money(mine)} is spent or promised, this part could cost ${money(most)}`);
    if (out + most > total) throw new Error(`this would pass the ${money(total)} campaign limit: ${money(out)} is spent or promised, this part could cost ${money(most)}`);
}

export async function sendChunk(ledger, plan, chunk, {env = process.env, fetchFn = globalThis.fetch, now = () => new Date()} = {}) {
    const again = chunk.reqs.filter(r => ledger.standing(r.hash) !== 'ask');
    if (again.length) throw new Error(`${again.length} request(s) already answered or out: not paying twice`);
    mayWeSend(ledger, plan, chunk.most, now());
    const wire = chunk.reqs.map(r => JSON.stringify(toBatchLine(r))).join('\n') + '\n', id = sha(`${wire}|${now().toISOString()}`).slice(0, 16);
    const entry = ledger.data.batches[id] = {id, plan: plan.name, state: 'sending', model: chunk.model, most: usd(chunk.most), expected: usd(chunk.expected), at: now().toISOString(), payload: sha(wire), requests: chunk.reqs.map(r => ({id: r.custom_id, hash: r.hash, book: r.meta.book, pass: r.meta.pass}))};
    ledger.save();
    // The client uploads a file, then asks for the batch. The ledger is written before each step, so a crash never leaves unknown spending.
    const client = makeOpenAIClient(env, {fetchFn: async (url, init) => {
        if (url === `${OPENAI_BASE}/batches`) {
            if (ledger.stopped) throw new Error('STOP file found before the batch was asked for');
            init = {...init, body: JSON.stringify({...JSON.parse(init.body), metadata: {second_reading: id, payload: entry.payload}})};
            entry.state = 'asked'; ledger.save();
        }
        const res = await fetchFn(url, init);
        if (url === `${OPENAI_BASE}/files` && res.ok) { entry.fileId = (await res.clone().json()).id; ledger.save(); }
        if (url === `${OPENAI_BASE}/batches` && res.status >= 400 && res.status < 500) { entry.state = 'dropped'; entry.why = `HTTP ${res.status}`; ledger.save(); }
        return res;
    }});
    try {
        const b = await client.messages.batches.create({requests: chunk.reqs.map(({custom_id, params}) => ({custom_id, params}))});
        entry.batchId = b.id; entry.state = 'sent'; ledger.save();
    } catch (e) { if (entry.state === 'sending') { entry.state = 'dropped'; entry.why = String(e.message).slice(0, 200); ledger.save(); } throw e; }
    return entry;
}

/** Settles entries a crash left behind. `sending` never asked for a batch. `asked` may have one: look for it by its label. */
export async function reconcile(ledger, {env = process.env, fetchFn = globalThis.fetch} = {}) {
    for (const b of ledger.list()) if (b.state === 'sending') { b.state = 'dropped'; b.why = 'stopped before the batch was asked for'; }
    ledger.save();
    const lost = ledger.list().filter(b => b.state === 'asked');
    if (!lost.length) return [];
    let after = ''; const found = new Map();
    do {
        const res = await fetchFn(`${OPENAI_BASE}/batches?limit=100${after ? `&after=${after}` : ''}`, {headers: {Authorization: `Bearer ${env.OPENAI_API_KEY}`}});
        if (!res.ok) throw new Error(`could not list batches: HTTP ${res.status}`);
        const page = await res.json();
        for (const x of page.data) if (x.metadata?.second_reading) found.set(x.metadata.second_reading, x.id);
        after = page.has_more ? page.last_id : '';
    } while (after);
    // Not found stays `asked`: it keeps holding its money and its requests until a person looks.
    for (const b of lost) if (found.has(b.id)) { b.batchId = found.get(b.id); b.state = 'sent'; }
    ledger.save();
    return ledger.list().filter(b => b.state === 'asked').map(b => b.id);
}

/** Collects one batch if it has ended. Safe to repeat, and answers may come back in any order. */
export async function collectBatch(ledger, entry, {env = process.env, fetchFn = globalThis.fetch, client = makeOpenAIClient(env, {fetchFn})} = {}) {
    const state = await client.messages.batches.retrieve(entry.batchId);
    if (state.processing_status !== 'ended') return false;
    const want = new Map(entry.requests.map(r => [r.id, r])), costs = new Map();
    for await (const item of await client.messages.batches.results(entry.batchId)) {
        const r = want.get(item.custom_id); if (!r || costs.has(r.id)) continue;
        const a = readAnswer(item, entry.model); costs.set(r.id, a.usd); ledger.record(r.hash, {...a, id: r.id, batch: entry.id, model: entry.model});
    }
    for (const r of entry.requests) if (!costs.has(r.id)) { costs.set(r.id, 0); ledger.record(r.hash, {ok: false, why: 'no answer came back', usd: 0, id: r.id, batch: entry.id, model: entry.model}); }
    entry.spent = usd([...costs.values()].reduce((a, b) => a + b, 0)); entry.state = 'done'; entry.doneAt = new Date().toISOString(); ledger.save();
    try { await client.messages.batches.cleanup(entry.batchId); entry.cleaned = true; ledger.save(); } catch { /* the provider keeps the files for 30 days at most */ }
    return true;
}

const lock = dir => { const f = join(dir, 'running.pid'); if (existsSync(f)) { const pid = Number(readFileSync(f, 'utf8')); let alive = true; try { process.kill(pid, 0); } catch (e) { alive = e.code === 'EPERM'; } if (alive) throw new Error(`another run is going (process ${pid})`); unlinkSync(f); }
    writeFileSync(f, String(process.pid), {flag: 'wx'}); return () => { try { unlinkSync(f); } catch { /* already gone */ } }; };

/** Sends, waits, collects and moves each book on until the plan is finished, the cap is reached or STOP appears. */
export async function run(plan, {dir = home, env = process.env, fetchFn = globalThis.fetch, wait = ms => new Promise(r => setTimeout(r, ms)), pollMs = 60000, log = console.log, step = bookStep, finish = finishBook, now} = {}) {
    if (!plan.books?.length) throw new Error('the plan holds no books: nothing is sent');
    if (plan.estimate?.total > plan.cap) throw new Error(`the estimate, ${money(plan.estimate.total)}, is over the ${money(plan.cap)} limit`);
    const free = lock(dir), ledger = new Ledger(dir), done = new Map(), parked = new Set(), io = {env, fetchFn, ...(now ? {now} : {})}; let halted = '', quiet = 0;
    try {
        const unsure = await reconcile(ledger, io);
        if (unsure.length) throw new Error(`could not tell whether ${unsure.length} batch(es) reached OpenAI (${unsure.join(', ')}). Look at the batches page, then set them right in ledger.json`);
        for (;;) {
            for (const b of ledger.list().filter(x => x.state === 'sent')) try { if (await collectBatch(ledger, b, io)) { b.requests.forEach(r => parked.delete(r.book)); log(`collected ${b.requests.length} answers for ${money(b.spent)}`); } quiet = 0; } catch (e) { if (++quiet > 30) throw e; log(`will ask again: ${e.message}`); }
            const ask = [];
            for (const key of plan.books) {
                if (done.has(key) || parked.has(key)) continue;
                const s = step(key, ledger, plan.options);
                if (!s.ask.length && s.out) { parked.add(key); continue; } // nothing new until one of its answers comes back
                if (['done', 'stuck'].includes(s.step)) { done.set(key, finish(s, dir, plan)); log(`${key}: ${s.step === 'done' ? 'finished' : `stopped, ${s.why}`}`); } else ask.push(...s.ask);
                // Later books wait while earlier ones still fill a batch: money goes to the books that matter most.
                if (ask.length >= CHUNK.requests * 4) break;
            }
            if (ask.length && !halted) for (const c of chunks(ask, {dollars: Math.max(0.5, plan.cap / 6)})) try { const b = await sendChunk(ledger, plan, c, io); log(`sent ${b.requests.length} requests to ${b.model}, about ${money(b.expected)}, at most ${money(b.most)}`); } catch (e) {
                if (!/limit|STOP|grant/.test(e.message)) throw e;
                // Promised money comes back when a batch is done, so a full limit only ends the run once nothing is out.
                if (/STOP|grant/.test(e.message) || !ledger.open().length) halted = e.message; break;
            }
            if (ledger.stopped) halted ||= 'STOP file found: nothing more is sent';
            if (!ledger.list().some(b => b.state === 'sent')) { if (halted || (!ask.length && !parked.size)) break; parked.clear(); if (plan.books.every(k => done.has(k))) break; continue; }
            await wait(pollMs);
        }
        return {finished: plan.books.every(k => done.has(k)), halted, books: Object.fromEntries(done), spent: usd(ledger.spent(plan.name))};
    } finally { free(); }
}

/** Paid results go to pipeline/lore/<book>.json. They never replace a hand-run lore file. */
export function finishBook(s, dir = home, plan = {}) {
    if (s.step !== 'done') return {step: s.step, why: s.why, missed: s.missed};
    const r = assemble(s.input, s.pack, s.timeline, {facts: smallFacts(s.key, s.pack)}), problems = checkLore(r.lore, s.pack, {decoys: s.input.decoyEvents.map(e => e.title)}), scores = s.scores();
    const file = writeLore(r, join(dir, 'lore')), out = {step: 'done', file, counts: r.counts, missed: s.missed, style: {warnings: problems.filter(p => p.what.startsWith('style, ')).length, hints: r.lore.events.reduce((n, e) => n + e.hints.length, 0)}, errors: problems.filter(p => p.level === 'error').length, problems, scores};
    mkdirSync(join(dir, 'reports'), {recursive: true}); save(join(dir, 'reports', `${plan.name || 'book'}-${s.key}.json`), out);
    return out;
}

// ---- plans ------------------------------------------------------------------------------------------------------------------
// Reverend Insanity 1 fooled the hand-run readers: made-up events kept hints there. A model that passes on a book it knows by heart proves little.
const PILOT_BOOK = 'ri1';
export function makePlans({cap = CAP_USD, pilotCap = PILOT_USD, cheapChecks = false, books = booksByUse().map(b => b.key), log = () => {}} = {}) {
    const pilotOptions = {swap: true, compare: ['gpt-6.1-terra'], cheapCheck: 'gpt-6-luna', models: {}, handTurns: true}, options = {swap: false, compare: [], models: cheapChecks ? {skeptic: 'gpt-6-luna', match: 'gpt-6-luna'} : {}, handTurns: true};
    const rows = [], both = [], alone = {'gpt-6-luna': [], 'gpt-6.1-terra': []}, cheapRows = [], CHEAP = {skeptic: 'gpt-6-luna', match: 'gpt-6-luna'};
    for (const key of books) { const pack = loadPack(key), t = loadTimeline(pack); rows.push(estimateBook(pack, t, options)); cheapRows.push(estimateBook(pack, t, {...options, models: CHEAP})); for (const m of Object.keys(alone)) alone[m].push(estimateBook(pack, t, {...options, models: Object.fromEntries(Object.keys(PASSES).map(p => [p, m]))})); if (['hp1', 'lotm1', PILOT_BOOK].includes(key)) both.push({key, est: estimateBook(pack, t, pilotOptions)}); log(key); }
    const sum = (list, f = r => r.total) => usd(list.reduce((s, r) => s + f(r), 0)), worlds = ks => rows.filter(r => ks.includes(bookEntry(r.book).world));
    // The full plan takes books in order of use while they fit, and keeps a tenth of the limit back for a second try.
    const full = [], left = []; let total = 0;
    for (const r of rows) if (total + r.total <= (cap - pilotCap) * 0.9) { full.push(r); total += r.total; } else left.push(r.book);
    const pilotBooks = both.filter(b => b.key === PILOT_BOOK), made = new Date().toISOString();
    const plan = (name, limit, list, opts, est) => ({name, cap: limit, campaignCap: cap, books: list, options: opts, estimate: est, made});
    return {pilot: plan('pilot', pilotCap, pilotBooks.map(b => b.key), pilotOptions, {total: sum(pilotBooks, b => b.est.total), rows: pilotBooks.map(b => b.est)}),
        full: {...plan('full', cap - pilotCap, full.map(r => r.book), options, {total: usd(total), rows: full}), leftOut: left},
        answers: {fullPlanByWorld: Object.fromEntries([...new Set(full.map(r => bookEntry(r.book).world))].map(w => [w, `${full.filter(r => bookEntry(r.book).world === w).length} books, ${money(sum(full.filter(r => bookEntry(r.book).world === w)))}`])), a_lotm_volume_1: rows.find(r => r.book === 'lotm1')?.total ?? null, b_lotm_ri_mol_hp_ss_twi_coi: sum(worlds(['lotm', 'ri', 'mol', 'hp', 'ss', 'twi', 'coi'])), c_every_narrative_book: sum(rows), perPass: Object.fromEntries(Object.keys(PASSES).map(p => [p, sum(rows, r => r[p])])),
            sameWorkOnOneModel: Object.fromEntries(Object.keys(alone).map(m => [m, Object.fromEntries([...Object.keys(PASSES).map(p => [p, sum(alone[m], r => r[p])]), ['lotm1', alone[m].find(r => r.book === 'lotm1')?.total ?? null], ['b', sum(alone[m].filter(r => ['lotm', 'ri', 'mol', 'hp', 'ss', 'twi', 'coi'].includes(bookEntry(r.book).world)))], ['total', sum(alone[m])]])])),
            cheapChecks: {what: 'skeptic and match on gpt-6-luna, the rest as planned', lotm1: usd(cheapRows.find(r => r.book === 'lotm1')?.total ?? 0), b: sum(cheapRows.filter(r => ['lotm', 'ri', 'mol', 'hp', 'ss', 'twi', 'coi'].includes(bookEntry(r.book).world))), every: sum(cheapRows)}}, rows};
}
const planFile = name => join(home, `plan-${name}.json`);
function describe(plan, ledger) {
    const other = plan.books.map(bookEntry), zh = other.filter(b => b.lang === 'zh').map(b => b.key), tr = [...new Set(other.filter(b => TRANSLATED_ONLY[b.world]).map(b => b.world))];
    return [`${plan.name === 'pilot' ? 'A small paid test' : 'The larger paid reading'}`, '',
        `What is sent: the text of ${plan.books.length} book(s) from this Mac to OpenAI, in stretches, with a list of later events for each stretch.`,
        'OpenAI looks for early signs of those events. A few events are made up on purpose, to see how often it invents a sign.',
        'The files are deleted from OpenAI after each part is collected. OpenAI is asked not to store the replies.', '',
        `Books: ${plan.books.join(', ')}`, ...(zh.length ? [`Read in Chinese, the original: ${zh.join(', ')}`] : []), ...(tr.length ? [`Read in translation, because no original is on the shelf: ${tr.join(', ')}`] : []),
        ...(plan.leftOut?.length ? [`Left out to stay under the limit: ${plan.leftOut.length} books (${plan.leftOut.slice(0, 12).join(', ')}${plan.leftOut.length > 12 ? ', ...' : ''})`] : []), '',
        `Likely cost: ${money(plan.estimate.total)}. It cannot pass ${money(plan.cap)}.`, `Spent so far on second readings: ${money(ledger.spent())}. Limit for everything together: ${money(plan.campaignCap)}.`,
        `It can take up to a day. To stop it, make an empty file called STOP in ${home}. Starting again picks up where it left off and never pays twice.`].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [cmd, ...a] = process.argv.slice(2), flag = n => { const i = a.indexOf(`--${n}`); return i < 0 ? null : a[i + 1]; };
    const load = () => { const name = flag('plan'); if (!['pilot', 'full'].includes(name)) throw new Error('say --plan pilot or --plan full'); if (!existsSync(planFile(name))) throw new Error('no plan yet: run "campaign.mjs plan" first'); return readJson(planFile(name)); };
    const key = () => { if (!process.env.OPENAI_API_KEY) throw new Error('no key was given: use Start-Second-Reading.command on the Mac'); };
    try {
        if (cmd === 'plan') { mkdirSync(home, {recursive: true}); const p = makePlans({cap: Number(flag('cap') || CAP_USD), cheapChecks: a.includes('--cheap-checks')}); save(planFile('pilot'), p.pilot); save(planFile('full'), p.full); save(join(home, 'estimates.json'), {answers: p.answers, rows: p.rows});
            console.log(JSON.stringify({pilot: {books: p.pilot.books, total: p.pilot.estimate.total}, full: {books: p.full.books.length, total: p.full.estimate.total, leftOut: p.full.leftOut}, ...p.answers}, null, 1)); }
        else if (cmd === 'show') console.log(describe(load(), new Ledger(home)));
        else if (cmd === 'code') console.log(planCode(load()));
        else if (cmd === 'pilot-state') { const f = join(home, 'pilot-result.json'); console.log(existsSync(join(home, 'PILOT_OK')) ? 'agreed' : existsSync(f) && readJson(f).finished ? 'finished' : 'open'); }
        else if (cmd === 'pilot-report') { const r = readJson(join(home, 'pilot-result.json')); for (const [b, x] of Object.entries(r.books)) { if (x.step !== 'done') { console.log(`${b}: did not finish (${x.why})`); continue; } const s = x.scores;
            console.log(`${b}: kept ${x.counts.hints.clear || 0} clear and ${x.counts.hints.maybe || 0} possible signs. ${x.errors} faults found by the checker. Parts missed: ${x.missed.length}. Clumsy lines: ${x.style.warnings}.`);
            const say = (n, v) => v && console.log(`  ${n}: ${v.hints} signs, ${v.per10kWords} per 10,000 words; after checking ${v.kept}, ${v.keptPer10k} per 10,000 words`);
            say('real events', s.main.real); say('made-up events', s.main.decoy); say('events with the wrong name', s.swap); if (s.cheapCheck) { say('real, checked by the cheaper model', s.cheapCheck.real); say('made-up, checked by the cheaper model', s.cheapCheck.decoy); } if (s['gpt-6.1-terra']) { say('dearer reader, real', s['gpt-6.1-terra'].real); say('dearer reader, made-up', s['gpt-6.1-terra'].decoy); } } console.log(`Spent: ${money(r.spent)}`); }
        else if (cmd === 'status') { const l = new Ledger(home); console.log({spent: usd(l.spent()), atMost: usd(l.exposure()), batches: l.list().length, out: l.open().length, stopped: l.stopped}); }
        else if (cmd === 'dry') { const l = new Ledger(join(home, 'dry')), out = [];
            for (const k of flag('books').split(',')) { const s = bookStep(k, l, {swap: a.includes('--swap'), compare: []}), c = chunks(s.ask); mkdirSync(join(home, 'dry'), {recursive: true});
                writeFileSync(join(home, 'dry', `${k}-${s.step.replace(/ /g, '-')}.jsonl`), s.ask.map(r => JSON.stringify(toBatchLine(r))).join('\n') + '\n', {mode: 0o600});
                out.push({book: k, next: s.step, requests: s.ask.length, batches: c.length, likely: usd(c.reduce((x, y) => x + y.expected, 0)), most: usd(c.reduce((x, y) => x + y.most, 0))}); } console.log(JSON.stringify({sent: 'nothing', books: out}, null, 1)); }
        else if (cmd === 'reconcile') { key(); console.log({stillUnsure: await reconcile(new Ledger(home))}); }
        else if (cmd === 'collect') { key(); const l = new Ledger(home); await reconcile(l); for (const b of l.list().filter(x => x.state === 'sent')) console.log(b.id, await collectBatch(l, b) ? 'collected' : 'not ready'); }
        else if (cmd === 'go') {
            const plan = load();
            if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('the paid step runs only in a terminal window with a person at it');
            if (flag('agreed') !== planCode(plan)) throw new Error('the plan changed after it was shown: start again');
            if (plan.name !== 'pilot' && !existsSync(join(home, 'PILOT_OK'))) throw new Error('the small test has to be checked first');
            key(); const r = await run(plan); delete process.env.OPENAI_API_KEY; save(join(home, `${plan.name}-result.json`), r);
            console.log(r.halted ? `Stopped: ${r.halted}` : r.finished ? `Finished. Spent ${money(r.spent)}.` : 'Not finished. Start again to go on.');
        } else { console.error('steps: plan, show, dry, status, reconcile, collect, go'); process.exitCode = 2; }
    } catch (e) { console.error(e.message); process.exitCode = 1; }
}
