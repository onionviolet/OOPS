import {definePanel} from './panel_kit.js';
import {moneyText} from './reveal_chain.js';
import {chip, infoRow, reasonLine, panelSection} from './ui/panel_sections.js';
import {MARKET_LIFE} from './absorb_p23/market_life/market_life.js';
// Desktop-first (UI target 1536/1920; mobile deferred, AD/standing UI priority). Surface type:
// records panel in the main workspace (UR1). Read-only except the Borrow/Repay buttons, which
// call the domain and report its refusal text in place.
const node = (tag, text = '', className = '') => {
    const n = document.createElement(tag);
    if(text) n.textContent = text;
    if(className) n.className = className;
    return n;
};
const pct = m => `${m >= 1 ? '+' : '−'}${Math.abs(Math.round((m - 1) * 1000) / 10)}%`;
const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

// The trade page mounts this beside the net price. All amounts come from
// the live basket. No currency, coupon or bargaining outcome is written here.
export function createPriceDetails({ask,toggleCoupon,money}) {
    const element=node('details'),title=node('summary'),terms=node('div');
    element.id='trade_quote_details';element.name='shop-details';
    terms.id='economy_standing_terms';terms.setAttribute('role','group');
    const talk=node('button','Talk the price down');
    talk.type='button';talk.id='talk_price_down';
    talk.title='Ask once per merchant each day. Haggling and a good reputation help. Larger orders are harder to negotiate.';
    talk.onclick=ask;
    const market=node('div'),label=node('label'),input=node('input'),caption=node('span'),line=node('p');
    market.id='p23_market_trade_quote';
    input.type='checkbox';input.dataset.p23MarketCoupon='true';
    input.onchange=()=>toggleCoupon(input.checked);
    label.append(input,caption);market.append(label,line);
    element.append(title,market,talk,terms);
    function render({standing,margin,canAsk,preview,sellValue,useCoupon}){
        const asked=document.activeElement===talk;
        title.textContent=preview?'Price details and coupon':'Price details';
        talk.hidden=!canAsk;
        renderStandingTerms(terms,standing,margin);
        if(asked&&!canAsk){
            const notice=terms.querySelector('[data-talk-result]')||title;
            if(notice!==title)notice.tabIndex=-1;
            notice.focus();
        }
        market.hidden=!preview;
        if(!preview)return;
        const remaining=preview.state.couponsIssued-preview.state.couponsUsed;
        input.checked=useCoupon;input.disabled=!remaining;
        caption.textContent=remaining?
            ` Coupon · up to ${money(MARKET_LIFE.couponCoins)} off · ${remaining} left`:
            ` Earn a coupon for every ${MARKET_LIFE.unitsPerCoupon} items bought here.`;
        const {nativeSubtotal,supplyDiscount,couponDiscount,total}=preview.quote;
        line.hidden=!nativeSubtotal;
        line.textContent=[`Goods ${money(nativeSubtotal)}`,supplyDiscount&&`Mill −${money(supplyDiscount)}`,
            couponDiscount&&`Coupon −${money(couponDiscount)}`,sellValue&&`Sold −${money(sellValue)}`,
            useCoupon&&total===1?'Minimum purchase '+money(1):''].filter(Boolean).join(' · ');
    }
    return {element,render};
}

// The per-part breakdown shown beside the trade total (one line per term).
export function renderStandingTerms(box, terms, margin) {
    box.replaceChildren();
    if(!terms) { box.hidden = true; return; }
    box.hidden = false;
    box.append(node('p', `General stock starts at ${Math.round(100*margin)}% of base value. Local staples follow supply.`));
    if(!terms.parts.length)return;
    const total = node('p', `Already included for general stock · Sell ${pct(terms.sell)} · Buy ${pct(terms.buy)}`);
    total.dataset.standingTotal = ''; box.append(total);
    for(const part of terms.parts) {
        if(part.id==='talk'){
            const result=node('p',part.buy<1?`You talked the price down by ${pct(part.buy).slice(1)}.`:'No discount. Try again tomorrow.');
            result.dataset.talkResult='';result.dataset.standingPart=part.id;
            box.prepend(result);continue;
        }
        const row = node('p', `${part.label} · Sell ${pct(part.sell)} · Buy ${pct(part.buy)}`);
        row.append(node('span', ' · '+part.why, 'standing_why')); row.dataset.standingPart = part.id;
        box.append(row);
    }
}

