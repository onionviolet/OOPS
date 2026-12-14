import {folds} from './hide_binding.js';
import {readItemKey} from './inventory_key.js';

const describe=key=>{
    const item=readItemKey(key);
    const grade=item.lineage?.facts?.quality??item.quality;
    const condition=item.lineage?.facts?.completeness??item.completeness;
    const at=item.lineage?.history?.at(-1)?.at;
    return [item.id,condition,grade!=null && grade+'% quality',at!=null && 'batch '+at].filter(Boolean).join(' · ');
};
const methodFact=method=>'mender.method.'+method;
export function learnedBinding(facts,method) {
    if(!Object.hasOwn(folds,method)) return null;
    const key=facts['mender.lastHide.'+method];
    if(typeof key!=='string' || !readItemKey(key)?.id) return null;
    const count=facts['mender.practice.'+method];
    if(!Number.isSafeInteger(count)||count<1) return null;
    let saved;
    try { saved=JSON.parse(facts[methodFact(method)]); } catch { /* unnamed */ }
    if(typeof saved?.key!=='string'||!readItemKey(saved.key)?.id||typeof saved.name!=='string'||
        !saved.name.trim()||saved.name.length>40||typeof saved.allowChange!=='boolean') saved=null;
    return {method,key,count,saved,label:folds[method].name,material:describe(key),
        original:saved && describe(saved.key)};
}

export function writeBinding(facts,{method,name,allowChange,rememberLast,expectedKey}) {
    const learned=learnedBinding(facts,method);
    if(!learned || learned.key!==expectedKey) throw Error('Review your last successful kit before saving.');
    if(typeof name!=='string'||!name.trim()||name.trim().length>40||typeof allowChange!=='boolean')
        throw Error('Give the method a name of 1 to 40 characters.');
    const key=rememberLast || !learned.saved ? learned.key : learned.saved.key;
    return {type:'fact',actor:'player',scope:'actor',key:methodFact(method),
        value:JSON.stringify({key,name:name.trim(),allowChange})};
}

export function repeatBinding(learned,selectedKey,favorites,quote) {
    const {saved,method}=learned;
    if(!saved) return null;
    const key=saved.allowChange && selectedKey ? selectedKey : saved.key;
    if(favorites?.[key]||favorites?.['{"id":"Rough wood log"}'])
        return {eligible:false,reason:'A favorite is protected. Pick another lot or change the favorite in Inventory.'};
    const offer=quote('bind:'+method,key);
    if(!offer.eligible) return offer;
    return {...offer,repeat:method,material:describe(key),substitute:key!==saved.key};
}
