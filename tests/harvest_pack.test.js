import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {rawHarvestGrade} from '../src/harvest.js';
import {createHarvestPack} from '../src/harvest_pack.js';

test('only corresponding raw harvests have grade labels in the pack and at the trader',()=>{
    const item={id:'Rat fang',quality:75,completeness:'whole',materialLineage:{history:[{process_id:'harvest.fang'}]}};
    assert.equal(rawHarvestGrade(item),'75% whole');
    assert.equal(rawHarvestGrade({...item,id:'Rat tail'}),null);
    assert.equal(rawHarvestGrade({...item,materialLineage:null}),null);
    item.materialLineage.history.push({process_id:'grinding'});
    assert.equal(rawHarvestGrade(item),null);
});

function pack(n=12) {
    const dom=createDom();
    dom.loadHTML('<html><body><div id="main_content" data-parity="r3"><div id="inventory_content_div" data-inventory-category="all"></div></div></body></html>');
    const doc=dom.document,root=doc.getElementById('main_content'),list=root.firstElementChild;
    const rows=Array.from({length:n},(_,i)=>{
        const r=doc.createElement('div');
        r.dataset.character_item='cut-'+i;r.dataset.harvestPart='Rat fang';
        r.dataset.harvestGrade=i<2?'80% whole':'65% damaged';
        r.dataset.item_count='2';r.tabIndex=0;list.append(r);return r;
    });
    let narrowed=false;
    const view=createHarvestPack(list,()=>narrowed);
    view.refresh();
    return {root,list,rows,view,filter(on){narrowed=on;view.refresh();},
        change:el=>el.dispatchEvent(new dom.classes.Event('change'))};
}
const folded=row=>row.hasAttribute('data-harvest-folded');

test('a fold counts units and lots separately, filters in place and reveals an exact lookalike',()=>{
    const {list,rows,view,change}=pack();
    const button=list.querySelector('button'),grade=list.querySelector('select');
    assert.equal(button.textContent,'Rat fang ×24 · 12 lots');
    assert.equal(button.getAttribute('aria-expanded'),'false');
    assert.ok(rows.every(folded));
    button.click();
    assert.ok(rows.every(row=>!folded(row)));
    assert.match(grade.textContent,/80% whole ×4/);
    grade.value='80% whole';change(grade);
    assert.deepEqual(rows.filter(row=>!folded(row)),rows.slice(0,2));
    view.reveal(rows[9]);
    assert.equal(folded(rows[9]),false);
    assert.equal(rows[9].dataset.character_item,'cut-9');
    button.click();
    rows[0].dataset.item_count='1';view.refresh();
    assert.equal(list.querySelector('button'),button);
    assert.equal(button.textContent,'Rat fang ×23 · 12 lots');
    rows[1].remove();view.refresh();
    assert.equal(list.querySelector('button'),null);
    assert.ok([...list.children].every(row=>!folded(row)));
});

test('small packs, search, favorites, storage and trade keep the ordinary exact rows',()=>{
    assert.equal(pack(5).list.querySelector('button'),null);
    const {root,list,rows,view,filter}=pack();
    const plain=()=>{assert.ok(rows.every(r=>!folded(r)));assert.equal(list.querySelector('button'),null);};
    filter(true);plain();filter(false);assert.ok(rows.every(folded));
    list.dataset.inventoryCategory='favorites';view.refresh();plain();
    list.dataset.inventoryCategory='other';view.refresh();assert.ok(rows.every(folded));
    for(const task of ['trade','storage']){
        root.dataset.centerTask=task;view.refresh();plain();
        delete root.dataset.centerTask;view.refresh();assert.ok(rows.every(folded));
    }
    root.dataset.parity='';view.refresh();plain();
});
