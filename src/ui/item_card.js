// Item card renderer (ITEMS.md proposal). Draws a model from src/item_card_model.js into the node it is
// given, never the global document (MDL13). Every mark has words beside it (UR37): the band is a word,
// a delta is "+2 better", an unknown facet reads "Unknown to you", never zero. The tilde mark is reserved for a guess (shared with the sheet grammar). Roles, not looks, are named in
// data attributes so a later motif pack can restyle them (item 20).
import {renderReforgePreview} from './reforge_preview.js';
import {kitElement, kitChip, kitRow, useKitDocument} from './kit.js';
// PS292: the body draws through the kit (src/ui/kit.js): its elements, chips and rows, into the host's document while useKitDocument(doc) holds.
const el = (doc, tag, cls, text) => kitElement(tag, cls, text);
const GLYPH = {better: '▲', worse: '▼', same: '＝'};

export function renderItemCard(host, model, opts = {}) {
    useKitDocument(host.ownerDocument);
    try { return drawItemCard(host, model, opts); } finally { useKitDocument(null); }
}

function drawItemCard(host, model, {idPrefix = 'item-card'} = {}) {
    const doc = host.ownerDocument, root = el(doc, 'article', 'item-card');
    root.dataset.role = 'item'; root.dataset.appraisal = model.level;
    root.setAttribute('aria-label', `${model.name} item card`);

    // Header: kind chips. Quality is a word and a number; condition and count sit beside it.
    const head = el(doc, 'header', 'item-card-head');
    const chips = el(doc, 'div', 'item-card-chips');
    const chip = (role, text, extra = {}) => { const c = kitChip({label: text, className: 'item-card-chip'}); c.dataset.role = role; Object.assign(c.dataset, extra); chips.append(c); return c; };
    chip('slot', model.slot.replaceAll('_', ' '));
    if (model.facets.band === 'known' && model.band) chip('band', model.facets.quality === 'known' && model.quality != null ? `${model.band} · ${model.quality}%` : model.band, {band: model.band});
    else if (model.facets.band === 'unknown') chip('band', 'quality unknown', {state: 'unknown'});
    if (model.condition) chip('condition', model.condition.text, {state: model.condition.factor >= .7 ? 'ok' : 'low'});
    if (model.count > 1) chip('stack', `×${model.count}`);
    head.append(chips);
    root.append(head);

    // Against what you wear: one sentence first, then the rows.
    const versus = el(doc, 'p', 'item-card-versus');
    versus.textContent = model.worn
        ? `Compared with your ${model.worn.name}${model.worn.quality != null ? ` (${model.worn.quality}%)` : ''}.`
        : `Nothing worn in ${model.slot.replaceAll('_', ' ')}.`;
    versus.dataset.worn = String(!!model.worn);
    if (model.facets.stats === 'known'&&!model.equipped) root.append(versus);

    if (model.facets.stats === 'unknown') {
        root.append(el(doc, 'p', 'item-card-unknown', 'Unknown to you: its numbers are beyond what you can read from here.'));
    } else if (model.rows.length) {
        const list = el(doc, 'div', 'item-card-rows');
        list.setAttribute('role', 'list'); list.setAttribute('aria-label', 'What this item contributes');
        for (const r of model.rows) {
            const row = kitRow({label: r.label, fact: `${r.unit || ''}${r.value}`, from: model.equipped?'':`${GLYPH[r.direction]} ${r.words}`, className: 'item-card-row',
                factClass: 'item-card-value', fromClass: 'item-card-delta', data: {direction: r.direction}});
            row.setAttribute('role', 'listitem'); list.append(row);
        }
        root.append(list);
    } else root.append(el(doc, 'p', 'item-card-note', model.note || 'Wearing this adds nothing to your stats.'));

    // PS248: what is in its make, as the life knows it; "?" rows promise something to learn (PS236).
    if (model.affixes?.length) {
        const sec = el(doc, 'section', 'item-card-affixes'); sec.dataset.role = 'affixes';
        sec.append(el(doc, 'h4', null, 'In its make'));
        const ul = el(doc, 'ul');
        for (const a of model.affixes) { const li = el(doc, 'li', null, a.known ? `${a.name}: ${a.text}` : `? ${a.text}`); li.dataset.known = String(a.known); ul.append(li); }
        sec.append(ul); root.append(sec);
    }
    // Provenance trail: where it has been. Absent records say so instead of inventing a past.
    if (model.facets.provenance === 'known') {
        const trail = el(doc, 'section', 'item-card-trail'); trail.dataset.role = 'provenance';
        trail.append(el(doc, 'h4', null, 'Where it has been'));
        if (model.trailRecorded) {
            const ol = el(doc, 'ol');
            for (const t of model.trail) {
                const li = el(doc, 'li', null, t.text);
                li.dataset.kind = t.kind;
                if(t.parts){
                    const more=el(doc,'details');
                    more.append(el(doc,'summary',null,'Leather and harvests'));
                    for(const [i,part] of t.parts.entries()){
                        const cut=el(doc,'details');
                        cut.append(el(doc,'summary',null,(i+1)+'. '+part.text));
                        for(const input of part.inputs)cut.append(el(doc,'p',null,input));
                        more.append(cut);
                    }
                    li.append(more);
                }
                ol.append(li);
            }
            trail.append(ol);
        }
        else trail.append(el(doc, 'p', 'item-card-note', 'No maker or past is recorded for this one.'));
        root.append(trail);
    } else root.append(el(doc, 'p', 'item-card-unknown', 'Unknown to you: where it came from.'));

    // PS248: where it can go. Every making system adds its verb here rather than its own item view.
    if (model.verbs?.length) {
        const sec = el(doc, 'section', 'item-card-verbs'); sec.dataset.role = 'verbs';
        sec.append(el(doc, 'h4', null, 'Where it can go'));
        const ul = el(doc, 'ul');
        for (const v of model.verbs) { const li = el(doc, 'li', null, `${v.label} · ${v.where}`); li.dataset.verb = v.id; ul.append(li); }
        sec.append(ul); root.append(sec);
    }
    // PS249: the reroll gamble, drawn from the Gear workshop's quote; paying happens at the bench, never from the sheet.
    if (model.reforge) {
        const sec = el(doc, 'section', 'item-card-reforge'); sec.dataset.role = 'reforge';
        sec.append(el(doc, 'h4', null, 'Reroll a mark'));
        if (model.reforge.preview) { sec.append(renderReforgePreview(doc, model.reforge.preview, {known: model.reforge.known, cost: model.reforge.cost})); useKitDocument(doc); } // its own draw releases the kit's document
        else sec.append(el(doc, 'p', 'ui-disabled-reason', model.reforge.reason));
        if (model.reforge.open) { const b = el(doc, 'button', null, 'Reroll at the bench'); b.type = 'button'; b.dataset.reforgeOpen = ''; b.onclick = model.reforge.open; sec.append(b); }
        root.append(sec);
    }
    if (model.value && model.facets.value === 'known') root.append(el(doc, 'p', 'item-card-worth', `Worth ${model.value}`));
    host.replaceChildren(root);
    return root;
}
