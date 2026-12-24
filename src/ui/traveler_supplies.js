// Reuse the workshop's harvest labels. A label or grade is never an inventory key.
import {bindingLabels,stamp} from './binding_choice.js';
import {supplyMatches} from '../traveler_supplies.js';
import {readMaterialLineage} from '../material_lineage.js';
import {kitElement} from './kit.js';

const el=(tag,text='')=>kitElement(tag,'',text);

export function menderStock(goal,{bag,favorites},canSupply){
    const stock=[];
    for(const [key,row] of Object.entries(bag)){
        if(!(row.count>0)||!supplyMatches(goal,key))continue;
        stock.push({key,count:row.count,available:!favorites?.[key]&&canSupply(key,1)});
    }
    return stock;
}

const count=stock=>stock.reduce((n,r)=>n+r.count,0);
const label=lot=>[lot.condition||'Ordinary pelt',lot.ref].filter(Boolean).join(' · ');
function origin(key,lot){
    const details=el('details');
    details.append(el('summary','Pelt history'));
    const line=readMaterialLineage(key);
    if(!line)details.append(el('p','This pelt has no recorded harvest.'));
    else{
        const last=line.history.at(-1),source=last.inputs[0]?.facts?.evidence?.specimen;
        details.append(el('p',lot.full));
        if(source?.species)details.append(el('p','Source · '+source.species));
    }
    return details;
}

export function showToolRoll(p){
    const {key,receivedAt,patchedAt}=p.toolRoll;
    const box=el('div'),lot=bindingLabels([{key,count:1}],[]).get(key);
    box.dataset.toolRoll=patchedAt===null?'packed':'patched';
    box.append(el('strong',patchedAt===null?'One pelt set aside':'Tool roll patched'));
    box.append(el('p',patchedAt===null?
        p.name+' will patch the lining when packing for the road or settling here.':
        'Your pelt lines the tool roll. No loose pelt remains.'));
    box.append(el('div',label(lot)),el('div','Given '+stamp(receivedAt)+(patchedAt===null?'':' · Used '+stamp(patchedAt))),origin(key,lot));
    return box;
}

export function peltHandover({person,stock,helper='',reserved,disabled,selected,choose,commit}){
    const box=el('div'),picker=el('select'),history=el('div'),note=el('div');
    box.dataset.peltHandover=person.id;
    box.append(el('p',person.goal.fiction));
    const total=count(stock),usable=stock.filter(r=>r.available),free=count(usable);
    const labels=bindingLabels(stock,[]);
    const from=reserved?'reserved':'from '+person.name;
    box.append(el('strong',person.goal.reward+' wood coins '+from+' · Any raw grade'));
    if(total>free)box.append(el('div',(total-free)+' set aside or unavailable.'));
    const prompt=el('option',free?'Choose a rat pelt':'No available rat pelt');
    prompt.value='';picker.append(prompt);
    picker.setAttribute('aria-label','Rat pelt for '+person.name);
    for(const r of usable){
        const o=el('option',label(labels.get(r.key))+(r.count>1?' ×'+r.count:''));
        o.value=r.key;picker.append(o);
    }
    picker.disabled=disabled||!free;
    picker.value=usable.some(r=>r.key===selected)?selected:'';
    note.setAttribute('aria-live','polite');
    function review(){
        const key=picker.value,lot=labels.get(key);
        commit.disabled=disabled||!lot||!usable.some(r=>r.key===key);
        note.textContent=lot?'Give 1 of '+total+' · Keep '+(total-1):free?free+' available. Choose one to give.':'Bring one available rat pelt.'+(helper?' '+helper:'');
        history.replaceChildren();
        if(lot)history.append(origin(key,lot));
    }
    picker.onchange=()=>{choose(picker.value);review();};
    review();box.append(picker,note,commit,history);
    return box;
}
