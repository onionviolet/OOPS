import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFactorioRetortNativeEnvelope as validate} from '../src/factorio_retort_native.js';
import {FACTORIO_RETORT_KEYS as keys} from '../src/factorio_retort_content.js';
import {decodeSteamDFJSON as decode, steamDFCurrentReport} from '../src/steam_df_runtime.js';

const bag=key=>({inventories:{person:{main_character:{[key]:{count:1}}}}});

test('returning with individual harvests does not throw a parse error for every plain string or absent report',t=>{
    const parse=JSON.parse;
    let misses=0;
    t.mock.method(JSON,'parse',value=>{
        try{return parse(value);}catch(error){misses++;throw error;}
    });
    const tail=JSON.stringify({id:'Rat tail',quality:80,completeness:'whole',
        lineage:{family:'animal-hide',history:[{process_id:'harvest.tail',inputs:[{item_key:'Wolf rat'}]}]}});
    assert.equal(validate(bag(tail)),true);
    assert.equal(steamDFCurrentReport({}).current,false);
    assert.equal(misses,0);
});

test('receivers hidden in nested strings, arrays, aliases or equipment still invalidate a save',()=>{
    const tray=keys.resinEmpty,id=JSON.parse(tray).id;
    for(const inner of [id,tray,JSON.stringify(id),' \t'+JSON.stringify([tray]),JSON.stringify({[id]:1}),
        JSON.stringify({id}).replace(id[0],'\\u'+id.charCodeAt(0).toString(16).padStart(4,'0'))]){
        assert.throws(()=>validate(bag(JSON.stringify({id:'Rat tail',lineage:{inputs:[inner]}}))),/exact plain/);
        assert.throws(()=>validate({character:{equipment:{torso:inner}}}),/physical stock/);
    }
    assert.throws(()=>validate(bag('broken '+id)),/Malformed retort/);
    assert.throws(()=>validate(bag(tray)),/receipt/);
});

test('only canonical record strings count as reports',()=>{
    const value={revision:8,at:40,cause:'work'},text=JSON.stringify(value);
    assert.deepEqual(decode(text),value);
    for(const invalid of [null,undefined,false,{},'',7,'7','[]',' '+text,'{',text+' '])assert.equal(decode(invalid),null);
});
