// A life that has played the book's text through a passage has met the canon scenes inside it.
// Pure projection of the completed-act ledger against source locators: no saved state, no clock (AR3).
// Two readers share the one measure, the furthest passage any finished act has read:
//  - a canon beat the life has read past counts as met, so it no longer reserves time;
//  - a pack row (a thought, an encounter, a making) stays shut until the life reaches its passage.
// Dial: pack.leadLife.sourceReach.chapterOffset (zh chapter minus en chapter, default 0);
// pack.leadLife.sourceReach.enabled=false restores the clock-only reading of beats.
// A position is [book, chapter, paragraph]. Both editions restart their chapters in each book.
const PASSAGE = /\bv(\d+)\b|ch(\d+)|P(\d+)(?:\s*[-–]\s*P?(\d+))?/g;
const later = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
// Furthest position an act locator reaches ('en v1 ch125 P067–P076; ch126 P001'; no v means book 1).
// Continuity notes are earlier text, not progress.
function furthestRead(locator) {
    const text = String(locator ?? '').split(/continuity/i)[0];
    let book = 1, chapter = null, best = null;
    for (const m of text.matchAll(PASSAGE)) {
        if (m[1] !== undefined) { book = Number(m[1]); continue; }
        if (m[2] !== undefined) { chapter = Number(m[2]); continue; }
        if (chapter === null) continue;
        const at = [book, chapter, Math.max(Number(m[3]), Number(m[4] ?? 0))];
        if (!best || later(at, best) > 0) best = at;
    }
    return best;
}
export const locatorReach = locator => furthestRead(locator)?.slice(1) ?? null;
// Acts are fixed pack data, so each locator is read once however often a view asks.
const actReads = new WeakMap();
function actRead(act) {
    if (!actReads.has(act)) actReads.set(act, furthestRead(act.locator ?? act.source?.locator));
    return actReads.get(act);
}
// Furthest position the finished acts have read. `completed` is actors.<id>.completed.
export function lifeReach(acts, completed) {
    let reach = null;
    for (const act of completed && acts || []) {
        if (!completed[act.id]) continue;
        const at = actRead(act);
        if (at && (!reach || later(at, reach) > 0)) reach = at;
    }
    return reach;
}
const reaches = (reach, [book, chapter, paragraph], chapterOffset = 0) => !!reach && later(reach, [book, chapter - chapterOffset, paragraph]) >= 0;
const beatPosition = locator => {
    const m = /(?:\bb(\d+)\s*)?第(\d+)章\s*p(\d+)/.exec(String(locator ?? ''));
    return m ? [Number(m[1] ?? 1), Number(m[2]), Number(m[3])] : null;
};
export const beatPassage = locator => beatPosition(locator)?.slice(1) ?? null;
// Ids of beats whose passage the finished acts have reached.
export function sourceCoveredBeats(beats, acts, completed, {chapterOffset = 0, enabled = true} = {}) {
    const reach = enabled ? lifeReach(acts, completed) : null;
    if (!reach) return new Set();
    return new Set((beats || []).filter(b => {
        const at = beatPosition(b.locator);
        return at && reaches(reach, at, chapterOffset);
    }).map(b => b.id));
}
// Where a pack row belongs in the source: its latest citation, because the row draws on all of them.
// Rows cite 'zh b2 第34章 p11; ...' (no b means book 1) or 'book:chapter:paragraph' (0 means book 1).
// One citation that cannot be read makes the whole answer unknown (null).
const ROW_CITATION = /^zh(?: b(\d+))? 第(\d+)章(?:\s*(p[\dp,\s–-]*))?$/, ROW_TRIPLE = /^(\d+):(\d+):(\d+)$/;
export function rowPassage(locator) {
    let best = null;
    for (const part of String(locator ?? '').split(';').map(x => x.trim())) {
        const zh = ROW_CITATION.exec(part), triple = zh ? null : ROW_TRIPLE.exec(part);
        if (!zh && !triple) return null;
        const at = zh ? [Number(zh[1] ?? 1), Number(zh[2]), Math.max(0, ...[...(zh[3] ?? '').matchAll(/\d+/g)].map(n => Number(n[0])))]
            : [Number(triple[1]) || 1, Number(triple[2]), Number(triple[3])];
        if (!best || later(at, best) > 0) best = at;
    }
    return best;
}
// The pack families that wait for their passage, and the row each of their commands came from.
const GATED = {
    thoughts: {rows: pack => pack?.inferences?.chains, rowOf: d => d.inference?.chainId},
    encounters: {rows: pack => pack?.abilityConflicts?.encounters, rowOf: d => d.castAbility?.encounterId},
    making: {rows: pack => pack?.making?.rows, rowOf: d => d.making?.rowId},
};
// Command id -> {at, row}: the row's passage and every command id of that row. Commands the host adds
// itself name no pack row and are not gated.
export function sourceGate(pack, commands) {
    const gate = new Map();
    for (const {rows, rowOf} of Object.values(GATED)) {
        const byRow = new Map((rows(pack) || []).map(r => [r.id, {at: rowPassage(r.locator), row: []}]));
        for (const d of commands) {
            const entry = byRow.get(rowOf(d));
            if (entry) { entry.row.push(d.id); gate.set(d.id, entry); }
        }
    }
    return gate;
}
// True when the life has reached the command's passage, or has already begun its row: a thought once had
// keeps its place, and work under way can finish. A row whose locator cannot be read stays shut.
export function sourceOpen(gate, id, {reach, completed, pending, chapterOffset = 0} = {}) {
    const entry = gate.get(id);
    if (!entry) return true;
    return !!entry.at && reaches(reach, entry.at, chapterOffset) || entry.row.some(x => completed?.[x] > 0 || !!pending?.has(x));
}
// For the pack check: gated rows no life can ever be offered.
export function unreadableSourceRows(pack) {
    return Object.entries(GATED).flatMap(([family, {rows}]) => (rows(pack) || []).filter(r => !rowPassage(r.locator))
        .map(r => ({family, id: r.id, locator: r.locator ?? null})));
}
