// D1 (SFC10, drafts 2026-11-15, "build both"): Klein's work day as rows under the Find work verb and one "Pay and debts"
// ledger. Pay reads wageView and office shifts link to the existing workroom controls through the host's shift quote.
import {wageView, wageWords, wageWeeks, WAGE_DIALS} from './book_world_lotm_wage.js';
import {formatDuration} from './number_format.js';

// Ready rows (ready_rows.js shape). Drawing pay is ready when a week has closed; before the first draw it is ready too
// (the terms are his to accept); otherwise it rests with the time to the next week.
export function lotmWorkRows(state, {collect, open, shift, openShift} = {}) {
    const v = wageView(state);
    if (!v) return [];
    const rows = (shift && !shift.doneToday ? shift.kinds : []).map(k => ({
        id: `shift-${k.id}`, label: k.label, verb: 'work', state: k.eligible ? 'ready' : 'near',
        ...(k.eligible ? {detail: k.say} : {gap: k.reason}),
        open: openShift && (() => openShift(k.id))
    }));
    const base = {id: 'lotm-wage', label: 'Draw the weekly pay', verb: 'work', open};
    if (!v.started) rows.push({...base, state: 'ready', detail: `${wageWords(v.weeklyPence)} a week from Mrs. Orianna; open to start`});
    else if (v.owedWeeks) rows.push({...base, state: 'ready', act: collect,
        detail: `${wageWords(v.net)} for ${v.owedWeeks === 1 ? 'one week' : `${v.owedWeeks} weeks`}${v.kept ? `, ${wageWords(v.kept)} kept against the advance` : ''}`});
    else {
        const nextPay = `next pay in ${formatDuration(v.nextIn)}`;
        rows.push({...base, state: 'rest', gap: nextPay, detail: nextPay});
    }
    return rows;
}

// The ledger: one row per week from the first draw until the advance is cleared (or one past the last closed week),
// with what Mrs. Orianna pays, what she keeps and what is still owed after that week. Status: paid, owed (closed, not
// drawn), next (the week running now), ahead.
export function wageLedger(v, dials = WAGE_DIALS) {
    if (!v) return {rows: [], weekly: null, advanceLeft: 0, started: false};
    const base = dials.weeklyPence.value, weekly = v.weeklyPence ?? base, advance = v.advance ? dials.advancePence.value : 0;
    const closed = v.started ? v.closed : 0, paid = v.started ? v.paid : 0;
    const plan = wageWeeks(52, {base, rate: v.rate ?? null, startAt: v.startAt, advancePence: advance, keptShare: dials.keptShare.value});
    const clear = advance > 0 ? plan.findIndex(w => w.left <= 0) + 1 || 53 : 0;
    const last = Math.min(52, Math.max(clear, closed + 1));
    const rows = plan.slice(0, last).map(({week: w, gross, kept, left}) => ({week: w, paid: gross - kept, kept, advanceLeft: Math.max(0, left),
        status: !v.started ? 'ahead' : w <= paid ? 'paid' : w <= closed ? 'owed' : w === closed + 1 ? 'next' : 'ahead'}));
    return {rows, weekly, advanceLeft: v.advanceLeft, started: v.started, owed: v.started ? v.net : 0};
}

