// Consumer of the Atlas reader feedback inbox (prototypes/world-atlas/reader-feedback.mjs). Groups open packets by book and turns them into
// work: corrections and missing rows become a review list; re-read requests become a PROPOSED plan command. Nothing is planned, sent or
// spent here: a re-read needs Weibao's go and a cap per batch (AU7). Settle a packet with scripts/atlas/reader_feedback.mjs status.
//   node scripts/lead_run/feedback_queue.mjs [--key lotm2] [--json]
import {fileURLToPath} from 'node:url';
import {listFeedback} from '../../prototypes/world-atlas/reader-feedback.mjs';

const a = process.argv.slice(2), flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };

/** Pure: open packets to a per-book queue. */
export function buildQueue(packets) {
    const books = new Map();
    for (const p of packets.filter(x => x.status === 'open' || x.status === 'accepted')) {
        const b = books.get(p.key) || {key: p.key, review: [], questions: [], rereads: [], praise: 0};
        if (p.kind === 'correction' || p.kind === 'missing') b.review.push(p);
        else if (p.kind === 'question') b.questions.push(p);
        else if (p.kind === 'reread') b.rereads.push(p);
        else if (p.kind === 'praise') b.praise++;
        books.set(p.key, b);
    }
    return [...books.values()].map(b => {
        const passes = [...new Set(b.rereads.map(p => p.pass).filter(p => p && p !== 'dossier'))];
        const prefixes = [...new Set(b.rereads.map(p => p.prefix).filter(Boolean))];
        return {...b, proposal: b.rereads.length ? {
            command: `node scripts/lead_run/make_book_plans.mjs --keys ${b.key} --schema 1.7${passes.length ? ` --passes ${passes.join(',')}` : ''} --model gpt-6-luna`,
            shards: prefixes, approval: 'PENDING: needs Weibao\'s go and a cap'} : null};
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const queue = buildQueue(listFeedback({key: flag('--key')}));
    if (a.includes('--json')) console.log(JSON.stringify(queue, null, 1));
    else if (!queue.length) console.log('No open reader feedback.');
    else for (const b of queue) {
        console.log(`\n## ${b.key}: ${b.review.length} to review, ${b.questions.length} questions, ${b.rereads.length} re-read requests, ${b.praise} praise`);
        for (const p of [...b.review, ...b.questions]) console.log(`- [${p.id}] ${p.kind}${p.pass ? ` ${p.pass}` : ''}${p.locator ? ` @ ${p.locator}` : ''}${p.item ? ` (${p.item})` : ''}: ${p.body}`);
        if (b.proposal) console.log(`- Re-read proposal (${b.proposal.approval}): ${b.proposal.command}${b.proposal.shards.length ? ` (shards ${b.proposal.shards.join(', ')})` : ''}`);
    }
}