export function createEconomyStandingPanel({read, borrow, repay, insure}) {
    const panel = node('section', '', 'expedition_panel');
    panel.id = 'economy_standing_panel'; panel.dataset.surfaceType = 'records';
    const factions = node('div'), paths = node('div'), credit = node('div'), memory = node('div'), rumours = node('div'), notice = node('p');
    notice.setAttribute('role', 'status');
    panel.append(node('h2', 'Standing and ledger'), factions, paths, credit, memory, rumours, notice);
    let signature = '';
    const act = (fn, done) => { try { fn(); notice.textContent = done; } catch(e) { notice.textContent = e.message; } render(); };
    function render() {
        const v = read();
        const next = JSON.stringify([v.factions.map(f => [f.score, f.loan]), v.credit, v.wear, v.claims, v.memory, v.rumours, v.insurance, v.insuranceOffer, v.causes, moneyText(v.coins), notice.textContent]);
        if(next === signature) return; signature = next;
        // Houses are one table (UR79): standing and both price shifts in columns, the rival and the reason one disclosure away.
        factions.replaceChildren(node('h3', 'Houses'));
        const table = node('table', '', 'ui-table'); table.dataset.standingTable = '';
        const head = node('tr'); for(const h of ['House', 'Standing', 'Sells to you', 'Buys from you']) { const th = node('th', h); th.scope = 'col'; head.append(th); }
        const body = node('tbody'); table.append(node('thead'), body); table.firstChild.append(head);
        for(const f of v.factions) {
            const tr = node('tr'); tr.dataset.standingFaction = f.id;
            const who = node('td', f.label); who.append(node('small', ` ${f.region}`));
            const stand = node('td'); stand.append(chip(f.tier.label, {tone: f.tier.buy > 1 ? 'warn' : f.tier.sell > 1 ? 'good' : ''}), ` ${f.score}`);
            const sells = node('td', pct(f.tier.buy), 'ui-num'), buys = node('td', pct(f.tier.sell), 'ui-num');
            tr.title = `Rival: ${f.rivalLabel}. Why: ${f.tier.why}`; tr.dataset.say = tr.title; tr.tabIndex = 0;
            tr.append(who, stand, sells, buys); body.append(tr);
        }
        factions.append(table);
        const why = panelSection('Why each house stands here', {disclosure: true}); why.node.dataset.standingWhy = '';
        for(const f of v.factions) { const p = node('p', `${f.label}: ${f.tier.why} Rival: ${f.rivalLabel}.`); p.className = 'standing_why'; why.body.append(p); }
        factions.append(why.node);
        const last = v.deeds.at(-1);
        if(last) factions.append(node('p', `Last deed: ${last.deed}, ${last.moves.map(m => `${m.id.replace('_', ' ')} ${signed(m.amount)}${m.backlash ? ' (rival backlash)' : ''}`).join('; ')}.`, 'expedition_preview'));
        const wear = panelSection(`Worn paths · ${v.wear.length}`, {disclosure: true}); wear.node.dataset.section = 'worn-paths';
        paths.replaceChildren(wear.node);
        if(!v.wear.length) wear.body.append(node('p', 'Walk the same road often and it gets quicker, up to a quarter off.', 'expedition_preview'));
        for(const w of v.wear.slice(0, 6)) { const row = infoRow({label: w.leg, chips: [chip(`${w.count} trips`), chip(`${Math.round(w.gain * 1000) / 10}% quicker`, {tone: 'good'})], more: 'A worn path is capped by the ground.', moreLabel: 'Limit'}); row.dataset.wornPath = w.leg; wear.body.append(row); }
        credit.replaceChildren(node('h3', 'Credit'));
        for(const c of v.credit) {
            const f = v.factions.find(x => x.id === c.factionId);
            const chips = [chip(`limit ${c.limit}`), chip(`${Math.round(c.rate * 100)}% per ${c.termDays} days`)];
            if(f.loan) chips.push(chip(`owe ${f.loan.owed}`, {tone: 'warn'}), chip(f.loan.overdue ? 'overdue' : `due in ${f.loan.daysLeft} days`, {tone: f.loan.overdue ? 'limit' : ''}));
            const actions = [], reasons = [];
            for(const n of [10, 25]) {
                const b = node('button', `Borrow ${n}`); b.type = 'button'; b.disabled = !c.eligible || n > c.available;
                if(b.disabled) reasons.push(!c.eligible ? c.reason : `Only ${c.available} left to borrow.`);
                b.onclick = () => act(() => borrow(c.factionId, n), `Borrowed ${moneyText(n)} from the ${c.label}.`); actions.push(b);
            }
            if(f.loan) {
                const b = node('button', `Repay ${f.loan.owed}`); b.type = 'button'; b.disabled = v.coins < 1;
                if(b.disabled) reasons.push('You have no coins to repay with.');
                b.onclick = () => act(() => repay(c.factionId, f.loan.owed), `Paid toward the ${c.label}.`); actions.push(b);
            }
            // The disabled reason sits beside the buttons, once, not in a tooltip.
            if(reasons.length) actions.push(reasonLine([...new Set(reasons)].join(' ')));
            const line = infoRow({label: c.label, chips, actions, more: c.reason}); line.dataset.creditRow = c.factionId; credit.append(line);
        }
        if(v.insurance) credit.append(node('p', `Policy on ${v.insurance.label}: pays up to ${v.insurance.payout} on a loss (premium paid ${v.insurance.premium}).`));
        for(const c of v.claims) credit.append(node('p', `Owed to you by the broker: ${moneyText(c.amount)}, due in ${Math.max(0, Math.ceil((c.due - v.now) / 1440))} days.`));
        if(!v.insurance) {
            const o = v.insuranceOffer;
            const b = node('button', `Insure ${moneyText(o.value)} of cargo`); b.type = 'button'; b.dataset.insure = ''; b.disabled = !o.eligible || v.coins < o.premium;
            b.onclick = () => act(() => insure(o.value, o.danger, 'carried cargo'), 'Cargo insured.');
            const actions = [b];
            if(b.disabled) actions.push(reasonLine(!o.eligible ? o.reason : `You need ${moneyText(o.premium)} for the premium.`));
            const chips = o.eligible ? [chip('no policy'), chip(`premium ${o.premium}`), chip(`pays up to ${o.payout}`)] : [chip('no policy')];
            const more = o.eligible
                ? `Road danger here is ${o.danger}, so the premium is ${moneyText(o.premium)} and a loss pays up to ${moneyText(o.payout)}. A mishap on the road (pickpockets, a dropped load) is what it pays on; the broker keeps ${moneyText(o.fee)} and settles in ${o.days} days. Why: ${o.why}`
                : o.reason;
            const line = infoRow({label: 'Cargo insurance', chips, actions, more, moreLabel: 'Terms'}); line.dataset.insuranceRow = '';
            line.querySelector('.ui-row-more p').dataset.insuranceQuote = ''; credit.append(line);
        }
        // H8: dated reasons a quote moved (pity, fear, shortage), each with its why and days left.
        const causesBox = panelSection(`Why prices moved lately · ${v.causes.length}`, {disclosure: true}); causesBox.node.dataset.section = 'price-causes';
        if(!v.causes.length) causesBox.body.append(node('p', 'Nothing has moved prices lately. They follow your standing alone.', 'expedition_preview'));
        for(const c of v.causes) {
            const p = node('p', `${c.kind[0].toUpperCase()}${c.kind.slice(1)} in ${c.region}${c.detail ? ` (${c.detail})` : ''}: selling ${pct(c.sell)}, buying ${pct(c.buy)}${c.closes ? ', shop shut' : ''}, ${Math.max(1, Math.ceil((c.until - v.now) / 1440))} d left.`);
            p.dataset.priceCause = c.kind; p.append(node('span', ` Why: ${c.why}`, 'standing_why')); causesBox.body.append(p);
        }
        factions.append(causesBox.node);
        const mem = panelSection(`What you remember of prices · ${v.memory.length}`, {disclosure: true}); mem.node.dataset.section = 'price-memory';
        memory.replaceChildren(mem.node);
        if(!v.memory.length) mem.body.append(node('p', 'Nothing yet. Trade and you will remember what things fetched.', 'expedition_preview'));
        if(v.memory.length) {
            const mt = node('table', '', 'ui-table'), mh = node('tr'); for(const h of ['Good', 'Where', 'Price', 'Seen']) { const th = node('th', h); th.scope = 'col'; mh.append(th); }
            const mb = node('tbody'); mt.append(node('thead'), mb); mt.firstChild.append(mh);
            for(const m of v.memory.slice(0, 8)) {
                const tr = node('tr'); tr.dataset.memoryRow = m.key;
                const seen = node('td', `${m.ageDays} days ago`); if(m.stale) seen.append(' ', chip('a guess now', {guess: true}));
                tr.append(node('td', m.label), node('td', m.region), node('td', String(m.price), 'ui-num'), seen); mb.append(tr);
            }
            mem.body.append(mt);
        }
        const talk = panelSection(`Talk · ${v.rumours.length}`, {disclosure: true}); talk.node.dataset.section = 'talk';
        rumours.replaceChildren(talk.node);
        if(!v.rumours.length) talk.body.append(node('p', 'No one has passed a price to you yet. Trade a little and people start to.', 'expedition_preview'));
        for(const r of v.rumours.slice(-5).reverse()) {
            const row = infoRow({label: r.text, chips: [chip(`sounds ${r.sounds}`, {guess: !r.verdict}), ...(r.verdict ? [chip(r.verdict === 'held' ? 'held up' : 'was wrong', {tone: r.verdict === 'held' ? 'good' : 'limit'})] : [])]});
            row.dataset.rumourRow = r.id; talk.body.append(row);
        }
        notice.hidden = !notice.textContent;
    }
    definePanel({id: 'economy_standing', title: 'Standing and ledger', role: 'records', node: panel, home: document.getElementById('main_content'),
        discovered: () => { const v = read(); return v.state.deeds.length > 0 || v.memory.length > 0 || Object.keys(v.state.loans).length > 0; },
        eligible: () => true, unavailableReason: () => 'Trade with a house to build standing'});
    render();
    return {render};
}
