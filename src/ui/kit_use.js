// The native recipe handles the next spend. A workshop selection is only
// a view over the exact carried keys, never a second inventory.
import {panelSection,labelControl} from './panel_sections.js';
import {stamp} from './binding_choice.js';
import {folds} from '../hide_binding.js';
import {moneyText} from '../reveal_chain.js';
import {SALVAGE} from '../absorb_p23/salvage/salvage.js';

const el=(tag,text)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    return n;
};
const number=copy=>copy?.replace(/^e2\./,'');
const stepOf=item=>item.lineage?.history.at(-1);
const when=step=>step ? stamp(step.at)+' · batch '+step.at : 'no batch recorded';
const grade=q=>q==null?'': 'Quality '+q;
const text=parts=>parts.filter(Boolean).join(' · ');

export function kitLabel({key,quality}) {
    const item=JSON.parse(key),step=stepOf(item);
    const method=folds[step?.parameters?.method]?.name;
    const frame=step?.process_id==='mender.fit_tool'&&'Frame ('+step.parameters.treatment+')';
    const copy=number(item.e2_instance);
    return text([grade(quality??item.quality),method||frame,stamp(step?.at),copy&&'copy '+copy]);
}
function garmentLabel(row) {
    return text([row.id,grade(row.quality),'condition '+Math.round(row.condition),row.copy?'copy '+number(row.copy):row.count>1&&row.count+' carried']);
}
function picker(label,field,rows,value,format,choose) {
    const list=el('select');
    list.dataset.bindingField=field;
    const option=(key,name)=>{const o=el('option',name);o.value=key;list.append(o);};
    const names=rows.map(format);
    if(!value || rows.length>1)option('','Choose '+label.toLowerCase());
    rows.forEach(({key},index)=>{
        const name=names[index];
        const twins=rows.filter((r,i)=>names[i]===name).map(r=>r.key).sort();
        option(key,twins.length>1 ? name+' · lot '+(twins.indexOf(key)+1) : name);
    });
    list.value=value||'';
    list.onchange=()=>choose(list.value);
    return labelControl(list,label);
}
export function kitPicker(view,change,lining=false) {
    return picker(lining?'Kit for lining':'Leatherworking kit',lining?'lining-kit':'kit-tool',view.tools,view.kit?.key,kitLabel,key=>change('toolKey',key));
}
function provenance(key,label) {
    const step=stepOf(JSON.parse(key)),lines=[el('p',label||text([kitLabel({key}),step?'batch '+step.at:'No recorded batch']))];
    // Trace the actual prepared hide back to the separate harvests in it.
    function inputs(parent) {
        for(const input of parent?.inputs||[]) {
            const item=JSON.parse(input.item_key),origin=stepOf(item);
            if(item.id==='harvested-carcass')continue;
            const process=parent.process_id==='mender.fit_tool'?'Frame':parent.process_id.startsWith('mender.')?'Binding':'Preparation';
            lines.push(el('p',text([origin?'':process,input.count+' × '+item.id,item.completeness,grade(item.quality),origin&&when(origin)])));
            inputs(origin);
        }
    }
    inputs(step);
    return lines;
}
export function treatedHistory(row) {
    const node=el('details');
    node.dataset.workshopSection='treated-history';
    node.append(el('summary','Prepared hide history'),...provenance(row.key,row.label));
    return node;
}
function receiptRow(receipt) {
    const garment=JSON.parse(receipt.consumedKey);
    const node=el('details');
    node.dataset.workshopSection='kit-receipt';
    node.append(el('summary','Last work · '+receipt.outputCount+' × '+JSON.parse(receipt.outputKey).id),
        el('p',text([garment.id,'copy '+number(garment.e2_instance),'condition '+receipt.condition,receipt.bounty&&'+'+moneyText(receipt.bounty)])));
    if(receipt.recipe===SALVAGE.salvage)node.append(el('p','Survey kit learned. Another Leather vest and a rough wood log are needed to make one.'));
    node.append(...provenance(receipt.toolKey));
    return node;
}
function review(action,perform) {
    const row=el('div'),facts=el('div');
    row.className='binding-review';
    facts.className='binding-choice';
    const line=(name,value)=>{
        const group=el('div');group.append(el('span',name),el('span',value));facts.append(group);return group;
    };
    line('Spend','1 garment · keep the kit');
    line('Recover',text([action.count+' × '+action.material,action.bounty&&'+'+moneyText(action.bounty)])).className='binding-result';
    if(action.shoes)facts.append(el('strong',action.shoes));
    if(action.why)facts.append(el('small',action.why));
    if(action.lesson)facts.append(el('small','Learn to make a survey kit.'));
    facts.id='kit-reclaim-terms';
    const run=el('button','Reclaim · '+action.minutes+' min');
    run.type='button';run.dataset.quotedAction='kit-reclaim';
    run.setAttribute('aria-describedby',facts.id);run.onclick=()=>perform('reclaim');
    row.append(facts,run);
    return row;
}
export function kitUseSection(view,open,change,perform,error) {
    const {node,body}=panelSection('Use a kit · Reclaim leather',{disclosure:true,open});
    node.dataset.workshopSection='kit-use';
    node.ontoggle=()=>{if(node.isConnected && node.open!==open)change('open',node.open);};
    if(!open)return node;
    if(error){const message=el('p',error);message.setAttribute('role','alert');body.append(message);}
    if(view.receipt)body.append(receiptRow(view.receipt));
    if(view.made) {
        const inspect=el('button','Inspect '+view.made.id+' · '+view.made.quality+'%');
        inspect.type='button';inspect.dataset.inspectCarried=view.made.key;inspect.dataset.quotedAction='kit-product';
        body.append(inspect);
    }
    if(view.shoes) {
        const {pieces,need,material,key}=view.shoes;
        if(pieces>=need) {
            const next=el('button','Review Shoes · '+need+' pieces');
            next.type='button';next.dataset.quotedAction='kit-shoes';
            next.dataset.knownRecipe=encodeURIComponent(JSON.stringify({category:'crafting',subcategory:'equipment',recipe_id:'Shoes',material_id:material,material_key:key}));
            body.append(next);
        } else body.append(el('p','Shoes need '+need+' pieces of '+material.replace(/^Piece of /,'')+'. You have '+pieces+'.'));
    }
    if(view.tools.length)body.append(kitPicker(view,change));
    if(view.garments.length)body.append(picker('Garment','kit-item',view.garments,view.item?.key,garmentLabel,key=>change('itemKey',key)));
    if(view.inspect) {
        const inspect=el('button','Inspect one garment');
        inspect.type='button';inspect.dataset.quotedAction='kit-inspect';inspect.onclick=()=>perform('inspect');
        body.append(inspect,el('p','Identify one copy to see the yield. Inspection costs nothing and keeps it intact.'));
    } else if(view.action)body.append(review(view.action,perform));
    else if(view.reason)body.append(el('p',view.reason));
    if(view.kit){
        const history=el('details');history.dataset.workshopSection='kit-history';
        history.append(el('summary','Kit and hide history'),...provenance(view.kit.key));body.append(history);
    }
    return node;
}
