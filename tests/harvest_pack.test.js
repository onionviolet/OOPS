import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {rawHarvestGrade} from '../src/harvest.js';
import {createHarvestPack,describePackRow} from '../src/harvest_pack.js';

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
    assert.equal(button.textContent,'Rat fang ×24, mostly 65%');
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
    assert.equal(button.textContent,'Rat fang ×23, mostly 65%');
    rows[1].remove();view.refresh();
    assert.equal(list.querySelector('button'),null);
    assert.ok([...list.children].every(row=>!folded(row)));
});

test('the closed row says the usual quality in words, by units, whatever the condition',()=>{
    const caption=grades=>{
        const {list,rows,view}=pack();
        rows.forEach((row,i)=>{row.dataset.harvestGrade=grades(i);});
        view.refresh();
        const button=list.querySelector('button');
        assert.match(button.title,/ 12 lots$/);
        return button.textContent;
    };
    assert.equal(caption(i=>i<6?'85% whole':i<10?'85% damaged':'60% whole'),'Rat fang ×24, mostly 85%');
    assert.equal(caption(i=>i%2?'85% whole':'85% damaged'),'Rat fang ×24, 85%');
    assert.equal(caption(i=>i<4?'85% whole':i<8?'70% whole':'60% whole'),'Rat fang ×24, 60 to 85%');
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

function lots(specs){
    const fixture=pack(specs.length);
    const {rows,view,list}=fixture;
    const doc=list.ownerDocument;
    for(const [i,row] of rows.entries()){
        const {quality=75,condition='whole',worn=false,manual=false}=specs[i];
        const id='Rat fang',at=i+10;
        const item={item_type:'OTHER',tags:{manual_use:manual},quality,completeness:condition,
            getInventoryKey:()=>JSON.stringify({id,quality,completeness:condition,lineage:{at}}),
            materialLineage:{history:[{at}]},getBaseValue:()=>5};
        row.dataset.character_item=item.getInventoryKey();
        row.dataset.harvestGrade=quality+'% '+condition;
        row.className='inventory_item_control character_item_other';
        if(worn)row.classList.add('equipped_item_control');
        const name=doc.createElement('span');
        name.className='item_name';
        name.textContent=id+' ('+condition+', '+quality+'% quality) · batch '+at;
        row.packInfo=describePackRow(item,name.textContent,worn,'01/01 00:'+at);
        const price=doc.createElement('span');
        price.className='item_value';price.textContent='5W';
        row.append(name,price);
    }
    view.refresh();
    return {...fixture,doc,button:()=>list.querySelector('[data-harvest-group] button')};
}

test('only identical grades and actions fold from two, and an action still reaches its exact lot',()=>{
    const {button,rows,view,doc,list}=lots([{},{},{quality:80},{condition:'damaged'},{manual:true}]);
    assert.equal(button().textContent,'Rat fang 75% whole ×4 5W');
    assert.deepEqual(rows.map(folded),[true,true,false,false,false]);
    assert.doesNotMatch(list.textContent,/batch/);
    const uses=[];
    rows.forEach(r=>r.addEventListener('click',()=>uses.push(r.dataset.character_item)));
    button().click();
    assert.deepEqual(uses,[]);
    assert.match(rows[0].textContent,/01\/01 00:10 · Rat fang/);
    assert.match(rows[1].textContent,/01\/01 00:11 · Rat fang/);
    rows[1].focus();
    rows[1].click();
    assert.deepEqual(uses,[rows[1].dataset.character_item]);
    const nodes=[...list.children];
    view.refresh();
    assert.ok(nodes.every((node,i)=>node===list.children[i]));
    assert.equal(doc.activeElement,rows[1]);
    rows[1].classList.add('character_item_faved');
    view.refresh();
    assert.equal(button(),null);
    assert.ok(rows.every(row=>!folded(row)));
    assert.equal(doc.activeElement,rows[1]);
});

test('protected lots remain outside both folds and external links reveal only existing rows',()=>{
    const {list,rows,button,view,filter,root}=lots([{},{},{},{},{},{worn:true}]);
    rows[2].classList.add('character_item_faved');
    rows[3].classList.add('book_active');
    list.canFoldLot=key=>key!==rows[4].dataset.character_item;
    view.refresh();
    assert.deepEqual(rows.map(folded),[true,true,false,false,false,true]);
    assert.equal(button().textContent,'Worn 1 piece');
    assert.equal(list.querySelector('[data-pack-heading="Worn"]'),null);
    view.reveal(rows[1]);
    assert.equal(folded(rows[1]),false);
    button().click();
    filter(true);
    assert.equal(button(),null);
    assert.ok(rows.filter(r=>r.textContent.includes('Rat fang')).every(r=>!folded(r)));
    filter(false);
    for(const task of ['trade','storage','crafting']){
        root.dataset.centerTask=task;view.refresh();
        assert.equal(button(),null);
        assert.deepEqual([...list.children],rows);
        assert.match(rows[0].textContent,/· 01\/01 00:10/);
        assert.doesNotMatch(rows[0].textContent,/batch/);
    }
    delete root.dataset.centerTask;view.refresh();
    assert.doesNotMatch(list.textContent,/batch/);
    const big=pack(13);
    big.rows[0].classList.add('character_item_faved');
    big.view.refresh();
    assert.equal(folded(big.rows[0]),false);
    assert.equal(big.rows.filter(folded).length,12);
});

test('focus follows a shrinking fold to the survivor, next entry or empty list',()=>{
    for(const focusLot of [false,true]){
        const {doc,button,rows,view,list}=lots([{},{},{quality:80}]);
        button().focus();
        if(focusLot){button().click();rows[0].focus();}
        rows[0].remove();view.refresh();
        assert.equal(button(),null);
        assert.equal(doc.activeElement,rows[1]);
        rows[1].remove();view.refresh();
        assert.equal(doc.activeElement,rows[2]);
        rows[2].remove();view.refresh();
        assert.equal(doc.activeElement,list);
    }
});

test('a reorder keeps native order within each kind and restores it for picking lots',()=>{
    const {list,view,root,rows}=lots([{quality:80},{quality:65},{quality:60}]);
    rows[1].packInfo.kind='Food';
    view.refresh([rows[2],rows[1],rows[0]]);
    const order=()=>[...list.children].filter(n=>n.packInfo).map(n=>rows.indexOf(n));
    assert.deepEqual(order(),[1,2,0]);
    root.dataset.centerTask='trade';view.refresh();
    assert.deepEqual(order(),[2,1,0]);
});

test('a native favorite action replaces the DOM node but keeps its precise key, position and focus',()=>{
    const {doc,button,rows,view,list}=lots([{},{},{}]);
    button().click();
    rows[1].focus();
    const starred=rows[1].cloneNode(true);
    starred.packInfo=rows[1].packInfo;
    starred.classList.add('character_item_faved');
    rows[1].replaceWith(starred);
    view.refresh();
    assert.equal(doc.activeElement,starred);
    assert.equal(folded(starred),false);
    assert.match(button().textContent,/×4 5W/);
    assert.doesNotMatch(list.textContent,/batch/);
    starred.classList.remove('character_item_faved');
    view.refresh();
    assert.equal(doc.activeElement,starred);
    assert.equal(folded(starred),false);
    assert.equal(starred.nextElementSibling,rows[2]);
});

test('worn gear is one line that opens to every piece, and taking one off keeps focus inside it',()=>{
    const {doc,rows,view,list,button}=lots([{worn:true},{worn:true},{quality:80}]);
    assert.equal(button().textContent,'Worn 2 pieces');
    assert.deepEqual(rows.map(folded),[true,true,false]);
    button().click();
    assert.deepEqual(rows.map(folded),[false,false,false]);
    rows[0].focus();
    rows[0].remove();view.refresh();
    assert.equal(button().textContent,'Worn 1 piece');
    assert.equal(doc.activeElement,rows[1]);
    assert.equal(folded(rows[1]),false);
    rows[1].remove();view.refresh();
    assert.equal(button(),null);
    assert.equal(doc.activeElement,rows[2]);
    assert.doesNotMatch(list.textContent,/Worn/);
});

test('two lots made in the same minute still read differently',()=>{
    const {rows,view,button}=lots([{},{}]);
    for(const row of rows)row.packInfo.stamp='01/01 00:10';
    button().click();view.refresh();
    assert.notEqual(rows[0].querySelector('.item_name').textContent,rows[1].querySelector('.item_name').textContent);
});
