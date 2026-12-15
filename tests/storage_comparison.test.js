import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {mountStorageComparison} from '../src/storage_comparison.js';

test('a closed chest skips both stock lists and catches up on the next visit',()=>{
    const dom=createDom();dom.loadHTML('<html><body><section id="view"></section><div id="held"></div><div id="chest"></div></body></html>');
    const doc=dom.document, host=doc.getElementById('view'),carried=doc.getElementById('held'),chest=doc.getElementById('chest');
    let open=false,reads=0;
    for(const owner of [carried,chest]){
        const query=owner.querySelectorAll.bind(owner);
        owner.querySelectorAll=selector=>{reads++;return query(selector);};
    }
    const view=mountStorageComparison({host,carried,chest,active:()=>open,transfer:()=>false});
    const row=doc.createElement('div');
    row.setAttribute('data-character_item','cut-1');row.dataset.item_count='2';
    row.innerHTML='<span class="item_name">Cut</span>';carried.append(row);
    view.render();
    assert.equal(reads,0);
    open=true;view.render();
    const picker=host.querySelector('select');
    picker.value='cut-1';picker.dispatchEvent(new dom.classes.Event('change'));
    assert.match(host.querySelector('[data-storage-comparison]').textContent,/Carried: 2/);
    open=false;reads=0;row.dataset.item_count='1';view.render();
    assert.equal(reads,0);
    open=true;view.render();
    assert.match(host.querySelector('[data-storage-comparison]').textContent,/Carried: 1/);
    assert.equal(host.querySelectorAll('.storage-batch').length,1);
});

test('paired stock commands follow exact keys through same-name variants and removed stock',()=>{
    const dom=createDom();dom.loadHTML('<html><body><section id="view"></section><div id="held"></div><div id="chest"></div></body></html>');
    const doc=dom.document, held=doc.getElementById('held'), chest=doc.getElementById('chest'), calls=[];
    const add=(parent,key,attribute)=>{const row=doc.createElement('div');row.setAttribute(attribute,key);row.dataset.item_count='2';row.innerHTML='<span class="inventory_item_name"><span class="item_name">Same name</span></span>';row.onclick=()=>calls.push(key);parent.append(row);return row;};
    add(held,'variant-A','data-character_item');const b=add(held,'variant-B','data-character_item');add(chest,'variant-B','data-storage_item');
    const host=doc.getElementById('view'),view=mountStorageComparison({host,carried:held,chest});
    const picker=host.querySelector('select');picker.value='variant-B';picker.dispatchEvent(new dom.classes.Event('change'));
    host.querySelector('[data-storage-compare="deposit"]').click();assert.deepEqual(calls,['variant-B']);
    b.remove();view.render();assert.equal(host.querySelector('[data-storage-compare="deposit"]').disabled,true);
    host.querySelector('[data-storage-compare="withdraw"]').click();assert.deepEqual(calls,['variant-B','variant-B']);
    assert.match(host.querySelector('[data-storage-comparison]').textContent,/Carried: 0 · In this chest: 2/);
});


test('an empty personal chest explains how to retrieve separately stored residence goods',()=>{
    const dom=createDom();dom.loadHTML('<html><body><section id="view"></section><div id="held"></div><div id="chest"></div></body></html>');
    const doc=dom.document,host=doc.getElementById('view');
    mountStorageComparison({host,carried:doc.getElementById('held'),chest:doc.getElementById('chest')});
    assert.match(host.textContent,/Personal chest/);
    assert.match(host.textContent,/separate from each home's residence storage/);
    assert.match(host.textContent,/Homes.*Residence storage.*Take/);
});

test('a large chest follows an inspected cut, ignores worn rows and never silently switches lookalikes',()=>{
    const dom=createDom();dom.loadHTML('<html><body><section id="view"></section><div id="held"></div><div id="chest"></div></body></html>');
    const doc=dom.document,host=doc.getElementById('view'),carried=doc.getElementById('held'),chest=doc.getElementById('chest');
    const add=(key,name,n,parent=carried)=>{
        const row=doc.createElement('div');row.setAttribute(parent===carried?'data-character_item':'data-storage_item',key);
        row.dataset.item_count=String(n);row.dataset.storageSequence='45';row.innerHTML='<span class="item_name">'+name+'</span>';
        parent.append(row);return row;
    };
    for(let i=0;i<14;i++)add('pelt-'+i,'Rat pelt '+i,1);
    const worn=add('hat','Leather hat',0);worn.classList.add('equipped_item_control');
    add('missing','Empty shelf',0);
    add('a','Rat fang (damaged, 85% quality) · batch 1680',2);
    const b=add('b','Rat fang (damaged, 85% quality) · batch 1698',1);
    add('b','Rat fang (damaged, 85% quality) · batch 1698',1,chest);
    const requests=[];
    const view=mountStorageComparison({host,carried,chest,transfer:r=>{requests.push(r);return false;}});
    const picker=host.querySelector('select'),deposit=host.querySelector('[data-storage-compare="deposit"]');
    assert.doesNotMatch(picker.textContent,/Leather hat|Empty shelf/);
    assert.equal(host.querySelectorAll('.storage-batch-list input').length,0);
    view.open('b');
    assert.equal(picker.value,'b');
    assert.match(host.querySelector('[data-storage-comparison]').textContent,/Carried: 1 · In this chest: 1/);
    const filter=host.querySelector('input[type="search"]');
    filter.value='85 dam';filter.dispatchEvent(new dom.classes.Event('input'));
    assert.equal(picker.children.length,3);
    assert.equal(picker.value,'b');
    deposit.click();
    assert.deepEqual(requests,[{item_key:'b',count:1,expectedCount:1,direction:'deposit',sequence:45}]);
    assert.match(host.querySelector('[data-storage-comparison]').textContent,/unchanged/i);
    filter.value='1680';filter.dispatchEvent(new dom.classes.Event('input'));
    assert.equal(picker.value,'');
    assert.equal(deposit.disabled,true);
    assert.equal(requests.length,1);
    b.remove();view.open('b');
    assert.equal(deposit.disabled,true);
    assert.equal(host.querySelector('[data-storage-compare="withdraw"]').disabled,false);
    view.open('hat');
    assert.equal(deposit.disabled,true);
    const batch=host.querySelector('.storage-batch');
    batch.open=true;batch.dispatchEvent(new dom.classes.Event('toggle'));
    assert.doesNotMatch(batch.textContent,/Leather hat|Empty shelf/);
    assert.match(batch.textContent,/1680/);
});
