// ECC41-ECC43 (economy palette round 3, proposal): the line a shopkeeper says when you open their stall.
// Pure: the caller passes facts read from real owners (customer memory in the standing slice, the open
// stock, the stall's next delivery, price causes, today's haggle) and a `pick(key, size)` keyed draw, so
// the same save, vendor and day give the same line and opening the shop spends nothing.
// A line is an opener (who you are to them) plus at most one piece of stock news.

const days = n => n <= 1 ? 'tomorrow' : `in ${n} days`;
const lower = s => String(s || '').toLowerCase();
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (text, f) => text.replaceAll('{item}', lower(f.item)).replaceAll('{Item}', upper(lower(f.item))).replaceAll('{when}', days(f.restockIn));

// One voice per keeper (DSG13). `default` serves any stall without its own voice.
export const SHOP_VOICES = Object.freeze({
    villageTrader: {
        first: ['New face. Bread is fresh, rope is sound, and the prices are chalked on the boards.',
            'Welcome to the market. Have a look; I don\'t bite, and the coal only bites a little.'],
        regular: ['Back again. Have a look, not much has moved since last time.',
            'There you are. Mind the coal dust, a load came in this morning.'],
        bought: ['How is the {item} holding up?', 'Back for more {item}? I had a feeling.'],
        talked: ['You again. The price we settled is still the price.'],
        soldOut: ['{Item} is gone until the next cart, {when}.', 'No {item} left, sorry. The cart brings more {when}.'],
        shortage: ['You cleared half the stall last time, so the next lot costs me more. Prices are up a little.'],
    },
    suspiciousTrader: {
        first: ['Didn\'t hear you come in. That\'s a compliment. Look all you like, touch once you pay.',
            'New here? Then you never saw this stall. Now, what are you buying?'],
        regular: ['My favourite customer. Don\'t tell the others.', 'Quiet tonight. Good for business, if you\'re buying.'],
        bought: ['That {item} treating you right? No refunds either way.', 'Another {item}? You\'ll have people asking where you get them.'],
        talked: ['We already haggled today. I\'m still sore about it.'],
        soldOut: ['{Item}? Gone. More turns up {when}, if nobody asks where from.'],
        shortage: ['You bought me thin. Everything\'s dearer till I find more.'],
        // PS161: what the Gang hideout does to his shelf. `standing` is a lead while it holds, not a promise of stock.
        causes: {
            'gang-holds': {standing: ['The best pieces? The hideout lot take their cut before the good mail ever reaches me.']},
            'gang-cleared': {
                coming: ['Heard someone broke the hideout gang. Nobody skims my stock now; steel mail and the better blades come with the next load, {when}.'],
                fresh: ['With the hideout gang gone, nobody skims my stock. Steel mail on the rack, and the better blades. Look before word gets round.'],
            },
        },
    },
    swamplandTrader: {
        first: ['Mind the mud on the mat. Everything here was caught, dried or dug up near camp.',
            'Dry boots! You\'re not from the swamp. Come in, look, smell nothing too closely.'],
        regular: ['Ah, the dry-boots again. Come in out of the damp.', 'Back, and not eaten by anything. Good sign.'],
        bought: ['Did the {item} keep? Swamp food sulks if you look at it wrong.', 'More {item}? The hunters will be pleased.'],
        talked: ['No more haggling today. My throat is tired.'],
        soldOut: ['No {item} left. The hunters bring more {when}.'],
        shortage: ['You near emptied the drying racks. Prices go up till they fill again.'],
        causes: {
            'swamp-quest-done': {
                coming: ['The hunters are going out again now the camp is safe. Fuller racks {when}.'],
                fresh: ['The hunters are out every day since the camp was helped. Full racks, and a hide or two worth tanning.'],
            },
        },
    },
    nekomimiTrader: {
        first: ['Welcome, welcome! Sit anywhere the cats aren\'t.', 'Oh, a new guest! The menu is on the wall, the cats are not for sale.'],
        regular: ['You came back! The grey one remembers you. Probably.', 'Your seat\'s warm. Somebody furry was keeping it for you.'],
        bought: ['Was the {item} good? Say yes, the cook is listening.', 'The {item} again? Good taste.'],
        talked: ['You already sweet-talked me today. Once is cute.'],
        soldOut: ['The {item} is all gone, sorry! More {when}.'],
        shortage: ['You ate us out of half the menu, so the kitchen charges a bit more till it catches up.'],
    },
    catCafeTrader: {
        first: ['Welcome to the Whisker Corner. Please don\'t feed anyone at the counter.',
            'First time? Order at the counter, then try to keep your chair.'],
        regular: ['Your usual seat is free. Mostly. There\'s a cat on it.', 'Back for the company, or the cake? Both are fine answers.'],
        bought: ['Another {item}? Twice is a choice, three times is a habit.', 'How was the {item}? The tabby wants to know too.'],
        talked: ['We talked prices already today. The cats were scandalised.'],
        soldOut: ['We\'re out of {item} until {when}, sorry.', 'The {item} sold out. More {when}.'],
        shortage: ['You cleaned out the pastry case, so things cost a little more until the oven catches up.'],
    },
    default: {
        first: ['Welcome. Have a look.'],
        regular: ['Good to see you again.'],
        bought: ['Back for more {item}?'],
        talked: ['We already settled a price today.'],
        soldOut: ['{Item} is sold out. More comes in {when}.'],
        shortage: ['Stock is thin after your last visit, so prices are up a little.'],
    },
});

