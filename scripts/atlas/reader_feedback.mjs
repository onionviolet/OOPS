// Agent and terminal route into the reader loop: read a book's dossier, file feedback, list or settle it. Works without the Atlas server running
// (writes the same immutable inbox the Atlas uses). Output is JSON so agents can parse it. No source text is read or written.
//   node scripts/atlas/reader_feedback.mjs dossier --key lotm2 [--full]         # lens counts, or the whole dossier with --full
//   node scripts/atlas/reader_feedback.mjs add --key lotm2 --kind correction --body "..." [--pass rules] [--prefix lotm2c010] [--locator "zh 第75章 p4"] [--item id] (--agent name | --by person)
//   node scripts/atlas/reader_feedback.mjs list [--key lotm2] [--status open]
//   node scripts/atlas/reader_feedback.mjs status --id <16 hex> --to accepted|done|declined [--note "..."] --by name
import {readDossier, registryBook} from '../../prototypes/world-atlas/reader-dossier.mjs';
import {listFeedback, saveFeedback, setStatus} from '../../prototypes/world-atlas/reader-feedback.mjs';

const [command, ...a] = process.argv.slice(2);
const flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const out = value => console.log(JSON.stringify(value, null, 1));

if (command === 'dossier') {
    const book = registryBook(flag('--key'));
    if (!book) throw new Error('unknown --key');
    const d = readDossier(book);
    out(a.includes('--full') ? {...d, feedback: listFeedback({key: book.key})}
        : {key: d.key, profile: d.profile, coverage: d.coverage, lenses: d.lenses, openFeedback: listFeedback({key: book.key, status: 'open'}).length});
} else if (command === 'add') {
    out(saveFeedback({kind: flag('--kind'), key: flag('--key'), body: flag('--body'), pass: flag('--pass'), prefix: flag('--prefix'),
        locator: flag('--locator'), item: flag('--item'), author: flag('--agent') ? {type: 'agent', name: flag('--agent')} : {type: 'human', name: flag('--by')}}));
    // `--agent <name>` or `--by <person>` is required: packets never default to Weibao.
} else if (command === 'list') {
    out(listFeedback({key: flag('--key'), status: flag('--status')}));
} else if (command === 'status') {
    out(setStatus(flag('--id'), flag('--to'), {note: flag('--note'), by: flag('--by')}));
} else {
    console.error('commands: dossier, add, list, status (see the header of this file)');
    process.exitCode = 2;
}
