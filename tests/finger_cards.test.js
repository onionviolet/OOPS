// Where an item's card goes on a screen you touch. The presses themselves are checked in tests/shop_taps_browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {besideRow} from '../src/ui/finger_cards.js';

test('the card goes above the row when it fits, below when only that side has room, and never over the row or off the screen', () => {
    for (const screen of [667, 780, 852]) for (const card of [120, 300, 430, 900]) for (let top = 0; top <= screen - 29; top += 7) {
        const bottom = top + 29, at = besideRow({top, bottom, card, screen}), end = at.top + Math.min(card, at.height);
        assert.ok(end <= top || at.top >= bottom, `clear of the row: ${JSON.stringify({screen, card, top, at})}`);
        assert.ok(at.top >= 0 && end <= screen, `on the screen: ${JSON.stringify({screen, card, top, at})}`);
        assert.ok(at.height >= card || at.height >= (screen - 29) / 2 - 8, 'it fits where it is, or gets the roomier side');
    }
    assert.equal(besideRow({top: 600, bottom: 629, card: 200, screen: 852}).top, 396);
    assert.equal(besideRow({top: 100, bottom: 129, card: 200, screen: 852}).top, 133);
});
