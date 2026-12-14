// OOPS-R2 prototype (2026-12-14, behind a flag, adoption is Weibao's call).
// Before a selected hide is spent, line up the routes the character knows for it:
// likely result, what is lost, what it costs. The exact numbers stay one click away.
// Pure: reads quotes and facts the bench already computed; owns no state.
import {gradeFacts, fitLine, lotFacts} from './lot_material.js';
import {FRAME} from './material_apprentice.js';
import {HIDE_BATCH, HIDE_TREATMENTS, treatmentOf} from './material_treatment.js';
import {readItemKey} from './inventory_key.js';
import {readMaterialLineage} from './material_lineage.js';
import {nativeMaterialFor} from './native_material_catalogue.js';

const LOG = 'Rough wood log';
const resultOf = q => q.untested ? 'unknown until tried' : q.outcome === 'partial' ? `weak kit ${q.quality}` : `kit ${q.quality}`;

function foldRow(choice) {
    const q = choice.quote, method = choice.id.split(':')[1];
    if(method === 'strip') return q.eligible ? {id: choice.id, route: choice.label, result: 'one reinforcing strip', tone: 'good', loss: 'this scrap pelt', time: `${q.minutes} min`, act: true, math: q.fit}
        : {id: choice.id, route: choice.label, result: 'not now', tone: 'blocked', loss: '', time: '', reason: q.reason, math: ''};
    if(!q.eligible) {
        const refused = /Too little fiber|Too stiff/.test(q.reason);
        const short = /Too stiff/.test(q.reason) ? 'too stiff to turn' : /Too little fiber/.test(q.reason) ? 'too little fiber' : q.reason;
        return {id: choice.id, route: choice.label, result: refused ? 'will not hold' : 'not ready', tone: 'blocked',
            loss: refused ? 'nothing (refused)' : '', time: '', reason: short, math: refused ? q.reason : ''};
    }
    const loss = q.untested ? 'the hide if it tears' : method === 'thin' ? '1 hide, 1 log (keeps a trim strip)' : method === 'brace' ? '1 hide, 1 log, the strip' : '1 hide, 1 log';
    return {id: choice.id, route: choice.label, result: resultOf(q), tone: q.untested ? 'risk' : q.outcome === 'partial' ? 'weak' : 'good',
        loss, time: `${q.minutes} min`, act: true, math: q.untested ? 'You have not folded this kind of hide yet. One try shows its numbers.' : [q.fit, q.waste].filter(Boolean).join('. ')};
}

// A planned batch is only as good as its weakest piece, so this hide is the ceiling.
function batchRow(treatmentId, facts, inventory, hideQuote, skillReady) {
    const t = HIDE_TREATMENTS[treatmentId], name = treatmentId === 'smoked' ? 'Smoke 3, then frame a kit' : 'Oil 3, then frame a kit';
    // When the batch can be made now, grade the pieces the bench would actually pick
    // (it keeps the best attainable condition and grade), not the selected hide.
    const planned = hideQuote?.eligible && hideQuote.batch?.species === facts.id ? hideQuote.batch : null;
    const basis = planned ? {quality: planned.quality, completeness: planned.completeness} : {quality: facts.quality, completeness: facts.completeness};
    const g = gradeFacts({id: facts.id, ...basis, treatment: treatmentId}, 'kit', FRAME);
    const same = Object.entries(inventory).filter(([key, n]) => n > 0 && key.startsWith('{') && readItemKey(key)?.id === facts.id && !treatmentOf(key))
        .reduce((sum, [, n]) => sum + n, 0);
    const supply = Object.entries(inventory).some(([key, n]) => n > 0 && (key === t.supply || (key.startsWith('{') && readItemKey(key)?.id === t.supply)));
    const made = planned ? [planned.completeness, planned.quality != null && 'q' + planned.quality].filter(Boolean).join(' ') : '';
    const result = !g || g.quality == null ? (g?.outcome === 'stiff' ? 'too stiff' : 'will not hold')
        : `${planned ? '' : 'up to '}kit ${g.quality}${g.outcome === 'partial' ? ' (weak)' : ''}${planned ? ` (from your best three, ${made})` : ''}`;
    const reason = !skillReady ? `Learn ${t.requires.skill} ${t.requires.level} first.`
        : g?.quality == null ? 'That batch would be too weak for a kit.'
        : same < HIDE_BATCH ? `You carry ${same} of ${HIDE_BATCH} untreated ${facts.id.toLowerCase()}s.`
        : !supply ? `Needs one ${t.supply}.` : hideQuote?.eligible ? '' : hideQuote?.reason || '';
    return {id: 'batch:' + treatmentId, route: name, result, tone: !skillReady ? 'blocked' : g?.quality == null ? 'blocked' : g.outcome === 'partial' ? 'weak' : 'good',
        loss: `3 hides + 1 ${t.supply.toLowerCase()} for the batch, then 1 log per kit (3 kits)`, time: 'batch now, kits after', reason,
        act: !reason, math: g ? `${fitLine(g)} · ${g.steps.join(' · ')} · ${planned ? 'batch the bench would pick now' : 'this hide is the ceiling: the weakest of the three sets the batch'}` : ''};
}

export function compareHide({key, choices = [], inventory = {}, hides = [], facts = {}, craftingLevel = 0}) {
    const lot = lotFacts(key);
    if(!lot || treatmentOf(key) || !nativeMaterialFor(lot.id)?.tags.includes('pelt')) return null;
    const rows = choices.filter(c => (c.id !== 'bind:brace' || facts['mender.bindingTrim']) && (c.id !== 'bind:strip' || lot.completeness === 'scraps')).map(foldRow);
    const counts = Object.fromEntries(Object.entries(inventory).map(([k, r]) => [k, typeof r === 'number' ? r : r.count]));
    for(const id of Object.keys(HIDE_TREATMENTS)) {
        const need = HIDE_TREATMENTS[id].requires;
        rows.push(batchRow(id, lot, counts, hides.find(h => h.id === id)?.quote, !need || craftingLevel >= need.level));
    }
    const origin = readMaterialLineage(key)?.facts;
    const title = [lot.id, lot.completeness, lot.quality != null && 'quality ' + lot.quality].filter(Boolean).join(' · ');
    return {title, origin: origin?.origin_world ?? null, rows};
}
