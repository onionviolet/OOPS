import {orderProgress} from '../binding_order.js';

// Choose one thing the player can *review*. Leave eligibility, exact lots,
// substitutions and all spending to the open workshop's current quote.
export function villageWork({workshop,actions=[],people=[]}) {
    if(!workshop?.discovered||!actions.some(a=>a.id==='gear-workshop'&&!a.disabled))return null;
    const {binding,repairer}=workshop;
    if(!binding) {
        const lesson=repairer?.find(r=>r.id==='lesson');
        if(!lesson||!people.some(p=>p.id==='oldCraftsman'))return null;
        return {line:'Hide preparation',label:lesson.quote.eligible?'Review lesson':'See requirements',section:'repairer'};
    }
    const {order,previousKind,trim,methods}=binding;
    if(order&&order.status!=='finished') {
        const state=order.status==='working'?'Working':'Paused';
        return {line:`${orderProgress(order)} · ${state}`,label:'Review order',section:'binding'};
    }
    if(previousKind==='try')return {line:'The last fold tore.',label:'Review result',section:'binding'};
    if(trim)return {line:'Reinforcing strip saved',label:'Review binding',section:'binding'};
    const learned=methods.find(m=>m.saved&&m.repeat?.eligible)||methods.find(m=>m.saved);
    if(learned) {
        const policy=learned.saved.allowChange?'Substitutes allowed':'Exact lot only';
        return {line:learned.saved.name+' · '+policy,label:'Review method',section:'method-'+learned.method};
    }
    if(methods.length===1)return {line:'Learned · '+methods[0].label,label:'Review method',section:'method-'+methods[0].method};
    const raw=binding.raw;
    const stock=raw.length===1?'1 hide lot':raw.length+' hide lots';
    if(!methods.length&&!raw.length&&!binding.previous)return null;
    return {line:'Binding · '+stock,label:binding.previous?'Review result':'Compare hides',section:'binding'};
}
