import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarvest,drawSpecimen,finishHarvest,harvestGrade,lastPeltCause,planHarvest,validateHarvest} from '../src/harvest.js';

function result(damage,choice='whole'){
    const s=createHarvest();
    const specimen=drawSpecimen({species:'Wolf rat',key:'rat',clock:0,
        damage:{hits:1,overkill:0,crits:0,type:'physical',...damage}},()=>.5);
    finishHarvest(s,specimen,choice,{clock:1,tool:0,skill:0});
    return validateHarvest(JSON.parse(JSON.stringify(s)));
}
for(const [damage,integrity,mark] of [
    [{hits:10},73,/battered/],
    [{hits:10,type:'cut'},65,/cuts/],
    [{overkill:2},30,/hard blow/],
    [{hits:4,crits:4},59,/weak spots/],
    [{type:'fire'},60,/scorched/],
    [{type:'blunt',hits:5},72,/crushed/],
    [{overkill:.6,hits:8},58,/hard blow/], // 21 each, force wins ties
]){
    test('last hide shows its largest loss '+JSON.stringify(damage),()=>{
        const s=result(damage);
        assert.equal(s.last.outputs[0].integrity,integrity);
        assert.match(lastPeltCause(s),mark);
        assert.equal(harvestGrade(s.last.specimen,{clock:500},'pelt').integrity,integrity);
    });
}
test('whole hide, older tail-only receipt, no receipt and missing evidence stay quiet',()=>{
    assert.equal(lastPeltCause(result({type:'magic'})),''); // exactly 75
    const old=result({overkill:2},'tail');
    old.last.outputs=planHarvest(old.last.specimen,'tail',old.last).outputs;
    assert.equal(lastPeltCause(validateHarvest(old)),'');
    assert.equal(lastPeltCause(createHarvest()),'');
    assert.equal(lastPeltCause({last:{outputs:[{part:'pelt',completeness:'damaged'}]}}),'');
});
