// Village binding trial. The folds need long fibers and enough give to turn
// around a narrow handle. These are tuning values in the native catalogue units.
import {nativeMaterialFor} from './native_material_catalogue.js';
import {planProcessedMaterial} from './material_lineage.js';
import {treatmentOf} from './material_treatment.js';
import {readItemKey} from './inventory_key.js';
import {gradeLot,fitLine,lotFacts} from './lot_material.js';

const LOG='{"id":"Rough wood log"}';
export const bindingMinutesSaved=practice=>Math.min(2,Math.floor(practice/3));
export const folds = {
    fold:{name:'Fold whole',fiber:0,hardness:0,minutes:5},
    thin:{name:'Thin then fold',fiber:-60,hardness:-15,minutes:8},
    brace:{name:'Reinforce with saved trim',fiber:40,hardness:5,minutes:6},
    // A3 scraps proposal (2026-12-14): a scrap pelt is too short to fold, but it
    // still yields the reinforcing strip that lifts a damaged hide to a sound kit.
    strip:{name:'Cut a reinforcing strip from scraps',fiber:0,hardness:0,minutes:2}
};
// A3 proposal: the lot's own record (quality, completeness, treatment) sets its
// properties through lot_material.js; each cut is a transform graded by chain A.
function hide(key) {
    if(!key?.startsWith('{')) return null;
    const material=nativeMaterialFor(readItemKey(key)?.id);
    return material?.tags.includes('pelt') ? material : null;
}
export const testedKey=key=>{const f=lotFacts(key);return f&&'mender.tested.'+[f.id,f.treatment||'raw',f.completeness||'whole'].map(x=>x.replace(/[^A-Za-z0-9]+/g,'_')).join('.');};
export function bindingLots(inventory) {
    return Object.entries(inventory).flatMap(([key,row])=>{
        if(row.count<=0 || !row.item || row.item.material_type!=='pelt') return [];
        const material=hide(key);
        const treated=treatmentOf(key);
        return material ? [{key,count:row.count,label:`${row.item.getName()}${treated?' · '+treated:''} ×${row.count}`}] : [];
    });
}
// What a raw pelt's own page says about the bench, so the way there starts from the thing in the player's hands.
// `taught` is Wend's first lesson, `following` the bench's own first button, `known` the hide lesson at his bench. Before Wend teaches, the page says nothing.
export function benchUseWords(item, {taught = false, following = false, known = false} = {}) {
    if (!taught || item?.material_type !== 'pelt' || !hide(item.getInventoryKey())) return '';
    return known ? 'At the Gear workshop in the Village: bind one hide and one rough wood log into a leatherworking kit. A kind of hide you haven’t tried may tear.'
        : `Wend can show you how to prepare hides. In the Village, open Gear workshop and ${following ? '' : 'choose “Follow local people and work”, then '}take his lesson. It’s free and takes 5 minutes.`;
}
// A saved fold can outlive its original hide. Compare that known material
// with today's quote using exactly the transform that prices the live fold.
export function bindingGrade(key, method) {
    const cut=folds[method];
    return gradeLot(key,'kit',method==='fold'?null:{name:cut.name.toLowerCase(),fiber:cut.fiber,hardness:cut.hardness});
}
export function quoteBinding({action,key,inventory,world,materialClock,facts}) {
    const method=action.split(':')[1], cut=folds[method], material=hide(key);
    const blocked=reason=>({eligible:false,action,reason});
    if(!Object.hasOwn(folds,method) || !material || !inventory[key])
        return {...blocked('Choose a carried hide.'),needsHide:true};
    if(method==='strip') {
        const f=lotFacts(key);
        if(f?.completeness!=='scraps') return blocked('Only scraps are cut into strips; fold or prepare a larger hide.');
        if(facts['mender.bindingTrim']) return blocked('One reinforcing strip is already saved at the bench.');
        const lotText=[f.id,'scraps',f.quality!=null&&'quality '+f.quality].filter(Boolean).join(' · ');
        return {action,eligible:true,spend:[{key,count:1}],receive:[],minutes:cut.minutes,outcome:'strip',quality:null,
            effects:[{type:'fact',actor:'player',scope:'actor',key:'mender.bindingTrim',value:JSON.stringify({key})},{type:'fact',actor:'player',scope:'actor',key:'mender.lastBinding',value:lotText+' · cut into a reinforcing strip'},{type:'fact',actor:'player',scope:'actor',key:'mender.lastBindingKind',value:'cut'}],
            fit:'Scraps become one reinforcing strip (fiber +40 on the next reinforced fold).',waste:'The scrap pelt is used up.',
            summary:`${lotText} · cut into a reinforcing strip. Reinforce a damaged hide with it for a stronger fold.`};
    }
    const graded=bindingGrade(key,method);
    const {fiber,hardness,outcome,need}=graded;
    const fit=fitLine(graded);
    const tested=testedKey(key), known=!graded.facts.graded || facts[tested]===true;
    if(outcome==='stiff') return blocked(`${fit}. Too stiff to turn. Try thinning the hide or oiling it first.`);
    if(outcome==='fail' && known) {
        const advice=method==='thin'?'Keep the hide whole.':'Use saved trim, a whole or better-graded hide, or prepare a batch instead.';
        return {...blocked(`${fit}. Too little fiber. ${advice}`),shortfall:{fiber,needed:need.partialFiber}};
    }
    const trim=facts['mender.bindingTrim'];
    if(method==='brace' && !trim) return blocked('Save a reinforcing strip first: cut one from scraps, or thin a suitable hide.');
    if(outcome!=='fail' && !inventory[LOG]) return blocked('Bring a rough wood log for the handle.');
    const practice=facts['mender.practice.'+method] ?? 0;
    if(!Number.isSafeInteger(practice) || practice<0) return blocked('Review your binding practice.');
    const fact=(name,value)=>({type:'fact',actor:'player',scope:'actor',key:'mender.'+name,value});
    const lotText=[graded.facts.id,graded.facts.completeness,graded.facts.quality!=null&&'quality '+graded.facts.quality,graded.facts.treatment].filter(Boolean).join(' · ');
    const record={type:'fact',actor:'player',scope:'actor',key:tested,value:true};
    if(outcome==='fail') {
        // An untested kind of hide: the attempt costs the hide and teaches its real numbers.
        const result=`${lotText} · ${cut.name} · tore at the fold (fiber ${fiber}, a kit needs ${need.partialFiber})`;
        return {action,eligible:true,spend:[{key,count:1}],receive:[],effects:[fact('lastBinding',result),fact('lastBindingKind','try'),record],minutes:cut.minutes,
            fit:'Untested kind of hide: try one to learn how it folds',untested:true,quality:null,outcome,waste:'The hide is spent; the handle log stays with you.',
            summary:`${result}. You now know how this kind of hide behaves.`};
    }
    const quality=graded.quality;
    const spend=[{key,count:1},{key:LOG,count:1}];
    const parameters={method,fiber,hardness,fit:graded.permille,outcome,...(method==='brace'?{trim}:{})};
    const product=planProcessedMaterial({stock:inventory,inputs:spend.map(r=>({item_key:r.key,count:r.count})),
        output:{id:'Portable leatherworking kit',family:'workshop-tool',count:1,quality},
        process:{id:'mender.bind',revision:2,at:materialClock,world_id:world,parameters}});
    const weak=outcome==='partial'?' · weak binding':'';
    const result=`${lotText} · ${cut.name} · quality ${quality}${weak}`;
    const saved=bindingMinutesSaved(practice);
    const effects=[fact('lastBinding',result),fact('lastBindingKind','kit'),fact('lastHide.'+method,key),fact('practice.'+method,practice+1),record];
    if(method==='thin' && !trim) effects.push(fact('bindingTrim',JSON.stringify({key})));
    if(method==='brace') effects.push(fact('bindingTrim',''));
    const waste=method==='thin'?(trim?'Trim rack full. Extra trim discarded.':'Save one strip at the bench.'):method==='brace'?'Uses the saved strip.':'';
    const preview=known?`${fit} · ${graded.steps.join(' · ')}`:'Untested kind of hide: try one to learn how it folds';
    return {action,eligible:true,spend,receive:[{key:product.item_key,count:1}],effects,minutes:cut.minutes-saved,
        fit:preview,untested:!known,quality,outcome,waste,steps:graded.steps,
        summary:`${result}. ${outcome==='partial'?'The fold holds but the binding is loose. ':''}${waste} Gear workshop → Use a kit to reclaim leather from spare clothes.`};
}
