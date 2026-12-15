// Played branches of the farm-order save. No synthetic stock or wallet edits.
import assert from 'node:assert/strict';

const money=text=>[...text.matchAll(/(\d+)\s*([SCW])/g)].reduce((n,[,v,c])=>n+v*({S:1000,C:10,W:1}[c]),0);
export async function purchaseVest({mode,q,key,hit,snapshot,snap,proof,quote,returned,bag}){
    const mixed=mode==='coupon', home=mode==='dunstan'||mixed;
    const trader=home?'villageTrader':'suspiciousTrader';
    const before=await proof('arrival');
    assert.equal(before.where,home?'Village':'Slums');
    if(home){
        const talk=q('[data-nearby-verb="talk:villageTrader"]');
        if(!await talk.isVisible()&&await q('[data-board-group=people]').isVisible())await key('[data-board-group=people]');
        await key(talk);
    }else await key('[data-choice-key="Visit a merchant"]');
    await key('[data-trader="'+trader+'"]');
    const shelf=q('#trader_inventory_div > [data-trader_item*="Leather vest"][data-item_quality="'+(home?84:88)+'"]');
    const accept=q('#accept_trade_button'),edit=q('#trade_edit_pick'),exit=q('#exit_trade_button');
    async function breakdown(name){
        await snap(name);
        assert.ok(await hit(accept)&&await hit(exit)&&await hit(q('#trade_quote_details > summary')),name+' controls');
        const view=await q('#trader_inventory_div').evaluate(n=>{
            const r=n.getBoundingClientRect(),x=r.left+r.width/2;
            const ys=Array.from({length:Math.round(r.height)},(_,i)=>r.top+i);
            return ys.filter(y=>n.contains(document.elementFromPoint(x,y))).length;
        });
        console.log(name,'shelf visible',view);
        assert.ok(view>=40,'keep the shelf visible in the price breakdown');
    }
    const id=await shelf.getAttribute('data-trader_item');
    assert.equal(id,JSON.stringify({id:'Leather vest',quality:home?84:88}));
    const held=s=>bag(s)[id]?.count||0,stock=s=>s.inventories.trader[trader][id]?.count||0;
    const initial=await snapshot();
    assert.equal(held(initial),0);
    assert.equal(stock(initial),1);
    async function offer(name){
        const unit=money(await shelf.locator('.item_value').innerText());
        const tooltip=(await shelf.locator('.item_tooltip').textContent()).split(/(?:First unit|Value): /).at(-1).split(' [originally')[0];
        await snap(name+'-shelf');
        await key(shelf);
        const total=await quote();
        await snap(name+'-basket');
        console.log(name,'shelf',unit,'tooltip',money(tooltip),'basket',total);
        assert.ok(total>0);
        assert.equal(unit,total,'shelf and single vest in the basket');
        assert.equal(money(tooltip),total,'tooltip and single vest in the basket');
        assert.equal(held(await snapshot()),0);
        assert.ok(await hit(accept)&&await hit(edit)&&await hit(exit));
        return total;
    }
    let cost=await offer('initial');
    const bottle=JSON.stringify({id:'Glass bottle'});
    if(mixed){
        // Ask with the vest already in the basket. This has different stakes
        // than the unsuccessful request at Quill's empty counter.
        await key('#trade_quote_details > summary');
        await key('#talk_price_down');
        const result=await q('[data-talk-result]').innerText();
        const changed=await quote();
        console.log('bargain',cost,changed,result);
        await breakdown('terms');
        assert.match(result,/talked the price down/);
        assert.ok(changed<cost);
        cost=changed;
        await key('#trade_quote_details > summary');
    }
    await key(edit);
    assert.equal(await quote(),0);
    assert.equal(money(await shelf.locator('.item_value').innerText()),cost);
    if(mode==='bargain'){
        await key('#trade_quote_details > summary');
        await key('#talk_price_down');
        console.log('terms',await q('#economy_standing_terms').innerText());
        await breakdown('terms');
        await key('#trade_quote_details > summary');
        const revised=await offer('talked');
        assert.ok(revised<=cost);
        cost=revised;
    }else assert.equal(await offer('again'),cost);
    if(mixed){
        const bottleRow=q('#inventory_content_div > [data-character_item*="Glass bottle"]:not(.item_to_trade)');
        const credit=money(await bottleRow.locator('.item_value').innerText());
        assert.ok(credit>0);
        await key(bottleRow);
        assert.equal(await quote(),cost-credit,'sell one bottle against the new quote');
        cost-=credit;
        await snap('mixed');
        await key('#trade_quote_details > summary');
        const coupon=q('[data-p23-market-coupon]');
        for(const on of [true,false,true]){
            await coupon.press('Space');
            assert.equal(await coupon.isChecked(),on);
            assert.ok(await coupon.evaluate(n=>n===document.activeElement),'recalculating preserves coupon focus');
            assert.equal(await quote(),cost-(on?5:0));
            assert.ok(await hit(accept)&&await hit(exit));
        }
        cost-=5;
        await breakdown('coupon');
        await key('#trade_quote_details > summary');
    }
    await key(accept);
    const paid=await snapshot();
    assert.equal(paid.character.money,before.money-cost);
    assert.equal(stock(paid),0);
    assert.equal(held(paid),1);
    await key(exit);
    const settled=await proof('paid');
    assert.equal(settled.wear,before.wear);
    assert.equal(settled.method,before.method);
    assert.equal(settled.receipts,before.receipts);
    await snap('paid');
    await returned(settled);
    const restored=await snapshot();
    assert.equal(stock(restored),0);
    assert.equal(held(restored),1);
    assert.equal(restored.p23_market_life.couponsUsed,initial.p23_market_life.couponsUsed+Number(mixed));
    assert.equal(bag(restored)[bottle].count,bag(initial)[bottle].count-Number(mixed));
}
