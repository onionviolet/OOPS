// Played calendar stamps only. An absent slice starts on the first eligible step,
// never by replaying an old life's elapsed days. The written scene opens once per life.
import {moneyText} from './reveal_chain.js';
import {readItemKey} from './inventory_key.js';
import {natural} from './basics.js';
import {hashStreamSeed} from './hash_rng.js';

import {advanceHabits,answerHabit,habitQuote,tally,habitPromise,validateHabits,validateVisit} from './away_offers_habits.js';
import {answerRead,holdsUp,openRead,quoteRead,readStops,settleReads,pendingCard,readPromise,validateRead} from './away_offers_reads.js';

const DAY = 24 * 60;
const day = at => Math.floor(at / DAY);
const words = (value, args) => typeof value === 'function' ? value(args) : value;
const clock = at => [Math.floor(at % DAY / 60), at % 60].map(n => String(n).padStart(2,'0')).join(':');
const here = (row, frame) => frame.world === row.world && (row.habit || frame.place === row.place);
// An answered order or posted rule follows the lead around its world, a fresh question stays where it was asked.
const visible = (row, e, frame) => row.read ? frame.world === row.world && (e.option && !e.asking || frame.place === row.place) : here(row, frame);
const findOption = (row, entry) => row.options.find(o => o.id === entry.option);
const closes = (row, e) => day(e.at) * DAY + row.shop.until;
const stillHere = (option, e, now) => !option.expires || now < e.at + option.expires;

export function validateOffers(state, rows) {
    if (state == null) return;
    const check = ok => {if (!ok) throw Error('Invalid saved offer.');};
    check(state.schema === 1 && natural(state.since) && Array.isArray(state.entries));
    check(state.bankPlayed===undefined || natural(state.bankPlayed));
    check(state.reads===undefined || typeof state.reads==='boolean');
    check(state.asked===undefined || natural(state.asked));
    check(state.paused===undefined || natural(state.paused));
    validateHabits(state,rows,check);
    const seen = new Set();
    for (const e of state.entries) {
        const row = rows.find(r => r.key === e?.key);
        check(row && !seen.has(e.key) && natural(e.at) && (row.habit || row.read || e.at <= state.since));
        seen.add(e.key);
        if(row.habit){validateVisit(state,row,e,check);continue;}
        if(row.read){validateRead(row,e,check);continue;}
        check(e.paid === undefined || (row.fee && e.paid === true));
        check(e.bought === undefined || (row.shop && e.bought === true));
        const option = findOption(row, e);
        check(e.option === undefined ? e.chosen === undefined : option && natural(e.chosen) && e.chosen >= e.at);
        if (option?.deduct && !option.claim && row.fee) check(e.paid);
        if (option?.claim) {
            check(natural(e.due) && e.due > e.chosen && natural(e.lot) && e.lot < 2**32);
            check(e.small === undefined || e.small === true);
            check(e.collected === undefined || (natural(e.collected) && e.collected >= e.due && (!row.fee || e.paid)));
        } else check(e.due === undefined && e.lot === undefined && e.collected === undefined && e.small === undefined);
    }
}

export function advanceOffers(state, rows, frame, elapsed) {
    const next = settleReads(advanceHabits(state,rows,frame),rows,frame);
    const moved = advanceAsks(next, rows, frame, elapsed);
    return elapsed > 0 ? openRead(moved,rows,frame) : moved;
}

function advanceAsks(next, rows, frame, elapsed) {
    if (!frame.free || elapsed <= 0 || next?.entries.some(e => !e.kind && pendingCard(next,e,frame.now))) return next;
    const eligible = rows.filter(row => !row.habit && !row.read && here(row, frame) && !next?.entries.some(e => e.key === row.key));
    if (!eligible.length) return next;
    let current = next ?? {schema:1,since:frame.now-elapsed,entries:[]};
    if (frame.banked && eligible.some(r=>r.bankWait)) {
        current = {...current,bankPlayed:(current.bankPlayed??0)+elapsed};
    }
    if (current.enabled && current.entries.some(e=>e.kind && holdsUp(e,frame.now) && rows.some(r=>r.key===e.key && here(r,frame)))) return current;
    const row = eligible.find(r => frame.banked && r.bankWait ?
        current.bankPlayed>=r.bankWait : frame.now-current.since>=r.wait);
    if (!row) return current;
    return {...current, since:frame.now, entries:[...current.entries, {key:row.key, at:frame.now}]};
}

