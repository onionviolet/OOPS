// Village binding trial. The folds need long fibers and enough give to turn
// around a narrow handle. These are tuning values in the native catalogue units.
import {nativeMaterialFor} from './native_material_catalogue.js';
import {planProcessedMaterial} from './material_lineage.js';
import {treatmentOf} from './material_treatment.js';
import {readItemKey} from './inventory_key.js';

const LOG='{"id":"Rough wood log"}';
const minFiber=320, maxHardness=30;
export const folds = {
    fold:{name:'Fold whole',fiber:0,hardness:0,minutes:5},
    thin:{name:'Thin then fold',fiber:-60,hardness:-15,minutes:8},
    brace:{name:'Reinforce with saved trim',fiber:40,hardness:5,minutes:6}
};
function hide(key) {
    if(!key?.startsWith('{')) return null;
    const material=nativeMaterialFor(readItemKey(key)?.id);
    return material?.tags.includes('pelt') && !treatmentOf(key) ? material : null;
}
export function bindingLots(inventory) {
    return Object.entries(inventory).flatMap(([key,row])=>{
        if(row.count<=0 || !row.item || row.item.material_type!=='pelt') return [];
        const material=hide(key);
        return material ? [{key,label:`${row.item.getName()} ×${row.count}`}] : [];
    });
}
export function quoteBinding({action,key,inventory,world,materialClock,facts}) {
    const method=action.split(':')[1], cut=folds[method], material=hide(key);
    const blocked=reason=>({eligible:false,action,reason});
    if(!Object.hasOwn(folds,method) || !material || !inventory[key]) return blocked('Choose a carried raw hide.');
    const fiber=material.properties.fiber+cut.fiber, hardness=Math.max(0,material.properties.hardness+cut.hardness);
    const fit=`Fiber ${fiber} (need ${minFiber}) · stiffness ${hardness} (limit ${maxHardness})`;
    if(hardness>maxHardness) return blocked(`${fit}. Too stiff to turn. Try thinning the hide.`);
    if(fiber<minFiber) return blocked(`${fit}. Too little fiber. ${method==='thin'?'Keep the hide whole.':'Use saved trim or prepare a batch instead.'}`);
    const trim=facts['mender.bindingTrim'];
    if(method==='brace' && !trim) return blocked('Thin a suitable hide to save a reinforcing strip first.');
    if(!inventory[LOG]) return blocked('Bring a rough wood log for the handle.');
    const quality=60+Math.floor((fiber-minFiber)/10)*5;
    const spend=[{key,count:1},{key:LOG,count:1}];
    const parameters={method,fiber,hardness,...(method==='brace'?{trim}:{})};
    const product=planProcessedMaterial({stock:inventory,inputs:spend.map(r=>({item_key:r.key,count:r.count})),
        output:{id:'Portable leatherworking kit',family:'workshop-tool',count:1,quality},
        process:{id:'mender.bind',revision:1,at:materialClock,world_id:world,parameters}});
    const fact=(name,value)=>({type:'fact',actor:'player',scope:'actor',key:'mender.'+name,value});
    const result=`${material.name} · ${cut.name} · quality ${quality}`;
    const practice=facts['mender.practice.'+method] ?? 0;
    if(!Number.isSafeInteger(practice) || practice<0) return blocked('Review your binding practice.');
    const saved=Math.min(2,Math.floor(practice/3));
    const effects=[fact('lastBinding',result),fact('lastHide.'+method,key),fact('practice.'+method,practice+1)];
    if(method==='thin' && !trim) effects.push(fact('bindingTrim',JSON.stringify({key})));
    if(method==='brace') effects.push(fact('bindingTrim',''));
    const waste=method==='thin'?(trim?'Trim rack full. Extra trim discarded.':'Save one strip at the bench.'):method==='brace'?'Uses the saved strip.':'';
    return {action,eligible:true,spend,receive:[{key:product.item_key,count:1}],effects,minutes:cut.minutes-saved,
        fit,quality,waste,summary:`${result}. ${waste} Open Village actions → Books, earned rest and leatherwork to reclaim a carried leather vest.`};
}
