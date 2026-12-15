import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestChange,harvestGroups} from '../src/harvest_sale.js';

function part(quality=80,completeness='whole',tags={},id='Rat fang',process='harvest.fang'){
    return {item:{id,quality,completeness,tags,materialLineage:{history:[{at:72,process_id:process}]}},count:2};
}
const groups=(bag,sell=[],selected=new Map(),canOffer=()=>true)=>harvestGroups(bag,sell,selected,canOffer);
const fangs=(...args)=>groups(...args).get('Rat fang');
const pick=(item_key,count)=>({item_key,count});

test('group by actual harvest, retaining quality, condition and each specimen as separate inputs',()=>{
    const bag={one:part(),two:part(),worn:part(80,'damaged'),best:part(85),low:part(75),
        pelt:part(80,'whole',{},'Rat pelt','harvest.pelt'),imitation:part(80,'whole',{},'Other','harvest.fang'),
        made:part(80,'whole',{},'Rat fang','processed'),ordinary:{item:{id:'Rat fang'},count:12}};
    const before=structuredClone(bag),all=groups(bag);
    assert.deepEqual([...all.keys()],['Rat fang','Rat pelt']);
    const row=all.get('Rat fang');
    assert.equal(row.available,10);
    assert.equal(row.grades.size,4);
    const shown=row.grades.get('80% whole');
    assert.deepEqual(harvestChange(shown,shown),{undo:false,items:[pick('one',2),pick('two',2)]});
    assert.deepEqual(bag,before);
});
test('held, starred, unsellable, unique, equipped and quest stock stays out of an offer',()=>{
    const bag={free:part(),star:part(),held:part()};
    for(const flag of ['quest','equippable','unique','unsellable'])bag[flag]=part(80,'whole',{[flag]:true});
    const row=fangs(bag,[],new Map(),key=>!['held','star'].includes(key));
    assert.equal(row.held,12);
    assert.equal(row.available,2);
    assert.deepEqual(harvestChange(row,row).items,[pick('free',2)]);
});
test('equal totals cannot silently substitute another specimen or an altered quantity',()=>{
    const row=fangs({one:part(),two:part()});
    assert.equal(harvestChange(row,fangs({one:part(),new:part()})),null);
    assert.equal(harvestChange(row,fangs({one:{...part(),count:1},two:{...part(),count:3}})),null);
    assert.equal(harvestChange(row,fangs({one:part(),two:part()},[],new Map(),k=>k!=='one')),null);
    assert.equal(harvestChange(row,null),null);
});
test('a partial pick stays individual when its group is offered, undone or reduced',()=>{
    const bag={one:part(),two:part()};
    const shown=fangs(bag,[pick('one',1)]);
    const offer=harvestChange(shown,shown);
    assert.deepEqual(offer.items,[pick('one',1),pick('two',2)]);
    const selected=new Map(offer.items.map(r=>[r.item_key,r.count]));
    const pending=fangs(bag,[pick('one',2),pick('two',2)],selected);
    assert.equal(pending.individual,1);
    assert.deepEqual(harvestChange(pending,pending),{undo:true,items:offer.items});
    const adjusted=fangs(bag,[pick('one',2),pick('two',1)],selected);
    assert.equal(harvestChange(pending,adjusted),null);
    assert.deepEqual(harvestChange(adjusted,adjusted).items,[pick('one',1),pick('two',1)]);
});