const STATUS_WORD = {paid: 'drawn', owed: 'owed now', next: 'this week', ahead: ''};
/** The ledger as a small table: Week · You get · Kept · Advance left, with each week's state in words. */
export function renderPayLedger(doc, ledger, words = wageWords) {
    const wrap = doc.createElement('section');
    wrap.className = 'pay-ledger';
    wrap.dataset.payLedger = '';
    const head = doc.createElement('p');
    head.className = 'pay-ledger__head';
    head.textContent = `Pay and debts · ${words(ledger.weekly)} a week${ledger.advanceLeft ? ` · advance left ${words(ledger.advanceLeft)}` : ' · no advance owed'}`;
    wrap.append(head);
    const table = doc.createElement('table');
    const tr = cells => { const row = doc.createElement('tr'); for (const [tag, text] of cells) { const c = doc.createElement(tag); c.textContent = text; row.append(c); } return row; };
    table.append(tr([['th', 'Week'], ['th', 'You get'], ['th', 'Kept'], ['th', 'Advance left'], ['th', '']]));
    for (const r of ledger.rows) {
        const row = tr([['td', String(r.week)], ['td', words(r.paid)], ['td', r.kept ? words(r.kept) : '–'], ['td', r.advanceLeft ? words(r.advanceLeft) : 'clear'], ['td', STATUS_WORD[r.status]]]);
        row.dataset.status = r.status;
        table.append(row);
    }
    wrap.append(table);
    if (!ledger.started) { const p = doc.createElement('p'); p.textContent = 'Weeks count from your first draw.'; wrap.append(p); }
    return wrap;
}

// The ledger as a Journal page beside Quests and Data (UI cohesion's box tabs, 5c9592b37). It shows while Klein has a
// contract and redraws only when the numbers change; `read` gives the expansion state.
export function mountPayLedgerTab({registerBoxTab, read}) {
    if (typeof document === 'undefined') return () => {};
    const node = document.createElement('section');
    node.className = 'pay-ledger-page';
    let key = '';
    const when = () => {
        const v = wageView(read());
        if (!v) return false;
        const ledger = wageLedger(v), next = JSON.stringify(ledger);
        if (next !== key) { key = next; node.replaceChildren(renderPayLedger(document, ledger)); }
        return true;
    };
    return registerBoxTab({box: 'journal', id: 'pay', label: 'Pay', node, when});
}

// D1 Bio rows: what Klein owes and when his rent falls due, as lines in YAIR's own Bio page (UI cohesion: append your node
// there). Owes reads wageView; rent reads the duties projection's 'lotm.rent' item (due, time left, weeks missed).
export function lotmBioRows(state, duties) {
    const v = wageView(state);
    if (!v) return [];
    const rows = [];
    const half = (v.weeklyPence ?? WAGE_DIALS.weeklyPence.value) * WAGE_DIALS.keptShare.value;
    if (v.advance) rows.push({label: 'Owes', value: v.advanceLeft ? `advance ${wageWords(v.advanceLeft)} · about ${Math.ceil(v.advanceLeft / half)} weeks to clear` : 'nothing; the advance is repaid'});
    const rent = (duties?.items || []).find(d => d.id === 'lotm.rent');
    if (rent) rows.push({label: 'Rent', value: `${rent.status === 'late' ? 'late' : `due in ${formatDuration(rent.shutsIn)}`}${rent.missed ? ` · ${rent.missed} ${rent.missed === 1 ? 'week' : 'weeks'} behind` : ''}`});
    return rows;
}
// Placed as a Character box tab ("Work", beside Stats · Bio · Equipment · Tools) rather than inside the native Bio page: Klein's
// Character box is undiscovered in his life, and a shown tab is what makes it found (UI cohesion, ae6fb5e04).
export function mountLotmBio({registerBoxTab, read, duties}) {
    if (typeof document === 'undefined') return () => {};
    const node = document.createElement('div');
    node.className = 'lotm-bio'; node.dataset.lotmBio = '';
    let key = '';
    const when = () => {
        let rows = [];
        try { rows = lotmBioRows(read(), duties()); } catch { rows = []; }
        if (!rows.length) return false;
        const next = JSON.stringify(rows);
        if (next !== key) { key = next; node.replaceChildren(...rows.map(r => { const d = document.createElement('div'); d.className = 'character_bio_entry'; d.textContent = `${r.label}: ${r.value}`; return d; })); }
        return true;
    };
    return registerBoxTab({box: 'character', id: 'work', label: 'Work', node, when});
}
