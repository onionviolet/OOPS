import {folds} from './hide_binding.js';

export const orderFact='mender.bindingOrder';
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export function readOrder(facts) {
    if(!facts[orderFact]) return null;
    const order=JSON.parse(facts[orderFact]);
    if(!order || !Object.hasOwn(folds,order.method) || typeof order.key!=='string' ||
       typeof order.name!=='string'|| typeof order.reason!=='string' ||
       !['working','paused','finished'].includes(order.status) ||
       ![order.target,order.budget,order.reserve,order.done,order.spent,order.partial].every(valid) ||
       order.done>order.target || order.spent>order.budget || order.partial>order.spent ||
       order.partial>=folds[order.method].minutes) throw Error('Check the saved binding order.');
    return order;
}
export function startOrder({target,budget,reserve},offer,name) {
    if(!valid(target)||!target||!valid(budget)||!budget||!valid(reserve))
        throw Error('Choose whole kits and minutes above zero and a nonnegative reserve.');
    if(!offer?.eligible || !offer.repeat) throw Error('Review an available saved binding first.');
    return {target,budget,reserve,method:offer.repeat,name,key:offer.spend[0].key,
        done:0,spent:0,partial:0,status:'working',reason:''};
}
export function pauseOrder(order,reason) {
    return {...order,status:'paused',reason};
}

// Time has already advanced in the game. Account only for the minutes delivered
// by this tick. Preview each next unit against the staged stock and practice.
export function workOrder(initial,minutes,{quote,stock,finish,refill}) {
    const order={...initial};
    if(order.status!=='working') return order;
    while(order.done<order.target) {
        // A4/A1 (2026-12-13): a method that allows substitutes moves on to a carried lot of the
        // same grade when its lot runs out, so a replenished order continues while idle.
        if(refill && stock(order.key)<=order.reserve) {const next=refill(order.key);if(next && stock(next)>order.reserve) order.key=next;}
        const offer=quote(order);
        if(!offer?.eligible) return pauseOrder(order,offer?.reason||'Review the saved binding.');
        if(offer.spend[0].key!==order.key) return pauseOrder(order,'The method now uses a different lot.');
        if(stock(order.key)<=order.reserve) return pauseOrder(order,'Hide reserve reached.');
        const needed=Math.max(0,offer.minutes-order.partial);
        if(needed>order.budget-order.spent) return {...order,status:'finished',reason:'Time budget reached.'};
        const used=Math.min(needed,minutes);
        order.spent+=used;
        order.partial+=used;
        minutes-=used;
        if(used<needed) return order;
        finish(offer,minutes);
        order.done++;
        order.partial=0;
    }
    return {...order,status:'finished',reason:'Order filled.'};
}

// Same kind, quality, completeness and treatment: the next kit comes out the same.
export function sameGradeLot(key,inventory) {
    const grade=k=>{try{const i=JSON.parse(k);return JSON.stringify([i.id,i.quality,i.completeness||'',i.lineage?.facts?.treatment||'']);}catch{return null;}};
    const want=grade(key);
    return Object.keys(inventory).filter(k=>k!==key&&inventory[k]>0&&grade(k)===want).sort()[0]||null;
}
