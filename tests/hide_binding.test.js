import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteMender} from '../src/material_apprentice.js';
import {samePreparationQuote} from '../src/material_treatment.js';

const key=id=>JSON.stringify({id}), log=key('Rough wood log');
const wolf=key('Wolf pelt'),boar=key('Boar hide'),rat=key('Rat pelt');
const facts={'mender.methodsKnown':true};
function offer(lotKey,method,extra={}) {
    return quoteMender({action:'bind:'+method,lotKey,inventory:{[log]:1,[lotKey]:1},
        world:'base.frontier',location:'Village',materialClock:100,
        state:{actors:{player:{facts}}},...extra});
}

test('whole and thinned bindings depend on both bend and fiber, not the species in a recipe',()=>{
    const whole=offer(wolf,'fold');
    assert.equal(whole.quality,75);
    assert.deepEqual(whole.spend,[{key:wolf,count:1},{key:log,count:1}]);
    assert.equal(JSON.parse(whole.receive[0].key).lineage.history[0].inputs[0].item_key,wolf);
    assert.match(offer(wolf,'thin').reason,/little fiber/);
    assert.match(offer(boar,'fold').reason,/stiff/);
    assert.equal(offer(boar,'thin').quality,70);
    assert.match(offer(rat,'thin').reason,/stiffness 0 /);
    assert.equal(offer(log,'fold').eligible,false);
    assert.equal(offer(wolf,'fold',{inventory:{[log]:1}}).eligible,false);
    assert.equal(offer(wolf,'fold',{location:'Forest'}).eligible,false);
    assert.equal(offer(wolf,'fold',{state:{actors:{player:{facts:{}}}}}).eligible,false);
});

test('trim is retained at the bench, consumed once and cannot change under an approved quote',()=>{
    const thin=offer(boar,'thin');
    assert.ok(samePreparationQuote(thin,offer(boar,'thin',{materialClock:101})));
    const withTrim=trim=>({state:{actors:{player:{facts:{...facts,'mender.bindingTrim':trim}}}}});
    const strip=thin.effects.find(e=>e.key==='mender.bindingTrim').value;
    assert.equal(JSON.parse(strip).key,boar);
    assert.equal(offer(rat,'brace').eligible,false);
    const brace=offer(rat,'brace',withTrim(strip));
    assert.equal(brace.quality,70);
    assert.equal(brace.effects.find(e=>e.key==='mender.bindingTrim').value,'');
    assert.equal(samePreparationQuote(brace,offer(rat,'brace',withTrim(JSON.stringify({key:boar,at:99})))),false);
    assert.match(offer(boar,'thin',withTrim(strip)).waste,/discarded/);
});