// Dials, with the in-world reason for each.
export const GREETING_DIALS = Object.freeze({
    regularVisits: {value: 3, why: 'By the third day you come in, a keeper knows your face.'},
    rememberDays: {value: 7, why: 'A week later they still recall what you bought; after that it blurs into the rest of the trade.'},
});

// PS161: the keeper's line for a stock cause, or '' when this voice has none for it (a cause without a line stays silent).
function causeLine(voice, news, pick) {
    const pool = news && voice.causes?.[news.cause]?.[news.kind];
    return pool?.length ? fill(pool[pick(`cause:${news.cause}:${news.kind}`, pool.length)], news) : '';
}

/** PS161: pick the stock news from `stockCauses` rows: a cause the cart has not brought yet, then one this cart
 * just brought, then a standing one. `restockIn` comes from the stall's clock. */
export function pickStockNews(rows = [], restockIn = null) {
    const coming = rows.find(r => !r.stocked);
    if(coming && restockIn) return {cause: coming.cause, kind: 'coming', restockIn};
    const fresh = rows.find(r => r.stocked && r.fresh);
    if(fresh) return {cause: fresh.cause, kind: 'fresh'};
    const standing = rows.find(r => r.stocked);
    return standing ? {cause: standing.cause, kind: 'standing'} : null;
}

const THIN_STOCK = 'Stock is thin just now, so prices are up a little.';

/**
 * facts: {visits, today, lastBought, boughtDay, kept: false once it is used up or given away, talked: null|{won}, soldOut: null|{item, restockIn}, stockNews: null|{cause, kind, restockIn?}, shortage: bool}
 * Returns {text, why: [fact ids that chose the line]} (ECC52: the why list feeds a read-only inspector).
 */
export function shopGreeting({vendorId, facts, pick}) {
    const voice = SHOP_VOICES[vendorId] ?? SHOP_VOICES.default, why = [];
    const from = (kind, f = {}) => { const pool = voice[kind]; return fill(pool[pick(`${kind}`, pool.length)], f); };
    let opener;
    // Asking how something is holding up only makes sense while you still have it.
    const recent = facts.lastBought && facts.kept !== false && facts.boughtDay >= 0 && facts.today - facts.boughtDay <= GREETING_DIALS.rememberDays.value;
    if(facts.talked) { opener = from('talked'); why.push('talked-today'); }
    else if((facts.visits ?? 0) <= 1) { opener = from('first'); why.push('first-visit'); }
    else if(recent) { opener = from('bought', {item: facts.lastBought}); why.push('bought-recently'); }
    else { opener = from('regular'); why.push(facts.visits >= GREETING_DIALS.regularVisits.value ? 'regular' : 'returning'); }
    let news = '';
    const cause = causeLine(voice, facts.stockNews, pick);
    if(facts.soldOut) { news = from('soldOut', facts.soldOut); why.push('staple-sold-out'); }
    else if(cause) { news = cause; why.push(`stock-${facts.stockNews.kind}:${facts.stockNews.cause}`); }
    // Somebody they have never served hasn't been here to clear the stall: say the price and leave out who.
    else if(facts.shortage) { news = why.includes('first-visit') ? THIN_STOCK : from('shortage'); why.push('shortage'); }
    return {text: news ? `${opener} ${news}` : opener, why};
}