// The buyer pays one price, so offer the worst pelt first. A long life can carry hundreds of grades.
const worth = key => {
    const item = readItemKey(key);
    return ['scraps','damaged','whole'].indexOf(item.completeness ?? 'whole') * 1000 + (item.quality ?? 0);
};
const stock = (frame, trade) => Object.keys(frame.items).filter(k => readItemKey(k)?.id === trade.item)
    .sort((a,b) => worth(a) - worth(b));

// Each opening stops only the spend that crossed it. A second press plays on, so
// the player can leave any of them for later without giving up the claim.
export function stopsSpend(state, rows, frame, elapsed = 0) {
    if (!frame.free) return undefined;
    const {now} = frame, before = now - elapsed;
    return state.entries.find(e => {
        const row = rows.find(r => r.key === e.key);
        if (row.read) return state.reads && frame.world === row.world && readStops(row,e,frame,elapsed);
        if (!here(row, frame)) return false;
        if (row.habit && (e.option || !state.enabled)) return false;
        if (!e.option) return before < e.at && now >= e.at;
        if (!elapsed) return false;
        const {claim, trade} = findOption(row,e);
        if (claim) {
            const at = e.collected === undefined ? e.due : (day(e.collected) + claim.every) * DAY;
            return before < at && now >= at;
        }
        if (!trade || day(before) === day(now)) return false;
        const days = day(now) - day(e.chosen);
        return days > 0 && days % trade.every === 0 && stock(frame,trade).length > 0;
    });
}

function quote(row, e, frame, state, rows) {
    if(row.habit)return habitQuote(row,e,frame,state);
    if(row.read)return state.reads ? quoteRead(row,e,frame) : null;
    const {now, money} = frame, option = findOption(row, e);
    const fee = e.paid ? 0 : row.fee?.amount ?? 0;
    const actions = [], lines = [];
    const add = (id, label, result, cost = 0) => {
        if (cost) label += ` Costs ${moneyText(cost)}.${cost > money ? ` You have ${moneyText(money)}.` : ''}`;
        actions.push({id, label, disabled:!frame.free || money < cost, result});
    };
    const net = amount => amount - fee;
    const proceeds = amount => fee ? `${moneyText(net(amount))} after ${moneyText(fee)} for ${row.fee.reason}` : moneyText(amount);
    if (!option) {
        lines.push(row.text);
        const source=rows.find(r=>r.key===row.tally);
        const line=state.habits?.[row.tally];
        if(state.enabled && source && line)lines.push(tally(source,line));
        for (const o of row.options) {
            if (!stillHere(o, e, now)) {lines.push(o.left); continue;}
            const gain = o.gain ?? 0;
            const label = words(o.label, {fee, until:o.expires && clock(e.at + o.expires)});
            const amount = o.deduct && !o.claim ? net(gain) : gain;
            const spend = o.work || o.cost ? '' : o.deduct && fee && !o.claim ?
                `Costs ${moneyText(fee)} for ${row.fee.reason} out of the sale.` : 'Costs nothing now.';
            const payout = gain ? `Get ${moneyText(amount)} now.` : '';
            const after = words(o.after);
            const message = [o.receipt, gain && `You got ${moneyText(amount)}.`, o.work && after].filter(Boolean).join(' ');
            add(o.id, [label,spend,payout,after].filter(Boolean).join(' '), {choose:o, money:amount, message}, o.cost);
        }
        if (row.talk) lines.push(row.talk);
    }
    if (option?.claim) {
        const c = option.claim;
        if (e.collected !== undefined) {
            if (day(now) >= day(e.collected) + c.every) add('repeat', words(c.repeat)+' Costs nothing now.', {repeat:true, message:option.receipt});
        } else if (now < e.due) {
            lines.push(words(c.waiting, day(now) === day(e.due) ? 'today' : 'tomorrow'));
        } else {
            // The lot is fixed at signing. Neither the count nor the amount exists in a public quote before noon.
            const [low,high] = e.small ? [c.smallMin,c.smallMax] : [c.min,c.max];
            const count = low + Math.floor(e.lot / 2**32 * (high - low + 1));
            const gain = count * c.rate;
            add('collect', `${c.collect} ${count} ${c.units}. Costs ${fee ? moneyText(fee)+' for '+row.fee.reason : 'nothing'}. Get ${moneyText(net(gain))}.`,
                {collect:true, money:net(gain), message:`${count} ${c.units}. You took ${proceeds(gain)}.`});
        }
    }
    if (option?.trade) {
        const t = option.trade, days = day(now) - day(e.chosen);
        if (days > 0 && days % t.every === 0) {
            const keys = stock(frame,t);
            if (!keys.length) lines.push(words(t.empty));
            for (const key of keys.slice(0,1)) {
                const item = readItemKey(key);
                const grade = [item.completeness, item.quality && item.quality+'%'].filter(Boolean).join(', ');
                add('trade:'+hashStreamSeed(0,key), `${t.label}${grade ? ' ('+grade+')' : ''}. Costs one ${t.item.toLowerCase()}. Get ${moneyText(t.rate)} now.`,
                    {spend:key, money:t.rate, message:`You got ${moneyText(t.rate)}.`});
            }
        } else if (days === 0) lines.push(t.absent);
    }
    if (fee) {
        // Nobody asked the player before the cart was lent, so it is a price on the claim until they take the claim.
        lines.push(row.fee.owed, option ? `You owe ${moneyText(fee)}.` : `They want ${moneyText(fee)} for it from whoever takes the claim, and it can come out of the proceeds. If you leave the claim, you owe nothing.`, option?.claim ? 'You can pay from the proceeds.' : '');
        add(row.fee.id,row.fee.label,{paid:true,money:-fee,message:row.fee.receipt},fee);
    }
    if (row.shop && !e.bought) {
        if (now >= closes(row,e)) {if (!option) lines.push(row.shop.closed);}
        else add('buy',row.shop.label,{buy:row.shop.item,money:-row.shop.price,message:row.shop.receipt},row.shop.price);
    }
    if (!lines.length && !actions.length) return null;
    if (!frame.free && actions.length) lines.push('Finish what you’re doing first.');
    return {key:row.key, idea:row.idea, title:row.title, pending:!option, text:lines.filter(Boolean).join(' '), actions};
}

