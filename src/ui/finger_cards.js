// On a screen you touch, an item's card opens once your press is over, on the roomier side of its row. It never covers the row
// you pressed or runs off the side. A tap on the card only puts it away, unless it is on a recipe the card names; scrolling on
// puts it away too. Left to the browser, the card and the row's own buttons open under your finger and take the press.
const ROWS = '.inventory_item_control, .equipped_item_control, .trader_item_control, .equipment_slot_div', GAP = 4;
export const touchScreen = () => matchMedia('(hover: none)').matches;

/** Where a card goes, and the most height it may take. Above the row when it fits there, since lists are read downwards. */
export function besideRow({top, bottom, card, screen}) {
    const above = top - 2 * GAP, below = screen - bottom - 2 * GAP;
    const up = card <= above || above >= below, height = Math.max(0, up ? above : below);
    return {top: up ? top - GAP - Math.min(card, height) : bottom + GAP, height};
}

const rowOf = node => node?.closest?.(ROWS) || null;
const openCards = () => [...document.querySelectorAll('.item_tooltip')].filter(card => rowOf(card) && card.getClientRects().length);
const shut = card => { rowOf(card).dataset.cardShut = ''; };
let pressing = false, pressed = null;

/** One card at a time: that of the row you pressed last. A phone can leave another open on the row it still counts as pointed at. */
export function placeFingerCard() {
    if (pressing) return;
    const cards = openCards(), kept = cards.find(card => rowOf(card) === pressed) || cards[0];
    for (const card of cards) {
        if (card !== kept) { shut(card); continue; }
        card.style.maxHeight = '';
        const {top, bottom} = rowOf(card).getBoundingClientRect(), tall = card.offsetHeight, at = besideRow({top, bottom, card: tall, screen: innerHeight});
        Object.assign(card.style, {left: `${GAP}px`, top: `${at.top}px`, maxHeight: `${at.height}px`, overflowY: 'auto'});
        card.dataset.cardPlaced = '';
        // A merchant's Keep stands at the foot of the card: in the row it was where you press again to buy a second one.
        const keep = rowOf(card).querySelector(':scope > [data-shop-lock-key]');
        if (keep) Object.assign(keep.style, {left: `${3 * GAP}px`, top: `${at.top + Math.min(tall, at.height) - 3 * GAP - 44}px`});
    }
}

export function installFingerCards() {
    const cardAt = event => touchScreen() && event.target.closest?.('.item_tooltip[data-card-placed], [data-finger-row] > [data-shop-lock-key]');
    const settle = () => {
        pressing = false; if (pressed) pressed.dataset.fingerRow = '';
        requestAnimationFrame(() => requestAnimationFrame(placeFingerCard)); // the row may grow, shrink or leave first
    };
    document.addEventListener('touchstart', event => {
        if (!touchScreen() || cardAt(event)) return;
        pressing = true; pressed = rowOf(event.target);
        for (const row of document.querySelectorAll('[data-card-shut]')) delete row.dataset.cardShut;
        for (const card of document.querySelectorAll('[data-card-placed]')) delete card.dataset.cardPlaced;
        for (const row of document.querySelectorAll('[data-finger-row]')) if (row !== pressed) delete row.dataset.fingerRow;
    }, {capture: true, passive: true});
    document.addEventListener('touchmove', event => {
        if (!touchScreen() || cardAt(event)) return;
        pressing = false; openCards().forEach(shut);
    }, {capture: true, passive: true});
    document.addEventListener('touchend', event => {
        const card = cardAt(event);
        if (!card || !event.cancelable) return; // a card you were scrolling stays
        event.preventDefault(); // or the press goes on to whatever the card was covering
        const button = event.target.closest('button'); // a recipe the card names, or Keep
        if (button) button.click(); else shut(card);
    }, {capture: true, passive: false});
    document.addEventListener('click', () => { if (touchScreen()) settle(); }, true);
}
