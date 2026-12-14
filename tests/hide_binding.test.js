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
    // A3 proposal: thinning wolf leaves 290 fiber, inside the partial band, so it makes a weaker kit.
    const thinWolf=offer(wolf,'thin');
    assert.equal(thinWolf.outcome,'partial');
    assert.ok(thinWolf.quality<60);
    assert.match(thinWolf.summary,/weak binding/);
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

import {learnedBinding,writeBinding,repeatBinding} from '../src/binding_methods.js';

test('method practice belongs to a cut, and reusable instructions protect favorites and exact lots',()=>{
    const learnedFacts={...facts};
    const project=(action,lotKey)=>quoteMender({state:{actors:{player:{facts:learnedFacts}}},action,lotKey,
        inventory:{[log]:4,[wolf]:4,[boar]:4},world:'base.frontier',location:'Village',materialClock:100});
    assert.equal(learnedBinding(learnedFacts,'fold'),null);
    for(let i=0;i<3;i++){
        const q=project('bind:fold',wolf);
        assert.equal(q.minutes,5);
        for(const e of q.effects)learnedFacts[e.key]=e.value;
    }
    assert.equal(project('bind:fold',wolf).minutes,4);
    assert.equal(project('bind:thin',boar).minutes,8);
    const edit={method:'fold',expectedKey:wolf,name:'Winter wraps',allowChange:false};
    assert.throws(()=>writeBinding(learnedFacts,{...edit,name:'   '}));
    assert.throws(()=>writeBinding(learnedFacts,{...edit,expectedKey:boar}));
    const save=options=>{const e=writeBinding(learnedFacts,options);learnedFacts[e.key]=e.value;};
    const read=()=>learnedBinding(JSON.parse(JSON.stringify(learnedFacts)),'fold');
    save(edit);
    assert.equal(read().saved.name,edit.name);
    assert.equal(repeatBinding(read(),boar,{},project).spend[0].key,wolf);
    for(const k of [log,wolf]) assert.match(repeatBinding(read(),wolf,{[k]:true},project).reason,/favorite/);
    save({...edit,name:'Wraps',allowChange:true});
    assert.match(repeatBinding(read(),boar,{},project).reason,/stiff/);
    assert.equal(read().saved.key,wolf);
});
