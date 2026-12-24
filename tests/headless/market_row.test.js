// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/market_row.test.js
// The amount buttons show only on the chosen row, so they have to be real buttons a keyboard can press.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boot} from '../../scripts/headless/runner.mjs';

test('the amount buttons are pressable by keyboard and moving all of a stock keeps focus', async t => {
    const game=await boot(null,{seed:87,heroName:'Market check'});t.after(()=>game.close());
    const doc=game.document;
    await game.click('[data-nearby-verb="talk:villageElder"]');
    for(const id of ['hello','what happened','ask to leave 1','need to','starting gear','sword','equipment','money']) await game.click(`[data-textline="${id}"]`);
    await game.call('end_dialogue');
    if(game.hiddenReason(game.$('[data-trader="villageTrader"]')))await game.click('.choice_trade');await game.click('[data-trader="villageTrader"]');
    const row=doc.querySelector('[data-trader_item=\'{"id":"Coal"}\']');
    const amounts=[...row.querySelectorAll('.trade_ammount_button')];
    assert.deepEqual(amounts.map(b=>[b.tagName,b.type,b.textContent]),[['BUTTON','button','5'],['BUTTON','button','10'],['BUTTON','button','all']]);
    const css=readFileSync(new URL('../../styles/harvest_sale.css',import.meta.url),'utf8');
    assert.match(css,/:not\(:hover,\s*:focus-within\)[^{]*\.trade_ammount_button[^{]*\{visibility:hidden/);
    assert.match(css,/\.equipped_item_control \.trade_ammount_buttons \{display:none/,'worn gear offers no amounts');
    amounts[2].focus();
    amounts[2].dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    assert.equal(row.dataset.vendorState,'in-basket','the whole stock is in the basket');
    assert.equal(doc.activeElement,doc.getElementById('trade_pending_counts'),'focus lands on the basket, never on Accept');
    assert.deepEqual(game.errors,[]);
});
