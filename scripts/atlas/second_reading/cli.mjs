// Free, local steps of the second reading. Nothing here can send anything; the paid steps are in campaign.mjs.
//   node scripts/atlas/second_reading/cli.mjs assemble --book hp1     build .local/atlas-1226/lore/hp1.json and check it
//   ... check --book hp1 | score --book hp1 | books | pack --book hp1 | number --book hp1
import {writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {booksByUse, loadPack, loadTimeline, smallFacts, readJson, workDir, windows, TRANSLATED_ONLY} from './packs.mjs';
import {gather, assemble, writeLore, eventIndex} from './assemble.mjs';
import {checkLore} from './check.mjs';
import {compareAt} from './view.mjs';
import {score} from './score.mjs';

/** Real and made-up events in reading order under blind ids. The answer key is a separate file. */
export function blind(turns, decoys) {
    const all = [...turns.map(e => ({e, decoy: false})), ...decoys.map(e => ({e, decoy: true}))].sort((a, b) => compareAt(a.e.at, b.e.at) || (a.e.title < b.e.title ? -1 : 1));
    return {events: all.map(({e}, i) => ({n: `T${i + 1}`, at: e.at, title: e.title, what: e.what, changed: e.changed})), sealed: Object.fromEntries(all.map(({e, decoy}, i) => [`T${i + 1}`, {id: e.id, decoy}]))};
}
const summary = list => { const n = {}; for (const p of list) { const k = `${p.level}: ${p.what.replace(/:.*/, '').replace(/ \d+$/, '')}`; n[k] = (n[k] || 0) + 1; } return n; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [cmd, ...a] = process.argv.slice(2), flag = n => { const i = a.indexOf(`--${n}`); return i < 0 ? null : a[i + 1]; }, book = flag('book');
    if (cmd !== 'books' && !book) { console.error('usage: cli.mjs assemble|check|score|pack|number --book KEY, or cli.mjs books'); process.exit(2); }
    if (cmd === 'books') console.log(booksByUse().map(b => `${b.key}\t${b.lang}${TRANSLATED_ONLY[b.world] ? ` (translation; no ${TRANSLATED_ONLY[b.world]} copy on the shelf)` : ''}`).join('\n'));
    else if (cmd === 'pack') { const p = loadPack(book), t = loadTimeline(p); console.log({title: p.title, edition: p.edition, chapters: p.chapters.length, words: p.words, windows: windows(p).length, timelineLines: t.lines.length, chaptersWithoutLines: t.gaps.length, renumbered: p.renumbered, notesSkipped: p.notes.size, printedTwice: p.repeats}); }
    else if (cmd === 'number') {
        const g = gather(book), {all} = eventIndex(g), r = blind(all.filter(e => !e.decoy), all.filter(e => e.decoy));
        for (const [d, v] of [['blind', {book, events: r.events}], ['sealed', r.sealed]]) { mkdirSync(join(workDir, d), {recursive: true}); writeFileSync(join(workDir, d, `${book}.json`), JSON.stringify(v, null, 1) + '\n', {flag: 'wx'}); }
        console.log({events: r.events.length});
    } else {
        const pack = loadPack(book), g = gather(book);
        if (cmd === 'score') console.log(JSON.stringify(score(g, pack), null, 1));
        else if (cmd === 'assemble') {
            const r = assemble(g, pack, loadTimeline(pack), {facts: smallFacts(book, pack)}), problems = checkLore(r.lore, pack, {decoys: eventIndex(g).all.filter(e => e.decoy).map(e => e.title)});
            const f = writeLore(r); console.log(JSON.stringify({file: f, ...r.counts, unreadFiles: g.unread, problems: summary(problems)}, null, 1));
            for (const p of problems.filter(x => x.level === 'error')) console.log(`${p.where}: ${p.what}`);
        } else if (cmd === 'check') { const problems = checkLore(readJson(join(workDir, 'lore', `${book}.json`)), pack); for (const p of problems) console.log(`${p.level} | ${p.where}: ${p.what}`); console.log(summary(problems)); process.exitCode = problems.some(p => p.level === 'error') ? 1 : 0; }
        else { console.error(`unknown step ${cmd}`); process.exitCode = 2; }
    }
}
