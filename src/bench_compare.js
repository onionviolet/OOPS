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
const resultOf = q => q.untested ? 'untested' : q.outcome === 'partial' ? `weak kit ${q.quality}` : `kit ${q.quality}`;
// Short route names: the bench column is narrow, so each route is one line.
const SHORT = {fold: 'Fold', thin: 'Thin + fold', brace: 'Reinforce', strip: 'Strip from scraps'};

function foldRow(choice) {
    const q = choice.quote, method = choice.id.split(':')[1], route = SHORT[method] || choice.label;
    if(method === 'strip') return q.eligible ? {id: choice.id, route, result: '1 strip', tone: 'good', loss: 'scrap pelt', time: `${q.minutes} min`, act: true, math: q.fit}
        : {id: choice.id, route, result: 'no', tone: 'blocked', loss: '', time: '', reason: q.reason, math: q.reason};
    if(!q.eligible) {
        const short = /Too stiff/.test(q.reason) ? 'too stiff' : /Too little fiber/.test(q.reason) ? 'too little fiber' : 'not ready';
        return {id: choice.id, route, result: 'refused', tone: 'blocked', loss: '', time: '', reason: short, math: q.reason};
    }
    const loss = q.untested ? 'hide if it tears' : method === 'thin' ? 'hide, log; keeps strip' : method === 'brace' ? 'hide, log, strip' : 'hide, log';
    return {id: choice.id, route, result: resultOf(q), tone: q.untested ? 'risk' : q.outcome === 'partial' ? 'weak' : 'good',
        loss, time: `${q.minutes} min`, act: true, math: q.untested ? 'You have not folded this kind of hide yet. One try shows its numbers.' : [q.fit, q.waste].filter(Boolean).join('. ')};
}

// A planned batch is only as good as its weakest piece, so this hide is the ceiling.
function batchRow(treatmentId, facts, inventory, hideQuote, skillReady) {
    const t = HIDE_TREATMENTS[treatmentId], route = treatmentId === 'smoked' ? 'Smoke 3 + frame' : 'Oil 3 + frame';
    // When the batch can be made now, grade the pieces the bench would actually pick
    // (it keeps the best attainable condition and grade), not the selected hide.
    const planned = hideQuote?.eligible && hideQuote.batch?.species === facts.id ? hideQuote.batch : null;
    const basis = planned ? {quality: planned.quality, completeness: planned.completeness} : {quality: facts.quality, completeness: facts.completeness};
    const g = gradeFacts({id: facts.id, ...basis, treatment: treatmentId}, 'kit', FRAME);
    const same = Object.entries(inventory).filter(([key, n]) => n > 0 && key.startsWith('{') && readItemKey(key)?.id === facts.id && !treatmentOf(key))
        .reduce((sum, [, n]) => sum + n, 0);
    const supply = Object.entries(inventory).some(([key, n]) => n > 0 && (key === t.supply || (key.startsWith('{') && readItemKey(key)?.id === t.supply)));
    const made = planned ? [planned.completeness, planned.quality != null && 'q' + planned.quality].filter(Boolean).join(' ') : '';
    const result = !g || g.quality == null ? (g?.outcome === 'stiff' ? 'too stiff' : 'too weak')
        : `${planned ? '' : 'up to '}${g.outcome === 'partial' ? 'weak ' : ''}kit ${g.quality}${planned ? ` (${made})` : ''}`;
    const reason = !skillReady ? `needs ${t.requires.skill} ${t.requires.level}`
        : g?.quality == null ? 'too weak'
        : same < HIDE_BATCH ? `have ${same} of ${HIDE_BATCH}`
        : !supply ? `needs ${t.supply.toLowerCase()}` : hideQuote?.eligible ? '' : 'not ready';
    return {id: 'batch:' + treatmentId, route, result, tone: !skillReady ? 'blocked' : g?.quality == null ? 'blocked' : g.outcome === 'partial' ? 'weak' : 'good',
        loss: `3 hides + ${treatmentId === 'smoked' ? 'log' : 'oil'}, log per kit`, time: '', reason,
        act: !reason, math: g ? `${fitLine(g)} · ${g.steps.join(' · ')} · ${planned ? 'the batch the bench would pick now' : 'this hide is the ceiling: the weakest of the three sets the batch'}${!skillReady || reason ? '. ' + (hideQuote?.reason || '') : ''}` : ''};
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
    const title = [lot.id, lot.completeness, lot.quality != null && 'q' + lot.quality].filter(Boolean).join(' · ');
    return {title, origin: origin?.origin_world ?? null, rows};
}