/** Agreements the lead has made and still has to keep, as {who, by, label}. */
export function standing(state, rows, frame) {
    if (!state || !frame.alive) return [];
    return state.entries.flatMap(e => {
        const row = rows.find(r => r.key === e.key);
        if (row.world !== frame.world) return [];
        const made = row.habit ? state.enabled && habitPromise(row,e) : row.read && state.reads && readPromise(row,e);
        return made ? [made] : [];
    });
}

/** Who is expecting the lead today. */
export const expecting = (state, rows, frame) => [...new Set(standing(state,rows,frame).filter(p => p.by === 'you' && p.due === frame.day).map(p => p.who))];

export function offerCards(state, rows, frame) {
    if (!state || !frame.alive) return [];
    return state.entries.slice().reverse().flatMap(e => {
        const row = rows.find(r => r.key === e.key);
        const card = visible(row,e,frame) && quote(row,e,frame,state,rows);
        if (!card) return [];
        return [{...card, holding:pendingCard(state,e,frame.now), actions:card.actions.map(({id,label,disabled}) => ({id,label,disabled}))}];
    });
}

export function chooseOffer(state, rows, frame, key, id, lot) {
    const row = rows.find(r => r.key === key), next = structuredClone(state);
    const e = next?.entries.find(entry => entry.key === key);
    const action = e && visible(row,e,frame) && quote(row,e,frame,state,rows)?.actions.find(a => a.id === id);
    if (!action) throw Error('That offer has passed.');
    if (!frame.free) throw Error('Finish what you’re doing first.');
    if (action.disabled) throw Error(action.label);
    const result = action.result, o = result.choose;
    if (row.read) {
        answerRead(row,e,frame,result);
        return {next,...result,money:result.money ?? 0};
    }
    if (row.habit) {
        answerHabit(next,row,e,frame,result);
        return {next,...result,money:result.money ?? 0};
    }
    if (o) {
        e.option = o.id;
        e.chosen = frame.now;
        if (row.fee && o.deduct && !o.claim) e.paid = true;
    }
    if (o?.claim || result.repeat) {
        const c = findOption(row,e).claim;
        e.due = (day(frame.now) + 1) * DAY + c.noon;
        e.lot = lot();
        if (result.repeat) {e.small = true; delete e.collected;}
    }
    if (result.collect) {e.collected = frame.now; if (row.fee) e.paid = true;}
    if (result.paid) e.paid = true;
    if (result.buy) e.bought = true;
    return {next, ...result, money:(result.money ?? 0) - (o?.cost ?? 0)};
}
