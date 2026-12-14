import {labelControl} from './panel_sections.js';

const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function button(label,click) {
    const b=node('button',label);
    b.type='button';b.onclick=click;return b;
}
export function orderStatus(order,control) {
    const group=node('div');group.dataset.bindingOrder='';group.className='ui-action-row';
    group.append(node('p',`${order.name} · ${order.done} of ${order.target} kits · ${order.spent} min of ${order.budget} · keep ${order.reserve} hides`));
    group.append(node('p',order.status==='working'?`Working · ${order.partial} min on the next kit.`:order.reason));
    if(order.status!=='finished') {
        const working=order.status==='working';
        group.append(button(working?'Pause':'Resume',()=>control(working?'pause':'resume')),button('End order',()=>control('end')));
    }
    return group;
}
export function orderEditor(offer,draft,control) {
    const group=node('details');group.dataset.workshopSection='order-'+offer.repeat;
    group.append(node('summary','Plan repeats'),node('p',`Use only ${offer.material}. Each kit costs one hide and one rough wood log. Work while idle in the Village. Check back here if supplies run short.`));
    for(const [key,label,min] of [['target','Kits',1],['budget','Minutes',1],['reserve','Keep hides',0]]) {
        const input=node('input');input.type='number';input.min=min;input.step=1;
        input.value=draft[key];input.dataset.bindingField=offer.repeat+'-'+key;
        input.oninput=()=>{draft[key]=input.value;};
        group.append(labelControl(input,label));
    }
    group.append(button('Start order',()=>control('start',{offer,target:Number(draft.target),budget:Number(draft.budget),reserve:draft.reserve===''?NaN:Number(draft.reserve)})));
    return group;
}
