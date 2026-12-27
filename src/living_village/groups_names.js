// Names. Each kind of group is named out of what really made it: the trouble, the count, the person, the place, or what
// somebody on the wrong end of it called them. Who names it decides which. Nothing is drawn from a list of adjectives.
import {cap, num, poss, tongue} from './word.js';
export const nameOf = (S, id) => id === 'player' ? 'you' : S.who[id]?.name ?? S.houses[id]?.name ?? id;
export const theirs = (S, id) => { const n = nameOf(S, id); return n.startsWith('the ') ? `the ${poss(n.slice(4))}` : poss(n); };
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const words = n => n < 13 ? num(n) : n < 100 && n % 10 === 0 ? TENS[n / 10] : n > 20 && n < 100 ? `${TENS[Math.floor(n / 10)]}-${num(n % 10)}` : String(n);
const title = s => s.split(' ').map(w => ['the', 'of', 'to'].includes(w) ? w : cap(w)).join(' '), last = s => cap(s.split(' ').at(-1));
const spot = (S, pl) => { const n = S.places[pl] ?? pl, own = n.match(/^(.+[’']s?) (house|store|shop|old house)$/); return own ? null : last(n); };

const MADE = {
    pot: (S, g, W, at) => { const c = g.cause; return [c && {late: ['the Long Wait', `the days ${W.cart} did not come`], poor: [`the Thin ${last(W.field)}`, `what was left of ${W.field}`], stalled: ['the Day It Stopped', 'the day there was no more flour to be had']}[c.k], [`the Spare ${last(W.goods.bread[0])}`, 'the one that kept changing hands'], at && [`the ${at} Box`, 'where it stood']]; },
    tab: (S, g, W, at) => [[`${poss(nameOf(S, g.by))} Page`, 'whose hand it was in'], ['the Long Page', 'what they expected of it'], at && [`the ${at} Page`, 'where it was read out']],
    turns: (S, g, W, at) => [['the Borrowed Hands', 'what everybody had been living on'], ['Your Day and Mine', 'the way it went'], at && [`the ${at} Hands`, 'where they were counted']],
    oven: (S, g, W, at) => [['the One Fire', `the only ${W.oven} worth lighting`], [`${theirs(S, g.host ?? g.by)} ${last(W.oven)}`, 'whose it was'], at && [`the ${at} Fire`, 'where it was']],
    watch: (S, g, W, at) => [['the Open Latch', 'how they had got in'], g.cause?.to && [`${theirs(S, g.cause.to)} Step`, 'where they were going to be sitting'], ['the Turn About', 'the way they took it'], at && [`the ${at} Lamp`, 'the light they left on']],
    claim: (S, g, W) => [[`the ${title(words(g.customs[0].n))} ${last(W.goods[g.customs[0].good]?.[1] ?? g.customs[0].good)}`, 'what they were owed'], ['the Asking Back', 'what they were going to do'], [`the Road to ${theirs(S, g.x)}`, 'the way they had to walk']],
    shun: (S, g, W) => [g.rows.some(r => r.k === 'kept') && [`the Kept ${last(W.goods.bread[0])}`, 'what had never come back'], g.rows.some(r => r.k === 'away') && ['the Bare Shelf', 'what had been left for them'], ['the Shut Door', 'what they had been shown'], ['the Other Way Round', 'the road they took from then on']],
    bargain: (S, g, W) => [[`the ${title(words(g.customs[0].was))} ${last(W.goods.coin[1])}`, 'the price they would not pay'], ['the Tight Purse', 'what they had left to argue with'], [`${theirs(S, g.x)} Price`, 'whose price it was']],
    take: (S, g) => [[`the Walk to ${theirs(S, g.cause.to)}`, 'the night some of them had been on'], ['the Empty Sacks', 'what they carried there'], ['the Late Callers', 'the hour of it']],
    omen: (S, g, W) => { const s = g.customs[0].sign; return [[`${poss(cap(nameOf(S, s.by)))} ${last(W.goods.bread[0])}`, `the ${W.goods.bread[2]} ${nameOf(S, s.by)} gave away`], [`the ${last(W.goods.bread[0])} Left Out`, 'the thing they did'], ['the Second Time', 'the time that settled it']]; },
};
/** A talker takes the first that fits, a proud or careful hand the second, anybody else the third. Nobody names a thing after themself. */
export function nameFor(S, g, teller) {
    const W = tongue(S.nouns).W, tr = S.who[teller].tr, all = MADE[g.kind](S, g, W, spot(S, g.meet.place)).filter(Boolean).filter(([w]) => !w.includes(poss(nameOf(S, teller)))), used = [...S.list, ...S.past].flatMap(o => o.names.map(n => n.words)), from = tr.mouth >= 7 ? 0 : tr.craft >= 8 || tr.proud >= 8 ? 1 : 2;
    const row = [...all.slice(from), ...all.slice(0, from)].find(([w]) => !used.includes(w)); if (row) return {words: row[0], why: row[1]};
    return {words: all[0][0].replace(/^(the )?/, 'the New '), why: 'the old one'};
}
export function insultFor(k, S, g) {
    const levy = g.customs.find(c => c.k === 'levy');
    return {lean: {words: 'the Open Palms', why: `the ${levy?.n ?? 20} coins`}, take: {words: 'the Night Callers', why: 'the hour they came'}, oven: {words: 'the Back Door Bakers', why: 'where the loaves went out'}}[k] ?? {words: 'the Long Faces', why: 'the way they walked past'};
}
